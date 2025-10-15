import api from './api';

// Helper to get base path based on user role
const getBasePath = () => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  if (user.role === 'CAISSIER') return '/admin/caissier';
  if (user.role === 'ADMIN' || user.role === 'SUPERADMIN') return '/admin';
  return '';
};

export const payrollService = {
  // Create payrun
  createPayrun: async (payrunData) => {
    const basePath = getBasePath();
    const response = await api.post(`${basePath}/payruns`, payrunData);
    return response.data;
  },

  // Get all payslips
  getAllPayslips: async () => {
    const basePath = getBasePath();
    const response = await api.get(`${basePath}/payslips`);
    return response.data;
  },

  // Get payslip by ID
  getPayslipById: async (id) => {
    const basePath = getBasePath();
    const response = await api.get(`${basePath}/payslips/${id}`);
    return response.data;
  },

  // Download payslip PDF
  downloadPayslipPDF: async (id) => {
    const basePath = getBasePath();
    const response = await api.get(`${basePath}/payslips/${id}/pdf`, {
      responseType: 'blob'
    });
    return response.data;
  },

  // Get all payruns (Admin)
  getAllPayruns: async () => {
    const basePath = getBasePath();
    const response = await api.get(`${basePath}/payruns`);
    return response.data;
  },

  // Get current employee payslips
  getCurrentEmployeePayslips: async () => {
    const response = await api.get('/me/payslips');
    return response.data;
  },
};