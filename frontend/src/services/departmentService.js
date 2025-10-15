import api from './api';

// Helper to get base path based on user role
const getBasePath = () => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  if (user.role === 'CAISSIER') return '/admin/caissier';
  if (user.role === 'ADMIN' || user.role === 'SUPERADMIN') return '/admin';
  return '';
};

export const departmentService = {
  // Get all departments
  getAllDepartments: async (params = {}) => {
    const basePath = getBasePath();
    const queryParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        queryParams.append(key, value.toString());
      }
    });

    const url = `${basePath}/departments${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    const response = await api.get(url);

    if (response.data.success) {
      const { departments, total, totalPages, currentPage, limit } = response.data.data;
      return {
        success: true,
        data: {
          departments,
          total,
          totalPages,
          currentPage,
          limit
        }
      };
    }

    throw new Error(response.data.message || 'Failed to fetch departments');
  },

  // Create department
  createDepartment: async (departmentData) => {
    const basePath = getBasePath();
    const response = await api.post(`${basePath}/departments`, departmentData);
    return response.data;
  },
};