const express = require('express');
const caissierController = require('../controllers/caissierController');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();


// Toutes les routes nécessitent authentification CAISSIER
router.use(authenticate);
router.use(authorize('CAISSIER'));

// Routes Employés (vue simplifiée)
router.get('/employees', caissierController.getEmployees);

// Routes Timesheets (validés seulement)
router.get('/timesheets', caissierController.getValidatedTimesheets);

// Routes Payslips
router.get('/payslips', caissierController.getPayslips);
router.get('/payslips/:id/pdf', caissierController.generatePayslipPDF);

// Routes Payruns (lecture seule pour caissiers)
router.get('/payruns', caissierController.getPayruns);

// Routes Paiements
router.post('/payments', caissierController.createPayment);
router.get('/payments', caissierController.getPayments);
router.delete('/payments/:id', caissierController.cancelPayment);
router.get('/payments/:id/receipt', caissierController.generatePaymentReceipt);
router.get('/payments/stats', caissierController.getPaymentStats);

// Routes Dashboard (statistiques dynamiques)
router.get('/dashboard/stats', caissierController.getDashboardStats);
router.get('/dashboard/charts', caissierController.getDashboardCharts);

// Routes Prêts
router.post('/loans', caissierController.createLoan);
router.get('/loans', caissierController.getLoans);
router.get('/loans/:id', caissierController.getLoanById);
router.post('/loans/:id/payments', caissierController.makeLoanPayment);
router.patch('/loans/:id/cancel', caissierController.cancelLoan);
router.get('/employees/:employeeId/loans/summary', caissierController.getEmployeeLoanSummary);

// Routes Présences (si permis)
router.post('/attendances/scan', caissierController.scanAttendance);

// Routes Profil (paramètres caissier)
router.put('/profile', caissierController.updateProfile);

// Route de test
router.get('/test', (req, res) => {
  res.json({
    success: true,
    message: 'Caissier routes working',
    user: req.user,
    data: {
      payslips: [],
      payments: [],
      loans: []
    }
  });
});

module.exports = router;