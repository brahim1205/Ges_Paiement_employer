const express = require('express');
const adminController = require('../controllers/adminController');
const { authenticate, authorize } = require('../middlewares/auth');
const multer = require('multer');
const path = require('path');

// Configuration multer pour l'upload de photos de profil
const profileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/profiles/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'profile-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const profileUpload = multer({
  storage: profileStorage,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB max
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Seules les images sont autorisées'), false);
    }
  }
});

const router = express.Router();

// Toutes les routes nécessitent authentification
router.use(authenticate);


// Routes Employés
router.post('/employees', authorize(['ADMIN', 'SUPERADMIN']), (req, res, next) => {
  next();
}, adminController.createEmployee);
router.get('/employees', authorize(['ADMIN', 'SUPERADMIN']), adminController.getEmployees);
router.get('/employees/check-email', authorize(['ADMIN', 'SUPERADMIN']), adminController.checkEmailUniqueness);
router.get('/employees/:id', authorize(['ADMIN', 'SUPERADMIN']), adminController.getEmployeeById);
router.put('/employees/:id', authorize(['ADMIN', 'SUPERADMIN']), adminController.updateEmployee);
router.patch('/employees/:id/status', authorize(['ADMIN', 'SUPERADMIN']), adminController.updateEmployeeStatus);
router.patch('/employees/:id/archive', authorize(['ADMIN', 'SUPERADMIN']), adminController.archiveEmployee);

// Routes Caissiers - ADMIN (correction du problème d'autorisation)
router.post('/caissiers', authorize(['ADMIN', 'SUPERADMIN']), adminController.createCaissier);
router.get('/caissiers', authorize(['ADMIN', 'SUPERADMIN']), adminController.getCaissiers);
router.put('/caissiers/:id', authorize(['ADMIN', 'SUPERADMIN']), adminController.updateCaissier);
router.patch('/caissiers/:id/archive', authorize(['ADMIN', 'SUPERADMIN']), adminController.archiveCaissier);

// Routes Présences
router.post('/attendances/scan', authorize(['ADMIN', 'SUPERADMIN']), adminController.scanAttendance);
router.post('/attendances/bulk-scan', authorize(['ADMIN', 'SUPERADMIN']), adminController.bulkAttendanceScan);
router.get('/attendances', authorize(['ADMIN', 'SUPERADMIN']), adminController.getAttendances);
router.get('/reports/attendance-detailed', authorize(['ADMIN', 'SUPERADMIN']), adminController.getDetailedAttendanceReport);

// Routes Timesheets
router.post('/timesheets', authorize(['ADMIN', 'SUPERADMIN']), adminController.createTimesheet);
router.get('/timesheets', authorize(['ADMIN', 'SUPERADMIN']), adminController.getTimesheets);
router.patch('/timesheets/:id/validate', authorize(['ADMIN', 'SUPERADMIN']), adminController.validateTimesheet);

// Routes Paie
router.post('/payruns', authorize(['ADMIN', 'SUPERADMIN']), adminController.generatePayrun);
router.get('/payruns', authorize(['ADMIN', 'SUPERADMIN']), adminController.getPayruns);
router.get('/payslips', authorize(['ADMIN', 'SUPERADMIN']), adminController.getPayslips);
router.get('/payslips/:id', authorize(['ADMIN', 'SUPERADMIN']), adminController.getPayslipById);
router.get('/payslips/:id/pdf', authorize(['ADMIN', 'SUPERADMIN']), adminController.generatePayslipPDF);

// Routes Paiements
router.post('/payments', authorize(['ADMIN', 'SUPERADMIN']), adminController.createPayment);
router.get('/payments', authorize(['ADMIN', 'SUPERADMIN']), adminController.getPayments);
router.delete('/payments/:id', authorize(['ADMIN', 'SUPERADMIN']), adminController.cancelPayment);
router.get('/payments/:id/receipt', authorize(['ADMIN', 'SUPERADMIN']), adminController.generatePaymentReceipt);
router.get('/payments/stats', authorize(['ADMIN', 'SUPERADMIN']), adminController.getPaymentStats);

// Routes Rapports
router.get('/reports/payroll-summary', authorize(['ADMIN', 'SUPERADMIN']), adminController.getPayrollSummary);
router.get('/reports/employee-distribution', authorize(['ADMIN', 'SUPERADMIN']), adminController.getEmployeeDistribution);
router.get('/reports/attendance-summary', authorize(['ADMIN', 'SUPERADMIN']), adminController.getAttendanceSummary);
router.get('/reports/freelance-hours', authorize(['ADMIN', 'SUPERADMIN']), adminController.getFreelanceHoursSummary);
router.get('/reports/export/:type', authorize(['ADMIN', 'SUPERADMIN']), adminController.exportReport);

// Routes RH étendue
router.post('/departments', authorize(['ADMIN', 'SUPERADMIN']), adminController.createDepartment);
router.get('/departments', authorize(['ADMIN', 'SUPERADMIN']), adminController.getDepartments);
router.put('/departments/:id', authorize(['ADMIN', 'SUPERADMIN']), adminController.updateDepartment);
router.delete('/departments/:id', authorize(['ADMIN', 'SUPERADMIN']), adminController.deleteDepartment);
router.post('/contracts', authorize(['ADMIN', 'SUPERADMIN']), adminController.createContract);
router.get('/contracts', authorize(['ADMIN', 'SUPERADMIN']), adminController.getContracts);
router.patch('/contracts/:id', authorize(['ADMIN', 'SUPERADMIN']), adminController.updateContract);
router.get('/contracts/:id/pdf', authorize(['ADMIN', 'SUPERADMIN']), adminController.generateContractPDF);

