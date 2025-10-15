const crypto = require('crypto');

/**
 * Génère un mot de passe temporaire sécurisé pour les nouveaux comptes caissier
 * @returns {string} Mot de passe généré
 */
function generateDefaultPassword() {
  // Génère un mot de passe de 12 caractères avec lettres majuscules, minuscules, chiffres et symboles
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const symbols = '!@#$%^&*';

  const allChars = uppercase + lowercase + numbers + symbols;
  let password = '';

  // Assure au moins un caractère de chaque type
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += symbols[Math.floor(Math.random() * symbols.length)];

  // Complète le reste du mot de passe
  for (let i = 4; i < 12; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }

  // Mélange les caractères pour plus de sécurité
  return password.split('').sort(() => Math.random() - 0.5).join('');
}

module.exports = {
  generateDefaultPassword
};