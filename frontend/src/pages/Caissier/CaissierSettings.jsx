import React, { useState, useEffect } from 'react';
import { useAuth } from '../../utils/AuthContext';
import { User, Mail, Check, X, Camera, X as Close } from 'lucide-react';
import api from '../../services/api';

const CaissierSettings = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // États pour les formulaires
  const [profileData, setProfileData] = useState({
    email: '',
    profileImage: null
  });

  const [emailData, setEmailData] = useState({ newEmail: '', password: '' });

  useEffect(() => {
    // Charger les données du profil
    if (user) {
      setProfileData({
        email: user.email || '',
        profileImage: user.profileImage || null,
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
            email: parsedUser.email || '',
            profileImage: parsedUser.profileImage || null,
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
      const response = await api.put('/admin/caissier/profile', data);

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

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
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
                  />
                ) : (
                  <User className="w-10 h-10 text-gray-400" />
                )}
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
              <h2 className="text-2xl font-bold text-gray-900">{user?.employee?.name || user?.email?.split('@')[0] || 'Caissier'}</h2>
              <p className="text-gray-600 flex items-center mt-1">
                <Mail className="w-4 h-4 mr-2" />
                {profileData.email}
              </p>
              <div className="flex items-center space-x-4 mt-3">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
                  <Check className="w-4 h-4 mr-1" />
                  Caissier
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Settings Tabs */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-8">
          <div className="border-b border-gray-200">
            <nav className="grid grid-cols-1">
              <button className="py-4 px-6 text-center border-b-2 font-medium text-sm border-blue-500 text-blue-600">
                <User className="w-5 h-5 mx-auto mb-2" />
                Mon Profil
              </button>
            </nav>
          </div>

          {/* Tab Content */}
          <div className="p-6">
            <div className="space-y-8">
              {/* Informations personnelles */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Informations personnelles</h3>
                <div className="grid grid-cols-1 md:grid-cols-1 gap-6">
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
                        onClick={() => setEmailData({ newEmail: profileData.email, password: '' })}
                        className="p-3 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Modifier l'email"
                      >
                        Modifier
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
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

      {/* Modal pour changer l'email */}
      {emailData.newEmail && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">Changer l'email</h3>
                <button
                  onClick={() => setEmailData({ newEmail: '', password: '' })}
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
                  <input
                    type="password"
                    value={emailData.password}
                    onChange={(e) => setEmailData({ ...emailData, password: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Votre mot de passe"
                  />
                </div>

                <div className="flex justify-end space-x-3">
                  <button
                    onClick={() => setEmailData({ newEmail: '', password: '' })}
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
    </div>
  );
};

export default CaissierSettings;