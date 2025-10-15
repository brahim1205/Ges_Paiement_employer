#!/usr/bin/env node

/**
 * Script de nettoyage des logs de debug et optimisation
 * Supprime les console.log de debug et optimise les performances
 */

const fs = require('fs');
const path = require('path');

// Fichiers à nettoyer (chemins relatifs au répertoire racine du projet)
const filesToClean = [
  'bakary/frontend/src/pages/Admin/Employees.jsx',
  'bakary/backend/src/controllers/adminController.js',
  'bakary/backend/src/controllers/authController.js',
  'bakary/backend/src/controllers/caissierController.js',
  'bakary/backend/src/middlewares/auth.js',
  'bakary/backend/src/services/authService.js'
];

// Patterns de logs de debug à supprimer
const debugPatterns = [
  // Logs Employees.jsx
  /console\.log\('🔍 \[EMPLOYEES\].*'\);?\s*/g,
  /console\.log\('🔍 \[EMPLOYEES\].*', .*;\s*/g,

  // Logs backend
  /console\.log\('🔐 .*;\s*/g,
  /console\.log\('🔍 .*;\s*/g,
  /console\.log\('✅ .*;\s*/g,
  /console\.log\('❌ .*;\s*/g,
  /console\.log\('📋 .*;\s*/g,
  /console\.log\('🎯 .*;\s*/g,
  /console\.log\('🔄 .*;\s*/g,
  /console\.log\('📊 .*;\s*/g,
  /console\.log\('🚀 .*;\s*/g,
  /console\.log\('🎉 .*;\s*/g,
  /console\.log\('❌ .*', .*;\s*/g,
  /console\.log\('✅ .*', .*;\s*/g,
  /console\.log\('🔍 .*', .*;\s*/g,
  /console\.log\('🔐 .*', .*;\s*/g,
  /console\.log\('📋 .*', .*;\s*/g,
  /console\.log\('🎯 .*', .*;\s*/g,
  /console\.log\('🔄 .*', .*;\s*/g,
  /console\.log\('📊 .*', .*;\s*/g,
  /console\.log\('🚀 .*', .*;\s*/g,
  /console\.log\('🎉 .*', .*;\s*/g
];

function cleanFile(filePath) {
  try {
    const fullPath = path.join(process.cwd(), filePath);
    if (!fs.existsSync(fullPath)) {
      console.log(`⚠️  Fichier non trouvé: ${filePath}`);
      return;
    }

    let content = fs.readFileSync(fullPath, 'utf8');
    let originalContent = content;
    let changesCount = 0;

    // Appliquer tous les patterns de nettoyage
    debugPatterns.forEach(pattern => {
      const matches = content.match(pattern);
      if (matches) {
        content = content.replace(pattern, '');
        changesCount += matches.length;
      }
    });

    // Nettoyer les lignes vides multiples
    content = content.replace(/\n\s*\n\s*\n/g, '\n\n');

    if (content !== originalContent) {
      fs.writeFileSync(fullPath, content, 'utf8');
      console.log(`✅ ${filePath}: ${changesCount} logs de debug supprimés`);
    } else {
      console.log(`ℹ️  ${filePath}: Aucun log de debug trouvé`);
    }

  } catch (error) {
    console.error(`❌ Erreur lors du nettoyage de ${filePath}:`, error.message);
  }
}

function optimizePerformance() {
  console.log('\n🚀 Optimisation des performances...');

  // Vérifier et créer un fichier .env.production si nécessaire
  const envPath = path.join(process.cwd(), 'bakary/backend/.env');
  const envProdPath = path.join(process.cwd(), 'bakary/backend/.env.production');

  if (fs.existsSync(envPath) && !fs.existsSync(envProdPath)) {
    try {
      let envContent = fs.readFileSync(envPath, 'utf8');

      // Optimisations pour la production
      envContent = envContent.replace(/NODE_ENV=development/g, 'NODE_ENV=production');
      envContent += '\n\n# Optimisations production\nLOG_LEVEL=warn\nDISABLE_DEBUG_LOGS=true\n';

      fs.writeFileSync(envProdPath, envContent, 'utf8');
      console.log('✅ Fichier .env.production créé avec optimisations');
    } catch (error) {
      console.error('❌ Erreur lors de la création du fichier .env.production:', error.message);
    }
  }

  console.log('✅ Optimisation terminée');
}

function main() {
  console.log('🧹 Démarrage du nettoyage des logs de debug...\n');

  filesToClean.forEach(cleanFile);

  console.log('\n📊 Résumé du nettoyage terminé');

  optimizePerformance();

  console.log('\n🎉 Nettoyage et optimisation terminés !');
  console.log('\n📝 Recommandations :');
  console.log('   - Redémarrer les serveurs pour appliquer les changements');
  console.log('   - Tester l\'application en mode production');
  console.log('   - Surveiller les performances avec les nouveaux paramètres');
}

// Exécuter le script
if (require.main === module) {
  main();
}

module.exports = { cleanFile, optimizePerformance };