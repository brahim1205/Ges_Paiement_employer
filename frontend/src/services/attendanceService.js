import api from './api';

// Helper to get base path based on user role
const getBasePath = () => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  if (user.role === 'CAISSIER') return '/admin/caissier';
  if (user.role === 'ADMIN' || user.role === 'SUPERADMIN') return '/admin';
  return '';
};

export const attendanceService = {
  // Get all attendances
  getAllAttendances: async (params = {}) => {
    const basePath = getBasePath();
    const queryParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        queryParams.append(key, value.toString());
      }
    });

    const url = `${basePath}/attendances${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    const response = await api.get(url);

    if (response.data.success) {
      const { attendances, total, totalPages, currentPage, limit } = response.data.data;
      return {
        success: true,
        data: {
          attendances,
          total,
          totalPages,
          currentPage,
          limit
        }
      };
    }

    throw new Error(response.data.message || 'Failed to fetch attendances');
  },

  // Scan attendance (check-in/check-out)
  scanAttendance: async (employeeId, type) => {
    const basePath = getBasePath();
    const response = await api.post(`${basePath}/attendances/scan`, { employeeId, type });
    return response.data;
  },

  // Get attendance summary
  getAttendanceSummary: async (startDate, endDate) => {
    const basePath = getBasePath();
    const response = await api.get(`${basePath}/reports/attendance-summary`, {
      params: { startDate, endDate }
    });
    return response.data;
  },

  // Scan QR code for attendance
  scanQRCode: async (qrData, type = 'CHECK_IN') => {
    const basePath = getBasePath();
    const response = await api.post(`${basePath}/attendance/scan-qr`, {
      qrData,
      type
    });
    return response.data;
  },
};