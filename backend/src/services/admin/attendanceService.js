const prisma = require('../../config/prisma');

class AttendanceService {
  async scanAttendance(companyId, data) {
    const { employeeId, type, timestamp, hoursWorked } = data;

    // Vérifier que l'employé appartient à la company
    const employee = await prisma.employee.findFirst({
      where: {
        id: parseInt(employeeId),
        companyId: parseInt(companyId),
        archived: false,
      },
    });

    if (!employee) {
      throw new Error('Employee not found');
    }

    const attendance = await prisma.attendance.create({
      data: {
        employeeId: parseInt(employeeId),
        type,
        timestamp: timestamp ? new Date(timestamp) : new Date(),
        hoursWorked: hoursWorked ? parseFloat(hoursWorked) : null,
      },
      include: {
        employee: {
          select: { id: true, name: true },
        },
      },
    });

    return attendance;
  }

  async getAttendances(companyId, filters = {}) {
    const { employeeId, dateFrom, dateTo, page = 1, limit = 10 } = filters;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = {
      employee: {
        archived: false,
      },
    };

    // Only filter by companyId if it's provided (not for SuperAdmin)
    if (companyId && !isNaN(parseInt(companyId))) {
      where.employee.companyId = parseInt(companyId);
    }

    if (employeeId) where.employeeId = parseInt(employeeId);
    if (dateFrom || dateTo) {
      where.timestamp = {};
      if (dateFrom) where.timestamp.gte = new Date(dateFrom);
      if (dateTo) where.timestamp.lte = new Date(dateTo);
    }

    const [attendances, total] = await Promise.all([
      prisma.attendance.findMany({
        where,
        include: {
          employee: {
            select: { id: true, name: true, position: true },
          },
        },
        orderBy: { timestamp: 'desc' },
        take: parseInt(limit),
        skip: offset,
      }),
      prisma.attendance.count({ where }),
    ]);

    const totalPages = Math.ceil(total / parseInt(limit));

    return {
      attendances,
      total,
      totalPages,
      currentPage: parseInt(page),
      limit: parseInt(limit)
    };
  }

  async bulkAttendanceScan(companyId, data) {
    const { employeeIds, type, timestamp, hoursWorked } = data;

    if (!Array.isArray(employeeIds) || employeeIds.length === 0) {
      throw new Error('employeeIds must be a non-empty array');
    }

    if (!['CHECK_IN', 'CHECK_OUT'].includes(type)) {
      throw new Error('Invalid attendance type');
    }

    // Vérifier que tous les employés appartiennent à la company
    const employees = await prisma.employee.findMany({
      where: {
        id: { in: employeeIds.map(id => parseInt(id)) },
        companyId: parseInt(companyId),
        archived: false,
      },
      select: { id: true, name: true, contractType: true }
    });

    if (employees.length !== employeeIds.length) {
      throw new Error('Some employees not found or do not belong to this company');
    }

    // Créer les enregistrements de présence en masse
    const attendanceData = employees.map(employee => ({
      employeeId: employee.id,
      type,
      timestamp: timestamp ? new Date(timestamp) : new Date(),
      hoursWorked: (type === 'CHECK_OUT' && employee.contractType === 'HONORAIRE' && hoursWorked)
        ? parseFloat(hoursWorked)
        : null,
    }));

    const attendances = await prisma.attendance.createMany({
      data: attendanceData,
      skipDuplicates: true, // Éviter les doublons
    });

    return {
      success: true,
      message: `Présence ${type === 'CHECK_IN' ? 'd\'arrivée' : 'de départ'} enregistrée pour ${attendances.count} employé(s)`,
      count: attendances.count,
      employees: employees.map(emp => ({ id: emp.id, name: emp.name }))
    };
  }

  async getAttendanceSummary(companyId, filters = {}) {
    const { month, year } = filters;
    const startDate = new Date(year || new Date().getFullYear(), month ? month - 1 : 0, 1);
    const endDate = new Date(year || new Date().getFullYear(), month ? month : 12, 0);

    const attendances = await prisma.attendance.findMany({
      where: {
        employee: {
          companyId: parseInt(companyId),
          archived: false,
        },
        timestamp: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        employee: {
          select: { id: true, name: true },
        },
      },
      orderBy: { timestamp: 'asc' },
    });

    // Grouper par employé et calculer les stats
    const summary = {};
    attendances.forEach(att => {
      const empId = att.employee.id;
      if (!summary[empId]) {
        summary[empId] = {
          employee: att.employee,
          checkIns: 0,
          checkOuts: 0,
          totalHours: 0,
        };
      }

      if (att.type === 'CHECK_IN') {
        summary[empId].checkIns++;
      } else if (att.type === 'CHECK_OUT') {
        summary[empId].checkOuts++;
        if (att.hoursWorked) {
          summary[empId].totalHours += att.hoursWorked;
        }
      }
    });

    return Object.values(summary);
  }

