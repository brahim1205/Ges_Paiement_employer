const prisma = require('../../config/prisma');
const { Parser } = require('json2csv');
const cron = require('node-cron');

class PayrollService {
  // Méthode helper pour calculer les heures travaillées à partir des attendances
  async calculateWorkedHours(employeeId, month) {
    const [year, monthNum] = month.split('-');
    const startDate = new Date(parseInt(year), parseInt(monthNum) - 1, 1);
    const endDate = new Date(parseInt(year), parseInt(monthNum), 1);

    const attendances = await prisma.attendance.findMany({
      where: {
        employeeId: parseInt(employeeId),
        timestamp: {
          gte: startDate,
          lt: endDate,
        },
      },
    });

    // Calculer les heures travaillées en sommant hoursWorked
    const totalHours = attendances.reduce((sum, att) => sum + (att.hoursWorked || 0), 0);
    return totalHours;
  }

  // Méthode helper pour calculer les jours de congé non payés
  async calculateUnpaidLeaveDays(employeeId, month) {
    const [year, monthNum] = month.split('-');
    const startDate = new Date(parseInt(year), parseInt(monthNum) - 1, 1);
    const endDate = new Date(parseInt(year), parseInt(monthNum), 1);

    const leaveRequests = await prisma.leaveRequest.findMany({
      where: {
        employeeId: parseInt(employeeId),
        status: 'APPROVED',
        OR: [
          {
            startDate: { lte: endDate },
            endDate: { gte: startDate },
          },
        ],
      },
    });

    let unpaidDays = 0;
    for (const leave of leaveRequests) {
      // Pour simplifier, considérer que ANNUAL et SICK sont payés, autres non payés
      if (leave.type !== 'ANNUAL' && leave.type !== 'SICK') {
        const leaveStart = new Date(Math.max(leave.startDate.getTime(), startDate.getTime()));
        const leaveEnd = new Date(Math.min(leave.endDate.getTime(), endDate.getTime()));
        const days = Math.ceil((leaveEnd - leaveStart) / (1000 * 60 * 60 * 24));
        unpaidDays += Math.max(0, days);
      }
    }
    return unpaidDays;
  }

  async generatePayrun(companyId, data) {
    const { month } = data;

    // Vérifier s'il y a déjà un payrun pour ce mois
    const existingPayrun = await prisma.payrun.findFirst({
      where: {
        companyId: parseInt(companyId),
        month,
      },
    });


    if (existingPayrun) {
      throw new Error(`Un payrun existe déjà pour le mois ${month} dans cette entreprise. Vous ne pouvez pas créer de doublon.`);
    }

    // Récupérer tous les employés actifs
    const employees = await prisma.employee.findMany({
      where: {
        companyId: parseInt(companyId),
        archived: false,
      },
      include: {
        timesheets: {
          where: {
            month,
            validated: true,
          },
        },
      },
    });


    if (employees.length === 0) {
      throw new Error('Aucun employé actif trouvé dans l\'entreprise.');
    }

    let totalAmount = 0;
    const payslips = [];

    for (const employee of employees) {

      // Vérifier que l'employé a un salaire valide
      if (!employee.salary || employee.salary <= 0) {
        continue; // Skip this employee
      }

      // Calculer les heures travaillées à partir des attendances
      const workedHours = await this.calculateWorkedHours(employee.id, month);

      // Calculer les jours de congé non payés
      const unpaidLeaveDays = await this.calculateUnpaidLeaveDays(employee.id, month);

      let grossSalary;
      let hourlyRate;

      if (employee.contractType === 'HONORAIRE' && employee.hourlyRate) {
        // Pour contrats honoraires, utiliser taux horaire
        hourlyRate = employee.hourlyRate;
        grossSalary = workedHours * hourlyRate;
      } else {
        // Pour contrats fixes, calculer basé sur présences ou utiliser salaire fixe
        const monthlyHours = 160; // Hypothèse 160h/mois
        hourlyRate = employee.salary / monthlyHours;

        if (workedHours > 0) {
          // Calcul basé sur heures travaillées réelles
          grossSalary = workedHours * hourlyRate;
        } else {
          // Fallback au salaire fixe si pas d'attendances
          grossSalary = employee.salary;
        }

        // Déduire les congés non payés (approximation : 20 jours ouvrables/mois)
        if (unpaidLeaveDays > 0) {
          const dailyRate = employee.salary / 20; // Approximation
          grossSalary -= unpaidLeaveDays * dailyRate;
          grossSalary = Math.max(0, grossSalary); // Ne pas aller en négatif
        }
      }

      // Déductions simples (impôts, etc.) - simulation
      const deductions = grossSalary * 0.2; // 20% déductions
      const netSalary = grossSalary - deductions;

        workedHours,
        unpaidLeaveDays,
        hourlyRate,
        grossSalary,
        deductions,
        netSalary
      });

