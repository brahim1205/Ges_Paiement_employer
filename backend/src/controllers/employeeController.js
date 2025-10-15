const employeeService = require('../services/employeeService');
const prisma = require('../config/prisma');
const Joi = require('joi');

// Fonction utilitaire pour calculer la prochaine date de paie
function calculateNextPayrollDate() {
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  // Supposons que la paie est le 15 de chaque mois
  const payrollDay = 15;

  let nextPayrollMonth = currentMonth;
  let nextPayrollYear = currentYear;

  if (now.getDate() >= payrollDay) {
    // Si on est après le 15, la prochaine paie est le mois suivant
    nextPayrollMonth = currentMonth + 1;
    if (nextPayrollMonth > 11) {
      nextPayrollMonth = 0;
      nextPayrollYear = currentYear + 1;
    }
  }

  const nextPayrollDate = new Date(nextPayrollYear, nextPayrollMonth, payrollDay);
  return nextPayrollDate.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

const profileSchema = Joi.object({
  name: Joi.string().required(),
  position: Joi.string().required(),
});

const leaveRequestSchema = Joi.object({
  startDate: Joi.date().required(),
  endDate: Joi.date().required(),
  reason: Joi.string().optional(),
});

class EmployeeController {
  async getProfile(req, res) {
    try {
      const profile = await employeeService.getProfile(req.employeeId, req.user.companyId);

      res.json({
        success: true,
        data: profile,
      });
    } catch (error) {
      const status = error.message === 'Employee not found' ? 404 : 500;
      res.status(status).json({
        errorCode: 'GET_PROFILE_FAILED',
        message: error.message,
      });
    }
  }

  async updateProfile(req, res) {
    try {
      const { error } = profileSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: error.details[0].message,
        });
      }

      const profile = await employeeService.updateProfile(req.employeeId, req.user.companyId, req.body);

      res.json({
        success: true,
        data: profile,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'UPDATE_PROFILE_FAILED',
        message: error.message,
      });
    }
  }

  async getMyPayslips(req, res) {
    try {
      const filters = req.query;
      const result = await employeeService.getMyPayslips(req.employeeId, req.user.companyId, filters);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_PAYSLIPS_FAILED',
        message: error.message,
      });
    }
  }

  async getMyTimesheets(req, res) {
    try {
      const filters = req.query;
      const result = await employeeService.getMyTimesheets(req.employeeId, req.user.companyId, filters);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_TIMESHEETS_FAILED',
        message: error.message,
      });
    }
  }

  async createLeaveRequest(req, res) {
    try {
      const { error } = leaveRequestSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: error.details[0].message,
        });
      }

      const leaveRequest = await employeeService.createLeaveRequest(req.employeeId, req.user.companyId, req.body);

      // Envoyer une notification aux admins de l'entreprise
      try {
        const notificationService = require('../services/notificationService');

        // Récupérer tous les admins de l'entreprise
        const admins = await prisma.user.findMany({
          where: {
            companyId: req.user.companyId,
            role: 'ADMIN',
            status: 'ACTIVE'
          },
          select: { id: true }
        });

        // Créer une notification pour chaque admin
        const notifications = admins.map(admin => ({
          userId: admin.id,
          type: 'LEAVE_REQUEST',
          content: `Nouvelle demande de congé de ${req.user.employee?.name || 'un employé'}`,
          details: {
            leaveRequestId: leaveRequest.id,
            employeeName: req.user.employee?.name,
            startDate: req.body.startDate,
            endDate: req.body.endDate,
            reason: req.body.reason
          }
        }));

        // Envoyer les notifications
        for (const notification of notifications) {
          await notificationService.createNotification(notification);
        }

      } catch (notificationError) {
        // Ne pas échouer la demande de congé si les notifications échouent
      }

      res.status(201).json({
        success: true,
        data: leaveRequest,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'CREATE_LEAVE_REQUEST_FAILED',
        message: error.message,
      });
    }
  }

  async getMyLeaveRequests(req, res) {
    try {
      const filters = req.query;
      const result = await employeeService.getMyLeaveRequests(req.employeeId, req.user.companyId, filters);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_LEAVE_REQUESTS_FAILED',
        message: error.message,
      });
    }
  }

  async getMyPayments(req, res) {
    try {
      const filters = req.query;
      const result = await employeeService.getMyPayments(req.employeeId, req.user.companyId, filters);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_PAYMENTS_FAILED',
        message: error.message,
      });
    }
  }

  async getMyNotifications(req, res) {
    try {
      const filters = req.query;
      const notificationService = require('../services/notificationService');
      const result = await notificationService.getNotifications(req.user.id, filters);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_NOTIFICATIONS_FAILED',
        message: error.message,
      });
    }
  }

  async downloadPaymentReceipt(req, res) {
    try {
      const { paymentId } = req.params;

      // Vérifier que le paiement appartient à l'employé
      const payment = await prisma.payment.findFirst({
        where: {
          id: parseInt(paymentId),
          payslip: {
            employeeId: req.employeeId,
            employee: {
              companyId: req.user.companyId,
              archived: false,
            },
          },
          status: 'COMPLETED',
        },
      });

      if (!payment) {
        return res.status(404).json({
          errorCode: 'PAYMENT_NOT_FOUND',
          message: 'Paiement non trouvé ou n\'appartient pas à cet employé',
        });
      }

      const paymentService = require('../services/caissier/paymentService');
      const receipt = await paymentService.generatePaymentReceipt(req.user.companyId, paymentId);

      res.json({
        success: true,
        data: receipt,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'DOWNLOAD_RECEIPT_FAILED',
        message: error.message,
      });
    }
  }

  async getDashboardStats(req, res) {
    try {
      const employeeId = req.employeeId;
      const companyId = req.user.companyId;


      // Récupérer le profil de l'employé
      const employee = await prisma.employee.findFirst({
        where: {
          id: parseInt(employeeId),
          companyId: parseInt(companyId),
          archived: false,
        },
        include: {
          leaveBalances: true,
          timesheets: {
            where: {
              month: new Date().toISOString().slice(0, 7), // Mois actuel
            },
          },
          payslips: {
            include: {
              payrun: true,
              payments: true,
            },
            orderBy: { createdAt: 'desc' },
            take: 1, // Dernier bulletin
          },
          leaveRequests: {
            where: {
              status: 'PENDING',
            },
          },
        },
      });

      if (!employee) {
        return res.status(404).json({
          errorCode: 'EMPLOYEE_NOT_FOUND',
          message: 'Employé non trouvé',
        });
      }

      // Calculer le solde de congés
      const leaveBalance = employee.leaveBalances && employee.leaveBalances.length > 0
        ? employee.leaveBalances.reduce((total, balance) => {
            return total + (balance.remainingDays || 0);
          }, 0)
        : 0; // Valeur par défaut si pas de données

      // Calculer les heures travaillées ce mois
      const workedHours = employee.timesheets.reduce((total, timesheet) => {
        return total + (timesheet.hoursWorked || 0);
      }, 0);

      // Nombre de demandes en attente
      const pendingRequests = employee.leaveRequests.length;

      // Récupérer les paiements récents
      const payments = await prisma.payment.findMany({
        where: {
          payslip: {
            employeeId: parseInt(employeeId),
            employee: {
              companyId: parseInt(companyId),
              archived: false,
            },
          },
          status: 'COMPLETED',
        },
        include: {
          payslip: {
            include: {
              payrun: true,
            },
          },
        },
        orderBy: { date: 'desc' },
        take: 5, // 5 derniers paiements
      });

      const stats = {
        leaveBalance: Math.round(leaveBalance * 100) / 100,
        workedHours: Math.round(workedHours * 100) / 100,
        nextPayroll: calculateNextPayrollDate(),
        pendingRequests,
        employeeName: employee.name,
        matricule: employee.matricule,
        position: employee.position,
      };


      res.json({
        success: true,
        data: {
          stats,
          payments,
        },
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_DASHBOARD_STATS_FAILED',
        message: error.message,
      });
    }
  }

}

module.exports = new EmployeeController();