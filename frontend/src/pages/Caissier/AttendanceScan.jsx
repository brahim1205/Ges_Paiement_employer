import React, { useState } from 'react';
import CaissierLayout from '../../components/CaissierLayout';

const AttendanceScan = () => {
  const [scanResult, setScanResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [formData, setFormData] = useState({
    employeeId: '',
    type: 'CHECK_IN',
    hoursWorked: ''
  });

  const handleScan = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setScanResult(null);

    try {
      // TODO: Implement attendance scan service for caissier
      // const response = await attendanceService.scanAttendance(formData);
      // setScanResult(response.data);

      // Placeholder success message
      setScanResult({
        success: true,
        message: 'Présence enregistrée avec succès',
        data: {
          employeeId: formData.employeeId,
          type: formData.type,
          timestamp: new Date().toISOString(),
          hoursWorked: formData.hoursWorked || null
        }
      });
    } catch (err) {
      setError('Erreur lors de l\'enregistrement de la présence');
    } finally {
      setLoading(false);
    }
  };

  const handleQRScan = async (qrData) => {
    try {
      // Parse QR code data (assuming it contains employee ID)
      const employeeId = qrData; // This would be parsed from QR code
      setFormData({ ...formData, employeeId });

      // Auto-submit if we have all required data
      if (employeeId && formData.type) {
        // TODO: Implement QR scan functionality
      }
    } catch (err) {
      setError('Erreur lors de la lecture du QR code');
    }
  };

  return (
    <CaissierLayout>
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="sm:flex sm:items-center">
          <div className="sm:flex-auto">
            <h1 className="text-2xl font-semibold text-gray-900">Scan de Présence</h1>
            <p className="mt-2 text-sm text-gray-700">
              Enregistrez les présences des employés
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Manual Entry Form */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Saisie Manuelle</h2>

            {error && (
              <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
                {error}
              </div>
            )}

            {scanResult && (
              <div className="mb-4 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm font-medium">{scanResult.message}</p>
                    <div className="mt-2 text-sm">
                      <p>Employé: {scanResult.data.employeeId}</p>
                      <p>Type: {scanResult.data.type}</p>
                      <p>Date: {new Date(scanResult.data.timestamp).toLocaleString('fr-FR')}</p>
                      {scanResult.data.hoursWorked && (
                        <p>Heures travaillées: {scanResult.data.hoursWorked}h</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleScan} className="space-y-4">
              <div>
                <label htmlFor="employeeId" className="block text-sm font-medium text-gray-700">
                  ID Employé
                </label>
                <input
                  type="text"
                  name="employeeId"
                  id="employeeId"
                  required
                  value={formData.employeeId}
                  onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                  placeholder="Entrez l'ID de l'employé"
                />
              </div>

              <div>
                <label htmlFor="type" className="block text-sm font-medium text-gray-700">
                  Type de présence
                </label>
                <select
                  id="type"
                  name="type"
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                >
                  <option value="CHECK_IN">Arrivée</option>
                  <option value="CHECK_OUT">Départ</option>
                </select>
              </div>

              {formData.type === 'CHECK_OUT' && (
                <div>
                  <label htmlFor="hoursWorked" className="block text-sm font-medium text-gray-700">
                    Heures travaillées
                  </label>
                  <input
                    type="number"
                    name="hoursWorked"
                    id="hoursWorked"
                    step="0.5"
                    min="0"
                    value={formData.hoursWorked}
                    onChange={(e) => setFormData({ ...formData, hoursWorked: e.target.value })}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                    placeholder="Nombre d'heures travaillées"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Enregistrement...' : 'Enregistrer la présence'}
              </button>
            </form>
          </div>

          {/* QR Code Scanner */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Scan QR Code</h2>
            <div className="text-center">
              <div className="bg-gray-100 rounded-lg p-8 mb-4">
                <svg className="mx-auto h-24 w-24 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M12 13a1 1 0 100 2 1 1 0 000-2zm0 0a1 1 0 100 2 1 1 0 000-2z" />
                </svg>
                <p className="mt-2 text-sm text-gray-500">
                  Fonctionnalité de scan QR en développement
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleQRScan('EMP001')} // Placeholder
                className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                Simuler scan QR
              </button>
            </div>
          </div>
        </div>

        {/* Recent Scans */}
        <div className="mt-8">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Scans récents</h2>
          <div className="bg-white shadow overflow-hidden sm:rounded-md">
            <ul className="divide-y divide-gray-200">
              {/* Placeholder for recent scans */}
              <li className="px-6 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-green-100">
                        <svg className="h-5 w-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      </span>
                    </div>
                    <div className="ml-3">
                      <p className="text-sm font-medium text-gray-900">Aucune donnée récente</p>
                      <p className="text-sm text-gray-500">Les scans apparaîtront ici</p>
                    </div>
                  </div>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </CaissierLayout>
  );
};

export default AttendanceScan;