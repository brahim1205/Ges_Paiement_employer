// Setup file for Jest
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.DATABASE_URL = 'file:./test.db'; // Use SQLite for tests

// Mock console methods to reduce noise during tests
global.console = {
  ...console,
  log: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Clean up database before all tests
const prisma = require('../src/config/prisma');

beforeAll(async () => {
  // Clean up all tables
  await prisma.user.deleteMany();
  await prisma.company.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.department.deleteMany();
  await prisma.contract.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.timesheet.deleteMany();
  await prisma.payrun.deleteMany();
  await prisma.payslip.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.leaveRequest.deleteMany();
  await prisma.holiday.deleteMany();
  await prisma.leaveBalance.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.integration.deleteMany();
  await prisma.log.deleteMany();
  await prisma.contractTypeDefinition.deleteMany();
  await prisma.loan.deleteMany();
  await prisma.loanPayment.deleteMany();
  await prisma.manualAttendance.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});