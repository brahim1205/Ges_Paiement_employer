import React, { useState, useEffect } from 'react';
import { paymentService } from '../../services/paymentService';
import { payrollService } from '../../services/payrollService';
import { employeeService } from '../../services/employeeService';
import { Plus, Download, CreditCard, FileText, CheckCircle, Clock, DollarSign, Users } from 'lucide-react';
import { useNotifications } from '../../hooks/useNotifications';

const Payments = () => {
  const [employees, setEmployees] = useState([]);
  const [payslips, setPayslips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingPayment, setProcessingPayment] = useState(null);
  const { addNotification } = useNotifications();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [employeeResponse, payslipResponse] = await Promise.all([
        employeeService.getAllEmployees(),
        payrollService.getAllPayslips()
      ]);


      setEmployees(employeeResponse.data?.data || []);
      setPayslips(payslipResponse.data?.data || []);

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
        method: 'BANK_TRANSFER'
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

  const getEmployeePaymentStatus = (employeeId) => {
    const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM format
    const employeePayslips = payslips.filter(p => p.employeeId === employeeId);

    // Find payslip for current month
    const currentMonthPayslip = employeePayslips.find(p =>
      p.payrun?.month === currentMonth
    );

    if (!currentMonthPayslip) {
      return { status: 'NO_PAYSLIP', text: 'Aucun bulletin', color: 'gray', payslip: null };
    }

    const hasPayment = currentMonthPayslip.payments && currentMonthPayslip.payments.length > 0;
    return hasPayment
      ? { status: 'PAID', text: 'Payé', color: 'green', payslip: currentMonthPayslip }
      : { status: 'PENDING', text: 'En attente', color: 'yellow', payslip: currentMonthPayslip };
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
      </div>

      {/* Employees to Process */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Employés à payer - {new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Employé
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Poste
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
              {employees.map((employee) => {
                const paymentStatus = getEmployeePaymentStatus(employee.id);
                return (
                  <tr key={employee.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {employee.name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {employee.position}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      €{paymentStatus.payslip?.netSalary || 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        paymentStatus.color === 'green'
                          ? 'bg-green-100 text-green-800'
                          : paymentStatus.color === 'yellow'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {paymentStatus.status === 'PAID' ? (
                          <>
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Payé
                          </>
                        ) : paymentStatus.status === 'PENDING' ? (
                          <>
                            <Clock className="h-3 w-3 mr-1" />
                            En attente
                          </>
                        ) : (
                          <>
                            <Clock className="h-3 w-3 mr-1" />
                            Aucun bulletin
                          </>
                        )}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      {paymentStatus.status === 'PAID' ? (
                        <div className="flex space-x-2">
                          {canDownloadPayslip(paymentStatus.payslip) && (
                            <button
                              onClick={() => handleDownloadPayslip(paymentStatus.payslip.id)}
                              className="text-green-600 hover:text-green-900"
                              title="Télécharger le bulletin"
                            >
                              <FileText className="h-5 w-5" />
                            </button>
                          )}
                          {canDownloadReceipt(paymentStatus.payslip) && (
                            <button
                              onClick={() => handleDownloadReceipt(paymentStatus.payslip.payments[0].id)}
                              className="text-blue-600 hover:text-blue-900"
                              title="Télécharger le reçu"
                            >
                              <Download className="h-5 w-5" />
                            </button>
                          )}
                        </div>
                      ) : paymentStatus.status === 'PENDING' ? (
                        <button
                          onClick={() => handlePayment(paymentStatus.payslip.id)}
                          disabled={processingPayment === paymentStatus.payslip.id}
                          className="inline-flex items-center px-3 py-1 border border-transparent text-sm leading-5 font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
                        >
                          {processingPayment === paymentStatus.payslip.id ? (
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
                      ) : (
                        <span className="text-gray-500 text-sm">Aucun bulletin disponible</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Payments;