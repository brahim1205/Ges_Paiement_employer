 import React from 'react';
 import { Link, useNavigate, useLocation } from 'react-router-dom';
 import { useAuth } from '../utils/AuthContext';
 import { useCompany } from '../hooks/useCompany';
 import { useNotifications } from '../hooks/useNotifications';
 import { companyService } from '../services/companyService';
 import NotificationContainer from './NotificationContainer';
 import {
   Users,
   FileText,
   CreditCard,
   BarChart3,
   Home,
   Calendar,
   LogOut,
   Menu,
   X,
   Bell,
   Settings,
   Badge,
   Camera,
   ArrowLeft,
   ChevronDown,
   ChevronUp,
   User
 } from 'lucide-react';

 const AdminLayout = ({ children }) => {
   const { user, logout } = useAuth();
   const { company } = useCompany();
   const navigate = useNavigate();
   const location = useLocation();
   const [sidebarOpen, setSidebarOpen] = React.useState(false);
   const [userMenuOpen, setUserMenuOpen] = React.useState(false);
   const [notificationMenuOpen, setNotificationMenuOpen] = React.useState(false);
   const [expandedSections, setExpandedSections] = React.useState({
     'Tableau de Bord': true, // Premier élément ouvert par défaut
     'Ressources Humaines': false,
     'Suivi & Contrôle': false,
     'Finance': false
   });
   const { notifications, removeNotification } = useNotifications();

   const primaryColor = company?.primaryColor || '#4F46E5';
   const secondaryColor = company?.secondaryColor || '#1E40AF';

   // Fonction pour éclaircir une couleur (utilisée pour les éléments secondaires)
   const lightenColor = (color, percent) => {
     // Pour simplifier, on utilise une approche basique
     // En production, utiliser une bibliothèque comme tinycolor2
     if (color.startsWith('#')) {
       const num = parseInt(color.replace("#", ""), 16);
       const amt = Math.round(2.55 * percent);
       const R = (num >> 16) + amt;
       const G = (num >> 8 & 0x00FF) + amt;
       const B = (num & 0x0000FF) + amt;
       return "#" + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
         (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
         (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
     }
     return color;
   };

   const secondaryLight = lightenColor(secondaryColor, 20);

   // Close menus when clicking outside
   const handleClickOutside = React.useCallback((event) => {
     if (userMenuOpen && !event.target.closest('.user-menu-container')) {
       setUserMenuOpen(false);
     }
     if (notificationMenuOpen && !event.target.closest('.notification-menu-container')) {
       setNotificationMenuOpen(false);
     }
   }, [userMenuOpen, notificationMenuOpen]);

   // Get current page title based on role and path
   const getPageTitle = () => {
     if (user?.role === 'CAISSIER') {
       if (location.pathname === '/caissier/dashboard') return 'Dashboard';
       if (location.pathname === '/caissier/payments') return 'Paiements';
       if (location.pathname === '/caissier/receipts') return 'Reçus';
       if (location.pathname === '/caissier/employees') return 'Employés';
       if (location.pathname === '/caissier/settings') return 'Paramètres';
       return 'Caissier';
     }

     // Default admin titles
     if (location.pathname === '/admin/settings') return 'Paramètres';
     if (location.pathname === '/admin/manual-attendance') return 'Pointages Manuels';

     const section = navigation.find(section =>
       section.items.some(item => item.href === location.pathname)
     );
     return section?.items.find(item => item.href === location.pathname)?.name || 'Dashboard';
   };

   React.useEffect(() => {
     document.addEventListener('mousedown', handleClickOutside);
     return () => document.removeEventListener('mousedown', handleClickOutside);
   }, [handleClickOutside]);

   const handleLogout = async () => {
     await logout();
     navigate('/login');
   };

   const handleRevertImpersonate = async () => {
     try {
       const { accessToken, refreshToken, user: newUser } = await companyService.revertImpersonate();

       // Store tokens in localStorage first
       localStorage.setItem('accessToken', accessToken);
       localStorage.setItem('refreshToken', refreshToken);
       localStorage.setItem('user', JSON.stringify(newUser));


       // Small delay to ensure localStorage is committed
       await new Promise(resolve => setTimeout(resolve, 50));


       // Force page reload to reinitialize AuthContext
       window.location.href = '/superadmin/dashboard';
     } catch (error) {
     }
   };

   const toggleSection = (sectionTitle) => {
     setExpandedSections(prev => ({
       ...prev,
       [sectionTitle]: !prev[sectionTitle]
     }));
   };

   // Navigation basée sur le rôle
   const getNavigation = () => {
     if (user?.role === 'CAISSIER') {
       return [
         {
           title: 'Tableau de Bord',
           items: [
             { name: 'Dashboard', href: '/caissier/dashboard', icon: Home },
           ]
         },
         {
           title: 'Paiements',
           items: [
             { name: 'Paiements', href: '/caissier/payments', icon: CreditCard },
             { name: 'Reçus', href: '/caissier/receipts', icon: FileText },
           ]
         },
         {
           title: 'Employés',
           items: [
             { name: 'Employés', href: '/caissier/employees', icon: Users },
           ]
         },
         {
           title: 'Paramètres',
           items: [
             { name: 'Mon Profil', href: '/caissier/settings', icon: Settings },
           ]
         }
       ];
     }

     // Navigation par défaut pour les admins
     return [
       {
         title: 'Tableau de Bord',
         items: [
           { name: 'Dashboard', href: '/admin/dashboard', icon: Home },
         ]
       },
       {
         title: 'Ressources Humaines',
         items: [
           { name: 'Employés', href: '/admin/employees', icon: Users },
           { name: 'Badges', href: '/admin/badges', icon: Badge },
           { name: 'Départements', href: '/admin/departments', icon: Home },
           { name: 'Congés', href: '/admin/leaves', icon: Calendar },
         ]
       },
       {
         title: 'Suivi & Contrôle',
         items: [
           { name: 'Présences', href: '/admin/attendance', icon: FileText },
           { name: 'Scan Présences', href: '/admin/attendance/scan', icon: Camera },
           { name: 'Pointages Manuels', href: '/admin/manual-attendance', icon: Calendar },
           { name: 'Timesheets', href: '/admin/timesheets', icon: FileText },
           { name: 'Contrats', href: '/admin/contracts', icon: FileText },
         ]
       },
       {
         title: 'Finance',
         items: [
           { name: 'Paie', href: '/admin/payroll', icon: CreditCard },
           { name: 'Paiement', href: '/admin/payments', icon: CreditCard },
         ]
       }
     ];
   };

   const navigation = getNavigation();


   return (
     <div className="min-h-screen flex" style={{ backgroundColor: `${primaryColor}05` }}>
       {/* Mobile sidebar overlay */}
       {sidebarOpen && (
         <div className="fixed inset-0 z-40 lg:hidden">
           <div className="fixed inset-0 bg-gray-600 bg-opacity-75" onClick={() => setSidebarOpen(false)} />
         </div>
       )}

       {/* Sidebar */}
       <div className={`fixed top-0 left-0 h-full z-50 w-64 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 ease-in-out`}>
         <div className="h-full flex flex-col relative overflow-hidden" style={{
           background: `linear-gradient(135deg, ${primaryColor} 0%, ${secondaryColor} 100%)`,
           boxShadow: `0 0 40px ${primaryColor}30`
         }}>
           {/* Background pattern for texture */}
           <div className="absolute inset-0 opacity-10">
             <div className="absolute inset-0" style={{
               backgroundImage: `radial-gradient(circle at 25% 25%, rgba(255,255,255,0.2) 0%, transparent 50%), radial-gradient(circle at 75% 75%, rgba(255,255,255,0.1) 0%, transparent 50%)`,
               backgroundSize: '60px 60px'
             }}></div>
           </div>

           {/* Company Header */}
           <div className="flex items-center justify-center h-24 px-4 border-b" style={{ borderBottomColor: secondaryLight }}>
             <div className="flex items-center space-x-3">
               {company?.logo ? (
                 <div className="relative">
                   <img
                     src={company.logo}
                     alt={`${company.name} Logo`}
                     className="h-14 w-14 object-contain rounded-xl shadow-lg"
                     style={{
                       border: `3px solid ${secondaryColor}`,
                       backgroundColor: 'rgba(255, 255, 255, 0.1)'
                     }}
                     onError={(e) => {
                       e.target.style.display = 'none';
                       e.target.nextSibling.style.display = 'flex';
                     }}
                   />
                   <div className="h-14 w-14 rounded-xl flex items-center justify-center shadow-lg hidden" style={{ backgroundColor: secondaryColor, border: `3px solid ${secondaryLight}` }}>
                     <Home className="h-7 w-7 text-white" />
                   </div>
                 </div>
               ) : (
                 <div className="h-14 w-14 rounded-xl flex items-center justify-center shadow-lg" style={{ backgroundColor: secondaryColor, border: `3px solid ${secondaryLight}` }}>
                   <Home className="h-7 w-7 text-white" />
                 </div>
               )}
               <div className="flex-1 min-w-0">
                 <h2 className="text-xl font-bold truncate text-white drop-shadow-sm">
                   {company?.name || 'Entreprise'}
                 </h2>
                 <p className="text-sm opacity-90" style={{ color: secondaryLight }}>Administration</p>
               </div>
             </div>
           </div>

           {/* Navigation */}
           <nav className="flex-1 mt-6 px-3 relative z-10">
             <div className="space-y-6">
               {navigation.map((section) => (
                 <div key={section.title}>
                   {/* Section Header - Clickable */}
                   <button
                     onClick={() => toggleSection(section.title)}
                     className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold uppercase tracking-wider mb-3 text-white/80 drop-shadow-sm hover:text-white transition-colors duration-200"
                   >
                     <span>{section.title}</span>
                     {expandedSections[section.title] ? (
                       <ChevronUp className="h-4 w-4" />
                     ) : (
                       <ChevronDown className="h-4 w-4" />
                     )}
                   </button>

                   {/* Section Items - Collapsible */}
                   <div className={`space-y-1 overflow-hidden transition-all duration-300 ease-in-out ${
                     expandedSections[section.title]
                       ? 'max-h-96 opacity-100'
                       : 'max-h-0 opacity-0'
                   }`}>
                     {section.items.map((item) => {
                       const isActive = location.pathname === item.href;
                       return (
                         <Link
                           key={item.name}
                           to={item.href}
                           className="flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 group hover:scale-105"
                           style={{
                             backgroundColor: isActive ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                             color: isActive ? 'white' : 'rgba(255, 255, 255, 0.9)',
                             borderLeft: isActive ? `3px solid rgba(255, 255, 255, 0.8)` : '3px solid transparent',
                             backdropFilter: 'blur(10px)',
                             boxShadow: isActive ? '0 4px 12px rgba(0, 0, 0, 0.15)' : 'none'
                           }}
                           onClick={() => setSidebarOpen(false)}
                         >
                           <item.icon className="mr-3 h-5 w-5" style={{ color: isActive ? 'white' : 'rgba(255, 255, 255, 0.8)' }} />
                           {item.name}
                         </Link>
                       );
                     })}
                   </div>
                 </div>
               ))}
             </div>
           </nav>

           {/* User section */}
           <div className="p-4 border-t relative z-10" style={{ borderTopColor: 'rgba(255, 255, 255, 0.2)' }}>
             {/* Show exit button for superadmin during impersonation, otherwise show settings */}
             {user?.impersonatedBy ? (
               <button
                 onClick={handleRevertImpersonate}
                 className="flex items-center w-full p-3 rounded-lg transition-all duration-200 hover:scale-105 shadow-lg animate-pulse"
                 style={{
                   backgroundColor: '#DC2626',
                   color: 'white',
                   border: '2px solid #B91C1C'
                 }}
                 title="Retour au Super Admin"
               >
                 <ArrowLeft className="h-5 w-5 mr-3" />
                 <span className="text-sm font-bold">SORTIR (Super Admin)</span>
               </button>
             ) : (
               <button
                 onClick={() => navigate(user?.role === 'CAISSIER' ? '/caissier/settings' : '/admin/settings')}
                 className="flex items-center w-full p-2 rounded-lg transition-all duration-200 hover:scale-105 shadow-lg"
                 style={{
                   color: 'white',
                   backgroundColor: 'rgba(255, 255, 255, 0.2)',
                   backdropFilter: 'blur(10px)',
                   border: '1px solid rgba(255, 255, 255, 0.3)'
                 }}
                 onMouseEnter={(e) => {
                   e.target.style.backgroundColor = 'rgba(255, 255, 255, 0.3)';
                   e.target.style.transform = 'scale(1.05)';
                 }}
                 onMouseLeave={(e) => {
                   e.target.style.backgroundColor = 'rgba(255, 255, 255, 0.2)';
                   e.target.style.transform = 'scale(1)';
                 }}
                 title="Paramètres"
               >
                 <Settings className="h-5 w-5 mr-3" />
                 <span className="text-sm font-medium">Paramètre</span>
               </button>
             )}
           </div>
         </div>
       </div>

       {/* Main content */}
       <div className="flex-1 lg:ml-64">
         {/* Top bar */}
         <div className="sticky top-0 z-30 flex h-16 bg-white shadow-sm border-b border-gray-200">
           <button
             onClick={() => setSidebarOpen(true)}
             className="px-4 border-r border-gray-200 text-gray-500 focus:outline-none focus:ring-2 focus:ring-inset lg:hidden"
             style={{ borderRightColor: `${primaryColor}20` }}
           >
             <Menu className="h-6 w-6" />
           </button>

           <div className="flex-1 px-4 flex justify-between items-center">
             <div className="flex items-center space-x-4">
               {/* Company Logo and Name */}
               <div className="flex items-center space-x-3">
                 {company?.logo ? (
                   <img
                     src={company.logo}
                     alt={`${company.name} Logo`}
                     className="h-8 w-8 object-contain rounded-lg"
                     crossOrigin="anonymous"
                     onError={(e) => {
                       e.target.style.display = 'none';
                       e.target.nextSibling.style.display = 'flex';
                     }}
                   />
                 ) : null}
                 <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${company?.logo ? 'hidden' : ''}`} style={{ backgroundColor: primaryColor }}>
                   <Home className="h-4 w-4 text-white" />
                 </div>
                 <div>
                   <h1 className="text-lg font-semibold text-gray-900">
                     {company?.name || 'Entreprise'}
                   </h1>
                   <p className="text-xs text-gray-500">
                     {getPageTitle()}
                   </p>
                 </div>
               </div>
             </div>

             <div className="ml-4 flex items-center space-x-4">
               {/* Notifications */}
               <div className="relative notification-menu-container">
                 <button
                   onClick={() => setNotificationMenuOpen(!notificationMenuOpen)}
                   className="p-2 text-gray-400 hover:text-gray-600 relative transition-colors duration-200"
                 >
                   <Bell className="h-5 w-5" />
                   {notifications.length > 0 && (
                     <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center font-bold">
                       {notifications.length > 9 ? '9+' : notifications.length}
                     </span>
                   )}
                 </button>

                 {/* Notification Dropdown */}
                 {notificationMenuOpen && (
                   <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50 max-h-96 overflow-y-auto">
                     <div className="px-4 py-2 border-b border-gray-200">
                       <h3 className="text-sm font-semibold text-gray-900">Notifications</h3>
                     </div>

                     {notifications.length === 0 ? (
                       <div className="px-4 py-8 text-center text-gray-500">
                         <Bell className="h-8 w-8 mx-auto mb-2 opacity-50" />
                         <p className="text-sm">Aucune notification</p>
                       </div>
                     ) : (
                       <div className="space-y-1">
                         {notifications.map((notification) => (
                           <div
                             key={notification.id}
                             className={`px-4 py-3 border-l-4 hover:bg-gray-50 cursor-pointer transition-colors duration-200 ${
                               notification.type === 'success' ? 'border-l-green-500' :
                               notification.type === 'error' ? 'border-l-red-500' :
                               notification.type === 'warning' ? 'border-l-yellow-500' :
                               'border-l-blue-500'
                             }`}
                             onClick={() => removeNotification(notification.id)}
                           >
                             <p className="text-sm text-gray-900">{notification.message}</p>
                             <p className="text-xs text-gray-500 mt-1">
                               {notification.type === 'success' ? 'Succès' :
                                notification.type === 'error' ? 'Erreur' :
                                notification.type === 'warning' ? 'Avertissement' :
                                'Information'}
                             </p>
                           </div>
                         ))}
                       </div>
                     )}

                     {notifications.length > 0 && (
                       <div className="px-4 py-2 border-t border-gray-200 mt-2">
                         <button
                           onClick={() => {
                             notifications.forEach(notif => removeNotification(notif.id));
                             setNotificationMenuOpen(false);
                           }}
                           className="w-full text-center text-sm text-red-600 hover:text-red-800 transition-colors duration-200"
                         >
                           Tout marquer comme lu
                         </button>
                       </div>
                     )}
                   </div>
                 )}
               </div>

               {/* User Menu */}
               <div className="relative user-menu-container">
                 <button
                   onClick={() => setUserMenuOpen(!userMenuOpen)}
                   className="flex items-center space-x-2 px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors duration-200"
                 >
                   {user?.profileImage ? (
                     <img
                       src={user.profileImage}
                       alt="Profile"
                       className="w-8 h-8 rounded-full object-cover border-2 border-gray-200"
                       crossOrigin="anonymous"
                       onError={(e) => {
                         e.target.style.display = 'none';
                         e.target.nextSibling.style.display = 'flex';
                       }}
                     />
                   ) : null}
                   <div className={`w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center ${user?.profileImage ? 'hidden' : ''}`}>
                     <User className="h-4 w-4 text-gray-600" />
                   </div>
                   <ChevronDown className="h-4 w-4 text-gray-400" />
                 </button>

                 {/* Dropdown Menu */}
                 {userMenuOpen && (
                   <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50">
                     <button
                       onClick={() => {
                         setUserMenuOpen(false);
                         navigate(user?.role === 'CAISSIER' ? '/caissier/settings' : '/admin/settings');
                       }}
                       className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors duration-200"
                     >
                       <Settings className="h-4 w-4 mr-3" />
                       Paramètres
                     </button>

                     <button
                       onClick={() => {
                         setUserMenuOpen(false);
                         handleLogout();
                       }}
                       className="flex items-center w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors duration-200"
                     >
                       <LogOut className="h-4 w-4 mr-3" />
                       Déconnexion
                     </button>
                   </div>
                 )}
               </div>
             </div>
           </div>
         </div>

         {/* Page content */}
         <main className="flex-1 p-6" style={{ backgroundColor: `${primaryColor}02` }}>
           <div className="max-w-screen-2xl mx-auto">
             {children}
           </div>
         </main>
       </div>

       {/* Notification Container */}
       <NotificationContainer
         notifications={notifications}
         onRemove={removeNotification}
       />
     </div>
   );
 };

 export default AdminLayout;