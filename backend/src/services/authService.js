const bcrypt = require('bcryptjs');
const { generateAccessToken, generateRefreshToken, verifyToken } = require('../utils/jwt');
const prisma = require('../config/prisma');

class AuthService {
  async registerSuperAdmin(data) {
    const { email, password } = data;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new Error('User already exists');
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        role: 'SUPERADMIN',
      },
    });

    return { id: user.id, email: user.email, role: user.role };
  }

  async login(email, password) {

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        company: true,
        employee: {
          select: {
            name: true
          }
        }
      }
    });

    if (user) {
    }

    if (!user || user.status !== 'ACTIVE') {
      throw new Error('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new Error('Invalid credentials');
    }

    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    };

    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        companyId: user.companyId,
        company: user.company,
        profileImage: user.profileImage,
        allowSuperAdminAccess: user.allowSuperAdminAccess,
        name: user.employee?.name || user.email?.split('@')[0] || 'Admin'
      },
      accessToken,
      refreshToken,
    };
  }

  async refreshToken(refreshToken) {
    try {
      const decoded = verifyToken(refreshToken, process.env.JWT_REFRESH_SECRET);
      const user = await prisma.user.findUnique({
        where: { id: decoded.id },
        include: {
          company: true,
          employee: {
            select: {
              name: true
            }
          }
        }
      });

      if (!user || user.status !== 'ACTIVE') {
        throw new Error('Invalid refresh token');
      }

      const payload = {
        id: user.id,
        email: user.email,
        role: user.role,
        companyId: user.companyId,
      };

      const newAccessToken = generateAccessToken(payload);
      const newRefreshToken = generateRefreshToken(payload);

      return {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          companyId: user.companyId,
          company: user.company,
          profileImage: user.profileImage,
          allowSuperAdminAccess: user.allowSuperAdminAccess,
          name: user.employee?.name || user.email?.split('@')[0] || 'Admin'
        },
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      };
    } catch (error) {
      throw new Error('Invalid refresh token');
    }
  }

  async impersonate(companyId, superAdminId) {
    const company = await prisma.company.findUnique({
      where: { id: parseInt(companyId) },
      include: {
        users: {
          where: {
            role: 'ADMIN',
            status: 'ACTIVE'
          },
          take: 1,
          include: {
            employee: {
              select: {
                name: true
              }
            }
          }
        }
      }
    });

    if (!company) {
      throw new Error('Company not found');
    }

    const adminUser = company.users[0];
    if (!adminUser) {
      throw new Error('No active admin found for this company');
    }

    // Check if the admin allows superadmin access
    if (!adminUser.allowSuperAdminAccess) {
      throw new Error('This company does not allow superadmin access');
    }

    const payload = {
      id: adminUser.id,
      email: adminUser.email,
      role: adminUser.role,
      companyId: adminUser.companyId,
      impersonatedBy: superAdminId,
    };


    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    return {
      user: {
        id: adminUser.id,
        email: adminUser.email,
        role: adminUser.role,
        company: company,
        profileImage: adminUser.profileImage,
        allowSuperAdminAccess: adminUser.allowSuperAdminAccess,
        name: adminUser.employee?.name || adminUser.email?.split('@')[0] || 'Admin',
        impersonatedBy: superAdminId
      },
      accessToken,
      refreshToken,
    };
  }

  async revertImpersonate(currentUser) {
    if (!currentUser.impersonatedBy) {
      throw new Error('Not in impersonation mode');
    }

    const superAdmin = await prisma.user.findUnique({
      where: { id: currentUser.impersonatedBy }
    });

    if (!superAdmin || superAdmin.status !== 'ACTIVE') {
      throw new Error('Super admin not found or inactive');
    }

    const payload = {
      id: superAdmin.id,
      email: superAdmin.email,
      role: superAdmin.role,
      companyId: superAdmin.companyId,
    };

    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    return {
      user: {
        id: superAdmin.id,
        email: superAdmin.email,
        role: superAdmin.role,
        companyId: superAdmin.companyId,
      },
      accessToken,
      refreshToken,
    };
  }
}

module.exports = new AuthService();