  async getDetailedAttendanceReport(companyId, filters = {}) {
    const { startDate, endDate, departmentId } = filters;

    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0);

    // Récupérer tous les employés actifs
    const employees = await prisma.employee.findMany({
      where: {
        companyId: parseInt(companyId),
        archived: false,
        ...(departmentId && { departmentId: parseInt(departmentId) })
      },
      include: {
        department: { select: { name: true } },
        attendances: {
          where: {
            timestamp: { gte: start, lte: end }
          },
          orderBy: { timestamp: 'asc' }
        }
      }
    });

    // Calculer les statistiques détaillées
    const report = {
      period: { start: start.toISOString().split('T')[0], end: end.toISOString().split('T')[0] },
      totalEmployees: employees.length,
      summary: {
        totalCheckIns: 0,
        totalCheckOuts: 0,
        totalHoursWorked: 0,
        averageAttendanceRate: 0,
        lateArrivals: 0,
        earlyDepartures: 0,
        absences: 0
      },
      departmentStats: {},
      trends: [],
      employees: []
    };

    // Heure de référence pour les retards (9h00)
    const workStartHour = 9;
    const workEndHour = 17;

    employees.forEach(employee => {
      const empAttendances = employee.attendances;
      const empStats = {
        id: employee.id,
        name: employee.name,
        matricule: employee.matricule,
        department: employee.department?.name || 'Sans département',
        checkIns: 0,
        checkOuts: 0,
        totalHours: 0,
        lateArrivals: 0,
        earlyDepartures: 0,
        absences: 0,
        attendanceRate: 0
      };

      // Grouper par jour
      const dailyAttendance = {};
      empAttendances.forEach(att => {
        const day = att.timestamp.toISOString().split('T')[0];
        if (!dailyAttendance[day]) {
          dailyAttendance[day] = { checkIn: null, checkOut: null };
        }

        if (att.type === 'CHECK_IN') {
          dailyAttendance[day].checkIn = att.timestamp;
          empStats.checkIns++;
          report.summary.totalCheckIns++;

          // Vérifier si retard
          if (att.timestamp.getHours() > workStartHour) {
            empStats.lateArrivals++;
            report.summary.lateArrivals++;
          }
        } else if (att.type === 'CHECK_OUT') {
          dailyAttendance[day].checkOut = att.timestamp;
          empStats.checkOuts++;
          report.summary.totalCheckOuts++;

          if (att.hoursWorked) {
            empStats.totalHours += att.hoursWorked;
            report.summary.totalHoursWorked += att.hoursWorked;
          }

          // Vérifier si départ anticipé
          if (att.timestamp.getHours() < workEndHour) {
            empStats.earlyDepartures++;
            report.summary.earlyDepartures++;
          }
        }
      });

      // Calculer les absences (jours ouvrés sans présence)
      const workingDays = this.getWorkingDaysInPeriod(start, end);
      empStats.absences = workingDays - Object.keys(dailyAttendance).length;
      report.summary.absences += empStats.absences;

      // Taux de présence
      empStats.attendanceRate = workingDays > 0 ? ((workingDays - empStats.absences) / workingDays) * 100 : 0;

      report.employees.push(empStats);

      // Stats par département
      if (!report.departmentStats[empStats.department]) {
        report.departmentStats[empStats.department] = {
          employeeCount: 0,
          totalCheckIns: 0,
          totalCheckOuts: 0,
          totalHours: 0,
          lateArrivals: 0,
          earlyDepartures: 0,
          absences: 0,
          averageAttendanceRate: 0
        };
      }

      const deptStats = report.departmentStats[empStats.department];
      deptStats.employeeCount++;
      deptStats.totalCheckIns += empStats.checkIns;
      deptStats.totalCheckOuts += empStats.checkOuts;
      deptStats.totalHours += empStats.totalHours;
      deptStats.lateArrivals += empStats.lateArrivals;
      deptStats.earlyDepartures += empStats.earlyDepartures;
      deptStats.absences += empStats.absences;
    });

    // Calculer les moyennes par département
    Object.keys(report.departmentStats).forEach(dept => {
      const stats = report.departmentStats[dept];
      const workingDays = this.getWorkingDaysInPeriod(start, end);
      stats.averageAttendanceRate = workingDays > 0 ? ((workingDays - stats.absences / stats.employeeCount) / workingDays) * 100 : 0;
    });

    // Calculer le taux de présence global
    const totalWorkingDays = report.totalEmployees * this.getWorkingDaysInPeriod(start, end);
    report.summary.averageAttendanceRate = totalWorkingDays > 0 ? ((report.summary.totalCheckIns / report.totalEmployees) / this.getWorkingDaysInPeriod(start, end)) * 100 : 0;

    return report;
  }

  getWorkingDaysInPeriod(startDate, endDate) {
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
}

module.exports = new AttendanceService();