const prisma = require('../../config/prisma');

class LeaveService {
  async createLeaveRequest(employeeId, data) {
    const { startDate, endDate, type, reason } = data;

    // Vérifier que l'employé existe
    const employee = await prisma.employee.findUnique({
      where: { id: parseInt(employeeId) },
    });

    if (!employee) {
      throw new Error('Employee not found');
    }

    // Calculer le nombre de jours
    const daysRequested = this.calculateWorkingDays(new Date(startDate), new Date(endDate));

    // Vérifier le solde disponible
    const currentYear = new Date().getFullYear();
    const balance = await this.getOrCreateLeaveBalance(employeeId, currentYear);

    if (balance.remainingDays < daysRequested) {
      throw new Error('Insufficient leave balance');
    }

    const leaveRequest = await prisma.leaveRequest.create({
      data: {
        employeeId: parseInt(employeeId),
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        type: type || 'ANNUAL',
        reason,
      },
      include: {
        employee: {
          select: { id: true, name: true, matricule: true },
        },
      },
    });

    return leaveRequest;
  }

  async getLeaveRequests(companyId, filters = {}) {
    const { employeeId, status, type, page = 1, limit = 10 } = filters;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = {
      employee: {
        companyId: parseInt(companyId),
        archived: false,
      },
    };

    if (employeeId) where.employeeId = parseInt(employeeId);
    if (status) where.status = status;
    if (type) where.type = type;

    const [leaveRequests, total] = await Promise.all([
      prisma.leaveRequest.findMany({
        where,
        include: {
          employee: {
            select: { id: true, name: true, matricule: true, position: true },
          },
          approver: {
            select: { id: true, email: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit),
        skip: offset,
      }),
      prisma.leaveRequest.count({ where }),
    ]);

    const totalPages = Math.ceil(total / parseInt(limit));

    return {
      leaveRequests,
      total,
      totalPages,
      currentPage: parseInt(page),
      limit: parseInt(limit)
    };
  }

  async approveLeaveRequest(companyId, requestId, approverId) {
    const leaveRequest = await prisma.leaveRequest.findFirst({
      where: {
        id: parseInt(requestId),
        employee: {
          companyId: parseInt(companyId),
          archived: false,
        },
      },
      include: {
        employee: true,
      },
    });

    if (!leaveRequest) {
      throw new Error('Leave request not found');
    }

    if (leaveRequest.status !== 'PENDING') {
      throw new Error('Leave request is not pending');
    }

    // Calculer les jours
    const days = this.calculateWorkingDays(leaveRequest.startDate, leaveRequest.endDate);

    // Mettre à jour le solde
    const currentYear = new Date().getFullYear();
    const balance = await this.getOrCreateLeaveBalance(leaveRequest.employeeId, currentYear);

    if (balance.remainingDays < days) {
      throw new Error('Insufficient leave balance');
    }

    // Approuver la demande
    const updatedRequest = await prisma.leaveRequest.update({
      where: { id: parseInt(requestId) },
      data: {
        status: 'APPROVED',
        approvedBy: parseInt(approverId),
        approvedAt: new Date(),
      },
      include: {
        employee: {
          select: { id: true, name: true, matricule: true },
        },
        approver: {
          select: { id: true, email: true },
        },
      },
    });

    // Mettre à jour le solde
    await prisma.leaveBalance.update({
      where: { id: balance.id },
      data: {
        usedDays: balance.usedDays + days,
        remainingDays: balance.remainingDays - days,
      },
    });

    return updatedRequest;
  }

  async rejectLeaveRequest(companyId, requestId, approverId) {
    const leaveRequest = await prisma.leaveRequest.findFirst({
      where: {
        id: parseInt(requestId),
        employee: {
          companyId: parseInt(companyId),
          archived: false,
        },
      },
    });

    if (!leaveRequest) {
      throw new Error('Leave request not found');
    }

    if (leaveRequest.status !== 'PENDING') {
      throw new Error('Leave request is not pending');
    }

    const updatedRequest = await prisma.leaveRequest.update({
      where: { id: parseInt(requestId) },
      data: {
        status: 'REJECTED',
        approvedBy: parseInt(approverId),
        approvedAt: new Date(),
      },
      include: {
        employee: {
          select: { id: true, name: true, matricule: true },
        },
        approver: {
          select: { id: true, email: true },
        },
      },
    });

    return updatedRequest;
  }

  async getLeaveBalances(companyId, filters = {}) {
    const { employeeId, year = new Date().getFullYear() } = filters;

    const where = {
      employee: {
        companyId: parseInt(companyId),
        archived: false,
      },
      year: parseInt(year),
    };

    if (employeeId) where.employeeId = parseInt(employeeId);

    const balances = await prisma.leaveBalance.findMany({
      where,
      include: {
        employee: {
          select: { id: true, name: true, matricule: true, position: true },
        },
      },
      orderBy: { employee: { name: 'asc' } },
    });

    return balances;
  }

  async getOrCreateLeaveBalance(employeeId, year) {
    let balance = await prisma.leaveBalance.findUnique({
      where: {
        employeeId_year: {
          employeeId: parseInt(employeeId),
          year: parseInt(year),
        },
      },
    });

    if (!balance) {
      // Calculer les jours de congé annuels (exemple: 2.5 jours par mois)
      const totalDays = await this.calculateAnnualLeaveDays(employeeId, year);

      balance = await prisma.leaveBalance.create({
        data: {
          employeeId: parseInt(employeeId),
          year: parseInt(year),
          totalDays,
          usedDays: 0,
          remainingDays: totalDays,
        },
      });
    }

    return balance;
  }

  async calculateAnnualLeaveDays(employeeId, year) {
    const employee = await prisma.employee.findUnique({
      where: { id: parseInt(employeeId) },
      include: { contract: true },
    });

    if (!employee || !employee.contract) {
      return 0;
    }

    const contractStartDate = employee.contract.startDate;
    const yearStart = new Date(year, 0, 1);
    const yearEnd = new Date(year, 11, 31);

    // Calculer les mois travaillés dans l'année
    const start = contractStartDate > yearStart ? contractStartDate : yearStart;
    const end = yearEnd;

    const monthsWorked = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()) + 1;

    // 2.5 jours par mois
    return Math.min(monthsWorked * 2.5, 30); // Maximum 30 jours par an
  }

  calculateWorkingDays(startDate, endDate) {
    let workingDays = 0;
    const current = new Date(startDate);

    while (current <= endDate) {
      // Lundi = 1, Mardi = 2, ..., Vendredi = 5, Samedi = 6, Dimanche = 0
      if (current.getDay() !== 0 && current.getDay() !== 6) {
        workingDays++;
      }
      current.setDate(current.getDate() + 1);
    }

    return workingDays;
  }

  async getEmployeeLeaveRequests(employeeId) {
    const leaveRequests = await prisma.leaveRequest.findMany({
      where: { employeeId: parseInt(employeeId) },
      include: {
        approver: {
          select: { id: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const currentYear = new Date().getFullYear();
    const balance = await this.getOrCreateLeaveBalance(employeeId, currentYear);

    return {
      leaveRequests,
      balance,
    };
  }
}

module.exports = new LeaveService();