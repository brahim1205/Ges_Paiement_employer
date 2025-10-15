const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkAndCreateContractTypes() {
  try {

    // Vérifier les types de contrat existants
    const existingTypes = await prisma.contractTypeDefinition.findMany();
    existingTypes.forEach(type => {
    });

    // Vérifier les départements existants
    const existingDepts = await prisma.department.findMany();
    existingDepts.forEach(dept => {
    });

    // Créer des types de contrat par défaut si aucun n'existe
    if (existingTypes.length === 0) {

      const defaultTypes = [
        { name: 'CDI', description: 'Contrat à Durée Indéterminée' },
        { name: 'CDD', description: 'Contrat à Durée Déterminée' },
        { name: 'HONORAIRE', description: 'Contrat d\'honoraires' },
        { name: 'FIXE', description: 'Contrat fixe' },
        { name: 'PRESTATAIRE', description: 'Contrat prestataire' }
      ];

      for (const type of defaultTypes) {
        await prisma.contractTypeDefinition.create({
          data: {
            name: type.name,
            description: type.description,
            companyId: 11 // Utiliser l'ID de la compagnie existante
          }
        });
      }
    }

    // Créer des départements par défaut si aucun n'existe
    if (existingDepts.length === 0) {

      const defaultDepts = [
        { name: 'Informatique' },
        { name: 'Ressources Humaines' },
        { name: 'Comptabilité' },
        { name: 'Marketing' },
        { name: 'Ventes' }
      ];

      for (const dept of defaultDepts) {
        await prisma.department.create({
          data: {
            name: dept.name,
            companyId: 11 // Utiliser l'ID de la compagnie existante
          }
        });
      }
    }


  } catch (error) {
  } finally {
    await prisma.$disconnect();
  }
}

checkAndCreateContractTypes();