import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext();

/* eslint-disable react-refresh/only-export-components */
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
/* eslint-enable react-refresh/only-export-components */

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState(null);

  useEffect(() => {
    const initAuth = async () => {
      try {
        // Check for impersonation parameters in URL
        const urlParams = new URLSearchParams(window.location.search);
        const isImpersonate = urlParams.get('impersonate') === '1';
        const accessToken = urlParams.get('accessToken');
        const refreshToken = urlParams.get('refreshToken');
        const userParam = urlParams.get('user');

        if (isImpersonate && accessToken && refreshToken && userParam) {
          // Handle impersonation
          try {
            const userData = JSON.parse(userParam);
            localStorage.setItem('accessToken', accessToken);
            localStorage.setItem('refreshToken', refreshToken);
            localStorage.setItem('user', JSON.stringify(userData));

            setUser(userData);
            setIsAuthenticated(true);
            setUserRole(userData.role);

            // Clean up URL
            window.history.replaceState({}, document.title, window.location.pathname);
            return;
          } catch (_parseError) {
          }
        }

        // Normal authentication flow
        const currentUser = authService.getCurrentUser();
        const authenticated = authService.isAuthenticated();
        const role = authService.getUserRole();

        setUser(currentUser);
        setIsAuthenticated(authenticated);
        setUserRole(role);

      } catch {
        // Clear invalid tokens
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        setUser(null);
        setIsAuthenticated(false);
        setUserRole(null);
      } finally {
        setLoading(false);
      }
    };

    initAuth();

    // Listen for profile updates
    const handleProfileUpdate = () => {
      const currentUser = authService.getCurrentUser();
      if (currentUser) {
        setUser(currentUser);
        setUserRole(currentUser.role);
      }
    };

    window.addEventListener('profileUpdated', handleProfileUpdate);

    return () => {
      window.removeEventListener('profileUpdated', handleProfileUpdate);
    };
  }, []);


  const login = async (email, password) => {
    try {
      const userData = await authService.login(email, password);

      setUser(userData);
      setIsAuthenticated(true);
      setUserRole(userData.role);

      return userData;
    } catch (_error) {
      setUser(null);
      setIsAuthenticated(false);
      setUserRole(null);
      throw _error;
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch {
      // Ignore logout errors
    } finally {
      // Always clear local state
      setUser(null);
      setIsAuthenticated(false);
      setUserRole(null);
    }
  };

  const checkAndRefreshToken = async () => {
    try {
      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) {
        throw new Error('No refresh token');
      }

      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (response.ok) {
        const data = await response.json();
        localStorage.setItem('accessToken', data.accessToken);
        const currentUser = authService.getCurrentUser();
        setUser(currentUser);
        setIsAuthenticated(true);
        setUserRole(currentUser?.role || null);
        return true;
      } else {
        throw new Error('Token refresh failed');
      }
    } catch {
      // Clear invalid tokens
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      setUser(null);
      setIsAuthenticated(false);
      setUserRole(null);
      return false;
    }
  };

  const refreshUser = async () => {
    try {
      const currentUser = authService.getCurrentUser();
      if (currentUser) {
        setUser(currentUser);
        setUserRole(currentUser.role);
        return currentUser;
      }
    } catch (_error) {
    }
    return null;
  };

  const updateAuthData = (newUser, newAccessToken, newRefreshToken) => {
    if (newUser) {
      setUser(newUser);
      setUserRole(newUser.role);
      setIsAuthenticated(true);
      localStorage.setItem('user', JSON.stringify(newUser));
    }
    if (newAccessToken) {
      localStorage.setItem('accessToken', newAccessToken);
    }
    if (newRefreshToken) {
      localStorage.setItem('refreshToken', newRefreshToken);
    }
  };

  const value = {
    user,
    login,
    logout,
    checkAndRefreshToken,
    refreshUser,
    updateAuthData,
    isAuthenticated,
    userRole,
    loading,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};