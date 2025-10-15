const express = require('express');
const employeeController = require('../controllers/employeeController');
const { authenticate, authorize } = require('../middlewares/auth');
const getEmployeeFromUser = require('../middlewares/employeeAuth');

const router = express.Router();

// Toutes les routes nécessitent authentification EMPLOYEE ou ADMIN
router.use(authenticate);
router.use(authorize(['EMPLOYEE', 'ADMIN']));
router.use(getEmployeeFromUser);

// Routes self-service
router.get('/me', employeeController.getProfile);
router.put('/me/profile', employeeController.updateProfile);
router.get('/me/notifications', employeeController.getMyNotifications);
router.get('/me/payslips', employeeController.getMyPayslips);
router.get('/me/payments', employeeController.getMyPayments);
router.get('/me/payments/:paymentId/receipt', employeeController.downloadPaymentReceipt);
router.get('/me/timesheets', employeeController.getMyTimesheets);
router.post('/me/leave-request', employeeController.createLeaveRequest);
router.get('/me/leave-requests', employeeController.getMyLeaveRequests);
router.get('/me/dashboard-stats', employeeController.getDashboardStats);

module.exports = router;