import axios from 'axios';

const AUTH_BASE_URL = '/auth'; // Auth routes are not under /admin

const authApi = axios.create({
  baseURL: AUTH_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Intercepteur pour ajouter le token d'authentification
authApi.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export { authApi };

export const authService = {
  login: async (email, password) => {
    const response = await authApi.post('/login', { email, password });
    const { data: { accessToken, refreshToken, user } } = response.data;

    // Le companyId vient maintenant directement du backend

    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    localStorage.setItem('user', JSON.stringify(user));

    return user;
  },

  logout: async () => {
    try {
      await authApi.post('/logout');
    } catch (error) {
    } finally {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
    }
  },

  registerSuperAdmin: async (email, password) => {
    const response = await authApi.post('/register-superadmin', { email, password });
    return response.data.data;
  },

  getCurrentUser: () => {
    const user = localStorage.getItem('user');
    if (!user || user === 'undefined') {
      localStorage.removeItem('user');
      return null;
    }
    try {
      return JSON.parse(user);
    } catch {
      localStorage.removeItem('user');
      return null;
    }
  },

  isAuthenticated: () => {
    return !!localStorage.getItem('accessToken');
  },

  getUserRole: () => {
    const user = authService.getCurrentUser();
    return user?.role || null;
  },
};