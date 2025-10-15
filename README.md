# 🚀 Payroll Management System

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19+-blue.svg)](https://reactjs.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6+-purple.svg)](https://prisma.io/)
[![SQLite](https://img.shields.io/badge/SQLite-3+-orange.svg)](https://sqlite.org/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Système complet de gestion de paie multi-entreprises avec interface moderne React et API REST robuste. Supporte 4 niveaux d'utilisateurs avec fonctionnalités complètes de RH et paie.

## ✨ Fonctionnalités Principales

### 👥 Gestion Multi-Rôles
- **SuperAdmin** : Contrôle global, gestion entreprises
- **Admin** : Gestion RH complète par entreprise
- **Caissier** : Paiements et validation financière
- **Employé** : Self-service et suivi personnel

### 🏢 Fonctionnalités RH
- ✅ Gestion employés (CRUD complet)
- ✅ Pointage présences et timesheets
- ✅ Gestion congés et absences
- ✅ Calcul automatique de paie
- ✅ Génération bulletins PDF

### 📊 Analytics & Rapports
- ✅ Tableaux de bord par rôle
- ✅ Rapports RH détaillés
- ✅ Exports CSV/Excel
- ✅ Statistiques temps réel

### 🔒 Sécurité & Performance
- ✅ Authentification JWT
- ✅ RBAC strict (4 niveaux)
- ✅ Audit trail complet
- ✅ API REST documentée

## 🏗️ Architecture

```
khalil/
├── backend/                 # API REST Node.js
│   ├── prisma/             # Base de données SQLite
│   ├── src/
│   │   ├── controllers/    # Logique métier
│   │   ├── routes/         # Définition routes
│   │   ├── services/       # Services métier
│   │   └── middlewares/    # Auth, validation
│   └── server.js           # Point d'entrée
├── frontend/                # Application React
│   ├── src/
│   │   ├── components/     # Composants réutilisables
│   │   ├── pages/          # Pages par rôle
│   │   ├── services/       # Services API
│   │   └── utils/          # Utilitaires
│   └── vite.config.js      # Proxy CORS
└── README.md               # Documentation principale
```

## 🚀 Démarrage Rapide

### Prérequis
- **Node.js** >= 18
- **npm** >= 8

### 1. Installation
```bash
# Cloner le projet
git clone <repository-url>
cd khalil

# Installer dépendances backend
cd backend
npm install

# Installer dépendances frontend
cd ../frontend
npm install
```

### 2. Configuration Base de Données
```bash
# Dans backend/
# Les migrations Prisma sont déjà configurées pour SQLite
npm run db:migrate
npm run db:seed
```

### 3. Lancement
```bash
# Terminal 1 - Backend
cd backend && npm run dev

# Terminal 2 - Frontend
cd frontend && npm run dev
```

### URLs d'accès
- **Frontend** : `http://localhost:5173/`
- **Backend API** : `http://localhost:3000/`
- **Documentation API** : `http://localhost:3000/api-docs`

## 🔐 Comptes de Test

### SuperAdmin (accès global)
```
Email: superadmin@payroll.com
Mot de passe: SuperAdmin123!
```

### Admins (1 par entreprise)
```
TechCorp: admin@techcorp.sn / Admin123!
FinancePlus: admin@financeplus.ml / Admin123!
Logistics: admin@logistics.ci / Admin123!
```

### Caissiers (1 par entreprise)
```
TechCorp: caissier@techcorp.sn / Caissier123!
FinancePlus: caissier@financeplus.ml / Caissier123!
Logistics: caissier@logistics.ci / Caissier123!
```

### Employés (8 par entreprise)
```
Format: employee[1-8]@[entreprise].com / Employee123!
Ex: employee1@techcorpsenegal.com
```

## 📚 Documentation

### 📖 Guides Détaillés
- **[Guide Complet](./README_PROJET_COMPLET.md)** - Vue d'ensemble détaillée
- **[API Backend](./backend/README.md)** - Documentation API REST
- **[Frontend](./frontend/README_FRONTEND.md)** - Guide interface utilisateur
- **[Données Test](./backend/README_SEEDER.md)** - Guide seeding

### 🛠️ Scripts Disponibles

#### Backend
```bash
npm run dev          # Développement avec nodemon
npm start           # Production
npm run db:migrate  # Migration Prisma
npm run db:seed     # Données de test
npm run db:setup    # Migration + Seed
npm run db:fresh    # Reset + Migration + Seed
npm test           # Tests unitaires
```

#### Frontend
```bash
npm run dev        # Serveur développement
npm run build      # Build production
npm run preview    # Aperçu production
```

## 🎯 Technologies Utilisées

### Backend
- **Runtime** : Node.js + Express.js
- **Base de données** : SQLite + Prisma ORM
- **Authentification** : JWT + bcrypt
- **Validation** : Joi
- **Documentation** : Swagger UI
- **Tests** : Jest + Supertest

### Frontend
- **Framework** : React 19 + Vite
- **Styling** : Tailwind CSS
- **Routing** : React Router v7
- **Charts** : Chart.js + React-Chartjs-2
- **Maps** : Leaflet + React-Leaflet
- **QR Code** : jsQR

## 🌟 Fonctionnalités Avancées

- ✅ **Multi-tenant** : Isolation complète par entreprise
- ✅ **Webhooks** : Notifications temps réel
- ✅ **Multi-langue** : Support FR/EN
- ✅ **Intégrations** : Orange Money, Wave, Bank Transfer
- ✅ **Mobile-First** : Responsive design
- ✅ **PWA Ready** : Support hors ligne
- ✅ **Audit Trail** : Logs complets des actions

## 📊 Données de Test

Le système inclut **31 comptes utilisateurs** répartis dans **3 entreprises** :
- **3 Entreprises** africaines (Sénégal, Mali, Côte d'Ivoire)
- **15 Départements** (5 par entreprise)
- **27 Employés** avec données réalistes
- **3 mois** d'historique (présences, paie, congés)
- **50 notifications** et **100 logs** d'audit

## 🚀 Déploiement

### Production Backend
```bash
cd backend
npm run build
npm start
```

### Production Frontend
```bash
cd frontend
npm run build
# Servir le dossier dist/
```

## 🤝 Contribution

1. Fork le projet
2. Créer une branche `feature/nom-fonctionnalite`
3. Commits descriptifs
4. Tests pour nouvelles features
5. Pull request

## 📄 Licence

MIT License - voir [LICENSE](LICENSE) pour plus de détails.

---

**Système de gestion de paie complet et production-ready !** 🎉

*Développé avec ❤️ pour la gestion RH moderne en Afrique*
