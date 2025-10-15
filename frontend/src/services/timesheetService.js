import api from './api';

// Helper to get base path based on user role
const getBasePath = () => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  if (user.role === 'CAISSIER') return '/admin/caissier';
  if (user.role === 'ADMIN' || user.role === 'SUPERADMIN') return '/admin';
  return '';
};

export const timesheetService = {
  // Get all timesheets
  getAllTimesheets: async (params = {}) => {
    const basePath = getBasePath();
    const queryParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        queryParams.append(key, value.toString());
      }
    });

    const url = `${basePath}/timesheets${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    const response = await api.get(url);

    if (response.data.success) {
      const { timesheets, total, totalPages, currentPage, limit } = response.data.data;
      return {
        success: true,
        data: {
          timesheets,
          total,
          totalPages,
          currentPage,
          limit
        }
      };
    }

    throw new Error(response.data.message || 'Failed to fetch timesheets');
  },

  // Create timesheet
  createTimesheet: async (timesheetData) => {
    const basePath = getBasePath();
    const response = await api.post(`${basePath}/timesheets`, timesheetData);
    return response.data;
  },

  // Validate timesheet
  validateTimesheet: async (id) => {
    const basePath = getBasePath();
    const response = await api.patch(`${basePath}/timesheets/${id}/validate`);
    return response.data;
  },

  // Get current employee timesheets
  getCurrentEmployeeTimesheets: async () => {
    const response = await api.get('/me/timesheets');
    return response.data;
  },
};