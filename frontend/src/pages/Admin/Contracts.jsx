import React, { useState, useEffect } from 'react';
import { contractService } from '../../services/contractService';
import { employeeService } from '../../services/employeeService';
import { useCompanyTheme } from '../../hooks/useCompanyTheme';
import { useCompany } from '../../hooks/useCompany';
import { Plus, FileText, Calendar, Edit, ChevronLeft, ChevronRight, Download } from 'lucide-react';

const Contracts = () => {
  const theme = useCompanyTheme();
  const { company } = useCompany();
  const [contracts, setContracts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingContract, setEditingContract] = useState(null);
  const [viewingContract, setViewingContract] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalContracts, setTotalContracts] = useState(0);

  const itemsPerPage = 8; // 8 contrats par page pour une grille 4x2

  const formatCurrency = (amount, currency = 'XOF') => {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const [formData, setFormData] = useState({
    type: '',
    startDate: '',
    endDate: '',
    salary: '',
    employeeId: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async (page = 1) => {
    try {
      setLoading(true);
      const [contractResponse, employeeResponse] = await Promise.all([
        contractService.getAllContracts({ page, limit: itemsPerPage }),
        employeeService.getAllEmployees()
      ]);

      if (contractResponse.success) {
        setContracts(contractResponse.data.contracts || []);
        setTotalPages(contractResponse.data.totalPages || 1);
        setTotalContracts(contractResponse.data.total || 0);
        setCurrentPage(page);
      }

      setEmployees(employeeResponse.data || []);
    } catch (error) {
      setContracts([]);
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await contractService.createContract(formData);
      setShowCreateModal(false);
      resetForm();
      loadData();
    } catch (error) {
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await contractService.updateContract(editingContract.id, formData);
      setEditingContract(null);
      resetForm();
      loadData();
    } catch (error) {
    }
  };

  const resetForm = () => {
    setFormData({
      type: '',
      startDate: '',
      endDate: '',
      salary: '',
      employeeId: '',
    });
  };


  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      loadData(page);
    }
  };

  const handleDownloadContract = async (contractId, employeeName) => {
    try {
      const blob = await contractService.downloadContractPDF(contractId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `contrat-${employeeName.replace(/\s+/g, '-').toLowerCase()}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
    }
  };

  const handleViewContract = (contract) => {
    setViewingContract(contract);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2" style={{ borderColor: theme.primary }}></div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Gestion des Contrats</h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white transition-all duration-300 transform hover:scale-105"
          style={{ background: `linear-gradient(to right, ${theme.primary}, ${theme.secondary})` }}
        >
          <Plus className="h-5 w-5 mr-2" />
          Nouveau Contrat
        </button>
      </div>

      {/* Contracts Grid */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Contrats</h2>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {contracts.map((contract) => (
              <div key={contract.id} className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center cursor-pointer" onClick={() => handleViewContract(contract)}>
                    <div className="h-12 w-12 rounded-full flex items-center justify-center mr-4 hover:scale-110 transition-transform duration-200" style={{ backgroundColor: `${theme.primary}20` }}>
                      <FileText className="h-6 w-6 hover:opacity-80 transition-opacity duration-200" style={{ color: theme.primary }} />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 hover:text-blue-600 transition-colors duration-200">{contract.employee?.name}</h3>
                      <p className="text-sm text-gray-500">{contract.type}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Date de début:</span>
                    <span className="font-medium text-gray-900">{new Date(contract.startDate).toLocaleDateString('fr-FR')}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Date de fin:</span>
                    <span className="font-medium text-gray-900">
                      {contract.endDate ? new Date(contract.endDate).toLocaleDateString('fr-FR') : 'Indéterminé'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Salaire:</span>
                    <span className="font-medium text-gray-900">{formatCurrency(contract.salary, company?.currency)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Durée:</span>
                    <span className="font-medium text-gray-900">
                      {contract.endDate
                        ? `${Math.ceil((new Date(contract.endDate) - new Date(contract.startDate)) / (1000 * 60 * 60 * 24))} jours`
                        : 'Indéterminé'
                      }
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-center mt-6 pt-4 border-t border-gray-100">
                  <button
                    onClick={() => handleDownloadContract(contract.id, contract.employee?.name)}
                    className="flex items-center space-x-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors duration-200"
                  >
                    <Download className="h-4 w-4" />
                    <span className="text-sm font-medium">Télécharger</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {contracts.length === 0 && !loading && (
            <div className="text-center py-12">
              <FileText className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">Aucun contrat trouvé</h3>
              <p className="mt-1 text-sm text-gray-500">
                Commencez par créer le premier contrat.
              </p>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-gray-50 px-6 py-4 border-t border-gray-200">
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-700">
                Affichage de {((currentPage - 1) * itemsPerPage) + 1} à {Math.min(currentPage * itemsPerPage, totalContracts)} sur {totalContracts} contrat{totalContracts > 1 ? 's' : ''}
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const page = Math.max(1, Math.min(totalPages - 4, currentPage - 2)) + i;
                  if (page > totalPages) return null;

                  return (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      className={`px-3 py-2 rounded-lg border transition-colors duration-200 ${
                        page === currentPage
                          ? 'border-blue-500 bg-blue-50 text-blue-600'
                          : 'border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {page}
                    </button>
                  );
                })}

                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {(showCreateModal || editingContract) && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                {editingContract ? 'Modifier le contrat' : 'Nouveau contrat'}
              </h3>

              <form onSubmit={editingContract ? handleUpdate : handleCreate}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Employé
                    </label>
                    <select
                      value={formData.employeeId}
                      onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-300"
                      style={{
                        '--tw-ring-color': theme.primary,
                        borderColor: theme.primary
                      }}
                      required
                    >
                      <option value="">Sélectionner un employé</option>
                      {employees.map((employee) => (
                        <option key={employee.id} value={employee.id}>
                          {employee.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Type de contrat
                    </label>
                    <input
                      type="text"
                      value={formData.type}
                      onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-300"
                      style={{
                        '--tw-ring-color': theme.primary,
                        borderColor: theme.primary
                      }}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Date de début
                      </label>
                      <input
                        type="date"
                        value={formData.startDate}
                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-300"
                        style={{
                          '--tw-ring-color': theme.primary,
                          borderColor: theme.primary
                        }}
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Date de fin
                      </label>
                      <input
                        type="date"
                        value={formData.endDate}
                        onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-300"
                        style={{
                          '--tw-ring-color': theme.primary,
                          borderColor: theme.primary
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Salaire ({company?.currency || 'XOF'})
                    </label>
                    <input
                      type="number"
                      value={formData.salary}
                      onChange={(e) => setFormData({ ...formData, salary: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-300"
                      style={{
                        '--tw-ring-color': theme.primary,
                        borderColor: theme.primary
                      }}
                      required
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-3 mt-6">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateModal(false);
                      setEditingContract(null);
                      resetForm();
                    }}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium text-white border border-transparent rounded-md transition-all duration-300"
                    style={{ background: `linear-gradient(to right, ${theme.primary}, ${theme.secondary})` }}
                  >
                    {editingContract ? 'Modifier' : 'Créer'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* View Contract Modal */}
      {viewingContract && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 max-w-4xl shadow-lg rounded-md bg-white">
            <div className="mt-3">
              {/* Company Header */}
              <div className="mb-6 p-4 rounded-lg" style={{ background: `linear-gradient(to right, ${theme.primary}10, ${theme.secondary}10)` }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    {company?.logo && (
                      <img
                        src={company.logo.startsWith('http') ? company.logo : `/uploads/logos/${company.logo}`}
                        alt="Logo entreprise"
                        className="h-12 w-12 rounded-lg object-cover"
                      />
                    )}
                    <div>
                      <h2 className="text-xl font-bold text-gray-900">{company?.name || 'Entreprise'}</h2>
                      <p className="text-sm text-gray-600">Contrat de {viewingContract.employee?.name}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setViewingContract(null)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <span className="text-2xl">&times;</span>
                  </button>
                </div>
              </div>

              <div className="mb-4">
                <h3 className="text-xl font-bold text-gray-900">Détails du Contrat</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Informations Employé */}
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="text-lg font-semibold text-gray-900 mb-3">Informations de l'Employé</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Nom:</span>
                      <span className="font-medium">{viewingContract.employee?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Matricule:</span>
                      <span className="font-medium">{viewingContract.employee?.matricule || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Poste:</span>
                      <span className="font-medium">{viewingContract.employee?.position}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Email:</span>
                      <span className="font-medium">{viewingContract.employee?.email || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Téléphone:</span>
                      <span className="font-medium">{viewingContract.employee?.phone || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Adresse:</span>
                      <span className="font-medium">{viewingContract.employee?.address || 'N/A'}</span>
                    </div>
                  </div>
                </div>

                {/* Informations Contrat */}
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="text-lg font-semibold text-gray-900 mb-3">Informations du Contrat</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Type:</span>
                      <span className="font-medium">{viewingContract.type}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Date de début:</span>
                      <span className="font-medium">{new Date(viewingContract.startDate).toLocaleDateString('fr-FR')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Date de fin:</span>
                      <span className="font-medium">
                        {viewingContract.endDate ? new Date(viewingContract.endDate).toLocaleDateString('fr-FR') : 'Indéterminé'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Salaire:</span>
                      <span className="font-medium">{formatCurrency(viewingContract.salary, company?.currency)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Durée:</span>
                      <span className="font-medium">
                        {viewingContract.endDate
                          ? `${Math.ceil((new Date(viewingContract.endDate) - new Date(viewingContract.startDate)) / (1000 * 60 * 60 * 24))} jours`
                          : 'Indéterminé'
                        }
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Statut:</span>
                      <span className="font-medium text-green-600">Actif</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Conditions du contrat */}
              <div className="mt-6 bg-gray-50 p-4 rounded-lg">
                <h4 className="text-lg font-semibold text-gray-900 mb-3">Conditions du Contrat</h4>
                <div className="text-sm text-gray-700 space-y-2">
                  <p><strong>1. OBJET DU CONTRAT</strong></p>
                  <p>Le présent contrat a pour objet de définir les conditions d'emploi de {viewingContract.employee?.name} en qualité de {viewingContract.employee?.position}.</p>

                  <p><strong>2. DURÉE DU CONTRAT</strong></p>
                  <p>Le présent contrat {viewingContract.endDate ? 'est conclu pour une durée déterminée' : 'est conclu pour une durée indéterminée'} commençant le {new Date(viewingContract.startDate).toLocaleDateString('fr-FR')}{viewingContract.endDate ? ` et se terminant le ${new Date(viewingContract.endDate).toLocaleDateString('fr-FR')}` : ''}.</p>

                  <p><strong>3. RÉMUNÉRATION</strong></p>
                  <p>L'employé percevra une rémunération mensuelle de {formatCurrency(viewingContract.salary, company?.currency)}.</p>

                  <p><strong>4. HORAIRES DE TRAVAIL</strong></p>
                  <p>Les horaires de travail sont ceux en vigueur dans l'entreprise.</p>

                  <p><strong>5. CONGÉS</strong></p>
                  <p>L'employé bénéficie des congés légaux selon la législation en vigueur.</p>
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <button
                  onClick={() => setViewingContract(null)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200"
                >
                  Fermer
                </button>
                <button
                  onClick={() => {
                    handleDownloadContract(viewingContract.id, viewingContract.employee?.name);
                    setViewingContract(null);
                  }}
                  className="flex items-center space-x-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors duration-200"
                >
                  <Download className="h-4 w-4" />
                  <span className="text-sm font-medium">Télécharger PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Contracts;