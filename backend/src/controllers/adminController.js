sudconst employeeService = require('../services/admin/employeeService');
const attendanceService = require('../services/admin/attendanceService');
const timesheetService = require('../services/admin/timesheetService');
const payrollService = require('../services/admin/payrollService');
const badgeService = require('../services/admin/badgeService');
const holidayService = require('../services/admin/holidayService');
const leaveService = require('../services/admin/leaveService');
const contractTypeService = require('../services/admin/contractTypeService');
const reportService = require('../services/reportService');
const notificationService = require('../services/notificationService');
const emailService = require('../services/emailService');
const paymentService = require('../services/caissier/paymentService');
const prisma = require('../config/prisma');
const Joi = require('joi');
const { generateDefaultPassword } = require('../utils/passwordGenerator');

// Helper function to log superadmin actions when accessing as guest
async function logSuperAdminAction(req, action, entity, details = {}) {
  if (req.user.role === 'SUPERADMIN') {
    try {
      await prisma.log.create({
        data: {
          userId: req.user.id,
          companyId: req.user.companyId, // This will be null for superadmin, but we'll set it to the accessed company
          action: `SUPERADMIN_${action}`,
          entity,
          details: {
            ...details,
            accessedCompanyId: req.params.companyId || req.user.companyId,
            accessedAt: new Date(),
            accessMode: 'GUEST'
          }
        }
      });
    } catch (error) {
      // Don't fail the request if logging fails
    }
  }
}

// Helper functions for advanced stats
function getWorkingDaysInMonth(date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  let workingDays = 0;

  for (let d = new Date(firstDay); d <= lastDay; d.setDate(d.getDate() + 1)) {
    if (d.getDay() !== 0 && d.getDay() !== 6) { // Not Sunday (0) or Saturday (6)
      workingDays++;
    }
  }
  return workingDays;
}

async function getAttendanceStats(companyId, startDate, endDate, totalEmployees, workingDays) {
  // Get total attendance records
  const totalAttendanceRecords = await prisma.attendance.count({
    where: {
      employee: { companyId },
      timestamp: { gte: startDate, lt: endDate },
      type: 'CHECK_IN'
    }
  });

  // Calculate expected attendance (employees * working days)
  const expectedAttendance = totalEmployees * workingDays;

  // Calculate rates
  const attendanceRate = expectedAttendance > 0 ? (totalAttendanceRecords / expectedAttendance) * 100 : 0;
  const absenteeismRate = 100 - attendanceRate;

  return {
    totalAttendanceRecords,
    expectedAttendance,
    workingDays,
    attendanceRate: Math.round(attendanceRate * 100) / 100,
    absenteeismRate: Math.round(absenteeismRate * 100) / 100
  };
}

async function getLeaveStats(companyId, startDate, endDate) {
  const totalLeaveDays = await prisma.leaveRequest.count({
    where: {
      employee: { companyId },
      status: 'APPROVED',
      startDate: { lte: endDate },
      endDate: { gte: startDate }
    }
  });

  const leaveRate = totalLeaveDays > 0 ? (totalLeaveDays / 30) * 100 : 0; // Assuming 30 days month

  return {
    totalLeaveDays,
    leaveRate: Math.round(leaveRate * 100) / 100
  };
}

async function getOvertimeStats(companyId, currentMonth) {
  const timesheets = await prisma.timesheet.findMany({
    where: {
      employee: { companyId },
      month: currentMonth,
      validated: true
    },
    select: { hoursWorked: true }
  });

  const standardHours = 160; // 40 hours/week * 4 weeks
  let totalOvertime = 0;

  timesheets.forEach(ts => {
    if (ts.hoursWorked > standardHours) {
      totalOvertime += ts.hoursWorked - standardHours;
    }
  });

  return {
    totalOvertime: Math.round(totalOvertime * 100) / 100,
    timesheetsCount: timesheets.length
  };
}

async function getDepartmentProductivity(companyId, startDate, endDate) {
  const departmentStats = await prisma.employee.groupBy({
    by: ['departmentId'],
    where: { companyId, archived: false },
    _count: { id: true }
  });

  const departments = await prisma.department.findMany({
    where: { id: { in: departmentStats.map(d => d.departmentId).filter(id => id !== null) } },
    select: { id: true, name: true }
  });

  let totalProductivity = 0;
  let departmentCount = 0;
  let topDepartment = null;
  let maxAttendance = 0;

  for (const dept of departments) {
    const deptEmployees = departmentStats.find(d => d.departmentId === dept.id)?._count?.id || 0;

    const deptAttendance = await prisma.attendance.count({
      where: {
        employee: {
          companyId,
          departmentId: dept.id
        },
        timestamp: { gte: startDate, lt: endDate },
        type: 'CHECK_IN'
      }
    });

    const productivity = deptEmployees > 0 ? (deptAttendance / deptEmployees) * 100 : 0;
    totalProductivity += productivity;
    departmentCount++;

    if (deptAttendance > maxAttendance) {
      maxAttendance = deptAttendance;
      topDepartment = dept.name;
    }
  }

  const averageProductivity = departmentCount > 0 ? totalProductivity / departmentCount : 0;

  return {
    averageProductivity: Math.round(averageProductivity * 100) / 100,
    topDepartment,
    departmentCount
  };
}

const employeeSchema = Joi.object({
  name: Joi.string().required(),
  position: Joi.string().required(),
  salary: Joi.number().positive().required(),
  hourlyRate: Joi.number().positive().optional(),
  matricule: Joi.string().optional(),
  departmentId: Joi.number().integer().optional(),
  contractType: Joi.string().optional(),
  startDate: Joi.date().optional(),
  endDate: Joi.date().optional(),
  email: Joi.string().email().required(),
  phone: Joi.string().optional(),
  address: Joi.string().optional(),
});

const fileUploadSchema = Joi.object({
  file: Joi.any().required()
});

const attendanceSchema = Joi.object({
  employeeId: Joi.number().integer().required(),
  type: Joi.string().valid('CHECK_IN', 'CHECK_OUT').required(),
  timestamp: Joi.date().optional(),
});

const timesheetSchema = Joi.object({
  employeeId: Joi.number().integer().required(),
  month: Joi.string().pattern(/^\d{4}-\d{2}$/).required(),
  hoursWorked: Joi.number().min(0).max(400).required(),
});

const payrunSchema = Joi.object({
  month: Joi.string().pattern(/^\d{4}-\d{2}$/).required(),
});

const paymentSchema = Joi.object({
  payslipId: Joi.number().integer().required(),
  amount: Joi.number().positive().optional(),
  method: Joi.string().valid('VIREMENT', 'CASH', 'CHEQUE').optional(),
  notes: Joi.string().optional(),
});

const caissierSchema = Joi.object({
  name: Joi.string().required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).optional(),
}).unknown(true);

const holidaySchema = Joi.object({
  date: Joi.date().required(),
  name: Joi.string().required(),
  isRecurring: Joi.boolean().optional(),
});

const leaveRequestSchema = Joi.object({
  employeeId: Joi.number().integer().required(),
  startDate: Joi.date().required(),
  endDate: Joi.date().required(),
  type: Joi.string().valid('ANNUAL', 'SICK', 'MATERNITY', 'PATERNITY', 'OTHER').optional(),
  reason: Joi.string().optional(),
});