// Routes Congés & absences
router.post('/leave-requests', authorize(['ADMIN', 'SUPERADMIN']), adminController.createLeaveRequest);
router.get('/leave-requests', authorize(['ADMIN', 'SUPERADMIN']), adminController.getLeaveRequests);
router.patch('/leave-requests/:id/approve', authorize(['ADMIN', 'SUPERADMIN']), adminController.approveLeaveRequest);
router.patch('/leave-requests/:id/reject', authorize(['ADMIN', 'SUPERADMIN']), adminController.rejectLeaveRequest);
router.get('/leave-balances', authorize(['ADMIN', 'SUPERADMIN']), adminController.getLeaveBalances);

// Routes Jours fériés
router.post('/holidays', authorize(['ADMIN', 'SUPERADMIN']), adminController.createHoliday);
router.get('/holidays', authorize(['ADMIN', 'SUPERADMIN']), adminController.getHolidays);
router.put('/holidays/:id', authorize(['ADMIN', 'SUPERADMIN']), adminController.updateHoliday);
router.delete('/holidays/:id', authorize(['ADMIN', 'SUPERADMIN']), adminController.deleteHoliday);

// Routes Notifications
router.post('/notifications/send', authorize(['ADMIN', 'SUPERADMIN']), adminController.sendNotification);
router.get('/notifications', authorize(['ADMIN', 'SUPERADMIN']), adminController.getNotifications);
router.patch('/notifications/:id/read', authorize(['ADMIN', 'SUPERADMIN']), adminController.markNotificationAsRead);
router.patch('/notifications/mark-all-read', authorize(['ADMIN', 'SUPERADMIN']), adminController.markAllNotificationsAsRead);

// Routes Pointages manuels
router.post('/manual-attendances', authorize(['ADMIN', 'SUPERADMIN']), adminController.createManualAttendance);
router.get('/manual-attendances', authorize(['ADMIN', 'SUPERADMIN']), adminController.getManualAttendances);
router.put('/manual-attendances/:id', authorize(['ADMIN', 'SUPERADMIN']), adminController.updateManualAttendance);
router.delete('/manual-attendances/:id', authorize(['ADMIN', 'SUPERADMIN']), adminController.deleteManualAttendance);
router.get('/manual-attendances/summary', authorize(['ADMIN', 'SUPERADMIN']), adminController.getManualAttendanceSummary);

// Routes Logs entreprise
router.get('/logs/company', authorize(['ADMIN', 'SUPERADMIN']), adminController.getCompanyLogs);

// Routes Entreprise
router.get('/company', authorize(['ADMIN', 'SUPERADMIN']), adminController.getMyCompany);
// Routes Entreprise
router.get('/company', authorize(['ADMIN', 'SUPERADMIN']), adminController.getMyCompany);
router.put('/company', authorize(['ADMIN', 'SUPERADMIN']), adminController.updateMyCompany);

// Routes Statistiques
router.get('/company/stats', authorize(['ADMIN', 'SUPERADMIN']), adminController.getCompanyStats);
router.get('/dashboard/charts', authorize(['ADMIN', 'SUPERADMIN']), adminController.getDashboardCharts);
router.get('/dashboard/advanced-stats', authorize(['ADMIN', 'SUPERADMIN']), adminController.getAdvancedStats);

// Routes Upload de fichiers
router.post('/files/upload', authorize(['ADMIN', 'SUPERADMIN']), profileUpload.single('file'), adminController.uploadFile);

// Routes Paramètres
router.put('/profile', authorize(['ADMIN', 'SUPERADMIN']), profileUpload.single('profileImage'), adminController.updateProfile);
router.put('/profile/password', authorize(['ADMIN', 'SUPERADMIN']), adminController.changePassword);

// Routes SuperAdmin - Vérification d'accès
router.get('/companies/:companyId/access', authorize(['SUPERADMIN']), adminController.checkCompanyAccess);

// Routes Logs d'accès SuperAdmin
router.get('/superadmin-access-logs', authorize(['ADMIN']), adminController.getSuperAdminAccessLogs);

// Routes Badges
router.post('/employees/:employeeId/badge', authorize(['ADMIN', 'SUPERADMIN']), adminController.generateEmployeeBadge);
router.get('/employees/:employeeId/badge', authorize(['ADMIN', 'SUPERADMIN']), adminController.getEmployeeBadge);
router.get('/employees/:employeeId/badge-details', authorize(['ADMIN', 'SUPERADMIN']), adminController.getEmployeeBadgeDetails);
router.get('/employees/:employeeId/badge-pdf', authorize(['ADMIN', 'SUPERADMIN']), adminController.getEmployeeBadgePDF);
router.post('/attendance/scan-qr', authorize(['ADMIN', 'SUPERADMIN']), adminController.scanAttendanceQR);
router.post('/badge/validate-qr', authorize(['ADMIN', 'SUPERADMIN']), adminController.validateBadgeQR);

// Routes Types de Contrat
router.post('/contract-types', authorize(['ADMIN', 'SUPERADMIN']), adminController.createContractTypeDefinition);
router.get('/contract-types', authorize(['ADMIN', 'SUPERADMIN']), adminController.getContractTypeDefinitions);
router.put('/contract-types/:id', authorize(['ADMIN', 'SUPERADMIN']), adminController.updateContractTypeDefinition);
router.delete('/contract-types/:id', authorize(['ADMIN', 'SUPERADMIN']), adminController.deleteContractTypeDefinition);

module.exports = router;
