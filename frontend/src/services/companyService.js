import api from './api';
import { authApi } from './authService';

// Service séparé pour SuperAdmin avec baseURL /superadmin
import axios from 'axios';

const superAdminApi = axios.create({
  baseURL: '/superadmin',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Intercepteur pour ajouter le token d'authentification
superAdminApi.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export const companyService = {
  getAllCompanies: async () => {
    const response = await superAdminApi.get('/companies');
    return response.data;
  },

  getCompanyById: async (id) => {
    const response = await superAdminApi.get(`/companies/${id}`);
    return response.data;
  },

  createCompany: async (companyData) => {
    const response = await superAdminApi.post('/companies', companyData);
    return response.data;
  },

  updateCompany: async (id, companyData) => {
    const response = await superAdminApi.put(`/companies/${id}`, companyData);
    return response.data;
  },

  deleteCompany: async (id) => {
    const response = await superAdminApi.delete(`/companies/${id}`);
    return response.data;
  },

  impersonateCompany: async (companyId) => {
    const response = await authApi.post(`/impersonate/${companyId}`);
    return response.data.data; // Return { accessToken, refreshToken, user }
  },

  getMyCompany: async () => {
    const response = await api.get('/company');
    return response.data;
  },

  updateMyCompany: async (data) => {
    const response = await api.put('/company', data);
    return response.data;
  },

  getDashboardStats: async () => {
    const response = await api.get('/admin/company/stats');
    return response.data;
  },

  createCompanyWithAdmin: async (companyData) => {
    const response = await superAdminApi.post('/companies/with-admin', companyData);
    return response.data;
  },

  revertImpersonate: async () => {
    const response = await authApi.post('/revert-impersonate');
    return response.data.data; // Return { accessToken, refreshToken, user }
  },

  toggleCompanyStatus: async (companyId, status) => {
    const response = await superAdminApi.put(`/companies/${companyId}/status`, { status });
    return response.data;
  },

  archiveCompany: async (companyId) => {
    const response = await superAdminApi.put(`/companies/${companyId}/archive`);
    return response.data;
  },
};