class AdminController {
  // Employees
  async createEmployee(req, res) {
    try {
      const employeeData = { ...req.body };

      // Generate matricule if not provided
      if (!employeeData.matricule) {
        // Use the service method for consistent matricule generation
        employeeData.matricule = await employeeService.generateMatricule(req.user.companyId);
      }

      const { error } = employeeSchema.validate(employeeData);
      if (error) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: error.details[0].message,
        });
      }

      // Validate contractType if provided
      if (employeeData.contractType) {
        const contractTypeExists = await prisma.contractTypeDefinition.findFirst({
          where: {
            companyId: req.user.companyId,
            name: employeeData.contractType.toLowerCase()
          }
        });

        if (!contractTypeExists) {
          return res.status(400).json({
            errorCode: 'VALIDATION_ERROR',
            message: `Le type de contrat "${employeeData.contractType}" n'existe pas pour cette entreprise.`,
          });
        }
      }

      const employee = await employeeService.createEmployee(req.user.companyId, employeeData);
      // Note: Badge will be generated manually via the badge generation endpoint
      // when needed, not automatically during employee creation

      res.status(201).json({
        success: true,
        data: employee,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'CREATE_EMPLOYEE_FAILED',
        message: error.message,
      });
    }
  }

  async getEmployees(req, res) {
    try {
      const { page = 1, limit = 10, ...filters } = req.query;
      const companyId = req.user.role === 'SUPERADMIN' ? null : req.user.companyId;
      const result = await employeeService.getEmployees(companyId, {
        ...filters,
        page: parseInt(page),
        limit: parseInt(limit)
      });

      // Log superadmin access
      await logSuperAdminAction(req, 'VIEW', 'EMPLOYEES', {
        filters,
        page: parseInt(page),
        limit: parseInt(limit),
        totalResults: result.total
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_EMPLOYEES_FAILED',
        message: error.message,
      });
    }
  }

  async getEmployeeById(req, res) {
    try {
      const { id } = req.params;
      const employee = await employeeService.getEmployeeById(req.user.companyId, id);

      res.json({
        success: true,
        data: employee,
      });
    } catch (error) {
      const status = error.message === 'Employee not found' ? 404 : 500;
      res.status(status).json({
        errorCode: 'GET_EMPLOYEE_FAILED',
        message: error.message,
      });
    }
  }

  async updateEmployee(req, res) {
    try {
      const { id } = req.params;
      const employee = await employeeService.updateEmployee(req.user.companyId, id, req.body);

      res.json({
        success: true,
        data: employee,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'UPDATE_EMPLOYEE_FAILED',
        message: error.message,
      });
    }
  }

  async updateEmployeeStatus(req, res) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!status) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'Status is required',
        });
      }

      const result = await employeeService.updateEmployeeStatus(req.user.companyId, id, status);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'UPDATE_STATUS_FAILED',
        message: error.message,
      });
    }
  }

  async archiveEmployee(req, res) {
    try {
      const { id } = req.params;
      const result = await employeeService.archiveEmployee(req.user.companyId, id);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'ARCHIVE_EMPLOYEE_FAILED',
        message: error.message,
      });
    }
  }

  async checkEmailUniqueness(req, res) {
    try {
      const { email } = req.query;

      if (!email) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'Email is required',
        });
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'Format d\'email invalide',
        });
      }

      // Normalize email (lowercase)
      const normalizedEmail = email.toLowerCase().trim();

      // Check if email exists in users table globally
      const existingUser = await prisma.user.findUnique({
        where: { email: normalizedEmail }
      });

      if (existingUser) {
        return res.json({
          success: true,
          data: {
            isUnique: false,
            message: 'Un utilisateur avec cet email existe déjà dans le système',
            existingUser: {
              role: existingUser.role,
              companyId: existingUser.companyId
            }
          }
        });
      }

      // Check if email exists in employees table for this company
      const existingEmployee = await prisma.employee.findFirst({
        where: {
          email: normalizedEmail,
          companyId: req.user.companyId,
          archived: false
        }
      });

      if (existingEmployee) {
        return res.json({
          success: true,
          data: {
            isUnique: false,
            message: 'Un employé avec cet email existe déjà dans votre entreprise',
            existingEmployee: {
              id: existingEmployee.id,
              name: existingEmployee.name,
              matricule: existingEmployee.matricule
            }
          }
        });
      }

      res.json({
        success: true,
        data: { isUnique: true }
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'CHECK_EMAIL_FAILED',
        message: error.message,
      });
    }
  }

  // Attendances
  async scanAttendance(req, res) {
    try {
      const { employeeId, type, hoursWorked } = req.body;

      // Validate basic fields
      if (!employeeId || !type) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'employeeId and type are required',
        });
      }

      if (!['CHECK_IN', 'CHECK_OUT'].includes(type)) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'Invalid attendance type',
        });
      }

      // Get employee with contract type
      const employee = await prisma.employee.findUnique({
        where: { id: parseInt(employeeId) },
        select: {
          id: true,
          contractType: true,
          companyId: true,
          archived: true
        }
      });

      if (!employee) {
        return res.status(404).json({
          errorCode: 'EMPLOYEE_NOT_FOUND',
          message: 'Employé non trouvé',
        });
      }

      if (employee.archived) {
        return res.status(400).json({
          errorCode: 'EMPLOYEE_ARCHIVED',
          message: 'Impossible d\'enregistrer la présence d\'un employé archivé',
        });
      }

      // Check if employee belongs to user's company (unless SUPERADMIN)
      if (req.user.role !== 'SUPERADMIN' && employee.companyId !== req.user.companyId) {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Accès refusé - employé d\'une autre entreprise',
        });
      }

      // Validate contract type logic
      if (employee.contractType === 'HONORAIRE') {
        // For HONORAIRE contracts, hoursWorked is required for CHECK_OUT
        if (type === 'CHECK_OUT' && (!hoursWorked || hoursWorked <= 0)) {
          return res.status(400).json({
            errorCode: 'VALIDATION_ERROR',
            message: 'Le nombre d\'heures travaillées est requis pour les contrats honoraires',
          });
        }
      } else if (employee.contractType === 'FIXE') {
        // For FIXE contracts, hoursWorked should not be provided
        if (hoursWorked !== undefined) {
          return res.status(400).json({
            errorCode: 'VALIDATION_ERROR',
            message: 'Les heures travaillées ne doivent pas être spécifiées pour les contrats fixes',
          });
        }
      }

      const attendanceData = {
        employeeId: parseInt(employeeId),
        type,
        hoursWorked: employee.contractType === 'HONORAIRE' && type === 'CHECK_OUT' ? parseFloat(hoursWorked) : null
      };

      const attendance = await attendanceService.scanAttendance(req.user.companyId, attendanceData);

      res.status(201).json({
        success: true,
        data: attendance,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'SCAN_ATTENDANCE_FAILED',
        message: error.message,
      });
    }
  }

  async getAttendances(req, res) {
    try {
      const { page = 1, limit = 10, ...filters } = req.query;
      const result = await attendanceService.getAttendances(req.user.companyId, {
        ...filters,
        page: parseInt(page),
        limit: parseInt(limit)
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_ATTENDANCES_FAILED',
        message: error.message,
      });
    }
  }

  async bulkAttendanceScan(req, res) {
    try {
      const { employeeIds, type, timestamp, hoursWorked } = req.body;

      // Validation
      if (!employeeIds || !Array.isArray(employeeIds) || employeeIds.length === 0) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'employeeIds doit être un tableau non vide',
        });
      }

      if (!['CHECK_IN', 'CHECK_OUT'].includes(type)) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'Type invalide. Doit être CHECK_IN ou CHECK_OUT',
        });
      }

      const result = await attendanceService.bulkAttendanceScan(req.user.companyId, {
        employeeIds,
        type,
        timestamp,
        hoursWorked
      });

      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'BULK_ATTENDANCE_SCAN_FAILED',
        message: error.message,
      });
    }
  }

  async getDetailedAttendanceReport(req, res) {
    try {
      const filters = req.query;
      const report = await attendanceService.getDetailedAttendanceReport(req.user.companyId, filters);

      res.json({
        success: true,
        data: report,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_DETAILED_ATTENDANCE_REPORT_FAILED',
        message: error.message,
      });
    }
  }

  // Timesheets
  async createTimesheet(req, res) {
    try {
      const { error } = timesheetSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: error.details[0].message,
        });
      }

      const timesheet = await timesheetService.createTimesheet(req.user.companyId, req.body);

      res.status(201).json({
        success: true,
        data: timesheet,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'CREATE_TIMESHEET_FAILED',
        message: error.message,
      });
    }
  }

  async getTimesheets(req, res) {
    try {
      const { page = 1, limit = 10, ...filters } = req.query;
      const result = await timesheetService.getTimesheets(req.user.companyId, {
        ...filters,
        page: parseInt(page),
        limit: parseInt(limit)
      });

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

  async validateTimesheet(req, res) {
    try {
      const { id } = req.params;
      const timesheet = await timesheetService.validateTimesheet(req.user.companyId, id);

      res.json({
        success: true,
        data: timesheet,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'VALIDATE_TIMESHEET_FAILED',
        message: error.message,
      });
    }
  }

  // Payroll
  async generatePayrun(req, res) {
    try {
      const { error } = payrunSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: error.details[0].message,
        });
      }

      const result = await payrollService.generatePayrun(req.user.companyId, req.body);
      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      // Return more detailed error information
      res.status(400).json({
        errorCode: 'GENERATE_PAYRUN_FAILED',
        message: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
      });
    }
  }

  async getPayslips(req, res) {
    try {
      const filters = req.query;
      const result = await payrollService.getPayslips(req.user.companyId, filters);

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

  async getPayslipById(req, res) {
    try {
      const { id } = req.params;
      const payslip = await payrollService.getPayslipById(req.user.companyId, id);

      res.json({
        success: true,
        data: payslip,
      });
    } catch (error) {
      const status = error.message === 'Payslip not found' ? 404 : 500;
      res.status(status).json({
        errorCode: 'GET_PAYSLIP_FAILED',
        message: error.message,
      });
    }
  }

  async generatePayslipPDF(req, res) {
    try {
      const { id } = req.params;
      const companyId = req.user.companyId;

      const payslip = await prisma.payslip.findFirst({
        where: {
          id: parseInt(id),
          employee: {
            companyId
          }
        },
        include: {
          employee: {
            select: {
              name: true,
              matricule: true,
              position: true,
              salary: true
            }
          },
          payrun: {
            select: {
              month: true
            }
          },
          payments: true
        }
      });

      if (!payslip) {
        return res.status(404).json({
          errorCode: 'PAYSLIP_NOT_FOUND',
          message: 'Bulletin de paie non trouvé'
        });
      }

      // Generate PDF using pdfService
      const pdfService = require('../services/pdfService');
      const pdfBuffer = await pdfService.generatePayslipPDF(id);

      // Set headers for PDF download
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=payslip-${payslip.employee.matricule}-${payslip.payrun.month}.pdf`);

      res.send(pdfBuffer);
    } catch (error) {
      res.status(500).json({
        errorCode: 'PDF_GENERATION_FAILED',
        message: error.message,
      });
    }
  }

  // Reports
  async getPayrollSummary(req, res) {
    try {
      const filters = req.query;
      const summary = await reportService.getPayrollSummary(req.user.companyId, filters);

      res.json({
        success: true,
        data: summary,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_PAYROLL_SUMMARY_FAILED',
        message: error.message,
      });
    }
  }

  async getEmployeeDistribution(req, res) {
    try {
      const distribution = await reportService.getEmployeeDistribution(req.user.companyId);

      res.json({
        success: true,
        data: distribution,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_EMPLOYEE_DISTRIBUTION_FAILED',
        message: error.message,
      });
    }
  }

  async getAttendanceSummary(req, res) {
    try {
      const filters = req.query;
      const summary = await reportService.getAttendanceSummary(req.user.companyId, filters);

      res.json({
        success: true,
        data: summary,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_ATTENDANCE_SUMMARY_FAILED',
        message: error.message,
      });
    }
  }

  // Calculer les heures totales des freelances
  async getFreelanceHoursSummary(req, res) {
    try {
      const { month, year, employeeId } = req.query;
      const companyId = req.user.companyId;

      // Définir la période (mois actuel par défaut)
      const targetMonth = month ? parseInt(month) : new Date().getMonth() + 1;
      const targetYear = year ? parseInt(year) : new Date().getFullYear();

      const startDate = new Date(targetYear, targetMonth - 1, 1);
      const endDate = new Date(targetYear, targetMonth, 1);

      // Récupérer tous les employés freelances de la compagnie
      const whereCondition = {
        companyId,
        contractType: 'HONORAIRE',
        archived: false,
        ...(employeeId && { id: parseInt(employeeId) })
      };

      const freelancers = await prisma.employee.findMany({
        where: whereCondition,
        select: {
          id: true,
          name: true,
          matricule: true,
          hourlyRate: true,
          attendances: {
            where: {
              timestamp: {
                gte: startDate,
                lt: endDate
              },
              type: 'CHECK_OUT',
              hoursWorked: {
                not: null
              }
            },
            select: {
              hoursWorked: true,
              timestamp: true
            },
            orderBy: {
              timestamp: 'asc'
            }
          }
        }
      });

      // Calculer les heures totales pour chaque freelance
      const summary = freelancers.map(freelancer => {
        const totalHours = freelancer.attendances.reduce((sum, attendance) => {
          return sum + (attendance.hoursWorked || 0);
        }, 0);

        const totalAmount = freelancer.hourlyRate ? totalHours * freelancer.hourlyRate : 0;

        return {
          employeeId: freelancer.id,
          name: freelancer.name,
          matricule: freelancer.matricule,
          hourlyRate: freelancer.hourlyRate,
          totalHours: Math.round(totalHours * 100) / 100,
          totalAmount: Math.round(totalAmount * 100) / 100,
          attendanceCount: freelancer.attendances.length,
          period: `${targetYear}-${targetMonth.toString().padStart(2, '0')}`
        };
      });

      // Totaux globaux
      const globalTotals = summary.reduce((totals, freelancer) => {
        return {
          totalHours: totals.totalHours + freelancer.totalHours,
          totalAmount: totals.totalAmount + freelancer.totalAmount,
          freelancerCount: totals.freelancerCount + 1
        };
      }, { totalHours: 0, totalAmount: 0, freelancerCount: 0 });

      res.json({
        success: true,
        data: {
          summary,
          globalTotals: {
            ...globalTotals,
            totalHours: Math.round(globalTotals.totalHours * 100) / 100,
            totalAmount: Math.round(globalTotals.totalAmount * 100) / 100
          },
          period: `${targetYear}-${targetMonth.toString().padStart(2, '0')}`
        }
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_FREELANCE_HOURS_SUMMARY_FAILED',
        message: error.message,
      });
    }
  }

  async exportReport(req, res) {
    try {
      const { type } = req.params;
      const filters = req.query;
      const result = await reportService.exportReport(req.user.companyId, type, filters);

      res.setHeader('Content-Type', result.type);
      res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
      res.json(result.data);
    } catch (error) {
      res.status(400).json({
        errorCode: 'EXPORT_REPORT_FAILED',
        message: error.message,
      });
    }
  }

  // RH étendue - Départements
  async createDepartment(req, res) {
    try {
      const { name } = req.body;
      if (!name) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'Department name is required',
        });
      }

      const department = await prisma.department.create({
        data: {
          name,
          companyId: req.user.companyId,
        },
      });

      res.status(201).json({
        success: true,
        data: department,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'CREATE_DEPARTMENT_FAILED',
        message: error.message,
      });
    }
  }

  async getDepartments(req, res) {
    try {
      const { page = 1, limit = 10 } = req.query;
      const offset = (parseInt(page) - 1) * parseInt(limit);

      // SuperAdmin can see all departments, Admin only their company's
      const whereCondition = req.user.role === 'SUPERADMIN'
        ? {}
        : { companyId: req.user.companyId };

      const [departments, total] = await Promise.all([
        prisma.department.findMany({
          where: whereCondition,
          include: {
            _count: {
              select: { employees: true },
            },
          },
          skip: offset,
          take: parseInt(limit),
          orderBy: { createdAt: 'desc' },
        }),
        prisma.department.count({
          where: whereCondition,
        }),
      ]);

      const totalPages = Math.ceil(total / parseInt(limit));

      res.json({
        success: true,
        data: {
          departments,
          total,
          totalPages,
          currentPage: parseInt(page),
          limit: parseInt(limit),
        },
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_DEPARTMENTS_FAILED',
        message: error.message,
      });
    }
  }

  async updateDepartment(req, res) {
    try {
      const { id } = req.params;
      const { name } = req.body;

      if (!name) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'Department name is required',
        });
      }

      // Check if department exists and belongs to user's company
      const existingDepartment = await prisma.department.findUnique({
        where: { id: parseInt(id) },
        select: { companyId: true }
      });

      if (!existingDepartment) {
        return res.status(404).json({
          errorCode: 'DEPARTMENT_NOT_FOUND',
          message: 'Department not found',
        });
      }

      if (req.user.role !== 'SUPERADMIN' && existingDepartment.companyId !== req.user.companyId) {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Access denied',
        });
      }

      const department = await prisma.department.update({
        where: { id: parseInt(id) },
        data: { name },
      });

      res.json({
        success: true,
        data: department,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'UPDATE_DEPARTMENT_FAILED',
        message: error.message,
      });
    }
  }

  async deleteDepartment(req, res) {
    try {
      const { id } = req.params;

      // Check if department exists and belongs to user's company
      const existingDepartment = await prisma.department.findUnique({
        where: { id: parseInt(id) },
        select: {
          companyId: true,
          _count: {
            select: { employees: true },
          },
        }
      });

      if (!existingDepartment) {
        return res.status(404).json({
          errorCode: 'DEPARTMENT_NOT_FOUND',
          message: 'Department not found',
        });
      }

      if (req.user.role !== 'SUPERADMIN' && existingDepartment.companyId !== req.user.companyId) {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Access denied',
        });
      }

      // Check if department has employees
      if (existingDepartment._count.employees > 0) {
        return res.status(400).json({
          errorCode: 'DEPARTMENT_HAS_EMPLOYEES',
          message: 'Cannot delete department with employees. Please reassign or remove employees first.',
        });
      }

      await prisma.department.delete({
        where: { id: parseInt(id) },
      });

      res.json({
        success: true,
        message: 'Department deleted successfully',
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'DELETE_DEPARTMENT_FAILED',
        message: error.message,
      });
    }
  }

  // RH étendue - Contrats
  async createContract(req, res) {
    try {
      const { employeeId, type, startDate, endDate, salary } = req.body;

      const contract = await prisma.contract.create({
        data: {
          employeeId: parseInt(employeeId),
          type,
          startDate: new Date(startDate),
          endDate: endDate ? new Date(endDate) : null,
          salary: parseFloat(salary),
        },
      });

      res.status(201).json({
        success: true,
        data: contract,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'CREATE_CONTRACT_FAILED',
        message: error.message,
      });
    }
  }

  async getContracts(req, res) {
    try {
      const { page = 1, limit = 10 } = req.query;
      const offset = (parseInt(page) - 1) * parseInt(limit);

      // SuperAdmin can see all contracts, Admin only their company's
      const whereCondition = req.user.role === 'SUPERADMIN'
        ? {}
        : {
            employee: {
              companyId: req.user.companyId,
              archived: false,
            },
          };

      const [contracts, total] = await Promise.all([
        prisma.contract.findMany({
          where: whereCondition,
          include: {
            employee: {
              select: {
                id: true,
                name: true,
                matricule: true,
                position: true,
                email: true,
                phone: true,
                address: true
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip: offset,
          take: parseInt(limit),
        }),
        prisma.contract.count({
          where: whereCondition,
        }),
      ]);

      const totalPages = Math.ceil(total / parseInt(limit));

      res.json({
        success: true,
        data: {
          contracts,
          total,
          totalPages,
          currentPage: parseInt(page),
          limit: parseInt(limit),
        },
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_CONTRACTS_FAILED',
        message: error.message,
      });
    }
  }

  async updateContract(req, res) {
    try {
      const { id } = req.params;
      const { type, startDate, endDate, salary } = req.body;

      const contract = await prisma.contract.update({
        where: { id: parseInt(id) },
        data: {
          type,
          startDate: startDate ? new Date(startDate) : undefined,
          endDate: endDate ? new Date(endDate) : null,
          salary: salary ? parseFloat(salary) : undefined,
        },
      });

      res.json({
        success: true,
        data: contract,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'UPDATE_CONTRACT_FAILED',
        message: error.message,
      });
    }
  }

  // Congés & absences
  async getLeaveRequests(req, res) {
    try {
      const { page = 1, limit = 10 } = req.query;
      const offset = (parseInt(page) - 1) * parseInt(limit);

      // SuperAdmin can see all leave requests, Admin only their company's
      const whereCondition = req.user.role === 'SUPERADMIN'
        ? {}
        : {
            employee: {
              companyId: req.user.companyId,
              archived: false,
            },
          };

      const [leaveRequests, total] = await Promise.all([
        prisma.leaveRequest.findMany({
          where: whereCondition,
          include: {
            employee: {
              select: { id: true, name: true, position: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip: offset,
          take: parseInt(limit),
        }),
        prisma.leaveRequest.count({
          where: whereCondition,
        }),
      ]);

      const totalPages = Math.ceil(total / parseInt(limit));

      res.json({
        success: true,
        data: {
          leaveRequests,
          total,
          totalPages,
          currentPage: parseInt(page),
          limit: parseInt(limit),
        },
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_LEAVE_REQUESTS_FAILED',
        message: error.message,
      });
    }
  }

  async approveLeaveRequest(req, res) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!['APPROVED', 'REJECTED'].includes(status)) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'Invalid status',
        });
      }

      const leaveRequest = await prisma.leaveRequest.update({
        where: { id: parseInt(id) },
        data: { status },
        include: {
          employee: {
            select: { id: true, name: true },
          },
        },
      });

      res.json({
        success: true,
        data: leaveRequest,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'APPROVE_LEAVE_REQUEST_FAILED',
        message: error.message,
      });
    }
  }

  // Notifications
  async sendNotification(req, res) {
    try {
      const { userId, type, content } = req.body;

      if (!userId || !type || !content) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'userId, type, and content are required',
        });
      }

      const notification = await notificationService.sendNotification(userId, { type, content });

      res.status(201).json({
        success: true,
        data: notification,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'SEND_NOTIFICATION_FAILED',
        message: error.message,
      });
    }
  }

  async getNotifications(req, res) {
    try {
      const filters = req.query;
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

  // Company logs
  async getCompanyLogs(req, res) {
    try {
      const filters = { ...req.query, companyId: req.user.companyId };
      const result = await require('../services/superAdminService').getLogs(filters);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_LOGS_FAILED',
        message: error.message,
      });
    }
  }

  // Get my company information
  async getMyCompany(req, res) {
    try {
      const company = await prisma.company.findUnique({
        where: { id: req.user.companyId },
        select: {
          id: true,
          name: true,
          currency: true,
          logo: true,
          primaryColor: true,
          secondaryColor: true,
          settings: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (!company) {
        return res.status(404).json({
          errorCode: 'COMPANY_NOT_FOUND',
          message: 'Entreprise non trouvée',
        });
      }

      // Log superadmin access
      await logSuperAdminAction(req, 'VIEW', 'COMPANY', {
        companyName: company.name,
        viewedFields: ['name', 'currency', 'logo', 'colors', 'settings']
      });

      res.json({
        success: true,
        data: company,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_COMPANY_FAILED',
        message: error.message,
      });
    }
  }

  // Update my company information
  async updateMyCompany(req, res) {
    try {
      const { name, currency, primaryColor, secondaryColor, logo, settings } = req.body;

      // Build update data
      const updateData = {};
      if (name !== undefined) updateData.name = name;
      if (currency !== undefined) updateData.currency = currency;
      if (primaryColor !== undefined) updateData.primaryColor = primaryColor;
      if (secondaryColor !== undefined) updateData.secondaryColor = secondaryColor;
      if (logo !== undefined) updateData.logo = logo;
      if (settings !== undefined) updateData.settings = settings;

      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'Aucune donnée à mettre à jour'
        });
      }

      const updatedCompany = await prisma.company.update({
        where: { id: req.user.companyId },
        data: updateData,
        select: {
          id: true,
          name: true,
          currency: true,
          logo: true,
          primaryColor: true,
          secondaryColor: true,
          settings: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (!updatedCompany) {
        return res.status(404).json({
          errorCode: 'COMPANY_NOT_FOUND',
          message: 'Entreprise non trouvée',
        });
      }

      res.json({
        success: true,
        data: updatedCompany,
        message: 'Entreprise mise à jour avec succès'
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'UPDATE_COMPANY_FAILED',
        message: error.message,
      });
    }
  }

  // Company stats for dashboard
  async getCompanyStats(req, res) {
    try {
      const companyId = req.user.companyId;
      // Get employee count
      const employeeCount = await prisma.employee.count({
        where: { companyId, archived: false }
      });
      // Get attendance count for current month
      const currentMonth = new Date().toISOString().slice(0, 7);
      const startOfMonth = new Date(currentMonth + '-01');
      const endOfMonth = new Date(startOfMonth.getFullYear(), startOfMonth.getMonth() + 1, 1);

      const attendanceCount = await prisma.attendance.count({
        where: {
          employee: { companyId },
          timestamp: {
            gte: startOfMonth,
            lt: endOfMonth
          }
        }
      });
      // Get total payroll for current month
      const payrun = await prisma.payrun.findFirst({
        where: {
          companyId,
          month: currentMonth
        },
        select: { totalAmount: true }
      });
      // Get reports count (payslips generated)
      const payslipsCount = await prisma.payslip.count({
        where: {
          payrun: { companyId }
        }
      });
      const stats = {
        totalEmployees: employeeCount,
        totalAttendance: attendanceCount,
        totalPayroll: payrun?.totalAmount || 0,
        totalReports: payslipsCount,
      };

      // Log superadmin access
      await logSuperAdminAction(req, 'VIEW', 'COMPANY_STATS', {
        statsViewed: Object.keys(stats),
        timeRange: 'current_month'
      });

      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_COMPANY_STATS_FAILED',
        message: error.message,
      });
    }
  }

  // Get dashboard charts data
  async getDashboardCharts(req, res) {
    try {
      const companyId = req.user.companyId;

      // Get attendance data for the last 7 days
      const attendanceData = [];
      for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dayName = date.toLocaleDateString('fr-FR', { weekday: 'short' });

        const presentCount = await prisma.attendance.count({
          where: {
            employee: { companyId },
            timestamp: {
              gte: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
              lt: new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
            },
            type: 'CHECK_IN'
          }
        });

        attendanceData.push({
          day: dayName,
          present: presentCount,
        });
      }

      // Get employee distribution by department
      const departmentStats = await prisma.employee.groupBy({
        by: ['departmentId'],
        _count: { id: true },
        where: { companyId, archived: false },
      });

      // Get department names separately
      const departmentIds = departmentStats
        .filter(stat => stat.departmentId !== null)
        .map(stat => stat.departmentId);

      const departments = await prisma.department.findMany({
        where: { id: { in: departmentIds } },
        select: { id: true, name: true }
      });

      const departmentMap = departments.reduce((acc, dept) => {
        acc[dept.id] = dept.name;
        return acc;
      }, {});

      const employeeDistribution = departmentStats
        .filter(stat => stat.departmentId !== null)
        .map(stat => ({
          department: departmentMap[stat.departmentId] || 'Sans département',
          count: stat._count.id
        }));

      // Get payroll data for the last 6 months
      const payrollData = [];
      for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const month = date.toISOString().slice(0, 7);

        const payrun = await prisma.payrun.findFirst({
          where: { companyId, month },
          select: { totalAmount: true }
        });

        payrollData.push({
          month: date.toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }),
          amount: payrun?.totalAmount || 0
        });
      }

      res.json({
        success: true,
        data: {
          attendanceData,
          employeeDistribution,
          payrollData
        },
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_DASHBOARD_CHARTS_FAILED',
        message: error.message,
      });
    }
  }

  // Employee Badges
  async generateEmployeeBadge(req, res) {
    try {

      const { employeeId } = req.params;

      // Verify employee belongs to user's company
      const employee = await prisma.employee.findUnique({
        where: { id: parseInt(employeeId) },
        select: { companyId: true, archived: true, name: true }
      });


      if (!employee) {
        return res.status(404).json({
          errorCode: 'EMPLOYEE_NOT_FOUND',
          message: 'Employé non trouvé',
        });
      }

      if (employee.archived) {
        return res.status(400).json({
          errorCode: 'EMPLOYEE_ARCHIVED',
          message: 'Impossible de générer un badge pour un employé archivé',
        });
      }

      // Check if employee belongs to user's company (unless SUPERADMIN)
      if (req.user.role !== 'SUPERADMIN' && employee.companyId !== req.user.companyId) {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Accès refusé - employé d\'une autre entreprise',
        });
      }

      const badge = await badgeService.generateEmployeeBadge(employeeId);

      // Send badge email to employee (async, don't wait)
      try {
        // Get employee details with email
        const employeeWithEmail = await prisma.employee.findUnique({
          where: { id: parseInt(employeeId) },
          select: {
            id: true,
            name: true,
            matricule: true,
            position: true,
            email: true,
            company: {
              select: {
                name: true,
                primaryColor: true,
                secondaryColor: true
              }
            }
          }
        });

        if (employeeWithEmail?.email) {
          // Send email asynchronously
          emailService.sendBadgeEmail(employeeWithEmail, badge, employeeWithEmail.company)
        } else {
        }
      } catch (emailError) {
        // Don't fail the request if email fails
      }

      res.json({
        success: true,
        data: badge,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'GENERATE_BADGE_FAILED',
        message: error.message,
      });
    }
  }

  async getEmployeeBadge(req, res) {
    try {
      const { employeeId } = req.params;

      // Get employee with badge info
      const employee = await prisma.employee.findUnique({
        where: { id: parseInt(employeeId) },
        select: {
          id: true,
          matricule: true,
          name: true,
          position: true,
          archived: true,
          companyId: true,
          department: {
            select: { name: true }
          },
          company: {
            select: {
              name: true,
              logo: true,
              primaryColor: true,
              secondaryColor: true
            }
          }
        }
      });

      if (!employee) {
        return res.status(404).json({
          errorCode: 'EMPLOYEE_NOT_FOUND',
          message: 'Employé non trouvé',
        });
      }

      if (employee.archived) {
        return res.status(400).json({
          errorCode: 'EMPLOYEE_ARCHIVED',
          message: 'Badge non disponible pour un employé archivé',
        });
      }

      // Check if employee belongs to user's company (unless SUPERADMIN)
      if (req.user.role !== 'SUPERADMIN' && employee.companyId !== req.user.companyId) {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Accès refusé - employé d\'une autre entreprise',
        });
      }

      // Generate QR code for badge
      const qrData = badgeService.generateQRData(employee);
      const qrCode = await badgeService.generateQRCode(qrData);

      res.json({
        success: true,
        data: {
          employee,
          qrData,
          qrCode,
          generatedAt: new Date()
        },
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_BADGE_FAILED',
        message: error.message,
      });
    }
  }

  async getEmployeeBadgeDetails(req, res) {
    try {
      const { employeeId } = req.params;

      // Get employee with badge info
      const employee = await prisma.employee.findUnique({
        where: { id: parseInt(employeeId) },
        select: {
          id: true,
          matricule: true,
          name: true,
          position: true,
          email: true,
          archived: true,
          companyId: true,
          department: {
            select: { name: true }
          },
          company: {
            select: {
              name: true,
              logo: true,
              primaryColor: true,
              secondaryColor: true
            }
          }
        }
      });

      if (!employee) {
        return res.status(404).json({
          errorCode: 'EMPLOYEE_NOT_FOUND',
          message: 'Employé non trouvé',
        });
      }

      if (employee.archived) {
        return res.status(400).json({
          errorCode: 'EMPLOYEE_ARCHIVED',
          message: 'Badge non disponible pour un employé archivé',
        });
      }

      // Check if employee belongs to user's company (unless SUPERADMIN)
      if (req.user.role !== 'SUPERADMIN' && employee.companyId !== req.user.companyId) {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Accès refusé - employé d\'une autre entreprise',
        });
      }

      // Generate QR code for badge
      const qrData = badgeService.generateQRData(employee);
      const qrCode = await badgeService.generateQRCode(qrData);

      // Get badge URL - check which file exists
      let badgeUrl = null;
      const fs = require('fs');
      const path = require('path');

      // First try new format (with employee ID)
      const badgePathId = path.join(process.cwd(), 'uploads/badges', `badge_${employee.id}.pdf`);
      if (fs.existsSync(badgePathId)) {
        badgeUrl = `/uploads/badges/badge_${employee.id}.pdf`;
      } else {
        // Try old format (with matricule)
        const badgePathMatricule = path.join(process.cwd(), 'uploads/badges', `badge_${employee.matricule}.pdf`);
        if (fs.existsSync(badgePathMatricule)) {
          badgeUrl = `/uploads/badges/badge_${employee.matricule}.pdf`;
        }
      }

      res.json({
        success: true,
        data: {
          employee,
          qrData,
          qrCode,
          badgeUrl,
          generatedAt: new Date()
        },
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_BADGE_DETAILS_FAILED',
        message: error.message,
      });
    }
  }

  async getEmployeeBadgePDF(req, res) {
    try {
      const { employeeId } = req.params;

      // Get employee
      const employee = await prisma.employee.findUnique({
        where: { id: parseInt(employeeId) },
        select: {
          id: true,
          matricule: true,
          name: true,
          archived: true,
          companyId: true
        }
      });


      if (!employee) {
        return res.status(404).json({
          errorCode: 'EMPLOYEE_NOT_FOUND',
          message: 'Employé non trouvé',
        });
      }

      if (employee.archived) {
        return res.status(400).json({
          errorCode: 'EMPLOYEE_ARCHIVED',
          message: 'Badge non disponible pour un employé archivé',
        });
      }

      // Check if employee belongs to user's company (unless SUPERADMIN)
      if (req.user.role !== 'SUPERADMIN' && employee.companyId !== req.user.companyId) {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Accès refusé - employé d\'une autre entreprise',
        });
      }

      // Check if badge file exists - try both naming conventions
      const fs = require('fs');
      const path = require('path');
      let badgePath = null;

      // First try new format (with employee ID)
      const badgePathId = path.join(process.cwd(), 'uploads/badges', `badge_${employee.id}.pdf`);

      if (fs.existsSync(badgePathId)) {
        badgePath = badgePathId;
      } else {
        // Try old format (with matricule)
        const badgePathMatricule = path.join(process.cwd(), 'uploads/badges', `badge_${employee.matricule}.pdf`);

        if (fs.existsSync(badgePathMatricule)) {
          badgePath = badgePathMatricule;
        }
      }

      if (!badgePath) {
        return res.status(404).json({
          errorCode: 'BADGE_NOT_FOUND',
          message: 'Badge PDF non trouvé',
        });
      }


      // Send the PDF file
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="badge_${employee.matricule}.pdf"`);

      const fileStream = fs.createReadStream(badgePath);
      fileStream.pipe(res);

    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_BADGE_PDF_FAILED',
        message: error.message,
      });
    }
  }

  // Attendance Scanning
  async scanAttendanceQR(req, res) {
    try {
      const { qrData, type = 'CHECK_IN', hoursWorked } = req.body;

      if (!qrData) {
        return res.status(400).json({
          success: false,
          errorCode: 'VALIDATION_ERROR',
          message: 'QR code data is required',
          sound: 'error'
        });
      }

      if (!['CHECK_IN', 'CHECK_OUT'].includes(type)) {
        return res.status(400).json({
          success: false,
          errorCode: 'VALIDATION_ERROR',
          message: 'Invalid attendance type',
          sound: 'error'
        });
      }

      const result = await badgeService.processAttendanceScan(qrData, req.user.companyId, type, hoursWorked);

      if (result.success) {
        res.json({
          success: true,
          data: result,
        });
      } else {
        res.status(400).json({
          success: false,
          errorCode: 'SCAN_ATTENDANCE_FAILED',
          message: result.message,
          sound: result.sound
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        errorCode: 'SCAN_ATTENDANCE_FAILED',
        message: error.message,
        sound: 'error'
      });
    }
  }

  async validateBadgeQR(req, res) {
    try {
      const { qrData } = req.body;

      if (!qrData) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'QR code data is required',
        });
      }

      const validation = badgeService.validateQRData(qrData);

      res.json({
        success: true,
        data: validation,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'VALIDATE_QR_FAILED',
        message: error.message,
      });
    }
  }

  // Get payruns for admin
  async getPayruns(req, res) {
    try {
      const filters = req.query;
      const result = await payrollService.getPayruns(req.user.companyId, filters);
      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_PAYRUNS_FAILED',
        message: error.message,
      });
    }
  }

  // Update user profile
  async updateProfile(req, res) {
    try {
      const { name, email, allowSuperAdminAccess } = req.body;

      // Handle profile image upload
      let profileImageUrl = null;
      if (req.file) {
        profileImageUrl = `${req.protocol}://${req.get('host')}/uploads/profiles/${req.file.filename}`;
      }

      // Update user fields
      const userUpdateData = {};
      if (email) userUpdateData.email = email;
      if (profileImageUrl !== null) userUpdateData.profileImage = profileImageUrl;
      if (allowSuperAdminAccess !== undefined) userUpdateData.allowSuperAdminAccess = allowSuperAdminAccess === 'true' || allowSuperAdminAccess === true;

      let updatedUser = null;
      if (Object.keys(userUpdateData).length > 0) {
        updatedUser = await prisma.user.update({
          where: { id: req.user.id },
          data: userUpdateData,
          select: {
            id: true,
            email: true,
            profileImage: true,
            allowSuperAdminAccess: true,
            role: true,
            companyId: true
          }
        });
      }

      // Update employee name if provided
      let updatedEmployee = null;
      if (name) {
        updatedEmployee = await prisma.employee.updateMany({
          where: {
            userId: req.user.id,
            companyId: req.user.companyId
          },
          data: { name }
        });
      }

      // Get complete profile data
      const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: {
          id: true,
          email: true,
          profileImage: true,
          allowSuperAdminAccess: true,
          role: true,
          companyId: true,
          employee: {
            select: {
              name: true
            }
          }
        }
      });

      res.json({
        success: true,
        data: {
          ...user,
          name: user.employee?.name || user.email?.split('@')[0] || 'Admin'
        },
        message: 'Profil mis à jour avec succès'
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'UPDATE_PROFILE_FAILED',
        message: error.message,
      });
    }
  }

  // Change user password
  async changePassword(req, res) {
    try {
      const { currentPassword, newPassword } = req.body;

      // Get current user with password
      const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: { password: true }
      });

      if (!user) {
        return res.status(404).json({
          errorCode: 'USER_NOT_FOUND',
          message: 'Utilisateur non trouvé'
        });
      }

      // Verify current password
      const bcrypt = require('bcryptjs');
      const isValidPassword = await bcrypt.compare(currentPassword, user.password);

      if (!isValidPassword) {
        return res.status(400).json({
          errorCode: 'INVALID_CURRENT_PASSWORD',
          message: 'Mot de passe actuel incorrect'
        });
      }

      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, 10);

      // Update password
      await prisma.user.update({
        where: { id: req.user.id },
        data: { password: hashedPassword }
      });

      res.json({
        success: true,
        message: 'Mot de passe changé avec succès'
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'CHANGE_PASSWORD_FAILED',
        message: error.message,
      });
    }
  }

  // Check if superadmin can access company
  async checkCompanyAccess(req, res) {
    try {
      const { companyId } = req.params;

      // Only superadmin can check access
      if (req.user.role !== 'SUPERADMIN') {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Accès non autorisé'
        });
      }

      // Check if any admin user of the company has allowSuperAdminAccess
      const adminWithAccess = await prisma.user.findFirst({
        where: {
          companyId: parseInt(companyId),
          role: 'ADMIN',
          allowSuperAdminAccess: true
        },
        select: {
          id: true,
          employee: {
            select: {
              name: true
            }
          }
        }
      });

      // If superadmin has access, send notification to admin
      if (adminWithAccess) {
        try {
          const company = await prisma.company.findUnique({
            where: { id: parseInt(companyId) },
            select: { name: true }
          });

          await notificationService.createNotification({
            userId: adminWithAccess.id,
            type: 'SUPERADMIN_ACCESS',
            content: `Le SuperAdmin a accédé à votre entreprise "${company?.name || 'Entreprise'}" en tant qu'invité`,
            details: {
              companyId: parseInt(companyId),
              companyName: company?.name,
              accessedAt: new Date(),
              accessedBy: 'SuperAdmin'
            }
          });

        } catch (notificationError) {
          // Ne pas échouer la vérification d'accès si la notification échoue
        }
      }

      res.json({
        success: true,
        data: {
          canAccess: !!adminWithAccess
        }
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'CHECK_ACCESS_FAILED',
        message: error.message,
      });
    }
  }

  // Get superadmin access logs for admin
  async getSuperAdminAccessLogs(req, res) {
    try {
      const companyId = req.user.companyId;

      // Only allow admin to see superadmin access logs for their company
      if (req.user.role !== 'ADMIN') {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Accès non autorisé'
        });
      }

      const logs = await prisma.log.findMany({
        where: {
          companyId: companyId,
          action: {
            startsWith: 'SUPERADMIN_'
          }
        },
        include: {
          user: {
            select: {
              email: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 50 // Limit to last 50 actions
      });

      res.json({
        success: true,
        data: logs
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_ACCESS_LOGS_FAILED',
        message: error.message,
      });
    }
  }

  // Get advanced dashboard metrics
  async getAdvancedStats(req, res) {
    try {
      const companyId = req.user.companyId;
      const currentDate = new Date();
      const currentMonth = currentDate.toISOString().slice(0, 7);
      const startOfMonth = new Date(currentMonth + '-01');
      const endOfMonth = new Date(startOfMonth.getFullYear(), startOfMonth.getMonth() + 1, 1);

      // Get total employees
      const totalEmployees = await prisma.employee.count({
        where: { companyId, archived: false }
      });

      // Get working days in current month (excluding weekends)
      const workingDays = getWorkingDaysInMonth(currentDate);

      // Get attendance stats
      const attendanceStats = await getAttendanceStats(companyId, startOfMonth, endOfMonth, totalEmployees, workingDays);

      // Get leave stats
      const leaveStats = await getLeaveStats(companyId, startOfMonth, endOfMonth);

      // Get overtime stats
      const overtimeStats = await getOvertimeStats(companyId, currentMonth);

      // Get department productivity
      const departmentStats = await getDepartmentProductivity(companyId, startOfMonth, endOfMonth);

      // Calculate KPIs
      const kpis = {
        attendanceRate: attendanceStats.attendanceRate,
        absenteeismRate: attendanceStats.absenteeismRate,
        leaveRate: leaveStats.leaveRate,
        overtimeHours: overtimeStats.totalOvertime,
        averageProductivity: departmentStats.averageProductivity,
        topDepartment: departmentStats.topDepartment
      };

      res.json({
        success: true,
        data: {
          kpis,
          details: {
            attendanceStats,
            leaveStats,
            overtimeStats,
            departmentStats
          }
        },
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_ADVANCED_STATS_FAILED',
        message: error.message,
      });
    }
  }

  // Caissier management
  async createCaissier(req, res) {
    try {
      const { error } = caissierSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: error.details[0].message,
        });
      }

      const { name, email, password } = req.body; // Allow admin to set password
      const companyId = req.user.companyId;

      // Check if email already exists
      const existingUser = await prisma.user.findUnique({
        where: { email }
      });

      if (existingUser) {
        return res.status(400).json({
          errorCode: 'EMAIL_EXISTS',
          message: 'Un utilisateur avec cet email existe déjà',
        });
      }

      // Create user with CAISSIER role
      const bcrypt = require('bcryptjs');
      let finalPassword = password;

      if (!password) {
        // Generate secure random password if not provided
        finalPassword = generateDefaultPassword();
      }

      const hashedPassword = await bcrypt.hash(finalPassword, 10);

      const user = await prisma.user.create({
        data: {
          email,
          password: hashedPassword,
          role: 'CAISSIER',
          companyId,
          status: 'ACTIVE'
        }
      });

      // Create employee record for the caissier
      await prisma.employee.create({
        data: {
          name,
          position: 'Caissier',
          salary: 0, // To be set later
          matricule: `CAI-${user.id.toString().padStart(3, '0')}`,
          email,
          companyId,
          userId: user.id,
          contractType: 'FIXE'
        }
      });

      // Send welcome email
      try {
        await emailService.sendWelcomeEmail(user, finalPassword, 'CAISSIER');
      } catch (emailError) {
      }

      res.status(201).json({
        success: true,
        data: {
          id: user.id,
          email: user.email,
          role: user.role,
          name,
          generatedPassword: password ? null : finalPassword // Return generated password if auto-generated
        },
        message: password
          ? 'Caissier créé avec succès.'
          : `Caissier créé avec succès. Mot de passe généré: ${finalPassword}. Notez-le et communiquez-le au caissier.`
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'CREATE_CAISSIER_FAILED',
        message: error.message,
      });
    }
  }

  async getCaissiers(req, res) {
    try {
      const { page = 1, limit = 10, search = '' } = req.query;
      const companyId = req.user.companyId;
      const offset = (parseInt(page) - 1) * parseInt(limit);

      const whereCondition = {
        role: 'CAISSIER',
        companyId,
        ...(search && {
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { employee: { name: { contains: search, mode: 'insensitive' } } }
          ]
        })
      };

      const [caissiers, total] = await Promise.all([
        prisma.user.findMany({
          where: whereCondition,
          include: {
            employee: {
              select: {
                id: true,
                name: true,
                matricule: true,
                archived: true
              }
            }
          },
          skip: offset,
          take: parseInt(limit),
          orderBy: { createdAt: 'desc' }
        }),
        prisma.user.count({
          where: whereCondition
        })
      ]);

      const totalPages = Math.ceil(total / parseInt(limit));

      res.json({
        success: true,
        data: {
          caissiers,
          total,
          totalPages,
          currentPage: parseInt(page),
          limit: parseInt(limit)
        }
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_CAISSIERS_FAILED',
        message: error.message,
      });
    }
  }

  async updateCaissier(req, res) {
    try {
      const { id } = req.params;
      const { name, email } = req.body;

      // Check if caissier belongs to user's company
      const caissier = await prisma.user.findUnique({
        where: { id: parseInt(id) },
        select: { companyId: true, employee: { select: { id: true } } }
      });

      if (!caissier || caissier.companyId !== req.user.companyId) {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Accès refusé'
        });
      }

      // Update user email if provided
      if (email) {
        await prisma.user.update({
          where: { id: parseInt(id) },
          data: { email }
        });
      }

      // Update employee name if provided
      if (name && caissier.employee?.id) {
        await prisma.employee.update({
          where: { id: caissier.employee.id },
          data: { name }
        });
      }

      res.json({
        success: true,
        message: 'Caissier mis à jour avec succès'
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'UPDATE_CAISSIER_FAILED',
        message: error.message,
      });
    }
  }

  async archiveCaissier(req, res) {
    try {
      const { id } = req.params;

      // Check if caissier belongs to user's company
      const caissier = await prisma.user.findUnique({
        where: { id: parseInt(id) },
        select: { companyId: true, role: true, employee: { select: { id: true } } }
      });

      if (!caissier || caissier.companyId !== req.user.companyId || caissier.role !== 'CAISSIER') {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Accès refusé'
        });
      }

      // Archive the employee record
      if (caissier.employee?.id) {
        await prisma.employee.update({
          where: { id: caissier.employee.id },
          data: { archived: true }
        });
      }

      // Deactivate the user
      await prisma.user.update({
        where: { id: parseInt(id) },
        data: { status: 'INACTIVE' }
      });

      res.json({
        success: true,
        message: 'Caissier archivé avec succès'
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'ARCHIVE_CAISSIER_FAILED',
        message: error.message,
      });
    }
  }

  // Payroll methods for Admin
  async generatePayrun(req, res) {
    try {
      const { month } = req.body;
      const companyId = req.user.companyId;

      // Calculate date range for the month
      const [year, monthNum] = month.split('-').map(Number);
      const startDate = new Date(year, monthNum - 1, 1);
      const endDate = new Date(year, monthNum, 1);

      // Check if payrun already exists for this month
      const existingPayrun = await prisma.payrun.findFirst({
        where: {
          companyId,
          month
        }
      });

      if (existingPayrun) {
        return res.status(400).json({
          errorCode: 'PAYRUN_EXISTS',
          message: 'Un payrun existe déjà pour ce mois'
        });
      }

      // Get all active employees for the company
      const employees = await prisma.employee.findMany({
        where: {
          companyId,
          archived: false
        },
        include: {
          timesheets: {
            where: {
              month,
              validated: true
            }
          }
        }
      });

      if (employees.length === 0) {
        return res.status(400).json({
          errorCode: 'NO_EMPLOYEES',
          message: 'Aucun employé actif trouvé pour cette entreprise'
        });
      }

      let totalAmount = 0;
      const payslips = [];

      // Create payslips for each employee
      for (const employee of employees) {
        let salary = employee.salary;

        if (employee.contractType === 'HONORAIRE') {
          // Pour les freelances, calculer basé sur les heures travaillées et le taux horaire
          const attendances = await prisma.attendance.findMany({
            where: {
              employeeId: employee.id,
              timestamp: {
                gte: startDate,
                lt: endDate
              },
              type: 'CHECK_OUT',
              hoursWorked: {
                not: null
              }
            },
            select: { hoursWorked: true }
          });

          const totalHours = attendances.reduce((sum, att) => sum + (att.hoursWorked || 0), 0);
          salary = totalHours * (employee.hourlyRate || 0);
        } else {
          // Pour les employés fixes, logique existante
          // If timesheets exist for this month, calculate based on hours worked
          if (employee.timesheets.length > 0) {
            const timesheet = employee.timesheets[0];
            const standardHours = 160; // 40 hours/week * 4 weeks
            if (timesheet.hoursWorked < standardHours) {
              // Prorated salary based on hours worked
              salary = (employee.salary / standardHours) * timesheet.hoursWorked;
            }
            // If more hours, could add overtime calculation here
          } else {
            // No timesheet, use base salary with 20% deduction (as mentioned in frontend)
            salary = employee.salary * 0.8;
          }
        }

        // Calculate net salary (simplified - could add taxes, deductions, etc.)
        const netSalary = salary;

        payslips.push({
          employeeId: employee.id,
          netSalary
        });

        totalAmount += netSalary;
      }

      // Create payrun
      const payrun = await prisma.payrun.create({
        data: {
          companyId,
          month,
          totalAmount,
          payslips: {
            create: payslips
          }
        },
        include: {
          payslips: {
            include: {
              employee: {
                select: {
                  name: true,
                  matricule: true
                }
              }
            }
          },
          _count: {
            select: {
              payslips: true
            }
          }
        }
      });

      res.status(201).json({
        success: true,
        data: payrun,
        message: `Payrun créé avec succès pour ${payrun._count.payslips} employé(s)`
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'PAYRUN_GENERATION_FAILED',
        message: error.message,
      });
    }
  }

  async getPayruns(req, res) {
    try {
      const companyId = req.user.companyId;

      const payruns = await prisma.payrun.findMany({
        where: { companyId },
        include: {
          _count: {
            select: {
              payslips: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      });

      res.json({
        success: true,
        data: {
          payruns,
          total: payruns.length,
          totalPages: 1,
          currentPage: 1,
          limit: payruns.length
        }
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_PAYRUNS_FAILED',
        message: error.message,
      });
    }
  }

  async getPayslips(req, res) {
    try {
      const companyId = req.user.companyId;

      // Build where condition based on user role
      const whereCondition = req.user.role === 'SUPERADMIN'
        ? {} // SuperAdmin can see all payslips
        : {
            employee: {
              companyId
            }
          };

      const payslips = await prisma.payslip.findMany({
        where: whereCondition,
        include: {
          employee: {
            select: {
              name: true,
              matricule: true
            }
          },
          payrun: {
            select: {
              month: true
            }
          },
          payments: true
        },
        orderBy: { createdAt: 'desc' }
      });

      res.json({
        success: true,
        data: {
          payslips,
          total: payslips.length,
          totalPages: 1,
          currentPage: 1,
          limit: payslips.length
        }
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_PAYSLIPS_FAILED',
        message: error.message,
      });
    }
  }

  async getPayslipById(req, res) {
    try {
      const { id } = req.params;
      const companyId = req.user.companyId;

      const payslip = await prisma.payslip.findFirst({
        where: {
          id: parseInt(id),
          employee: {
            companyId
          }
        },
        include: {
          employee: {
            select: {
              name: true,
              matricule: true,
              position: true
            }
          },
          payrun: {
            select: {
              month: true,
              totalAmount: true
            }
          },
          payments: true
        }
      });

      if (!payslip) {
        return res.status(404).json({
          errorCode: 'PAYSLIP_NOT_FOUND',
          message: 'Bulletin de paie non trouvé'
        });
      }

      res.json({
        success: true,
        data: payslip
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_PAYSLIP_FAILED',
        message: error.message,
      });
    }
  }

  async generatePayslipPDF(req, res) {
    try {
      const { id } = req.params;
      const companyId = req.user.companyId;

      const payslip = await prisma.payslip.findFirst({
        where: {
          id: parseInt(id),
          employee: {
            companyId
          }
        },
        include: {
          employee: {
            select: {
              name: true,
              matricule: true,
              position: true,
              salary: true
            }
          },
          payrun: {
            select: {
              month: true
            }
          },
          payments: true
        }
      });

      if (!payslip) {
        return res.status(404).json({
          errorCode: 'PAYSLIP_NOT_FOUND',
          message: 'Bulletin de paie non trouvé'
        });
      }

      // Generate PDF using pdfService
      const pdfService = require('../services/pdfService');
      const pdfResult = await pdfService.generatePayslipPDF(payslip.id);

      // Read the generated PDF file
      const fs = require('fs');
      const pdfBuffer = fs.readFileSync(pdfResult.filepath);

      // Set headers for PDF download
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=payslip-${payslip.employee.matricule}-${payslip.payrun.month}.pdf`);

      res.send(pdfBuffer);
    } catch (error) {
      res.status(500).json({
        errorCode: 'PDF_GENERATION_FAILED',
        message: error.message,
      });
    }
  }

  // Holiday methods
  async createHoliday(req, res) {
    try {
      const { error } = holidaySchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: error.details[0].message,
        });
      }

      const holiday = await holidayService.createHoliday(req.user.companyId, req.body);

      res.status(201).json({
        success: true,
        data: holiday,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'CREATE_HOLIDAY_FAILED',
        message: error.message,
      });
    }
  }

  async getHolidays(req, res) {
    try {
      const { page = 1, limit = 10, ...filters } = req.query;
      const result = await holidayService.getHolidays(req.user.companyId, {
        ...filters,
        page: parseInt(page),
        limit: parseInt(limit)
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_HOLIDAYS_FAILED',
        message: error.message,
      });
    }
  }

  async updateHoliday(req, res) {
    try {
      const { id } = req.params;
      const holiday = await holidayService.updateHoliday(req.user.companyId, id, req.body);

      res.json({
        success: true,
        data: holiday,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'UPDATE_HOLIDAY_FAILED',
        message: error.message,
      });
    }
  }

  async deleteHoliday(req, res) {
    try {
      const { id } = req.params;
      const result = await holidayService.deleteHoliday(req.user.companyId, id);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'DELETE_HOLIDAY_FAILED',
        message: error.message,
      });
    }
  }

  // Enhanced Leave methods
  async createLeaveRequest(req, res) {
    try {
      const { error } = leaveRequestSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: error.details[0].message,
        });
      }

      const leaveRequest = await leaveService.createLeaveRequest(req.body.employeeId, req.body);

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

  async approveLeaveRequest(req, res) {
    try {
      const { id } = req.params;
      const leaveRequest = await leaveService.approveLeaveRequest(req.user.companyId, id, req.user.id);

      // Envoyer une notification à l'employé
      try {
        const notificationService = require('../services/notificationService');

        // Récupérer les détails de l'employé
        const employee = await prisma.employee.findUnique({
          where: { id: leaveRequest.employeeId },
          select: {
            id: true,
            name: true,
            user: {
              select: { id: true }
            }
          }
        });

        if (employee?.user?.id) {
          await notificationService.createNotification({
            userId: employee.user.id,
            type: 'LEAVE_APPROVED',
            content: `Votre demande de congé du ${new Date(leaveRequest.startDate).toLocaleDateString('fr-FR')} au ${new Date(leaveRequest.endDate).toLocaleDateString('fr-FR')} a été approuvée`,
            details: {
              leaveRequestId: leaveRequest.id,
              startDate: leaveRequest.startDate,
              endDate: leaveRequest.endDate,
              approvedBy: req.user.employee?.name || 'Admin'
            }
          });

        }
      } catch (notificationError) {
        // Ne pas échouer la demande si les notifications échouent
      }

      res.json({
        success: true,
        data: leaveRequest,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'APPROVE_LEAVE_REQUEST_FAILED',
        message: error.message,
      });
    }
  }

  async rejectLeaveRequest(req, res) {
    try {
      const { id } = req.params;
      const leaveRequest = await leaveService.rejectLeaveRequest(req.user.companyId, id, req.user.id);

      // Envoyer une notification à l'employé
      try {
        const notificationService = require('../services/notificationService');

        // Récupérer les détails de l'employé
        const employee = await prisma.employee.findUnique({
          where: { id: leaveRequest.employeeId },
          select: {
            id: true,
            name: true,
            user: {
              select: { id: true }
            }
          }
        });

        if (employee?.user?.id) {
          await notificationService.createNotification({
            userId: employee.user.id,
            type: 'LEAVE_REJECTED',
            content: `Votre demande de congé du ${new Date(leaveRequest.startDate).toLocaleDateString('fr-FR')} au ${new Date(leaveRequest.endDate).toLocaleDateString('fr-FR')} a été refusée`,
            details: {
              leaveRequestId: leaveRequest.id,
              startDate: leaveRequest.startDate,
              endDate: leaveRequest.endDate,
              rejectedBy: req.user.employee?.name || 'Admin'
            }
          });

        }
      } catch (notificationError) {
        // Ne pas échouer la demande si les notifications échouent
      }

      res.json({
        success: true,
        data: leaveRequest,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'REJECT_LEAVE_REQUEST_FAILED',
        message: error.message,
      });
    }
  }

  async getLeaveBalances(req, res) {
    try {
      const filters = req.query;
      const balances = await leaveService.getLeaveBalances(req.user.companyId, filters);

      res.json({
        success: true,
        data: balances,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_LEAVE_BALANCES_FAILED',
        message: error.message,
      });
    }
  }

  // Payment methods for Admin
  async createPayment(req, res) {
    try {
      const { error } = paymentSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: error.details[0].message,
        });
      }

      const paymentService = require('../services/caissier/paymentService');
      const payment = await paymentService.makePayment(req.user.companyId, req.body.payslipId, req.body, req.user.id);

      res.status(201).json({
        success: true,
        data: payment,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'CREATE_PAYMENT_FAILED',
        message: error.message,
      });
    }
  }

  async getPayments(req, res) {
    try {
      const filters = req.query;
      const paymentService = require('../services/caissier/paymentService');
      const result = await paymentService.getPayments(req.user.companyId, filters);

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

  async cancelPayment(req, res) {
    try {
      const { id } = req.params;
      const paymentService = require('../services/caissier/paymentService');
      const result = await paymentService.cancelPayment(req.user.companyId, id, req.user.id);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'CANCEL_PAYMENT_FAILED',
        message: error.message,
      });
    }
  }

  async generatePaymentReceipt(req, res) {
    try {
      const { id } = req.params;
      const paymentService = require('../services/caissier/paymentService');
      const receipt = await paymentService.generatePaymentReceipt(req.user.companyId, id);

      res.json({
        success: true,
        data: receipt,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'GENERATE_RECEIPT_FAILED',
        message: error.message,
      });
    }
  }

  async getPaymentStats(req, res) {
    try {
      const filters = req.query;
      const paymentService = require('../services/caissier/paymentService');
      const stats = await paymentService.getPaymentStats(req.user.companyId, filters);

      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_PAYMENT_STATS_FAILED',
        message: error.message,
      });
    }
  }

  // Manual Attendance methods
  async createManualAttendance(req, res) {
    try {
      const { employeeId, date, status, hoursWorked, missionStatus, amount, notes } = req.body;

      // Validation
      if (!employeeId || !date || !status) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'employeeId, date et status sont requis'
        });
      }

      // Vérifier que l'employé appartient à la compagnie
      const employee = await prisma.employee.findUnique({
        where: { id: parseInt(employeeId) },
        select: { companyId: true, contractType: true }
      });

      if (!employee || (req.user.role !== 'SUPERADMIN' && employee.companyId !== req.user.companyId)) {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Accès refusé'
        });
      }

      // Validation selon le type d'employé
      if (employee.contractType === 'HONORAIRE' && status === 'PARTIAL' && !hoursWorked) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'Les heures travaillées sont requises pour les honoraires'
        });
      }

      const manualAttendance = await prisma.manualAttendance.create({
        data: {
          employeeId: parseInt(employeeId),
          date: new Date(date),
          status,
          hoursWorked: hoursWorked ? parseFloat(hoursWorked) : null,
          missionStatus,
          amount: amount ? parseFloat(amount) : null,
          recordedBy: req.user.id,
          notes
        },
        include: {
          employee: {
            select: { name: true, matricule: true, contractType: true }
          },
          recorder: {
            select: { email: true }
          }
        }
      });

      res.status(201).json({
        success: true,
        data: manualAttendance
      });
    } catch (error) {
      if (error.code === 'P2002') {
        return res.status(400).json({
          errorCode: 'DUPLICATE_ATTENDANCE',
          message: 'Un pointage existe déjà pour cet employé à cette date'
        });
      }
      res.status(500).json({
        errorCode: 'CREATE_MANUAL_ATTENDANCE_FAILED',
        message: error.message
      });
    }
  }

  async getManualAttendances(req, res) {
    try {
      const { page = 1, limit = 10, employeeId, startDate, endDate, status } = req.query;
      const companyId = req.user.role === 'SUPERADMIN' ? null : req.user.companyId;

      const whereCondition = {
        ...(companyId && {
          employee: { companyId }
        }),
        ...(employeeId && { employeeId: parseInt(employeeId) }),
        ...(startDate && endDate && {
          date: {
            gte: new Date(startDate),
            lte: new Date(endDate)
          }
        }),
        ...(status && { status })
      };

      const [manualAttendances, total] = await Promise.all([
        prisma.manualAttendance.findMany({
          where: whereCondition,
          include: {
            employee: {
              select: {
                name: true,
                matricule: true,
                contractType: true,
                salary: true,
                hourlyRate: true
              }
            },
            recorder: {
              select: { email: true }
            },
            validator: {
              select: { email: true }
            }
          },
          orderBy: { date: 'desc' },
          skip: (parseInt(page) - 1) * parseInt(limit),
          take: parseInt(limit)
        }),
        prisma.manualAttendance.count({
          where: whereCondition
        })
      ]);

      res.json({
        success: true,
        data: {
          manualAttendances,
          total,
          totalPages: Math.ceil(total / parseInt(limit)),
          currentPage: parseInt(page),
          limit: parseInt(limit)
        }
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_MANUAL_ATTENDANCES_FAILED',
        message: error.message
      });
    }
  }

  async updateManualAttendance(req, res) {
    try {
      const { id } = req.params;
      const { status, hoursWorked, missionStatus, amount, notes, validate } = req.body;

      // Récupérer le pointage existant
      const existingAttendance = await prisma.manualAttendance.findUnique({
        where: { id: parseInt(id) },
        include: { employee: { select: { companyId: true } } }
      });

      if (!existingAttendance) {
        return res.status(404).json({
          errorCode: 'NOT_FOUND',
          message: 'Pointage manuel non trouvé'
        });
      }

      // Vérifier les permissions
      if (req.user.role !== 'SUPERADMIN' && existingAttendance.employee.companyId !== req.user.companyId) {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Accès refusé'
        });
      }

      const updateData = {
        ...(status && { status }),
        ...(hoursWorked !== undefined && { hoursWorked: parseFloat(hoursWorked) }),
        ...(missionStatus && { missionStatus }),
        ...(amount !== undefined && { amount: parseFloat(amount) }),
        ...(notes !== undefined && { notes }),
        ...(validate && {
          validatedBy: req.user.id,
          validatedAt: new Date()
        })
      };

      const updatedAttendance = await prisma.manualAttendance.update({
        where: { id: parseInt(id) },
        data: updateData,
        include: {
          employee: {
            select: { name: true, matricule: true, contractType: true }
          },
          recorder: {
            select: { email: true }
          },
          validator: {
            select: { email: true }
          }
        }
      });

      res.json({
        success: true,
        data: updatedAttendance
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'UPDATE_MANUAL_ATTENDANCE_FAILED',
        message: error.message
      });
    }
  }

  async deleteManualAttendance(req, res) {
    try {
      const { id } = req.params;

      // Vérifier que le pointage existe et appartient à la compagnie
      const attendance = await prisma.manualAttendance.findUnique({
        where: { id: parseInt(id) },
        include: { employee: { select: { companyId: true } } }
      });

      if (!attendance) {
        return res.status(404).json({
          errorCode: 'NOT_FOUND',
          message: 'Pointage manuel non trouvé'
        });
      }

      if (req.user.role !== 'SUPERADMIN' && attendance.employee.companyId !== req.user.companyId) {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Accès refusé'
        });
      }

      await prisma.manualAttendance.delete({
        where: { id: parseInt(id) }
      });

      res.json({
        success: true,
        message: 'Pointage manuel supprimé avec succès'
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'DELETE_MANUAL_ATTENDANCE_FAILED',
        message: error.message
      });
    }
  }

  async getManualAttendanceSummary(req, res) {
    try {
      const { employeeId, startDate, endDate } = req.query;
      const companyId = req.user.role === 'SUPERADMIN' ? null : req.user.companyId;

      if (!employeeId || !startDate || !endDate) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'employeeId, startDate et endDate sont requis'
        });
      }

      // Récupérer l'employé
      const employee = await prisma.employee.findUnique({
        where: { id: parseInt(employeeId) },
        select: {
          id: true,
          name: true,
          contractType: true,
          salary: true,
          hourlyRate: true,
          companyId: true
        }
      });

      if (!employee || (req.user.role !== 'SUPERADMIN' && employee.companyId !== req.user.companyId)) {
        return res.status(403).json({
          errorCode: 'FORBIDDEN',
          message: 'Accès refusé'
        });
      }

      // Récupérer les pointages manuels
      const manualAttendances = await prisma.manualAttendance.findMany({
        where: {
          employeeId: parseInt(employeeId),
          date: {
            gte: new Date(startDate),
            lte: new Date(endDate)
          }
        },
        orderBy: { date: 'asc' }
      });

      // Calculer selon le type d'employé
      let summary = {
        employee: {
          id: employee.id,
          name: employee.name,
          contractType: employee.contractType
        },
        period: {
          startDate,
          endDate
        },
        attendances: manualAttendances,
        calculations: {}
      };

      if (employee.contractType === 'FIXE') {
        // Journalier : compter les jours présents
        const presentDays = manualAttendances.filter(att => att.status === 'PRESENT').length;
        const totalDays = manualAttendances.length;
        const dailySalary = employee.salary || 0;

        summary.calculations = {
          presentDays,
          totalDays,
          dailySalary,
          totalAmount: presentDays * dailySalary,
          attendanceRate: totalDays > 0 ? (presentDays / totalDays) * 100 : 0
        };
      } else if (employee.contractType === 'HONORAIRE') {
        // Honoraire : sommer les heures travaillées
        const totalHours = manualAttendances.reduce((sum, att) => sum + (att.hoursWorked || 0), 0);
        const hourlyRate = employee.hourlyRate || 0;

        summary.calculations = {
          totalHours,
          hourlyRate,
          totalAmount: totalHours * hourlyRate,
          attendanceCount: manualAttendances.length
        };
      } else {
        // Prestataire : sommer les montants validés
        const validatedMissions = manualAttendances.filter(att =>
          att.missionStatus === 'VALIDE_PAIEMENT'
        );
        const totalAmount = validatedMissions.reduce((sum, att) => sum + (att.amount || 0), 0);

        summary.calculations = {
          validatedMissions: validatedMissions.length,
          totalMissions: manualAttendances.length,
          totalAmount
        };
      }

      res.json({
        success: true,
        data: summary
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_MANUAL_ATTENDANCE_SUMMARY_FAILED',
        message: error.message
      });
    }
  }

  // Notification methods
  async markNotificationAsRead(req, res) {
    try {
      const { id } = req.params;
      const notificationService = require('../services/notificationService');

      await notificationService.markAsRead(id, req.user.id);

      res.json({
        success: true,
        message: 'Notification marquée comme lue',
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'MARK_NOTIFICATION_READ_FAILED',
        message: error.message,
      });
    }
  }

  async markAllNotificationsAsRead(req, res) {
    try {
      const notificationService = require('../services/notificationService');

      await notificationService.markAllAsRead(req.user.id);

      res.json({
        success: true,
        message: 'Toutes les notifications marquées comme lues',
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'MARK_ALL_NOTIFICATIONS_READ_FAILED',
        message: error.message,
      });
    }
  }

  // Contract PDF generation
  async generateContractPDF(req, res) {
    try {
      const { id } = req.params;
      const companyId = req.user.companyId;

      const contract = await prisma.contract.findFirst({
        where: {
          id: parseInt(id),
          employee: {
            companyId
          }
        },
        include: {
          employee: {
            select: {
              name: true,
              matricule: true,
              position: true,
              email: true,
              phone: true,
              address: true
            }
          }
        }
      });

      if (!contract) {
        return res.status(404).json({
          errorCode: 'CONTRACT_NOT_FOUND',
          message: 'Contrat non trouvé'
        });
      }

      // Generate PDF using pdfService
      const pdfService = require('../services/pdfService');
      const pdfResult = await pdfService.generateContractPDF(contract.id);

      // Read the generated PDF file
      const fs = require('fs');
      const pdfBuffer = fs.readFileSync(pdfResult.filepath);

      // Set headers for PDF download
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=contrat-${contract.employee.matricule}.pdf`);

      res.send(pdfBuffer);
    } catch (error) {
      res.status(500).json({
        errorCode: 'PDF_GENERATION_FAILED',
        message: error.message,
      });
    }
  }

  // Contract Type Definitions
  async createContractTypeDefinition(req, res) {
    try {
      const contractTypeSchema = Joi.object({
        name: Joi.string().required(),
        description: Joi.string().optional()
      });

      const { error } = contractTypeSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: error.details[0].message,
        });
      }

      const contractType = await contractTypeService.createContractType(req.user.companyId, req.body);

      res.status(201).json({
        success: true,
        data: contractType,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'CREATE_CONTRACT_TYPE_FAILED',
        message: error.message,
      });
    }
  }

  async getContractTypeDefinitions(req, res) {
    try {
      const contractTypes = await contractTypeService.getContractTypes(req.user.companyId);

      res.json({
        success: true,
        data: contractTypes,
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'GET_CONTRACT_TYPES_FAILED',
        message: error.message,
      });
    }
  }

  async updateContractTypeDefinition(req, res) {
    try {
      const { id } = req.params;
      const contractTypeSchema = Joi.object({
        name: Joi.string().required(),
        description: Joi.string().optional()
      });

      const { error } = contractTypeSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: error.details[0].message,
        });
      }

      const contractType = await contractTypeService.updateContractType(req.user.companyId, parseInt(id), req.body);

      res.json({
        success: true,
        data: contractType,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'UPDATE_CONTRACT_TYPE_FAILED',
        message: error.message,
      });
    }
  }

  async deleteContractTypeDefinition(req, res) {
    try {
      const { id } = req.params;
      const result = await contractTypeService.deleteContractType(req.user.companyId, parseInt(id));

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(400).json({
        errorCode: 'DELETE_CONTRACT_TYPE_FAILED',
        message: error.message,
      });
    }
  }

  // File upload method
  async uploadFile(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'Aucun fichier uploadé',
        });
      }

      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
      if (!allowedTypes.includes(req.file.mimetype)) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'Type de fichier non autorisé. Seules les images sont acceptées.',
        });
      }

      // Validate file size (5MB max)
      const maxSize = 5 * 1024 * 1024; // 5MB
      if (req.file.size > maxSize) {
        return res.status(400).json({
          errorCode: 'VALIDATION_ERROR',
          message: 'Le fichier est trop volumineux. Taille maximale: 5MB.',
        });
      }

      // Generate file URL
      const fileUrl = `/uploads/profiles/${req.file.filename}`;

      res.json({
        success: true,
        data: {
          filename: req.file.originalname,
          url: fileUrl,
          size: req.file.size,
          mimetype: req.file.mimetype,
        },
      });
    } catch (error) {
      res.status(500).json({
        errorCode: 'UPLOAD_FAILED',
        message: error.message,
      });
    }
  }
}

module.exports = new AdminController();