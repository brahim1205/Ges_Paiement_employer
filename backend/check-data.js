const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function checkData() {

  try {
    // Compter les entreprises
    const companyCount = await prisma.company.count();

    // Récupérer la dernière entreprise créée
    const lastCompany = await prisma.company.findFirst({
      orderBy: { createdAt: 'desc' },
      include: {
        users: {
          where: { role: 'ADMIN' }
        },
        employees: true,
        departments: true
      }
    });

    if (lastCompany) {

      lastCompany.users.forEach(user => {
      });

      lastCompany.employees.forEach(employee => {
      });

      lastCompany.departments.forEach(dept => {
      });
    }

    // Vérifier les utilisateurs
    const userCount = await prisma.user.count();

    // Vérifier les employés
    const employeeCount = await prisma.employee.count();

    // Vérifier les départements
    const deptCount = await prisma.department.count();

  } catch (error) {
  } finally {
    await prisma.$disconnect();
  }
}

checkData();