      totalAmount += netSalary;

      payslips.push({
        employeeId: employee.id,
        netSalary,
        grossSalary,
        deductions,
      });
    }


    // Vérifier qu'il y a au moins un employé valide
    if (payslips.length === 0) {
      throw new Error('Aucun employé avec un salaire valide trouvé. Vérifiez que les employés ont des salaires définis.');
    }

    // Créer le payrun
      companyId: parseInt(companyId),
      month,
      totalAmount,
    });

    const payrun = await prisma.payrun.create({
      data: {
        companyId: parseInt(companyId),
        month,
        totalAmount,
      },
    });


    // Créer les payslips
    for (const payslipData of payslips) {
      await prisma.payslip.create({
        data: {
          employeeId: payslipData.employeeId,
          payrunId: payrun.id,
          netSalary: payslipData.netSalary,
        },
      });
    }


    // Notifier les caissiers de l'entreprise
    try {
      const notificationService = require('../notificationService');
      const caissiers = await prisma.user.findMany({
        where: {
          companyId: parseInt(companyId),
          role: 'CAISSIER',
          status: 'ACTIVE'
        }
      });

      for (const caissier of caissiers) {
        await notificationService.sendNotification(caissier.id, {
          type: 'PAYRUN_CREATED',
          content: `Nouveau payrun créé pour ${month}. ${payslips.length} bulletins de paie sont prêts pour traitement.`,
          metadata: {
            payrunId: payrun.id,
            month: month,
            payslipsCount: payslips.length,
            totalAmount: totalAmount
          }
        });
      }
    } catch (error) {
      // Ne pas échouer la création du payrun si les notifications échouent
    }

    return {
      payrun,
      payslipsCount: payslips.length,
      totalAmount,
    };
  }

  async getPayslips(companyId, filters = {}) {
    const { employeeId, payrunId, limit = 50, offset = 0 } = filters;

    const where = {};

    // If companyId is provided, filter by company
    if (companyId) {
      where.employee = {
        companyId: parseInt(companyId),
        archived: false,
      };
    } else {
      // For SuperAdmin, include company info
      where.employee = {
        archived: false,
      };
    }

    if (employeeId) where.employeeId = parseInt(employeeId);
    if (payrunId) where.payrunId = parseInt(payrunId);

    let payslips;

    if (companyId) {
      // For specific company
      payslips = await prisma.payslip.findMany({
        where,
        include: {
          employee: {
            select: { id: true, name: true, position: true, matricule: true }
          },
          payrun: {
            select: { id: true, month: true },
          },
          payments: true,
        },
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit),
        skip: parseInt(offset),
      });
    } else {
      // For SuperAdmin - include company info
      payslips = await prisma.payslip.findMany({
        where,
        include: {
          employee: {
            include: {
              company: {
                select: { id: true, name: true }
              }
            }
          },
          payrun: {
            select: { id: true, month: true },
          },
          payments: true,
        },
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit),
        skip: parseInt(offset),
      });
    }

    const total = await prisma.payslip.count({ where });

    return { payslips, total, limit: parseInt(limit), offset: parseInt(offset) };
  }

  async getPayslipById(companyId, payslipId) {
    const payslip = await prisma.payslip.findFirst({
      where: {
        id: parseInt(payslipId),
        employee: {
          companyId: parseInt(companyId),
          archived: false,
        },
      },
      include: {
        employee: {
          select: { id: true, name: true, position: true, salary: true },
        },
        payrun: {
          select: { id: true, month: true, totalAmount: true },
        },
        payments: true,
      },
    });

    if (!payslip) {
      throw new Error('Payslip not found');
    }

    return payslip;
  }

  async generatePayslipPDF(companyId, payslipId) {
    const payslip = await this.getPayslipById(companyId, payslipId);

    // Générer le PDF réel
    const pdfService = require('../pdfService');
    const pdfResult = await pdfService.generatePayslipPDF(payslipId);

    // Mettre à jour l'URL dans la DB
    await prisma.payslip.update({
      where: { id: parseInt(payslipId) },
      data: { pdfUrl: pdfResult.pdfUrl },
    });

    return {
      payslipId,
      pdfUrl: pdfResult.pdfUrl,
      filepath: pdfResult.filepath,
      generatedAt: pdfResult.generatedAt,
    };
  }

  async getPayrollSummary(companyId, filters = {}) {
    const { month, year } = filters;
    const targetMonth = month || new Date().getMonth() + 1;
    const targetYear = year || new Date().getFullYear();
    const monthString = `${targetYear}-${String(targetMonth).padStart(2, '0')}`;

    if (companyId) {
      // For specific company
      const payrun = await prisma.payrun.findFirst({
        where: {
          companyId: parseInt(companyId),
          month: monthString,
        },
        include: {
          _count: {
            select: { payslips: true },
          },
        },
      });

      if (!payrun) {
        return {
          month: monthString,
          totalAmount: 0,
          payslipsCount: 0,
          status: 'not_generated',
        };
      }

      const paidCount = await prisma.payment.count({
        where: {
          payslip: {
            payrunId: payrun.id,
          },
          status: 'COMPLETED',
        },
      });

      return {
        month: monthString,
        totalAmount: payrun.totalAmount,
        payslipsCount: payrun._count.payslips,
        paidCount,
        pendingCount: payrun._count.payslips - paidCount,
        status: 'generated',
      };
    } else {
      // For SuperAdmin - aggregate all companies
      const payruns = await prisma.payrun.findMany({
        where: {
          month: monthString,
        },
        include: {
          _count: {
            select: { payslips: true },
          },
        },
      });

      if (payruns.length === 0) {
        return {
          month: monthString,
          totalAmount: 0,
          payslipsCount: 0,
          companiesCount: 0,
          status: 'not_generated',
        };
      }

      let totalAmount = 0;
      let totalPayslips = 0;
      let totalPaid = 0;

      for (const payrun of payruns) {
        totalAmount += payrun.totalAmount;
        totalPayslips += payrun._count.payslips;

        const paidCount = await prisma.payment.count({
          where: {
            payslip: {
              payrunId: payrun.id,
            },
            status: 'COMPLETED',
          },
        });
        totalPaid += paidCount;
      }

      return {
        month: monthString,
        totalAmount,
        payslipsCount: totalPayslips,
        paidCount: totalPaid,
        pendingCount: totalPayslips - totalPaid,
        companiesCount: payruns.length,
        status: 'generated',
      };
    }
  }

  // CRUD pour Payruns
  async getPayruns(companyId, filters = {}) {
    const { page = 1, limit = 10, month, year } = filters;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = { companyId: parseInt(companyId) };

    if (month) {
      if (year) {
        where.month = `${year}-${String(month).padStart(2, '0')}`;
      } else {
        // Filtrer par mois seulement (tous les années)
        where.month = { endsWith: `-${String(month).padStart(2, '0')}` };
      }
    } else if (year) {
      where.month = { startsWith: `${year}-` };
    }

    const payruns = await prisma.payrun.findMany({
      where,
      include: {
        _count: {
          select: { payslips: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit),
      skip: offset,
    });

    const total = await prisma.payrun.count({ where });

    return {
      payruns,
      total,
      totalPages: Math.ceil(total / parseInt(limit)),
      currentPage: parseInt(page),
      limit: parseInt(limit),
    };
  }

  async getPayrunById(companyId, payrunId) {
    const payrun = await prisma.payrun.findFirst({
      where: {
        id: parseInt(payrunId),
        companyId: parseInt(companyId),
      },
      include: {
        payslips: {
          include: {
            employee: {
              select: { id: true, name: true, position: true, matricule: true },
            },
            payments: true,
          },
        },
        _count: {
          select: { payslips: true },
        },
      },
    });

    if (!payrun) {
      throw new Error('Payrun not found');
    }

    return payrun;
  }

  async updatePayrun(companyId, payrunId, data) {
    const payrun = await prisma.payrun.findFirst({
      where: {
        id: parseInt(payrunId),
        companyId: parseInt(companyId),
      },
    });

    if (!payrun) {
      throw new Error('Payrun not found');
    }

    const updatedPayrun = await prisma.payrun.update({
      where: { id: parseInt(payrunId) },
      data,
      include: {
        _count: {
          select: { payslips: true },
        },
      },
    });

    return updatedPayrun;
  }

  async deletePayrun(companyId, payrunId) {
    const payrun = await prisma.payrun.findFirst({
      where: {
        id: parseInt(payrunId),
        companyId: parseInt(companyId),
      },
      include: {
        payslips: true,
      },
    });

    if (!payrun) {
      throw new Error('Payrun not found');
    }

    // Vérifier s'il y a des paiements effectués
    const paymentsCount = await prisma.payment.count({
      where: {
        payslip: {
          payrunId: parseInt(payrunId),
        },
        status: 'COMPLETED',
      },
    });

    if (paymentsCount > 0) {
      throw new Error('Impossible de supprimer un payrun avec des paiements effectués');
    }

    // Supprimer les payslips et le payrun
    await prisma.payslip.deleteMany({
      where: { payrunId: parseInt(payrunId) },
    });

    await prisma.payrun.delete({
      where: { id: parseInt(payrunId) },
    });

    return { message: 'Payrun supprimé avec succès' };
  }

  // Exporter la liste des employés pour un payrun
  async exportPayrunEmployees(companyId, payrunId, format = 'csv') {
    const payrun = await this.getPayrunById(companyId, payrunId);

    const employees = payrun.payslips.map(payslip => ({
      matricule: payslip.employee.matricule,
      nom: payslip.employee.name,
      poste: payslip.employee.position,
      salaireBrut: payslip.employee.salary,
      salaireNet: payslip.netSalary,
      statutPaiement: payslip.payments.length > 0 ? payslip.payments[0].status : 'NON_PAYE',
      datePaiement: payslip.payments.length > 0 ? payslip.payments[0].date : null,
    }));

    if (format === 'csv') {
      const fields = ['matricule', 'nom', 'poste', 'salaireBrut', 'salaireNet', 'statutPaiement', 'datePaiement'];
      const opts = { fields };
      const parser = new Parser(opts);
      const csv = parser.parse(employees);

      return {
        data: csv,
        filename: `payrun_${payrun.month}_employees.csv`,
        type: 'text/csv',
      };
    }

    return employees;
  }

  // Génération automatique des bulletins à la fin du mois
  scheduleAutomaticPayrunGeneration() {

    // Planifier tous les jours à 23h59 pour vérifier si c'est la fin du mois
    cron.schedule('59 23 * * *', async () => {

      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setDate(now.getDate() + 1);

      // Vérifier si demain est le premier jour du mois suivant
      const isEndOfMonth = tomorrow.getDate() === 1;

      if (!isEndOfMonth) {
        return;
      }


      try {
        // Obtenir le mois précédent (période de paie qui vient de se terminer)
        const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const monthString = `${lastMonth.getFullYear()}-${String(lastMonth.getMonth() + 1).padStart(2, '0')}`;


        // Récupérer toutes les entreprises
        const companies = await prisma.company.findMany();

        for (const company of companies) {
          try {

            // Vérifier s'il y a déjà un payrun pour ce mois
            const existingPayrun = await prisma.payrun.findFirst({
              where: {
                companyId: company.id,
                month: monthString,
              },
            });

            if (existingPayrun) {
              continue;
            }

            // Générer le payrun automatiquement
            const result = await this.generatePayrun(company.id, { month: monthString });

            // Générer les PDFs et envoyer par email
            await this.sendPayrunEmails(company.id, result.payrun.id);

          } catch (error) {
            // Continuer avec les autres entreprises
          }
        }


      } catch (error) {
      }
    });

  }

  // Envoyer les bulletins par email après génération automatique
  async sendPayrunEmails(companyId, payrunId) {

    try {
      const payrun = await this.getPayrunById(companyId, payrunId);
      const emailService = require('../emailService');

      for (const payslip of payrun.payslips) {
        try {
          // Générer le PDF si pas déjà fait
          if (!payslip.pdfUrl) {
            await this.generatePayslipPDF(companyId, payslip.id);
            // Recharger le payslip avec l'URL PDF
            const updatedPayslip = await this.getPayslipById(companyId, payslip.id);
            payslip.pdfUrl = updatedPayslip.pdfUrl;
          }

          // Envoyer l'email avec le bulletin
          await emailService.sendPayslipEmail(payslip.employee.email, {
            employeeName: payslip.employee.name,
            month: payrun.month,
            netSalary: payslip.netSalary,
            pdfUrl: payslip.pdfUrl,
          });


        } catch (error) {
        }
      }


    } catch (error) {
    }
  }
}

module.exports = new PayrollService();