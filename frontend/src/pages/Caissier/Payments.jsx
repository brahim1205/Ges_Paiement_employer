import React, { useState, useEffect } from 'react';
import { paymentService } from '../../services/paymentService';
import { payrollService } from '../../services/payrollService';
import { Plus, Download, CreditCard, FileText, CheckCircle, Clock, DollarSign, Users, BarChart3, TrendingUp } from 'lucide-react';
import { useNotifications } from '../../hooks/useNotifications';
import { useCompany } from '../../hooks/useCompany';
import { useCompanyTheme } from '../../hooks/useCompanyTheme';

const Payments = () => {
  const { company } = useCompany();
  const theme = useCompanyTheme();
  const [payments, setPayments] = useState([]);
  const [payslips, setPayslips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingPayment, setProcessingPayment] = useState(null);
  const { addNotification } = useNotifications();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState({
    payslipId: '',
    method: 'VIREMENT',
  });
  const [selectedPayslip, setSelectedPayslip] = useState(null);
  const [stats, setStats] = useState({
    totalPayments: 0,
    totalReceipts: 0,
    totalEmployees: 0,
    pendingPayments: 0,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [paymentResponse, payslipResponse] = await Promise.all([
        paymentService.getAllPayments(),
        payrollService.getAllPayslips()
      ]);


      setPayments(paymentResponse.data || []);
      setPayslips(payslipResponse.data || []);


      // Calculate stats
      const totalPayments = paymentResponse.data?.length || 0;
      const totalReceipts = totalPayments; // Each payment has a receipt
      const totalEmployees = new Set(payslipResponse.data?.map(p => p.employeeId) || []).size;
      const pendingPayments = payslipResponse.data?.filter(p => !p.payments || p.payments.length === 0).length || 0;

      setStats({
        totalPayments,
        totalReceipts,
        totalEmployees,
        pendingPayments,
      });
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  const handlePayment = async (payslipId) => {
    try {
      setProcessingPayment(payslipId);
      const response = await paymentService.createPayment({
        payslipId,
        method: 'VIREMENT'
      });

      if (response.data?.success) {
        addNotification({
          type: 'success',
          message: 'Paiement effectué avec succès'
        });
        // Reload data to show updated status
        await loadData();
      }
    } catch (error) {
      addNotification({
        type: 'error',
        message: 'Erreur lors du paiement'
      });
    } finally {
      setProcessingPayment(null);
    }
  };

  const getPaymentStatus = (payslip) => {
    const hasPayment = payslip.payments && payslip.payments.length > 0;
    return hasPayment ? 'PAYÉ' : 'EN ATTENTE';
  };

  const canDownloadReceipt = (payslip) => {
    return payslip.payments && payslip.payments.length > 0;
  };

  const canDownloadPayslip = (payslip) => {
    return payslip.payments && payslip.payments.length > 0;
  };

  const handleDownloadPayslip = async (payslipId) => {
    try {
      const response = await payrollService.downloadPayslipPDF(payslipId);
      // Create download link
      const url = window.URL.createObjectURL(new Blob([response]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `payslip_${payslipId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await paymentService.createPayment(formData);
      setShowCreateModal(false);
      resetForm();
      loadData();
    } catch (error) {
    }
  };

  const handleDownloadReceipt = async (id) => {
    try {
      const blob = await paymentService.downloadReceiptPDF(id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `receipt-${id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
    }
  };

  const resetForm = () => {
    setFormData({
      payslipId: '',
      method: 'VIREMENT',
    });
    setSelectedPayslip(null);
  };

  const getUnpaidPayslips = () => {
    return payslips.filter(p => !p.payments || p.payments.length === 0);
  };

  const handlePayslipChange = (e) => {
    const payslipId = e.target.value;
    const payslip = payslips.find(p => p.id.toString() === payslipId);
    setFormData({ ...formData, payslipId });
    setSelectedPayslip(payslip);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Gestion des Paiements</h1>
        <div className="flex space-x-3">
          {/* Temporarily hide loans button until loans page is implemented */}
          {/* <Link
            to="/caissier/loans"
            className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
          >
            <DollarSign className="h-5 w-5 mr-2" />
            Prêts
          </Link> */}
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
          >
            <Plus className="h-5 w-5 mr-2" />
            Nouveau Paiement
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        {/* Carte 1 - Paiements effectués */}
        <div
          className="group relative overflow-hidden p-6 rounded-2xl shadow-xl transition-all duration-300"
          style={{ backgroundColor: `${theme.primary}E6` }}
        >
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-white text-sm font-medium mb-1">Paiements effectués</p>
              <p className="text-3xl font-bold text-white">{stats.totalPayments}</p>
              <div className="mt-2 flex items-center">
                <div
                  className="w-2 h-2 rounded-full mr-2"
                  style={{ backgroundColor: 'rgba(255,255,255,0.3)' }}
                ></div>
                <span className="text-white text-xs">Ce mois</span>
              </div>
            </div>
            <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
              <CreditCard className="h-8 w-8 text-white" />
            </div>
          </div>
        </div>

        {/* Carte 2 - Reçus générés */}
        <div
          className="group relative overflow-hidden p-6 rounded-2xl shadow-xl transition-all duration-300"
          style={{ backgroundColor: `${theme.secondary}E6` }}
        >
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-white text-sm font-medium mb-1">Reçus générés</p>
              <p className="text-3xl font-bold text-white">{stats.totalReceipts}</p>
              <div className="mt-2 flex items-center">
                <div
                  className="w-2 h-2 rounded-full mr-2"
                  style={{ backgroundColor: 'rgba(255,255,255,0.3)' }}
                ></div>
                <span className="text-white text-xs">Disponibles</span>
              </div>
            </div>
            <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
              <FileText className="h-8 w-8 text-white" />
            </div>
          </div>
        </div>

        {/* Carte 3 - Employés actifs */}
        <div
          className="group relative overflow-hidden p-6 rounded-2xl shadow-xl transition-all duration-300"
          style={{ backgroundColor: `${theme.primary}CC` }}
        >
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-white text-sm font-medium mb-1">Employés actifs</p>
              <p className="text-3xl font-bold text-white">{stats.totalEmployees}</p>
              <div className="mt-2 flex items-center">
                <div
                  className="w-2 h-2 rounded-full mr-2"
                  style={{ backgroundColor: 'rgba(255,255,255,0.3)' }}
                ></div>
                <span className="text-white text-xs">Dans l'entreprise</span>
              </div>
            </div>
            <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
              <Users className="h-8 w-8 text-white" />
            </div>
          </div>
        </div>

        {/* Carte 4 - Paiements en attente */}
        <div
          className="group relative overflow-hidden p-6 rounded-2xl shadow-xl transition-all duration-300"
          style={{ backgroundColor: `${theme.primary}99` }}
        >
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-white text-sm font-medium mb-1">En attente</p>
              <p className="text-3xl font-bold text-white">{stats.pendingPayments}</p>
              <div className="mt-2 flex items-center">
                <div
                  className="w-2 h-2 rounded-full mr-2"
                  style={{ backgroundColor: 'rgba(255,255,255,0.3)' }}
                ></div>
                <span className="text-white text-xs">À traiter</span>
              </div>
            </div>
            <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
              <Clock className="h-8 w-8 text-white" />
            </div>
          </div>
        </div>
      </div>

      {/* Payslips to Process */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Bulletins à traiter</h2>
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
              {(() => {
                const filteredPayslips = payslips.filter(p => !p.payments || p.payments.length === 0);
                return filteredPayslips.map((payslip) => (
                <tr key={payslip.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {payslip.employee?.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {payslip.payrun?.month}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    €{payslip.netSalary}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      getPaymentStatus(payslip) === 'PAYÉ'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {getPaymentStatus(payslip) === 'PAYÉ' ? (
                        <>
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Payé
                        </>
                      ) : (
                        <>
                          <Clock className="h-3 w-3 mr-1" />
                          En attente
                        </>
                      )}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    {getPaymentStatus(payslip) === 'PAYÉ' ? (
                      <div className="flex space-x-2">
                        {canDownloadPayslip(payslip) && (
                          <button
                            onClick={() => handleDownloadPayslip(payslip.id)}
                            className="text-green-600 hover:text-green-900"
                            title="Télécharger le bulletin"
                          >
                            <FileText className="h-5 w-5" />
                          </button>
                        )}
                        {canDownloadReceipt(payslip) && (
                          <button
                            onClick={() => handleDownloadReceipt(payslip.payments[0].id)}
                            className="text-blue-600 hover:text-blue-900"
                            title="Télécharger le reçu"
                          >
                            <Download className="h-5 w-5" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <button
                        onClick={() => handlePayment(payslip.id)}
                        disabled={processingPayment === payslip.id}
                        className="inline-flex items-center px-3 py-1 border border-transparent text-sm leading-5 font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
                      >
                        {processingPayment === payslip.id ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                            Traitement...
                          </>
                        ) : (
                          <>
                            <CreditCard className="h-4 w-4 mr-1" />
                            Payer
                          </>
                        )}
                      </button>
                    )}
                  </td>
                </tr>
                ));
              })()}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payments Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Historique des paiements</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Employé
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Montant
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Méthode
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
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {payment.payslip?.employee?.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    €{payment.payslip?.netSalary}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {payment.method === 'VIREMENT' ? 'Virement bancaire' :
                     payment.method === 'WAVE' ? 'Wave' :
                     payment.method === 'ORANGE_MONEY' ? 'Orange Money' :
                     payment.method === 'ESPECES' ? 'Espèces' :
                     payment.method}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      payment.status === 'COMPLETED'
                        ? 'bg-green-100 text-green-800'
                        : payment.status === 'FAILED'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {payment.status === 'COMPLETED' ? 'Terminé' : payment.status === 'FAILED' ? 'Échec' : 'En attente'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    {payment.status === 'COMPLETED' && (
                      <button
                        onClick={() => handleDownloadReceipt(payment.id)}
                        className="text-indigo-600 hover:text-indigo-900"
                      >
                        <Download className="h-5 w-5 mr-1 inline" />
                        Reçu
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Nouveau paiement
              </h3>

              <form onSubmit={handleCreate}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Bulletin de paie
                    </label>
                    <select
                      value={formData.payslipId}
                      onChange={handlePayslipChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                      required
                    >
                      <option value="">Sélectionner un bulletin</option>
                      {getUnpaidPayslips().map((payslip) => (
                        <option key={payslip.id} value={payslip.id}>
                          {payslip.employee?.name} - {payslip.payrun?.month} - €{payslip.netSalary}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedPayslip && (
                    <div className="bg-gray-50 p-4 rounded-md mb-4">
                      <h4 className="text-sm font-medium text-gray-900 mb-2">Détails du bulletin sélectionné</h4>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="font-medium">Employé:</span> {selectedPayslip.employee?.name}
                        </div>
                        <div>
                          <span className="font-medium">Période:</span> {selectedPayslip.payrun?.month}
                        </div>
                        <div>
                          <span className="font-medium">Salaire net:</span> €{selectedPayslip.netSalary}
                        </div>
                        <div>
                          <span className="font-medium">Statut:</span> {selectedPayslip.payments && selectedPayslip.payments.length > 0 ? 'Payé' : 'En attente'}
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Méthode de paiement
                    </label>
                    <select
                      value={formData.method}
                      onChange={(e) => setFormData({ ...formData, method: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                    >
                      <option value="VIREMENT">Virement bancaire</option>
                      <option value="WAVE">Wave</option>
                      <option value="ORANGE_MONEY">Orange Money</option>
                      <option value="ESPECES">Espèces</option>
                    </select>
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
                    className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md hover:bg-indigo-700"
                  >
                    Créer
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Payments;