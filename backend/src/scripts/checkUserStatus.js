const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  try {
    const user = await prisma.user.findUnique({
      where: { id: 41 },
      select: { id: true, email: true, status: true, companyId: true }
    });
  } catch (error) {
  } finally {
    await prisma.$disconnect();
  }
}

main();
