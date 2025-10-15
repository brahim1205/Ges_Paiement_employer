import React, { useState, useEffect } from 'react';
import { useAuth } from '../../utils/AuthContext';
import { User, Mail, Shield, Check, X, Key, Edit, Eye, EyeOff, Camera, X as Close, Users as UsersIcon, FileText, Plus, Trash2 } from 'lucide-react';
import api from '../../services/api';

const Settings = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [superAdminLogs, setSuperAdminLogs] = useState([]);
  const [showLogs, setShowLogs] = useState(false);
  const [showNameModal, setShowNameModal] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // États pour les formulaires
  const [profileData, setProfileData] = useState({
    name: '',
    email: '',
    profileImage: null,
    allowSuperAdminAccess: false
  });

  const [nameData, setNameData] = useState({ newName: '' });
  const [emailData, setEmailData] = useState({ newEmail: '', password: '' });
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [showPassword, setShowPassword] = useState({
    current: false,
    new: false,
    confirm: false
  });

  // États pour les caissiers
  const [cashiers, setCashiers] = useState([]);
  const [showAddCashierModal, setShowAddCashierModal] = useState(false);
  const [cashierData, setCashierData] = useState({
    name: '',
    email: '',
    password: ''
  });
  const [showCashierPassword, setShowCashierPassword] = useState(false);

  // États pour les types de contrat
  const [contractTypes, setContractTypes] = useState([]);
  const [showAddContractTypeModal, setShowAddContractTypeModal] = useState(false);
  const [contractTypeData, setContractTypeData] = useState({
    name: '',
    description: ''
  });

  useEffect(() => {
    // Charger les données du profil
    if (user) {
      setProfileData({
        name: user.employee?.name || user.email?.split('@')[0] || '',
        email: user.email || '',
        profileImage: user.profileImage || null,
        allowSuperAdminAccess: user.allowSuperAdminAccess || false
      });
    }
  }, [user]);

  // Listen for localStorage changes to update profile data
  useEffect(() => {
    const handleStorageChange = () => {
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        try {
          const parsedUser = JSON.parse(storedUser);
          setProfileData({
            name: parsedUser.employee?.name || parsedUser.email?.split('@')[0] || '',
            email: parsedUser.email || '',
            profileImage: parsedUser.profileImage || null,
            allowSuperAdminAccess: parsedUser.allowSuperAdminAccess || false
          });
        } catch (error) {
        }
      }
    };

    // Listen for custom event when profile is updated
    window.addEventListener('profileUpdated', handleStorageChange);

    return () => {
      window.removeEventListener('profileUpdated', handleStorageChange);
    };
  }, []);

  // Fonctions utilitaires
  const handleImageUpload = async (file) => {
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('http://localhost:3000/admin/files/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('accessToken')}`
        },
        body: formData
      });

      const result = await response.json();

      if (result.success) {
        // Construct full URL for the uploaded image
        const fullUrl = `http://localhost:3000${result.data.url}`;
        return fullUrl;
      } else {
        throw new Error(result.message || 'Erreur lors de l\'upload');
      }
    } catch (error) {
      throw error;
    }
  };

  const updateProfile = async (data) => {
    try {
      setLoading(true);
      const response = await api.put('/admin/profile', data);

      // Update localStorage user data with the response
      if (response.data && response.data.data) {
        const updatedUser = response.data.data;
        const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
        const mergedUser = { ...currentUser, ...updatedUser };
        localStorage.setItem('user', JSON.stringify(mergedUser));

        // Dispatch custom event to notify other components
        window.dispatchEvent(new CustomEvent('profileUpdated'));
      }

      setMessage({ type: 'success', text: 'Profil mis à jour avec succès' });
      return response.data;
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Erreur lors de la mise à jour' });
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const changePassword = async (data) => {
    try {
      setLoading(true);
      await api.put('/admin/profile/password', data);
      setMessage({ type: 'success', text: 'Mot de passe changé avec succès' });
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Erreur lors du changement de mot de passe' });
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const loadSuperAdminLogs = async () => {
    try {
      const response = await api.get('/admin/superadmin-access-logs');
      setSuperAdminLogs(response.data.data || []);
    } catch (error) {
      setMessage({ type: 'error', text: 'Erreur lors du chargement des logs d\'accès' });
    }
  };

  const handleShowLogs = () => {
    setShowLogs(!showLogs);
    if (!showLogs && superAdminLogs.length === 0) {
      loadSuperAdminLogs();
    }
  };

  // Fonctions pour les caissiers
  const loadCashiers = async () => {
    try {
      const response = await api.get('/admin/caissiers');
      setCashiers(Array.isArray(response.data.data) ? response.data.data : []);
    } catch (error) {
      setCashiers([]); // Assurer que c'est un tableau vide en cas d'erreur
      setMessage({ type: 'error', text: 'Erreur lors du chargement des caissiers' });
    }
  };

  const createCashier = async (data) => {
    try {
      setLoading(true);
      await api.post('/admin/caissiers', data);
      setMessage({ type: 'success', text: 'Caissier créé avec succès' });
      setCashierData({ name: '', email: '', password: '' });
      setShowAddCashierModal(false);
      loadCashiers(); // Recharger la liste
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Erreur lors de la création du caissier' });
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const archiveCashier = async (id) => {
    try {
      await api.patch(`/admin/caissiers/${id}/archive`, { archived: true });
      setMessage({ type: 'success', text: 'Caissier archivé avec succès' });
      loadCashiers(); // Recharger la liste
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Erreur lors de l\'archivage du caissier' });
    }
  };

  // Fonctions pour les types de contrat
  const loadContractTypes = async () => {
    try {
      const response = await api.get('/admin/contract-types');
      setContractTypes(Array.isArray(response.data.data) ? response.data.data : []);
    } catch (error) {
      setContractTypes([]); // Assurer que c'est un tableau vide en cas d'erreur
      setMessage({ type: 'error', text: 'Erreur lors du chargement des types de contrat' });
    }
  };

  const createContractType = async (data) => {
    try {
      setLoading(true);
      await api.post('/admin/contract-types', data);
      setMessage({ type: 'success', text: 'Type de contrat créé avec succès' });
      setContractTypeData({ name: '', description: '' });
      setShowAddContractTypeModal(false);
      loadContractTypes(); // Recharger la liste
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Erreur lors de la création du type de contrat' });
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const deleteContractType = async (id) => {
    try {
      await api.delete(`/admin/contract-types/${id}`);
      setMessage({ type: 'success', text: 'Type de contrat supprimé avec succès' });
      loadContractTypes(); // Recharger la liste
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Erreur lors de la suppression du type de contrat' });
    }
  };


  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Profile Overview Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <div className="flex items-center space-x-6">
            {/* Profile Photo */}
            <div className="relative">
              <div className="w-20 h-20 bg-gray-200 rounded-full flex items-center justify-center overflow-hidden">
                {profileData.profileImage ? (
                  <img
                    src={profileData.profileImage}
                    alt="Profile"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.style.display = 'none';
                      e.target.nextSibling.style.display = 'flex';
                    }}
                  />
                ) : null}
                <User className={`w-10 h-10 text-gray-400 ${profileData.profileImage ? 'hidden' : ''}`} />
              </div>
              <button
                onClick={() => document.getElementById('profile-photo-input').click()}
                className="absolute -bottom-1 -right-1 w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white hover:bg-blue-700 transition-colors"
              >
                <Camera className="w-4 h-4" />
              </button>
              <input
                id="profile-photo-input"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files[0];
                  if (file) {
                    try {
                      const imageUrl = await handleImageUpload(file);
                      const updatedData = { ...profileData, profileImage: imageUrl };
                      setProfileData(updatedData);
                      await updateProfile({ profileImage: imageUrl });
                    } catch (error) {
                      setMessage({ type: 'error', text: 'Erreur lors de l\'upload de l\'image' });
                    }
                  }
                }}
              />
            </div>

            {/* Profile Info */}
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-gray-900">{profileData.name}</h2>
              <p className="text-gray-600 flex items-center mt-1">
                <Mail className="w-4 h-4 mr-2" />
                {profileData.email}
              </p>
              <div className="flex items-center space-x-4 mt-3">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                  <Shield className="w-4 h-4 mr-1" />
                  Administrateur
                </span>
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                  profileData.allowSuperAdminAccess ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                }`}>
                  <Check className={`w-4 h-4 mr-1 ${profileData.allowSuperAdminAccess ? 'inline' : 'hidden'}`} />
                  <X className={`w-4 h-4 mr-1 ${profileData.allowSuperAdminAccess ? 'hidden' : 'inline'}`} />
                  Accès Super Admin {profileData.allowSuperAdminAccess ? 'activé' : 'désactivé'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-8">
          <div className="border-b border-gray-200">
            <nav className="grid grid-cols-2 md:grid-cols-4">
              <button
                onClick={() => setActiveTab('profile')}
                className={`py-4 px-6 text-center border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'profile'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <User className="w-5 h-5 mx-auto mb-2" />
                Mon Profil
              </button>
              <button
                onClick={() => setActiveTab('security')}
                className={`py-4 px-6 text-center border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'security'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <Key className="w-5 h-5 mx-auto mb-2" />
                Sécurité & Accès
              </button>
              <button
                onClick={() => {
                  setActiveTab('cashiers');
                  loadCashiers();
                }}
                className={`py-4 px-6 text-center border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'cashiers'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <UsersIcon className="w-5 h-5 mx-auto mb-2" />
                Caissiers
              </button>
              <button
                onClick={() => {
                  setActiveTab('contracts');
                  loadContractTypes();
                }}
                className={`py-4 px-6 text-center border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'contracts'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <FileText className="w-5 h-5 mx-auto mb-2" />
                Types de Contrat
              </button>
            </nav>
          </div>

          {/* Tab Content */}
          <div className="p-6">
            {activeTab === 'profile' && (
              <div className="space-y-8">
                {/* Informations personnelles */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Informations personnelles</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Nom complet</label>
                      <div className="flex items-center space-x-3">
                        <input
                          type="text"
                          value={profileData.name}
                          readOnly
                          className="flex-1 px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-500"
                        />
                        <button
                          onClick={() => setShowNameModal(true)}
                          className="p-3 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Modifier le nom"
                        >
                          <Edit className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                      <div className="flex items-center space-x-3">
                        <input
                          type="email"
                          value={profileData.email}
                          readOnly
                          className="flex-1 px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-500"
                        />
                        <button
                          onClick={() => setShowEmailModal(true)}
                          className="p-3 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Modifier l'email"
                        >
                          <Edit className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'security' && (
              <div className="space-y-8">
                {/* Sécurité du compte */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Sécurité du compte</h3>
                  <div className="space-y-4">
                    <button
                      onClick={() => setShowPasswordModal(true)}
                      className="w-full flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center">
                        <Key className="w-5 h-5 text-gray-400 mr-3" />
                        <div>
                          <p className="font-medium text-gray-900">Changer le mot de passe</p>
                          <p className="text-sm text-gray-500">Dernière modification il y a quelques jours</p>
                        </div>
                      </div>
                      <Edit className="w-5 h-5 text-gray-400" />
                    </button>
                  </div>
                </div>

                {/* Autorisations d'accès */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Autorisations d'accès</h3>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-start">
                      <div className="flex-shrink-0">
                        <Shield className="w-5 h-5 text-blue-600" />
                      </div>
                      <div className="ml-3 flex-1">
                        <h4 className="text-sm font-medium text-blue-800">Accès Super Admin</h4>
                        <p className="text-sm text-blue-700 mt-1">
                          Contrôlez si les super administrateurs peuvent accéder à votre entreprise.
                          Désactivez cette option pour une sécurité renforcée.
                        </p>
                        <div className="mt-3">
                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              checked={profileData.allowSuperAdminAccess}
                              onChange={async (e) => {
                                const newValue = e.target.checked;
                                const updatedData = { ...profileData, allowSuperAdminAccess: newValue };
                                setProfileData(updatedData);
                                try {
                                  await updateProfile({ allowSuperAdminAccess: newValue });
                                } catch (error) {
                                  // Revert on error
                                  setProfileData(profileData);
                                }
                              }}
                              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span className="ml-2 text-sm text-blue-700">
                              Autoriser l'accès des super administrateurs
                            </span>
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Logs d'accès SuperAdmin */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Activité Super Admin</h3>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <Eye className="w-5 h-5 text-gray-600 mr-3" />
                        <div>
                          <h4 className="text-sm font-medium text-gray-800">Logs d'accès Super Admin</h4>
                          <p className="text-sm text-gray-600 mt-1">
                            Consultez les actions effectuées par les super administrateurs sur votre entreprise
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={handleShowLogs}
                        className="px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                      >
                        {showLogs ? 'Masquer' : 'Voir les logs'}
                      </button>
                    </div>

                    {showLogs && (
                      <div className="mt-4 border-t border-gray-200 pt-4">
                        {superAdminLogs.length === 0 ? (
                          <p className="text-sm text-gray-500 text-center py-4">
                            Aucun accès Super Admin enregistré
                          </p>
                        ) : (
                          <div className="space-y-3 max-h-64 overflow-y-auto">
                            {superAdminLogs.map((log, index) => (
                              <div key={index} className="bg-white rounded-lg p-3 border border-gray-200">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center">
                                    <User className="w-4 h-4 text-gray-400 mr-2" />
                                    <span className="text-sm font-medium text-gray-900">
                                      {log.user?.email || 'SuperAdmin'}
                                    </span>
                                  </div>
                                  <span className="text-xs text-gray-500">
                                    {new Date(log.createdAt).toLocaleString('fr-FR')}
                                  </span>
                                </div>
                                <div className="mt-2">
                                  <p className="text-sm text-gray-700">
                                    <span className="font-medium">Action:</span> {log.action.replace('SUPERADMIN_', '')}
                                  </p>
                                  <p className="text-sm text-gray-700">
                                    <span className="font-medium">Entité:</span> {log.entity}
                                  </p>
                                  {log.details && (
                                    <div className="mt-1 text-xs text-gray-600">
                                      <span className="font-medium">Détails:</span>
                                      <pre className="mt-1 whitespace-pre-wrap">
                                        {JSON.stringify(log.details, null, 2)}
                                      </pre>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'cashiers' && (
              <div className="space-y-8">
                {/* Gestion des caissiers */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">Gestion des Caissiers</h3>
                    <button
                      onClick={() => setShowAddCashierModal(true)}
                      className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 transition-colors"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Ajouter un Caissier
                    </button>
                  </div>

                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    {cashiers.length === 0 ? (
                      <p className="text-sm text-gray-500 text-center py-8">
                        Aucun caissier enregistré
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {cashiers.map((cashier) => (
                          <div key={cashier.id} className="bg-white rounded-lg p-4 border border-gray-200 flex items-center justify-between">
                            <div>
                              <h4 className="text-sm font-medium text-gray-900">{cashier.name}</h4>
                              <p className="text-sm text-gray-600">{cashier.email}</p>
                            </div>
                            <div className="flex items-center space-x-2">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                cashier.status === 'ACTIVE' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                              }`}>
                                {cashier.status === 'ACTIVE' ? 'Actif' : 'Archivé'}
                              </span>
                              {cashier.status === 'ACTIVE' && (
                                <button
                                  onClick={() => archiveCashier(cashier.id)}
                                  className="p-1 text-red-600 hover:text-red-800 transition-colors"
                                  title="Archiver"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'contracts' && (
              <div className="space-y-8">
                {/* Gestion des types de contrat */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">Types de Contrat</h3>
                    <button
                      onClick={() => setShowAddContractTypeModal(true)}
                      className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 transition-colors"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Ajouter un Type
                    </button>
                  </div>

                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    {contractTypes.length === 0 ? (
                      <p className="text-sm text-gray-500 text-center py-8">
                        Aucun type de contrat défini
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {contractTypes.map((contractType) => (
                          <div key={contractType.id} className="bg-white rounded-lg p-4 border border-gray-200 flex items-center justify-between">
                            <div>
                              <h4 className="text-sm font-medium text-gray-900">{contractType.name}</h4>
                              <p className="text-sm text-gray-600">{contractType.description}</p>
                            </div>
                            <button
                              onClick={() => deleteContractType(contractType.id)}
                              className="p-1 text-red-600 hover:text-red-800 transition-colors"
                              title="Supprimer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Message de feedback */}
        {message.text && (
          <div className={`mb-8 p-4 rounded-lg ${
            message.type === 'success' ? 'bg-green-50 border border-green-200 text-green-800' : 'bg-red-50 border border-red-200 text-red-800'
          }`}>
            {message.text}
            <button
              onClick={() => setMessage({ type: '', text: '' })}
              className="float-right ml-4"
            >
              <Close className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Modal pour changer le nom */}
      {showNameModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">Changer le nom</h3>
                <button
                  onClick={() => setShowNameModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <Close className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Nouveau nom</label>
                  <input
                    type="text"
                    value={nameData.newName}
                    onChange={(e) => setNameData({ newName: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Votre nouveau nom"
                  />
                </div>

                <div className="flex justify-end space-x-3">
                  <button
                    onClick={() => setShowNameModal(false)}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        await updateProfile({ name: nameData.newName });
                        setProfileData({ ...profileData, name: nameData.newName });
                        setNameData({ newName: '' });
                        setShowNameModal(false);
                      } catch {
                        // Error handled in updateProfile
                      }
                    }}
                    disabled={loading || !nameData.newName.trim()}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {loading ? 'Enregistrement...' : 'Enregistrer'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal pour changer l'email */}
      {showEmailModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">Changer l'email</h3>
                <button
                  onClick={() => setShowEmailModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <Close className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Nouvel email</label>
                  <input
                    type="email"
                    value={emailData.newEmail}
                    onChange={(e) => setEmailData({ ...emailData, newEmail: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="votre.email@example.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Mot de passe actuel</label>
                  <div className="relative">
                    <input
                      type={showPassword.current ? 'text' : 'password'}
                      value={emailData.password}
                      onChange={(e) => setEmailData({ ...emailData, password: e.target.value })}
                      className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Votre mot de passe"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword({ ...showPassword, current: !showPassword.current })}
                      className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword.current ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end space-x-3">
                  <button
                    onClick={() => setShowEmailModal(false)}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        await updateProfile({ email: emailData.newEmail });
                        setProfileData({ ...profileData, email: emailData.newEmail });
                        setEmailData({ newEmail: '', password: '' });
                        setShowEmailModal(false);
                      } catch {
                        // Error handled in updateProfile
                      }
                    }}
                    disabled={loading || !emailData.newEmail.trim() || !emailData.password}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {loading ? 'Enregistrement...' : 'Enregistrer'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal pour changer le mot de passe */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">Changer le mot de passe</h3>
                <button
                  onClick={() => setShowPasswordModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <Close className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Mot de passe actuel</label>
                  <div className="relative">
                    <input
                      type={showPassword.current ? 'text' : 'password'}
                      value={passwordData.currentPassword}
                      onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                      className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Votre mot de passe actuel"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword({ ...showPassword, current: !showPassword.current })}
                      className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword.current ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Nouveau mot de passe</label>
                  <div className="relative">
                    <input
                      type={showPassword.new ? 'text' : 'password'}
                      value={passwordData.newPassword}
                      onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                      className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Votre nouveau mot de passe"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword({ ...showPassword, new: !showPassword.new })}
                      className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword.new ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Confirmer le mot de passe</label>
                  <div className="relative">
                    <input
                      type={showPassword.confirm ? 'text' : 'password'}
                      value={passwordData.confirmPassword}
                      onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                      className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Confirmer le nouveau mot de passe"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword({ ...showPassword, confirm: !showPassword.confirm })}
                      className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword.confirm ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end space-x-3">
                  <button
                    onClick={() => setShowPasswordModal(false)}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={async () => {
                      if (passwordData.newPassword !== passwordData.confirmPassword) {
                        setMessage({ type: 'error', text: 'Les mots de passe ne correspondent pas' });
                        return;
                      }
                      try {
                        await changePassword({
                          currentPassword: passwordData.currentPassword,
                          newPassword: passwordData.newPassword
                        });
                        setShowPasswordModal(false);
                      } catch {
                        // Error handled in changePassword
                      }
                    }}
                    disabled={loading || !passwordData.currentPassword || !passwordData.newPassword || !passwordData.confirmPassword}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {loading ? 'Changement...' : 'Changer'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal pour ajouter un caissier */}
      {showAddCashierModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">Ajouter un Caissier</h3>
                <button
                  onClick={() => setShowAddCashierModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <Close className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Nom complet</label>
                  <input
                    type="text"
                    value={cashierData.name}
                    onChange={(e) => setCashierData({ ...cashierData, name: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Nom du caissier"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                  <input
                    type="email"
                    value={cashierData.email}
                    onChange={(e) => setCashierData({ ...cashierData, email: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="email@exemple.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Mot de passe</label>
                  <div className="relative">
                    <input
                      type={showCashierPassword ? 'text' : 'password'}
                      value={cashierData.password}
                      onChange={(e) => setCashierData({ ...cashierData, password: e.target.value })}
                      className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Mot de passe"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCashierPassword(!showCashierPassword)}
                      className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                    >
                      {showCashierPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end space-x-3">
                  <button
                    onClick={() => setShowAddCashierModal(false)}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        await createCashier(cashierData);
                      } catch {
                        // Error handled in createCashier
                      }
                    }}
                    disabled={loading || !cashierData.name.trim() || !cashierData.email.trim() || !cashierData.password}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {loading ? 'Création...' : 'Créer'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal pour ajouter un type de contrat */}
      {showAddContractTypeModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">Ajouter un Type de Contrat</h3>
                <button
                  onClick={() => setShowAddContractTypeModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <Close className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Nom du type</label>
                  <input
                    type="text"
                    value={contractTypeData.name}
                    onChange={(e) => setContractTypeData({ ...contractTypeData, name: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Ex: CDI, CDD, Freelance"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                  <textarea
                    value={contractTypeData.description}
                    onChange={(e) => setContractTypeData({ ...contractTypeData, description: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Description du type de contrat"
                    rows={3}
                  />
                </div>

                <div className="flex justify-end space-x-3">
                  <button
                    onClick={() => setShowAddContractTypeModal(false)}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        await createContractType(contractTypeData);
                      } catch {
                        // Error handled in createContractType
                      }
                    }}
                    disabled={loading || !contractTypeData.name.trim()}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {loading ? 'Création...' : 'Créer'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;