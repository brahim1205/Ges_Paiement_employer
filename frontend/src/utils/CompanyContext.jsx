import React, { useState, useEffect, createContext } from 'react';
import { useAuth } from './AuthContext';
import { companyService } from '../services/companyService';

const CompanyContext = createContext();

export const CompanyProvider = ({ children }) => {
  const { user, userRole } = useAuth();
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (user) {
      // If user has company data (from impersonation), use it directly
      if (user.company) {
        setCompany(user.company);
        setLoading(false);
      } else if ((userRole === 'ADMIN' || userRole === 'CAISSIER') && user.companyId) {
        // Otherwise load company data for admin or caissier
        loadCompanyData(user.companyId);
      } else {
        setLoading(false);
      }
    } else {
      setLoading(false);
    }
  }, [user, userRole]);

  const loadCompanyData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Utiliser le service API au lieu de fetch direct
      const response = await companyService.getMyCompany();

      if (response.data) {
        setCompany(response.data);
      } else {
        setError('Entreprise non trouvée');
      }
    } catch (err) {
      setError('Erreur lors du chargement des données de l\'entreprise');
    } finally {
      setLoading(false);
    }
  };

  const updateCompany = async (data) => {
    const response = await companyService.updateMyCompany(data);
    const updatedCompany = response.data?.data;

    if (updatedCompany) {
      setCompany(updatedCompany);
    }

    return updatedCompany;
  };

  const value = {
    company,
    companyId: user?.companyId,
    loading,
    error,
    updateCompany,
    reloadCompany: () => user?.companyId && loadCompanyData(user.companyId)
  };

  return (
    <CompanyContext.Provider value={value}>
      {children}
    </CompanyContext.Provider>
  );
};

export { CompanyContext };