import React, { useState, useEffect } from 'react';
import { employeeService } from '../../services/employeeService';
import { payrollService } from '../../services/payrollService';
import { Users, Search, Eye, Mail, Phone, CheckCircle, Clock, DollarSign, X, Calendar, MapPin, CreditCard } from 'lucide-react';

const Employees = () => {
  const [employees, setEmployees] = useState([]);
  const [payslips, setPayslips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);

  useEffect(() => {
    loadEmployees();
  }, []);

  const loadEmployees = async () => {
    try {
      setLoading(true);
      const [employeesResponse, payslipsResponse] = await Promise.all([
        employeeService.getAllEmployees(),
        payrollService.getAllPayslips()
      ]);
      setEmployees(employeesResponse.data || []);
      setPayslips(payslipsResponse.data || []);
    } catch (error) {
    } finally {
      setLoading(false);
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
      return { status: 'NO_PAYSLIP', text: 'Aucun bulletin', color: 'gray' };
    }

    const hasPayment = currentMonthPayslip.payments && currentMonthPayslip.payments.length > 0;
    return hasPayment
      ? { status: 'PAID', text: 'Payé', color: 'green' }
      : { status: 'PENDING', text: 'En attente', color: 'yellow' };
  };

  const filteredEmployees = employees.filter(employee =>
    !searchTerm ||
    employee.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    employee.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    employee.position?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <>
      {/* Employee Details Modal */}
      {showEmployeeModal && selectedEmployee && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4 rounded-t-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="h-16 w-16 rounded-full bg-white/20 flex items-center justify-center">
                    <span className="text-white font-bold text-2xl">
                      {selectedEmployee.name?.charAt(0)?.toUpperCase() || '?'}
                    </span>
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-white">{selectedEmployee.name || 'N/A'}</h2>
                    <p className="text-indigo-100">{selectedEmployee.position || 'Poste non défini'}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowEmployeeModal(false)}
                  className="text-white hover:bg-white/20 rounded-full p-2 transition-colors"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6">
              {/* Basic Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900 border-b border-gray-200 pb-2">
                    Informations personnelles
                  </h3>

                  <div className="space-y-3">
                    <div className="flex items-center space-x-3">
                      <Mail className="h-5 w-5 text-gray-400" />
                      <div>
                        <p className="text-sm text-gray-500">Email</p>
                        <p className="font-medium">{selectedEmployee.email || 'N/A'}</p>
                      </div>
                    </div>

                    {selectedEmployee.phone && (
                      <div className="flex items-center space-x-3">
                        <Phone className="h-5 w-5 text-gray-400" />
                        <div>
                          <p className="text-sm text-gray-500">Téléphone</p>
                          <p className="font-medium">{selectedEmployee.phone}</p>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center space-x-3">
                      <MapPin className="h-5 w-5 text-gray-400" />
                      <div>
                        <p className="text-sm text-gray-500">Département</p>
                        <p className="font-medium">{selectedEmployee.department?.name || 'N/A'}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900 border-b border-gray-200 pb-2">
                    Informations professionnelles
                  </h3>

                  <div className="space-y-3">
                    <div className="flex items-center space-x-3">
                      <CreditCard className="h-5 w-5 text-gray-400" />
                      <div>
                        <p className="text-sm text-gray-500">Salaire</p>
                        <p className="font-medium text-lg text-green-600">
                          {selectedEmployee.salary?.toLocaleString('fr-FR')} €
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3">
                      <Calendar className="h-5 w-5 text-gray-400" />
                      <div>
                        <p className="text-sm text-gray-500">Statut</p>
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          selectedEmployee.archived
                            ? 'bg-red-100 text-red-800'
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {selectedEmployee.archived ? 'Archivé' : 'Actif'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3">
                      <CheckCircle className="h-5 w-5 text-gray-400" />
                      <div>
                        <p className="text-sm text-gray-500">Paiement ce mois</p>
                        {(() => {
                          const paymentStatus = getEmployeePaymentStatus(selectedEmployee.id);
                          return (
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-${paymentStatus.color}-100 text-${paymentStatus.color}-800`}>
                              {paymentStatus.text}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Payslips */}
              <div className="border-t border-gray-200 pt-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Bulletins récents
                </h3>
                <div className="space-y-3">
                  {payslips
                    .filter(p => p.employeeId === selectedEmployee.id)
                    .slice(0, 3)
                    .map((payslip) => (
                      <div key={payslip.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                        <div className="flex items-center space-x-3">
                          <FileText className="h-5 w-5 text-gray-400" />
                          <div>
                            <p className="font-medium">Bulletin #{payslip.id}</p>
                            <p className="text-sm text-gray-500">
                              {new Date(payslip.createdAt).toLocaleDateString('fr-FR')}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-green-600">
                            {payslip.netSalary?.toLocaleString('fr-FR')} €
                          </p>
                          <p className="text-sm text-gray-500">
                            {payslip.payments && payslip.payments.length > 0 ? 'Payé' : 'En attente'}
                          </p>
                        </div>
                      </div>
                    ))}
                  {payslips.filter(p => p.employeeId === selectedEmployee.id).length === 0 && (
                    <p className="text-gray-500 text-center py-4">Aucun bulletin trouvé</p>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-gray-50 px-6 py-4 rounded-b-2xl flex justify-end space-x-3">
              <button
                onClick={() => setShowEmployeeModal(false)}
                className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Employés</h1>
          <p className="text-gray-600">Consultez la liste des employés</p>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Rechercher par nom, email ou poste..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 w-full"
          />
        </div>
      </div>

      {/* Employees List */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">
            Employés ({filteredEmployees.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          {filteredEmployees.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <Users className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">Aucun employé trouvé</h3>
              <p className="mt-1 text-sm text-gray-500">
                Aucun employé ne correspond à votre recherche.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-6">
              {filteredEmployees.map((employee) => (
                <div key={employee.id} className="bg-gray-50 rounded-lg p-6 hover:shadow-md transition-shadow">
                  <div className="flex items-center space-x-4">
                    <div className="flex-shrink-0">
                      <div className="h-12 w-12 rounded-full bg-indigo-500 flex items-center justify-center">
                        <span className="text-white font-semibold text-lg">
                          {employee.name?.charAt(0)?.toUpperCase() || '?'}
                        </span>
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-semibold text-gray-900 truncate">
                        {employee.name || 'N/A'}
                      </h3>
                      <p className="text-sm text-gray-600 truncate">
                        {employee.position || 'Poste non défini'}
                      </p>
                      <p className="text-sm text-gray-500 truncate">
                        {employee.department?.name || 'Département non défini'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    {employee.email && (
                      <div className="flex items-center text-sm text-gray-600">
                        <Mail className="h-4 w-4 mr-2" />
                        <span className="truncate">{employee.email}</span>
                      </div>
                    )}
                    {employee.phone && (
                      <div className="flex items-center text-sm text-gray-600">
                        <Phone className="h-4 w-4 mr-2" />
                        <span>{employee.phone}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-sm text-gray-600">
                        <span className="font-medium">Salaire:</span> {employee.salary?.toLocaleString('fr-FR')} €
                      </div>
                      <div className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        employee.archived
                          ? 'bg-red-100 text-red-800'
                          : 'bg-green-100 text-green-800'
                      }`}>
                        {employee.archived ? 'Archivé' : 'Actif'}
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-gray-600">
                        <span className="font-medium">Statut paiement:</span>
                      </div>
                      {(() => {
                        const paymentStatus = getEmployeePaymentStatus(employee.id);
                        return (
                          <div className={`inline-flex items-center px-2 py-1 text-xs font-semibold rounded-full bg-${paymentStatus.color}-100 text-${paymentStatus.color}-800`}>
                            {paymentStatus.status === 'PAID' && <CheckCircle className="h-3 w-3 mr-1" />}
                            {paymentStatus.status === 'PENDING' && <Clock className="h-3 w-3 mr-1" />}
                            {paymentStatus.text}
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="mt-4">
                    <button
                      onClick={() => {
                        setSelectedEmployee(employee);
                        setShowEmployeeModal(true);
                      }}
                      className="w-full inline-flex items-center justify-center px-3 py-2 border border-gray-300 text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                    >
                      <Eye className="h-4 w-4 mr-2" />
                      Voir détails
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
    </>
  );
};

export default Employees;