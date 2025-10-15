import api from './api';

// Helper to get base path based on user role
const getBasePath = () => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  if (user.role === 'CAISSIER') return '/admin/caissier';
  if (user.role === 'ADMIN' || user.role === 'SUPERADMIN') return '/admin';
  return '';
};

export const employeeService = {
  // Get all employees for admin/caissier
  getAllEmployees: async () => {
    const basePath = getBasePath();
    const response = await api.get(`${basePath}/employees`);
    return response.data;
  },

  // Get employee by ID
  getEmployeeById: async (id) => {
    const basePath = getBasePath();
    const response = await api.get(`${basePath}/employees/${id}`);
    return response.data;
  },

  // Create new employee
  createEmployee: async (employeeData) => {
    const basePath = getBasePath();
    const response = await api.post(`${basePath}/employees`, employeeData);
    return response.data;
  },

  // Update employee
  updateEmployee: async (id, employeeData) => {
    const basePath = getBasePath();
    const response = await api.put(`${basePath}/employees/${id}`, employeeData);
    return response.data;
  },

  // Update employee status
  updateEmployeeStatus: async (id, status) => {
    const basePath = getBasePath();
    const response = await api.patch(`${basePath}/employees/${id}/status`, { status });
    return response.data;
  },

  // Archive employee
  archiveEmployee: async (id) => {
    const basePath = getBasePath();
    const response = await api.patch(`${basePath}/employees/${id}/archive`);
    return response.data;
  },

  // Get employees with filters and pagination (for admin)
  getEmployeesFiltered: async (filters = {}) => {
    const basePath = getBasePath();
    const queryParams = new URLSearchParams();

    // Add pagination
    if (filters.page) queryParams.append('page', filters.page);
    if (filters.limit) queryParams.append('limit', filters.limit);

    // Add filters
    if (filters.search) queryParams.append('search', filters.search);
    if (filters.position) queryParams.append('position', filters.position);
    if (filters.department) queryParams.append('departmentId', filters.department);
    if (filters.status) queryParams.append('status', filters.status);

    const response = await api.get(`${basePath}/employees?${queryParams}`);
    return response.data;
  },

  // Get current employee profile (for employee role)
  getCurrentEmployee: async () => {
    const response = await api.get('/me');
    return response.data;
  },

  // Update current employee profile
  updateCurrentEmployeeProfile: async (profileData) => {
    const response = await api.put('/me/profile', profileData);
    return response.data;
  },

  // Get company statistics for admin dashboard
  getCompanyStats: async () => {
    const basePath = getBasePath();
    const response = await api.get(`${basePath}/company/stats`);
    return response.data;
  },

  // Get employees with pagination and filters
  getEmployees: async (params = {}) => {
    const basePath = getBasePath();
    const queryParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        queryParams.append(key, value.toString());
      }
    });

    const url = `${basePath}/employees${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    const response = await api.get(url);

    return response.data;
  },

  // Get dashboard charts data
  getDashboardCharts: async () => {
    const basePath = getBasePath();
    const response = await api.get(`${basePath}/dashboard/charts`);
    return response.data;
  },

  // Manual Attendance methods
  createManualAttendance: async (attendanceData) => {
    const basePath = getBasePath();
    const response = await api.post(`${basePath}/manual-attendances`, attendanceData);
    return response.data;
  },

  getManualAttendances: async (params = {}) => {
    const basePath = getBasePath();
    const queryParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        queryParams.append(key, value.toString());
      }
    });

    const url = `${basePath}/manual-attendances${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    const response = await api.get(url);
    return response.data;
  },

  updateManualAttendance: async (id, attendanceData) => {
    const basePath = getBasePath();
    const response = await api.put(`${basePath}/manual-attendances/${id}`, attendanceData);
    return response.data;
  },

  deleteManualAttendance: async (id) => {
    const basePath = getBasePath();
    const response = await api.delete(`${basePath}/manual-attendances/${id}`);
    return response.data;
  },

  getManualAttendanceSummary: async (params) => {
    const basePath = getBasePath();
    const queryParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        queryParams.append(key, value.toString());
      }
    });

    const response = await api.get(`${basePath}/manual-attendances/summary?${queryParams.toString()}`);
    return response.data;
  },
};