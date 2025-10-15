const prisma = require('../config/prisma');
const bcrypt = require('bcryptjs');

class SuperAdminService {
  async createCompany(data) {
      name: data.name,
      adminEmail: data.adminEmail,
      adminName: data.adminName,
      hasPassword: !!data.adminPassword,
      primaryColor: data.primaryColor,
      secondaryColor: data.secondaryColor
    });

    const {
      name,
      companyNumber,
      currency,
      logo,
      primaryColor,
      secondaryColor,
      address,
      phone,
      email,
      latitude,
      longitude,
      adminEmail,
      adminPassword,
      adminName,
      adminPosition
    } = data;

    // Utiliser une transaction pour assurer l'atomicité
    const result = await prisma.$transaction(async (prisma) => {
      // Vérifier si l'email existe déjà
      const existingUser = await prisma.user.findUnique({
        where: { email: adminEmail }
      });

      if (existingUser) {
        throw new Error('Un utilisateur avec cet email existe déjà');
      }

      // Générer automatiquement le numéro d'entreprise
      const companyCount = await prisma.company.count();
      const companyNumber = `TEC-${String(companyCount + 1).padStart(3, '0')}`;
  
  
      // Créer l'entreprise
      const company = await prisma.company.create({
        data: {
          name,
          companyNumber,
          currency: currency || 'EUR',
          logo,
          primaryColor,
          secondaryColor,
          address,
          phone,
          email,
          latitude,
          longitude,
          settings: {
            timezone: 'Africa/Dakar',
            language: 'fr',
            workingHours: { start: '08:00', end: '17:00' }
          }
        },
      });
        id: company.id,
        name: company.name,
        primaryColor: company.primaryColor,
        secondaryColor: company.secondaryColor
      });

      let adminUser;

      if (existingUser && !existingUser.companyId) {
        // Réutiliser l'utilisateur existant sans entreprise
        adminUser = await prisma.user.update({
          where: { id: existingUser.id },
          data: {
            role: 'ADMIN',
            companyId: company.id,
            // Ne pas changer le mot de passe si l'utilisateur existe déjà
          },
        });
      } else {
        // Créer un nouvel utilisateur admin
        const hashedPassword = await bcrypt.hash(adminPassword, 12);
        adminUser = await prisma.user.create({
          data: {
            email: adminEmail,
            password: hashedPassword,
            role: 'ADMIN',
            companyId: company.id,
          },
        });
      }
        id: adminUser.id,
        email: adminUser.email,
        role: adminUser.role,
        companyId: adminUser.companyId
      });


      // Vérifier si l'utilisateur a déjà un employé
      const existingEmployee = await prisma.employee.findUnique({
        where: { userId: adminUser.id }
      });

      let adminEmployee;
      if (existingEmployee) {
        // Mettre à jour l'employé existant
        adminEmployee = await prisma.employee.update({
          where: { id: existingEmployee.id },
          data: {
            name: adminName,
            position: adminPosition || 'Administrateur',
            companyId: company.id,
          },
        });
      } else {
        // Créer un nouvel employé admin
        adminEmployee = await prisma.employee.create({
          data: {
            name: adminName,
            position: adminPosition || 'Administrateur',
            salary: 150000, // Salaire par défaut pour admin
            companyId: company.id,
            userId: adminUser.id,
          },
        });
      }

      // Créer les départements par défaut
      const defaultDepartments = [
        { name: 'Ressources Humaines', companyId: company.id },
        { name: 'Direction Générale', companyId: company.id },
        { name: 'Comptabilité', companyId: company.id },
        { name: 'Informatique', companyId: company.id },
        { name: 'Commercial', companyId: company.id },
        { name: 'Production', companyId: company.id },
      ];

      await prisma.department.createMany({
        data: defaultDepartments,
      });

      // Créer des logs d'initialisation
      await prisma.log.create({
        data: {
          userId: adminUser.id,
          companyId: company.id,
          action: 'COMPANY_CREATED',
          entity: 'Company',
          details: { companyName: company.name, adminEmail: adminUser.email },
        },
      });

      return {
        company,
        admin: {
          user: adminUser,
          employee: adminEmployee
        }
      };
    });

    return result;
  }

  async createCompanyWithAdmin(data) {

    const {
      name,
      currency,
      logo,
      primaryColor,
      secondaryColor,
      address,
      phone,
      email,
      latitude,
      longitude,
      adminEmail,
      adminPassword,
      adminName,
      adminPosition
    } = data;


    // Utiliser une transaction pour assurer l'atomicité
    const result = await prisma.$transaction(async (prisma) => {
      // Vérifier si l'email existe déjà et s'il appartient à un admin d'une autre entreprise
      const existingUser = await prisma.user.findUnique({
        where: { email: adminEmail },
        include: { company: true }
      });

      if (existingUser) {
        if (existingUser.companyId) {
          // L'utilisateur est déjà admin d'une entreprise
          throw new Error(`Un administrateur avec l'email ${adminEmail} existe déjà pour l'entreprise "${existingUser.company.name}". Veuillez utiliser un email différent.`);
        } else if (existingUser.role === 'SUPERADMIN') {
          // C'est un superadmin, on ne peut pas le réassigner
          throw new Error(`L'email ${adminEmail} appartient à un super administrateur. Veuillez utiliser un email différent.`);
        } else {
          // L'utilisateur existe mais n'a pas de companyId, on peut le réutiliser
        }
      }

      // Générer automatiquement le numéro d'entreprise
      const companyCount = await prisma.company.count();
      const companyNumber = `TEC-${String(companyCount + 1).padStart(3, '0')}`;

      // Créer l'entreprise
      const company = await prisma.company.create({
        data: {
          name,
          companyNumber,
          currency: currency || 'EUR',
          logo,
          primaryColor,
          secondaryColor,
          address,
          phone,
          email,
          latitude,
          longitude,
          settings: {
            timezone: 'Africa/Dakar',
            language: 'fr',
            workingHours: { start: '08:00', end: '17:00' }
          }
        },
      });

      let adminUser;

      if (existingUser && !existingUser.companyId) {
        // Réutiliser l'utilisateur existant sans entreprise
        adminUser = await prisma.user.update({
          where: { id: existingUser.id },
          data: {
            role: 'ADMIN',
            companyId: company.id,
            // Ne pas changer le mot de passe si l'utilisateur existe déjà
          },
        });
      } else {
        // Créer un nouvel utilisateur admin
        const hashedPassword = await bcrypt.hash(adminPassword, 12);

        adminUser = await prisma.user.create({
          data: {
            email: adminEmail,
            password: hashedPassword,
            role: 'ADMIN',
            companyId: company.id,
          },
        });
      }

      // Gérer l'employé admin

      // Vérifier si l'utilisateur a déjà un employé
      const existingEmployee = await prisma.employee.findUnique({
        where: { userId: adminUser.id }
      });

      let adminEmployee;
      if (existingEmployee) {
        // Mettre à jour l'employé existant
        adminEmployee = await prisma.employee.update({
          where: { id: existingEmployee.id },
          data: {
            name: adminName,
            position: adminPosition || 'Administrateur',
            companyId: company.id,
          },
        });
      } else {
        // Créer un nouvel employé admin
        adminEmployee = await prisma.employee.create({
          data: {
            name: adminName,
            position: adminPosition || 'Administrateur',
            salary: 150000, // Salaire par défaut pour admin
            companyId: company.id,
            userId: adminUser.id,
          },
        });
      }

      // Créer les départements par défaut
      const defaultDepartments = [
        { name: 'Ressources Humaines', companyId: company.id },
        { name: 'Direction Générale', companyId: company.id },
        { name: 'Comptabilité', companyId: company.id },
        { name: 'Informatique', companyId: company.id },
        { name: 'Commercial', companyId: company.id },
        { name: 'Production', companyId: company.id },
      ];

      await prisma.department.createMany({
        data: defaultDepartments,
      });

      // Créer des logs d'initialisation
      await prisma.log.create({
        data: {
          userId: adminUser.id,
          companyId: company.id,
          action: 'COMPANY_CREATED',
          entity: 'Company',
          details: { companyName: company.name, adminEmail: adminUser.email },
        },
      });

      return {
        company,
        admin: {
          user: adminUser,
          employee: adminEmployee
        }
      };
    });

    return result;
  }

  async getCompanies(includeArchived = false) {
    const companies = await prisma.company.findMany({
      where: includeArchived ? {} : { archived: false },
      include: {
        users: {
          where: { role: 'ADMIN' },
          select: {
            id: true,
            email: true,
            employee: {
              select: { name: true },
            },
          },
        },
        employees: true,
        payruns: {
          include: {
            payslips: {
              select: { netSalary: true },
            },
          },
        },
        _count: {
          select: { employees: true },
        },
      },
    });

    // Calculate totals
    return companies.map(company => ({
      ...company,
      employeeCount: company._count.employees,
      adminName: company.users.length > 0
        ? (company.users[0].employee?.name || company.users[0].email)
        : null,
      totalPayroll: (company.payruns || []).reduce((total, payrun) =>
        total + (payrun.payslips || []).reduce((sum, payslip) => sum + (payslip.netSalary || 0), 0), 0
      ),
    }));
  }

  async getCompanyById(id) {
    const company = await prisma.company.findUnique({
      where: { id: parseInt(id) },
      include: {
        users: {
          select: { id: true, email: true, role: true, status: true },
        },
        _count: {
          select: { employees: true },
        },
      },
    });

    if (!company) {
      throw new Error('Company not found');
    }

    return company;
  }

  async updateCompany(id, data) {
    const { name, companyNumber, settings, currency, logo, primaryColor, secondaryColor, address, phone, email, latitude, longitude, status, archived } = data;

    const company = await prisma.company.update({
      where: { id: parseInt(id) },
      data: {
        name,
        companyNumber,
        settings,
        currency,
        logo,
        primaryColor,
        secondaryColor,
        address,
        phone,
        email,
        latitude,
        longitude,
        status,
        archived,
      },
    });

    return company;
  }

  async toggleCompanyStatus(id, status) {
    const companyId = parseInt(id);

    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, name: true, status: true }
    });

    if (!company) {
      throw new Error('Entreprise introuvable');
    }

    const newStatus = status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE';

    const updatedCompany = await prisma.company.update({
      where: { id: companyId },
      data: { status: newStatus },
      select: { id: true, name: true, status: true }
    });


    return updatedCompany;
  }

  async archiveCompany(id) {
    const companyId = parseInt(id);

    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, name: true, archived: true }
    });

    if (!company) {
      throw new Error('Entreprise introuvable');
    }

    const updatedCompany = await prisma.company.update({
      where: { id: companyId },
      data: { archived: true },
      select: { id: true, name: true, archived: true }
    });


    return updatedCompany;
  }

  async deleteCompany(id) {
    const companyId = parseInt(id);

    // Vérifier si la company existe
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      include: {
        _count: {
          select: { employees: true }
        }
      }
    });

    if (!company) {
      throw new Error('Entreprise introuvable');
    }

    // Vérifier le nombre d'employés
    const employeeCount = company._count.employees;

    if (employeeCount >= 2) {
      throw new Error(`Impossible de supprimer l'entreprise car elle contient ${employeeCount} employé(s). Maximum autorisé: 1 employé.`);
    }

    // Supprimer toutes les données liées dans le bon ordre pour éviter les contraintes de clés étrangères

    // 1. Supprimer les logs liés à l'entreprise
    await prisma.log.deleteMany({
      where: { companyId: companyId }
    });

    // 2. Supprimer les congés liés à l'entreprise
    await prisma.holiday.deleteMany({
      where: { companyId: companyId }
    });

    // 3. Supprimer les intégrations liées à l'entreprise
    await prisma.integration.deleteMany({
      where: { companyId: companyId }
    });

    // 4. Supprimer les définitions de types de contrat
    await prisma.contractTypeDefinition.deleteMany({
      where: { companyId: companyId }
    });

    // 5. Supprimer les payruns (qui supprimeront automatiquement les payslips)
    await prisma.payrun.deleteMany({
      where: { companyId: companyId }
    });

    // 6. Supprimer les employés (qui supprimeront automatiquement les contrats, présences, etc.)
    if (employeeCount > 0) {
      await prisma.employee.deleteMany({
        where: { companyId: companyId }
      });
    }

    // 7. Supprimer les départements
    await prisma.department.deleteMany({
      where: { companyId: companyId }
    });

    // 8. Supprimer tous les utilisateurs liés à l'entreprise
    await prisma.user.deleteMany({
      where: { companyId: companyId }
    });

    // 9. Enfin, supprimer l'entreprise
    await prisma.company.delete({
      where: { id: companyId },
    });


    return { message: 'Entreprise supprimée avec succès' };
  }

  async createUserForCompany(companyId, data) {
    const { email, password, role } = data;

    if (!['ADMIN', 'CAISSIER'].includes(role)) {
      throw new Error('Invalid role for company user');
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new Error('User already exists');
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        role,
        companyId: parseInt(companyId),
      },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        company: { select: { id: true, name: true } },
      },
    });

    return user;
  }

  async getLogs(filters = {}) {
    const { companyId, userId, action, limit = 100, offset = 0 } = filters;

    const where = {};
    if (companyId) where.companyId = parseInt(companyId);
    if (userId) where.userId = parseInt(userId);
    if (action) where.action = action;

    const logs = await prisma.log.findMany({
      where,
      include: {
        user: { select: { email: true } },
        company: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit),
      skip: parseInt(offset),
    });

    const total = await prisma.log.count({ where });

    return { logs, total, limit: parseInt(limit), offset: parseInt(offset) };
  }

  async uploadFile(file) {
    // Simulation d'upload - en vrai, utiliser S3 ou stockage local
    const fileUrl = `https://storage.example.com/${file.filename}`;

    return {
      filename: file.originalname,
      url: fileUrl,
      size: file.size,
    };
  }

  async getDashboardStats() {
    // Get payroll data for the last 6 months
    const payrollData = [];
    for (let i = 5; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const month = date.toISOString().slice(0, 7); // YYYY-MM format

      const totalPayroll = await prisma.payrun.aggregate({
        where: { month },
        _sum: { totalAmount: true }
      });

      payrollData.push({
        month: date.toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }),
        amount: totalPayroll._sum.totalAmount || 0
      });
    }

    // Get employee distribution by department
    const departmentStats = await prisma.employee.groupBy({
      by: ['departmentId'],
      _count: { id: true },
    });

    // Get department names
    const departmentIds = departmentStats
      .map(stat => stat.departmentId)
      .filter(id => id !== null && id !== undefined);

    const departments = departmentIds.length > 0 ? await prisma.department.findMany({
      where: {
        id: {
          in: departmentIds
        }
      },
      select: { id: true, name: true }
    }) : [];

    const departmentMap = departments.reduce((acc, dept) => {
      acc[dept.id] = dept.name;
      return acc;
    }, {});

    // Aggregate counts by department name
    const aggregatedDistribution = departmentStats.reduce((acc, stat) => {
      const deptName = departmentMap[stat.departmentId] || 'Inconnu';
      if (!acc[deptName]) {
        acc[deptName] = 0;
      }
      acc[deptName] += stat._count.id;
      return acc;
    }, {});

    const employeeDistribution = Object.entries(aggregatedDistribution).map(([department, count]) => ({
      department,
      count
    }));

    // Get attendance data for the last 7 days
    const attendanceData = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dayName = date.toLocaleDateString('fr-FR', { weekday: 'short' });

      const presentCount = await prisma.attendance.count({
        where: {
          timestamp: {
            gte: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
            lt: new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
          },
          type: 'CHECK_IN'
        }
      });

      const absentCount = await prisma.employee.count() - presentCount;

      attendanceData.push({
        day: dayName,
        present: presentCount,
        absent: absentCount
      });
    }

    return {
      payrollData,
      employeeDistribution,
      attendanceData
    };
  }
}

module.exports = new SuperAdminService();