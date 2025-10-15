const { verifyToken } = require('../utils/jwt');
const prisma = require('../config/prisma');

const authenticate = (req, res, next) => {
  const authHeader = req.header('Authorization');
  const token = authHeader?.replace('Bearer ', '');
  if (!token) {
    return res.status(401).json({ errorCode: 'UNAUTHORIZED', message: 'Access token required' });
  }

  try {
    const decoded = verifyToken(token, process.env.JWT_SECRET);
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
      companyId: decoded.companyId,
      impersonatedBy: decoded.impersonatedBy
    });
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ errorCode: 'INVALID_TOKEN', message: 'Invalid access token' });
  }
};

const authorize = (...roles) => {
  // Support both array and rest parameters
  const allowedRoles = Array.isArray(roles[0]) ? roles[0] : roles;

  return async (req, res, next) => {
    // Special logging for caissier routes
    if (req.path.includes('caissiers')) {
      }

    if (!req.user) {
      return res.status(401).json({ errorCode: 'UNAUTHORIZED', message: 'Authentication required' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ errorCode: 'FORBIDDEN', message: 'Insufficient permissions' });
    }

    // Pour les rôles non-superadmin, vérifier la company
    if (req.user.role !== 'SUPERADMIN') {
      try {
        const user = await prisma.user.findUnique({
          where: { id: req.user.id },
          select: { companyId: true, status: true, email: true }
        });

          id: user?.id,
          email: user?.email,
          companyId: user?.companyId,
          status: user?.status
        });

        if (!user) {
          return res.status(403).json({ errorCode: 'FORBIDDEN', message: 'User not found' });
        }

        if (user.status !== 'ACTIVE') {
          return res.status(403).json({ errorCode: 'FORBIDDEN', message: 'User inactive' });
        }

        if (!user.companyId) {
          return res.status(403).json({ errorCode: 'FORBIDDEN', message: 'No company associated with user' });
        }

        // Vérifier le statut de l'entreprise
        const company = await prisma.company.findUnique({
          where: { id: user.companyId },
          select: { id: true, name: true, status: true, archived: true }
        });

        if (!company) {
          return res.status(403).json({ errorCode: 'FORBIDDEN', message: 'Company not found' });
        }

        if (company.status !== 'ACTIVE') {
          return res.status(403).json({ errorCode: 'FORBIDDEN', message: 'Company is inactive' });
        }

        if (company.archived) {
          return res.status(403).json({ errorCode: 'FORBIDDEN', message: 'Company is archived' });
        }

        req.user.companyId = user.companyId;
          id: req.user.id,
          email: req.user.email,
          role: req.user.role,
          companyId: req.user.companyId
        });
      } catch (dbError) {
        return res.status(500).json({ errorCode: 'INTERNAL_ERROR', message: 'Database error' });
      }
    } else {
      }

    next();
  };
};

const checkCompanyAccess = (req, res, next) => {
  const { companyId } = req.params;
  if (req.user.role !== 'SUPERADMIN' && req.user.companyId !== parseInt(companyId)) {
    return res.status(403).json({ errorCode: 'FORBIDDEN', message: 'Access denied to this company' });
  }
  next();
};

module.exports = {
  authenticate,
  authorize,
  checkCompanyAccess,
};