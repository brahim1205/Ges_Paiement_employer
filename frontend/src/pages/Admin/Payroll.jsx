import React, { useState, useEffect } from 'react';
import { payrollService } from '../../services/payrollService';
import { useCompany } from '../../hooks/useCompany';
import { Plus, Download, FileText, Calendar, Users, DollarSign } from 'lucide-react';


const Payroll = () => {
  const { company } = useCompany();
  const [payruns, setPayruns] = useState([]);
  const [payslips, setPayslips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState(null);
  const [showPayslipModal, setShowPayslipModal] = useState(false);
  const getNextAvailableMonth = () => {
    const now = new Date();
    // Start from current month and find the next one that doesn't have a payrun
    let checkDate = new Date(now.getFullYear(), now.getMonth(), 1);

    // Check up to 12 months ahead
    for (let i = 0; i < 12; i++) {
      const monthStr = checkDate.toISOString().slice(0, 7);
      const existingPayrun = payruns.find(p => p.month === monthStr);
      if (!existingPayrun) {
        return monthStr;
      }
      checkDate.setMonth(checkDate.getMonth() + 1);
    }

    // Fallback to next month if all are taken (add 13 months to be safe)
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 13, 1);
    return nextMonth.toISOString().slice(0, 7);
  };

  const [formData, setFormData] = useState({
    month: getNextAvailableMonth(), // YYYY-MM format
  });
  const [activeTab, setActiveTab] = useState('payruns');
  const [selectedMonthFilter, setSelectedMonthFilter] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [payrunResponse, payslipResponse] = await Promise.all([
        payrollService.getAllPayruns(),
        payrollService.getAllPayslips()
      ]);

      // Try different possible structures
      const payrunsData = payrunResponse.data?.data?.payruns ||
                         payrunResponse.data?.payruns ||
                         (Array.isArray(payrunResponse.data) ? payrunResponse.data : []);
      const payslipsData = payslipResponse.data?.data?.payslips ||
                          payslipResponse.data?.payslips ||
                          (Array.isArray(payslipResponse.data) ? payslipResponse.data : []);

      setPayruns(payrunsData);
      setPayslips(payslipsData);
    } catch (error) {
      setPayruns([]);
      setPayslips([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePayrun = async (e) => {
    e.preventDefault();
    try {
      await payrollService.createPayrun(formData);
      setShowCreateModal(false);
      resetForm();
      loadData();
    } catch (error) {
    }
  };

  const handleDownloadPayslip = async (id) => {
    try {
      const blob = await payrollService.downloadPayslipPDF(id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `payslip-${id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
    }
  };

  const handleViewPayslip = async (payslipId) => {
    try {
      const payslipDetails = await payrollService.getPayslipById(payslipId);
      setSelectedPayslip(payslipDetails.data);
      setShowPayslipModal(true);
    } catch (error) {
    }
  };

  const resetForm = () => {
    setFormData({
      month: getNextAvailableMonth(),
    });
  };

  const formatCurrency = (amount, currency = 'XOF') => {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatMonth = (monthString) => {
    const [year, month] = monthString.split('-');
    const date = new Date(year, month - 1);
    return date.toLocaleDateString('fr-FR', { year: 'numeric', month: 'long' });
  };

  const filteredPayslips = selectedMonthFilter
    ? payslips.filter(payslip => payslip.payrun?.month === selectedMonthFilter)
    : payslips;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div
          className="animate-spin rounded-full h-12 w-12 border-b-2"
          style={{ borderColor: company?.primaryColor || '#ebac24' }}
        ></div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Gestion de la Paie</h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white hover:opacity-90 transition-opacity"
          style={{ backgroundColor: company?.primaryColor || '#ebac24' }}
        >
          <Plus className="h-5 w-5 mr-2" />
          Nouveau Payrun
        </button>
      </div>

      {/* Tabs */}
      <div className="mb-6">
        <nav className="flex space-x-8" aria-label="Tabs">
          <button
            onClick={() => setActiveTab('payruns')}
            className={`whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'payruns'
                ? 'text-gray-900'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
            style={activeTab === 'payruns' ? { borderColor: company?.primaryColor || '#ebac24' } : {}}
          >
            Payruns
          </button>
          <button
            onClick={() => setActiveTab('payslips')}
            className={`whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'payslips'
                ? 'text-gray-900'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
            style={activeTab === 'payslips' ? { borderColor: company?.primaryColor || '#ebac24' } : {}}
          >
            Bulletins de Paie
          </button>
        </nav>
      </div>

      {/* Payruns Tab */}
      {activeTab === 'payruns' && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Payruns</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Période
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Montant Total
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Nombre de Bulletins
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date de Création
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {Array.isArray(payruns) && payruns.length > 0 ? (
                  payruns.map((payrun) => (
                    <tr key={payrun.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {formatMonth(payrun.month)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(payrun.totalAmount, company?.currency)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {payrun._count?.payslips || 0}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {new Date(payrun.createdAt).toLocaleDateString('fr-FR')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          onClick={() => {
                            setSelectedMonthFilter(payrun.month);
                            setActiveTab('payslips');
                          }}
                          className="hover:opacity-80 transition-opacity"
                          style={{ color: company?.primaryColor || '#ebac24' }}
                        >
                          Voir les bulletins
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="px-6 py-12 text-center text-sm text-gray-500">
                      <div className="flex flex-col items-center">
                        <FileText className="h-12 w-12 text-gray-400 mb-4" />
                        <p className="text-lg font-medium text-gray-900 mb-1">Aucun payrun trouvé</p>
                        <p>Créez votre premier payrun pour commencer à gérer les bulletins de paie.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Payslips Tab */}
      {activeTab === 'payslips' && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Bulletins de Paie</h2>
              {selectedMonthFilter && (
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-gray-600">
                    Filtré par: {formatMonth(selectedMonthFilter)}
                  </span>
                  <button
                    onClick={() => setSelectedMonthFilter(null)}
                    className="text-sm text-gray-500 hover:text-gray-700 underline"
                  >
                    Voir tous
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Employé
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Période
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Salaire Net
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Statut
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {Array.isArray(filteredPayslips) && filteredPayslips.length > 0 ? (
                  filteredPayslips.map((payslip) => (
                    <tr key={payslip.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          onClick={() => handleViewPayslip(payslip.id)}
                          className="hover:opacity-80 hover:underline transition-opacity"
                          style={{ color: company?.primaryColor || '#ebac24' }}
                        >
                          {payslip.employee?.name}
                        </button>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {payslip.payrun?.month ? formatMonth(payslip.payrun.month) : 'N/A'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(payslip.netSalary, company?.currency)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          payslip.payments && payslip.payments.length > 0
                            ? 'bg-green-100 text-green-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {payslip.payments && payslip.payments.length > 0 ? 'Payé' : 'En attente'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          onClick={() => handleDownloadPayslip(payslip.id)}
                          className="hover:opacity-80 mr-4 transition-opacity"
                          style={{ color: company?.primaryColor || '#ebac24' }}
                        >
                          <Download className="h-5 w-5 mr-1 inline" />
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="px-6 py-12 text-center text-sm text-gray-500">
                      <div className="flex flex-col items-center">
                        <FileText className="h-12 w-12 text-gray-400 mb-4" />
                        <p className="text-lg font-medium text-gray-900 mb-1">Aucun bulletin de paie trouvé</p>
                        <p>Les bulletins de paie apparaîtront ici une fois les payruns créés.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Payrun Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Nouveau Payrun
              </h3>

              <form onSubmit={handleCreatePayrun}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Mois de paie
                    </label>
                    <input
                      type="month"
                      value={formData.month}
                      onChange={(e) => setFormData({ ...formData, month: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:border-transparent"
                      style={{ '--tw-ring-color': company?.primaryColor || '#ebac24' }}
                      required
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-3 mt-6">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateModal(false);
                      resetForm();
                    }}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium text-white border border-transparent rounded-md hover:opacity-90 transition-opacity"
                    style={{ backgroundColor: company?.primaryColor || '#ebac24' }}
                  >
                    Créer
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Payslip Preview Modal */}
      {showPayslipModal && selectedPayslip && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-4 mx-auto p-5 border w-11/12 max-w-4xl shadow-lg rounded-md bg-white">
            <div className="mt-3">
              {/* Header with Company Info */}
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-200">
                <div className="flex items-center space-x-4">
                  {company?.logo && (
                    <img
                      src={`/uploads/logos/${company.logo}`}
                      alt="Logo entreprise"
                      className="h-12 w-12 object-contain"
                    />
                  )}
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900">{company?.name}</h2>
                    <p className="text-sm text-gray-600">
                      Adresse: {company?.settings?.address || 'N/A'} | Téléphone: {company?.settings?.phone || 'N/A'} | Email: {company?.settings?.email || 'N/A'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowPayslipModal(false);
                    setSelectedPayslip(null);
                  }}
                  className="text-gray-400 hover:text-gray-600 text-2xl"
                >
                  &times;
                </button>
              </div>

              {/* Payslip Title */}
              <div className="text-center mb-6">
                <h1 className="text-3xl font-bold text-gray-900 mb-2">BULLETIN DE PAIE</h1>
                <div className="w-24 h-1 mx-auto" style={{ backgroundColor: company?.primaryColor || '#ebac24' }}></div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                {/* Employee Information */}
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold text-gray-900 mb-3">INFORMATIONS EMPLOYÉ</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Nom:</span>
                      <span className="font-medium">{selectedPayslip.employee?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Matricule:</span>
                      <span className="font-medium">{selectedPayslip.employee?.matricule || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Poste:</span>
                      <span className="font-medium">{selectedPayslip.employee?.position}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Département:</span>
                      <span className="font-medium">{selectedPayslip.employee?.department?.name || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Période:</span>
                      <span className="font-medium">{selectedPayslip.payrun?.month}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Date d'émission:</span>
                      <span className="font-medium">{new Date().toLocaleDateString('fr-FR')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Statut:</span>
                      <span className={`font-medium ${selectedPayslip.payments && selectedPayslip.payments.length > 0 ? 'text-green-600' : 'text-yellow-600'}`}>
                        {selectedPayslip.payments && selectedPayslip.payments.length > 0 ? 'Payé' : 'En attente'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Pay Details */}
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold text-gray-900 mb-3">DÉTAILS DE PAIE</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center py-2 border-b border-gray-200">
                      <span className="text-gray-600">Salaire brut</span>
                      <span className="font-medium">{formatCurrency(selectedPayslip.employee?.salary || 150000, company?.currency)}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-gray-200 text-red-600">
                      <span>Déductions (20%)</span>
                      <span className="font-medium">-{formatCurrency((selectedPayslip.employee?.salary || 150000) * 0.2, company?.currency)}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 pt-4 border-t-2 font-bold text-lg" style={{ borderColor: company?.primaryColor || '#ebac24' }}>
                      <span className="text-gray-900">Salaire net</span>
                      <span className="text-gray-900">{formatCurrency(selectedPayslip.netSalary || 120000, company?.currency)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200">
                <button
                  onClick={() => {
                    setShowPayslipModal(false);
                    setSelectedPayslip(null);
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200"
                >
                  Fermer
                </button>
                <button
                  onClick={() => {
                    handleDownloadPayslip(selectedPayslip.id);
                    setShowPayslipModal(false);
                    setSelectedPayslip(null);
                  }}
                  className="flex items-center space-x-2 px-4 py-2 text-sm font-medium text-white border border-transparent rounded-md hover:opacity-90 transition-opacity"
                  style={{ backgroundColor: company?.primaryColor || '#ebac24' }}
                >
                  <Download className="h-4 w-4" />
                  <span>Télécharger PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Payroll;