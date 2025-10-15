const prisma = require('../../config/prisma');

class ContractTypeService {
  async createContractType(companyId, data) {
    const { name, description } = data;

    // Vérifier si le nom existe déjà pour cette entreprise (insensible à la casse)
    const existingType = await prisma.contractTypeDefinition.findFirst({
      where: {
        companyId,
        name: {
          equals: name.toLowerCase()
        }
      }
    });

    if (existingType) {
      throw new Error('Un type de contrat avec ce nom existe déjà');
    }

    const contractType = await prisma.contractTypeDefinition.create({
      data: {
        companyId,
        name: name.toLowerCase(), // Sauvegarder en minuscules pour la recherche
        description
      }
    });

    return contractType;
  }

  async getContractTypes(companyId) {
    const contractTypes = await prisma.contractTypeDefinition.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' }
    });

    return contractTypes;
  }

  async updateContractType(companyId, id, data) {
    const { name, description } = data;

    // Vérifier que le type existe et appartient à l'entreprise
    const existingType = await prisma.contractTypeDefinition.findFirst({
      where: { id, companyId }
    });

    if (!existingType) {
      throw new Error('Type de contrat non trouvé');
    }

    // Vérifier si le nouveau nom existe déjà (sauf pour le type actuel)
    if (name !== existingType.name) {
      const nameExists = await prisma.contractTypeDefinition.findFirst({
        where: {
          companyId,
          name: {
            equals: name.toLowerCase()
          },
          id: { not: id }
        }
      });

      if (nameExists) {
        throw new Error('Un type de contrat avec ce nom existe déjà');
      }
    }

    const updatedType = await prisma.contractTypeDefinition.update({
      where: { id },
      data: { name: name.toLowerCase(), description }
    });

    return updatedType;
  }

  async deleteContractType(companyId, id) {
    // Vérifier que le type existe et appartient à l'entreprise
    const existingType = await prisma.contractTypeDefinition.findFirst({
      where: { id, companyId }
    });

    if (!existingType) {
      throw new Error('Type de contrat non trouvé');
    }

    // Vérifier si le type est utilisé par des employés
    const employeesUsingType = await prisma.employee.count({
      where: {
        companyId,
        contractType: existingType.name
      }
    });

    if (employeesUsingType > 0) {
      throw new Error('Ce type de contrat est utilisé par des employés et ne peut pas être supprimé');
    }

    await prisma.contractTypeDefinition.delete({
      where: { id }
    });

    return { message: 'Type de contrat supprimé avec succès' };
  }
}

module.exports = new ContractTypeService();