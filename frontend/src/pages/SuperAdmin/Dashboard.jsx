import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { companyService } from '../../services/companyService';
import { useAuth } from '../../utils/AuthContext';
import { Building2, Users, CreditCard, TrendingUp, Activity } from 'lucide-react';
import StatsCard from '../../components/StatsCard';

const Dashboard = () => {
  const { isAuthenticated, userRole, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    totalCompanies: 0,
    totalEmployees: 0,
    totalPayroll: 0,
    monthlyGrowth: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated || userRole !== 'SUPERADMIN') {
        navigate('/login');
        return;
      }
      loadDashboardData();
    }
  }, [authLoading, isAuthenticated, userRole, navigate]);

  const loadDashboardData = async () => {
    try {
      // Get companies data first
      const companiesResponse = await companyService.getAllCompanies();
      const companiesData = companiesResponse.data?.data || companiesResponse.data || [];

      // Calculate basic stats from companies
      const totalCompanies = companiesData.length;
      const totalEmployees = companiesData.reduce((acc, company) => acc + (company.employeeCount || 0), 0);

      setStats({
        totalCompanies,
        totalEmployees,
        totalPayroll: 0,
        monthlyGrowth: 0,
      });
    } catch (error) {
      setStats({
        totalCompanies: 0,
        totalEmployees: 0,
        totalPayroll: 0,
        monthlyGrowth: 0,
      });
    } finally {
      setLoading(false);
    }
  };


  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full mb-6 shadow-lg">
            <Activity className="h-10 w-10 text-white animate-pulse" />
          </div>
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-indigo-200 border-t-indigo-600 mx-auto mb-4"></div>
          <p className="text-gray-600 text-lg font-medium">
            {authLoading ? 'Vérification de l\'authentification...' : 'Chargement du dashboard...'}
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || userRole !== 'SUPERADMIN') {
    return null; // Sera redirigé par useEffect
  }

  return (
    <div className="p-4 space-y-6">
        {/* Statistics Section */}
        <div className="bg-white rounded-2xl shadow-lg p-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Statistiques Globales</h2>
            <p className="text-gray-600">Vue d'ensemble de votre plateforme de gestion RH</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <StatsCard title="Entreprises" value={stats.totalCompanies} subtitle="Actives" icon={Building2} />
            <StatsCard title="Employés" value={stats.totalEmployees} subtitle="Total" icon={Users} variant="colored" bgColor="bg-green-600" textColor="text-emerald-100" iconBgColor="bg-emerald-200" />
            <StatsCard title="Paie Totale" value={`${stats.totalPayroll.toLocaleString()} FCFA`} subtitle="Ce mois" icon={CreditCard} variant="colored" bgColor="bg-purple-600" textColor="text-purple-100" iconBgColor="bg-purple-200" />
            <StatsCard title="Croissance" value={`+${stats.monthlyGrowth}%`} subtitle="Mensuelle" icon={TrendingUp} variant="colored" bgColor="bg-yellow-600" textColor="text-amber-100" iconBgColor="bg-amber-200" />
          </div>
  
  
      </div>
    </div>
  );
};

export default Dashboard;
