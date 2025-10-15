import api from './api';

// Helper to get base path based on user role
const getBasePath = () => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  if (user.role === 'CAISSIER') return '/admin/caissier';
  if (user.role === 'ADMIN' || user.role === 'SUPERADMIN') return '/admin';
  return '';
};

export const contractService = {
  // Get all contract types
  getAllContractTypes: async () => {
    const basePath = getBasePath();
    const response = await api.get(`${basePath}/contract-types`);
    return response.data;
  },

  // Create contract type
  createContractType: async (contractTypeData) => {
    const basePath = getBasePath();
    const response = await api.post(`${basePath}/contract-types`, contractTypeData);
    return response.data;
  },

  // Update contract type
  updateContractType: async (id, contractTypeData) => {
    const basePath = getBasePath();
    const response = await api.put(`${basePath}/contract-types/${id}`, contractTypeData);
    return response.data;
  },

  // Delete contract type
  deleteContractType: async (id) => {
    const basePath = getBasePath();
    const response = await api.delete(`${basePath}/contract-types/${id}`);
    return response.data;
  },

  // Get all contracts
  getAllContracts: async (params = {}) => {
    const basePath = getBasePath();
    const queryParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        queryParams.append(key, value.toString());
      }
    });

    const url = `${basePath}/contracts${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    const response = await api.get(url);

    if (response.data.success) {
      const { contracts, total, totalPages, currentPage, limit } = response.data.data;
      return {
        success: true,
        data: {
          contracts,
          total,
          totalPages,
          currentPage,
          limit
        }
      };
    }

    throw new Error(response.data.message || 'Failed to fetch contracts');
  },

  // Create contract
  createContract: async (contractData) => {
    const basePath = getBasePath();
    const response = await api.post(`${basePath}/contracts`, contractData);
    return response.data;
  },

  // Update contract
  updateContract: async (id, contractData) => {
    const basePath = getBasePath();
    const response = await api.patch(`${basePath}/contracts/${id}`, contractData);
    return response.data;
  },

  // Download contract PDF
  downloadContractPDF: async (id) => {
    const basePath = getBasePath();
    const response = await api.get(`${basePath}/contracts/${id}/pdf`, {
      responseType: 'blob'
    });
    return response.data;
  },
};