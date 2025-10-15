import React, { useState, useEffect } from 'react';
import { Calendar, Users, Search, Filter, Plus, Edit, Trash2, CheckCircle, XCircle, Clock, DollarSign, Eye } from 'lucide-react';
import { useCompany } from '../../hooks/useCompany';
import { useCompanyTheme } from '../../hooks/useCompanyTheme';
import { employeeService } from '../../services/employeeService';

const ManualAttendance = () => {
  const { company } = useCompany();
  const theme = useCompanyTheme();
  const [manualAttendances, setManualAttendances] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [filters, setFilters] = useState({
    employeeId: '',
    startDate: '',
    endDate: '',
    status: ''
  });
  const [showFilters, setShowFilters] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedAttendance, setSelectedAttendance] = useState(null);
  const [attendanceForm, setAttendanceForm] = useState({
    employeeId: '',
    date: '',
    status: 'PRESENT',
    hoursWorked: '',
    missionStatus: '',
    amount: '',
    notes: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const itemsPerPage = 10;

  const loadManualAttendances = async (page = 1, searchFilters = {}) => {
    try {
      setLoading(true);

      const response = await employeeService.getManualAttendances({
        page,
        limit: itemsPerPage,
        ...searchFilters
      });

      if (response.success) {
        setManualAttendances(response.data.manualAttendances || []);
        setTotalPages(response.data.totalPages || 1);
        setTotalRecords(response.data.total || 0);
        setCurrentPage(page);
      }
    } catch (error) {
      setManualAttendances([]);
    } finally {
      setLoading(false);
    }
  };

  const loadEmployees = async () => {
    try {
      const response = await employeeService.getAllEmployees();
      if (response.success) {
        setEmployees(response.data.employees || []);
      }
    } catch (error) {
    }
  };

  const validateForm = () => {
    const errors = {};

    if (!attendanceForm.employeeId) {
      errors.employeeId = 'Employé requis';
    }

    if (!attendanceForm.date) {
      errors.date = 'Date requise';
    }

    if (!attendanceForm.status) {
      errors.status = 'Statut requis';
    }

    // Validation spécifique selon le type d'employé
    const selectedEmployee = employees.find(emp => emp.id.toString() === attendanceForm.employeeId.toString());
    if (selectedEmployee) {
      if (selectedEmployee.contractType === 'HONORAIRE' && attendanceForm.status === 'PARTIAL' && !attendanceForm.hoursWorked) {
        errors.hoursWorked = 'Heures travaillées requises pour les honoraires';
      }

      if (selectedEmployee.contractType === 'PRESTATAIRE' && attendanceForm.missionStatus === 'VALIDE_PAIEMENT' && !attendanceForm.amount) {
        errors.amount = 'Montant requis pour les missions validées';
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateAttendance = async () => {
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const attendanceData = {
        ...attendanceForm,
        employeeId: parseInt(attendanceForm.employeeId),
        hoursWorked: attendanceForm.hoursWorked ? parseFloat(attendanceForm.hoursWorked) : undefined,
        amount: attendanceForm.amount ? parseFloat(attendanceForm.amount) : undefined,
      };

      // Remove empty fields
      Object.keys(attendanceData).forEach(key => {
        if (attendanceData[key] === undefined || attendanceData[key] === '') {
          delete attendanceData[key];
        }
      });

      await employeeService.createManualAttendance(attendanceData);

      // Reset form and close modal
      setAttendanceForm({
        employeeId: '',
        date: '',
        status: 'PRESENT',
        hoursWorked: '',
        missionStatus: '',
        amount: '',
        notes: ''
      });
      setFormErrors({});
      setShowCreateModal(false);

      // Reload attendances
      loadManualAttendances(currentPage, filters);
    } catch (error) {
      alert('Erreur lors de la création du pointage: ' + (error.response?.data?.message || error.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditAttendance = async () => {
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const attendanceData = {
        ...attendanceForm,
        hoursWorked: attendanceForm.hoursWorked ? parseFloat(attendanceForm.hoursWorked) : undefined,
        amount: attendanceForm.amount ? parseFloat(attendanceForm.amount) : undefined,
      };

      // Remove empty fields
      Object.keys(attendanceData).forEach(key => {
        if (attendanceData[key] === undefined || attendanceData[key] === '') {
          delete attendanceData[key];
        }
      });

      await employeeService.updateManualAttendance(selectedAttendance.id, attendanceData);

      setShowEditModal(false);
      setSelectedAttendance(null);
      loadManualAttendances(currentPage, filters);
    } catch (error) {
      alert('Erreur lors de la modification: ' + (error.response?.data?.message || error.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAttendance = async (id) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer ce pointage ?')) {
      try {
        await employeeService.deleteManualAttendance(id);
        loadManualAttendances(currentPage, filters);
      } catch (error) {
        alert('Erreur lors de la suppression');
      }
    }
  };

  const handleValidateAttendance = async (id) => {
    try {
      await employeeService.updateManualAttendance(id, { validate: true });
      loadManualAttendances(currentPage, filters);
    } catch (error) {
      alert('Erreur lors de la validation');
    }
  };

  const handleFormChange = (field, value) => {
    setAttendanceForm(prev => ({
      ...prev,
      [field]: value
    }));

    // Clear error for this field when user starts typing
    if (formErrors[field]) {
      setFormErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const openEditModal = (attendance) => {
    setSelectedAttendance(attendance);
    setAttendanceForm({
      employeeId: attendance.employeeId.toString(),
      date: attendance.date.split('T')[0],
      status: attendance.status,
      hoursWorked: attendance.hoursWorked || '',
      missionStatus: attendance.missionStatus || '',
      amount: attendance.amount || '',
      notes: attendance.notes || ''
    });
    setShowEditModal(true);
  };

  useEffect(() => {
    loadManualAttendances(1, filters);
    loadEmployees();
  }, []);

  const handleSearch = () => {
    loadManualAttendances(1, filters);
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const clearFilters = () => {
    setFilters({
      employeeId: '',
      startDate: '',
      endDate: '',
      status: ''
    });
    loadManualAttendances(1, {});
  };

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      loadManualAttendances(page, filters);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'PRESENT': return 'bg-green-100 text-green-800';
      case 'ABSENT': return 'bg-red-100 text-red-800';
      case 'PARTIAL': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'PRESENT': return 'Présent';
      case 'ABSENT': return 'Absent';
      case 'PARTIAL': return 'Partiel';
      default: return status;
    }
  };

  const getMissionStatusColor = (status) => {
    switch (status) {
      case 'EN_COURS': return 'bg-blue-100 text-blue-800';
      case 'TERMINE': return 'bg-yellow-100 text-yellow-800';
      case 'VALIDE_PAIEMENT': return 'bg-green-100 text-green-800';
      case 'ANNULE': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getMissionStatusText = (status) => {
    switch (status) {
      case 'EN_COURS': return 'En cours';
      case 'TERMINE': return 'Terminé';
      case 'VALIDE_PAIEMENT': return 'Validé pour paiement';
      case 'ANNULE': return 'Annulé';
      default: return status;
    }
  };

  if (loading && manualAttendances.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-200 border-t-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 text-lg font-medium">Chargement des pointages manuels...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="w-full space-y-6">

        {/* Header */}
        <div className="bg-white/80 backdrop-blur-sm p-8 rounded-2xl shadow-xl border border-white border-opacity-20">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="p-3 rounded-xl mr-4" style={{ background: `linear-gradient(to right, ${theme.primary}, ${theme.secondary})` }}>
                <Calendar className="h-8 w-8 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2">Pointages Manuels</h1>
                <p className="text-gray-600 text-lg">{totalRecords} pointage{totalRecords > 1 ? 's' : ''} enregistré{totalRecords > 1 ? 's' : ''}</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center space-x-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors duration-200"
              >
                <Filter className="h-4 w-4" />
                <span className="text-sm font-medium">Filtres</span>
              </button>
              <button
                onClick={() => {
                  loadEmployees();
                  setShowCreateModal(true);
                }}
                className="flex items-center space-x-2 px-6 py-3 rounded-xl text-white font-medium transition-all duration-300 transform hover:scale-105"
                style={{ background: `linear-gradient(to right, ${theme.primary}, ${theme.secondary})` }}
              >
                <Plus className="h-5 w-5" />
                <span>Nouveau Pointage</span>
              </button>
            </div>
          </div>
        </div>

        {/* Filters */}
        {showFilters && (
          <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl shadow-xl border border-white border-opacity-20">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Employé</label>
                <select
                  value={filters.employeeId}
                  onChange={(e) => handleFilterChange('employeeId', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">Tous les employés</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.name} ({employee.matricule})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Date début</label>
                <input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => handleFilterChange('startDate', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Date fin</label>
                <input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => handleFilterChange('endDate', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Statut</label>
                <select
                  value={filters.status}
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">Tous les statuts</option>
                  <option value="PRESENT">Présent</option>
                  <option value="ABSENT">Absent</option>
                  <option value="PARTIAL">Partiel</option>
                </select>
              </div>
            </div>
            <div className="flex justify-between items-center mt-4">
              <button
                onClick={clearFilters}
                className="flex items-center space-x-2 px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors duration-200"
              >
                <XCircle className="h-4 w-4" />
                <span>Effacer les filtres</span>
              </button>
              <button
                onClick={handleSearch}
                className="px-6 py-2 rounded-lg text-white font-medium transition-all duration-300"
                style={{ background: `linear-gradient(to right, ${theme.primary}, ${theme.secondary})` }}
              >
                Rechercher
              </button>
            </div>
          </div>
        )}

        {/* Manual Attendances Table */}
        <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white border-opacity-20 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Employé
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Statut
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Heures/Mission
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Enregistré par
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {manualAttendances.map((attendance) => (
                  <tr key={attendance.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10">
                          <div className="h-10 w-10 rounded-full flex items-center justify-center" style={{ backgroundColor: `${theme.primary}20` }}>
                            <span className="text-sm font-medium" style={{ color: theme.primary }}>
                              {attendance.employee?.name?.charAt(0)?.toUpperCase() || 'U'}
                            </span>
                          </div>
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">
                            {attendance.employee?.name}
                          </div>
                          <div className="text-sm text-gray-500">
                            {attendance.employee?.matricule}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {new Date(attendance.date).toLocaleDateString('fr-FR')}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(attendance.status)}`}>
                        {getStatusText(attendance.status)}
                      </span>
                      {attendance.missionStatus && (
                        <div className="mt-1">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getMissionStatusColor(attendance.missionStatus)}`}>
                            {getMissionStatusText(attendance.missionStatus)}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {attendance.hoursWorked && (
                        <div className="flex items-center">
                          <Clock className="h-4 w-4 mr-1 text-gray-400" />
                          {attendance.hoursWorked}h
                        </div>
                      )}
                      {attendance.amount && (
                        <div className="flex items-center mt-1">
                          <DollarSign className="h-4 w-4 mr-1 text-gray-400" />
                          {company?.currency || 'XOF'} {attendance.amount.toLocaleString()}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {attendance.recorder?.email}
                      {attendance.validatedAt && (
                        <div className="text-xs text-green-600 mt-1">
                          Validé par {attendance.validator?.email}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => openEditModal(attendance)}
                          className="text-blue-600 hover:text-blue-900 p-1"
                          title="Modifier"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        {!attendance.validatedAt && (
                          <button
                            onClick={() => handleValidateAttendance(attendance.id)}
                            className="text-green-600 hover:text-green-900 p-1"
                            title="Valider"
                          >
                            <CheckCircle className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteAttendance(attendance.id)}
                          className="text-red-600 hover:text-red-900 p-1"
                          title="Supprimer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {manualAttendances.length === 0 && !loading && (
            <div className="text-center py-12">
              <Calendar className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">Aucun pointage manuel trouvé</h3>
              <p className="mt-1 text-sm text-gray-500">
                {Object.values(filters).some(v => v) ? 'Essayez de modifier vos filtres.' : 'Commencez par créer un pointage manuel.'}
              </p>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white/80 backdrop-blur-sm px-6 py-4 rounded-2xl shadow-xl border border-white border-opacity-20">
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-700">
                Affichage de {((currentPage - 1) * itemsPerPage) + 1} à {Math.min(currentPage * itemsPerPage, totalRecords)} sur {totalRecords} pointage{totalRecords > 1 ? 's' : ''}
              </div>
              <div className="flex items-center space-x-2">
                {/* Pagination buttons */}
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
              </div>
            </div>
          </div>
        )}

        {/* Create Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold text-gray-900">Nouveau Pointage Manuel</h2>
                  <button
                    onClick={() => setShowCreateModal(false)}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors duration-200"
                  >
                    <XCircle className="h-5 w-5" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Employee */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Employé <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={attendanceForm.employeeId}
                        onChange={(e) => handleFormChange('employeeId', e.target.value)}
                        className={`w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          formErrors.employeeId ? 'border-red-500' : 'border-gray-300'
                        }`}
                      >
                        <option value="">Sélectionner un employé</option>
                        {employees.map((employee) => (
                          <option key={employee.id} value={employee.id}>
                            {employee.name} ({employee.matricule}) - {employee.contractType}
                          </option>
                        ))}
                      </select>
                      {formErrors.employeeId && (
                        <p className="mt-1 text-xs text-red-600">{formErrors.employeeId}</p>
                      )}
                    </div>

                    {/* Date */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Date <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={attendanceForm.date}
                        onChange={(e) => handleFormChange('date', e.target.value)}
                        className={`w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          formErrors.date ? 'border-red-500' : 'border-gray-300'
                        }`}
                      />
                      {formErrors.date && (
                        <p className="mt-1 text-xs text-red-600">{formErrors.date}</p>
                      )}
                    </div>

                    {/* Status */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Statut <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={attendanceForm.status}
                        onChange={(e) => handleFormChange('status', e.target.value)}
                        className={`w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          formErrors.status ? 'border-red-500' : 'border-gray-300'
                        }`}
                      >
                        <option value="PRESENT">Présent</option>
                        <option value="ABSENT">Absent</option>
                        <option value="PARTIAL">Partiel (honoraires)</option>
                      </select>
                      {formErrors.status && (
                        <p className="mt-1 text-xs text-red-600">{formErrors.status}</p>
                      )}
                    </div>

                    {/* Hours Worked */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Heures travaillées
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        value={attendanceForm.hoursWorked}
                        onChange={(e) => handleFormChange('hoursWorked', e.target.value)}
                        className={`w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          formErrors.hoursWorked ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="8.5"
                      />
                      {formErrors.hoursWorked && (
                        <p className="mt-1 text-xs text-red-600">{formErrors.hoursWorked}</p>
                      )}
                    </div>

                    {/* Mission Status */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Statut de mission (prestataires)
                      </label>
                      <select
                        value={attendanceForm.missionStatus}
                        onChange={(e) => handleFormChange('missionStatus', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="">Non applicable</option>
                        <option value="EN_COURS">En cours</option>
                        <option value="TERMINE">Terminé</option>
                        <option value="VALIDE_PAIEMENT">Validé pour paiement</option>
                        <option value="ANNULE">Annulé</option>
                      </select>
                    </div>

                    {/* Amount */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Montant ({company?.currency || 'XOF'})
                      </label>
                      <input
                        type="number"
                        value={attendanceForm.amount}
                        onChange={(e) => handleFormChange('amount', e.target.value)}
                        className={`w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          formErrors.amount ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="50000"
                      />
                      {formErrors.amount && (
                        <p className="mt-1 text-xs text-red-600">{formErrors.amount}</p>
                      )}
                    </div>

                    {/* Notes */}
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Notes
                      </label>
                      <textarea
                        value={attendanceForm.notes}
                        onChange={(e) => handleFormChange('notes', e.target.value)}
                        rows="3"
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="Notes supplémentaires..."
                      />
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
                    <button
                      onClick={() => setShowCreateModal(false)}
                      className="px-4 py-2 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors duration-200"
                      disabled={isSubmitting}
                    >
                      Annuler
                    </button>
                    <button
                      onClick={handleCreateAttendance}
                      disabled={isSubmitting}
                      className="flex items-center space-x-2 px-4 py-2 text-sm text-white rounded-lg transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                      style={{ background: `linear-gradient(to right, ${theme.primary}, ${theme.secondary})` }}
                    >
                      {isSubmitting ? (
                        <>
                          <div className="animate-spin rounded-full h-3 w-3 border border-white border-t-transparent"></div>
                          <span>Création...</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3 w-3" />
                          <span>Créer le pointage</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Edit Modal */}
        {showEditModal && selectedAttendance && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold text-gray-900">Modifier le Pointage</h2>
                  <button
                    onClick={() => {
                      setShowEditModal(false);
                      setSelectedAttendance(null);
                    }}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors duration-200"
                  >
                    <XCircle className="h-5 w-5" />
                  </button>
                </div>

                <div className="space-y-4">
                  {/* Same form as create modal */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Employee (disabled) */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Employé
                      </label>
                      <select
                        value={attendanceForm.employeeId}
                        disabled
                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 text-gray-500"
                      >
                        {employees.map((employee) => (
                          <option key={employee.id} value={employee.id}>
                            {employee.name} ({employee.matricule}) - {employee.contractType}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Date (disabled) */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Date
                      </label>
                      <input
                        type="date"
                        value={attendanceForm.date}
                        disabled
                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 text-gray-500"
                      />
                    </div>

                    {/* Status */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Statut <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={attendanceForm.status}
                        onChange={(e) => handleFormChange('status', e.target.value)}
                        className={`w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          formErrors.status ? 'border-red-500' : 'border-gray-300'
                        }`}
                      >
                        <option value="PRESENT">Présent</option>
                        <option value="ABSENT">Absent</option>
                        <option value="PARTIAL">Partiel (honoraires)</option>
                      </select>
                      {formErrors.status && (
                        <p className="mt-1 text-xs text-red-600">{formErrors.status}</p>
                      )}
                    </div>

                    {/* Hours Worked */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Heures travaillées
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        value={attendanceForm.hoursWorked}
                        onChange={(e) => handleFormChange('hoursWorked', e.target.value)}
                        className={`w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          formErrors.hoursWorked ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="8.5"
                      />
                      {formErrors.hoursWorked && (
                        <p className="mt-1 text-xs text-red-600">{formErrors.hoursWorked}</p>
                      )}
                    </div>

                    {/* Mission Status */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Statut de mission (prestataires)
                      </label>
                      <select
                        value={attendanceForm.missionStatus}
                        onChange={(e) => handleFormChange('missionStatus', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="">Non applicable</option>
                        <option value="EN_COURS">En cours</option>
                        <option value="TERMINE">Terminé</option>
                        <option value="VALIDE_PAIEMENT">Validé pour paiement</option>
                        <option value="ANNULE">Annulé</option>
                      </select>
                    </div>

                    {/* Amount */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Montant ({company?.currency || 'XOF'})
                      </label>
                      <input
                        type="number"
                        value={attendanceForm.amount}
                        onChange={(e) => handleFormChange('amount', e.target.value)}
                        className={`w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          formErrors.amount ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="50000"
                      />
                      {formErrors.amount && (
                        <p className="mt-1 text-xs text-red-600">{formErrors.amount}</p>
                      )}
                    </div>

                    {/* Notes */}
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Notes
                      </label>
                      <textarea
                        value={attendanceForm.notes}
                        onChange={(e) => handleFormChange('notes', e.target.value)}
                        rows="3"
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="Notes supplémentaires..."
                      />
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
                    <button
                      onClick={() => {
                        setShowEditModal(false);
                        setSelectedAttendance(null);
                      }}
                      className="px-4 py-2 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors duration-200"
                      disabled={isSubmitting}
                    >
                      Annuler
                    </button>
                    <button
                      onClick={handleEditAttendance}
                      disabled={isSubmitting}
                      className="flex items-center space-x-2 px-4 py-2 text-sm text-white rounded-lg transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                      style={{ background: `linear-gradient(to right, ${theme.primary}, ${theme.secondary})` }}
                    >
                      {isSubmitting ? (
                        <>
                          <div className="animate-spin rounded-full h-3 w-3 border border-white border-t-transparent"></div>
                          <span>Modification...</span>
                        </>
                      ) : (
                        <>
                          <Edit className="h-3 w-3" />
                          <span>Modifier</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default ManualAttendance;