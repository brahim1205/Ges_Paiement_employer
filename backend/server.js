require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const multer = require('multer');
const path = require('path');

const app = express();

// Configuration multer pour l'upload d'images (sur disque)
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, 'uploads/profiles/');
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, 'profile-' + uniqueSuffix + path.extname(file.originalname));
    }
  }),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB max
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Seules les images sont autorisées'), false);
    }
  }
});

// Servir les fichiers statiques avec CORS
app.use('/uploads', express.static('uploads', {
  setHeaders: (res, path) => {
    res.set('Access-Control-Allow-Origin', 'http://localhost:5173');
    res.set('Access-Control-Allow-Methods', 'GET');
    res.set('Access-Control-Allow-Headers', 'Content-Type');
  }
}));

// Middleware de sécurité et logging
app.use(helmet());
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175', 'http://localhost:5176', 'http://localhost:5177', 'http://localhost:5178', 'http://localhost:5179', 'http://localhost:3001'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));
app.use(morgan('combined'));

// Configuration multer pour l'upload de logos d'entreprises
const logoUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, 'uploads/logos/');
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, 'logo-' + uniqueSuffix + path.extname(file.originalname));
    }
  }),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB max
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Seules les images sont autorisées'), false);
    }
  }
});

// Routes spéciales pour l'upload (AVANT TOUS les autres middlewares)
const uploadRouter = express.Router();

// Middleware d'authentification pour les uploads
const authenticateUpload = (req, res, next) => {
  const authHeader = req.header('Authorization');
  const token = authHeader?.replace('Bearer ', '');

  if (!token) {
    return res.status(401).json({ errorCode: 'UNAUTHORIZED', message: 'Access token required' });
  }

  try {
    const { verifyToken } = require('./src/utils/jwt');
    const decoded = verifyToken(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ errorCode: 'INVALID_TOKEN', message: 'Invalid access token' });
  }
};

// Route d'upload pour les profils
uploadRouter.post('/files/upload', authenticateUpload, upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        errorCode: 'VALIDATION_ERROR',
        message: 'Aucun fichier uploadé',
      });
    }

    // Retourner l'URL du fichier uploadé
    const fileUrl = `/uploads/profiles/${req.file.filename}`;

    res.json({
      success: true,
      data: {
        filename: req.file.originalname,
        url: fileUrl,
        size: req.file.size,
      },
    });
  } catch (error) {
    res.status(500).json({
      errorCode: 'UPLOAD_FAILED',
      message: error.message,
    });
  }
});

// Route d'upload pour les logos d'entreprises
uploadRouter.post('/files/upload-logo', authenticateUpload, logoUpload.single('file'), (req, res) => {

  try {
    if (!req.file) {
      return res.status(400).json({
        errorCode: 'VALIDATION_ERROR',
        message: 'Aucun fichier uploadé',
      });
    }


    // Retourner l'URL complète du fichier uploadé
    const fileUrl = `${req.protocol}://${req.get('host')}/uploads/logos/${req.file.filename}`;

    res.json({
      success: true,
      data: {
        filename: req.file.originalname,
        url: fileUrl,
        size: req.file.size,
      },
    });
  } catch (error) {
    res.status(500).json({
      errorCode: 'UPLOAD_FAILED',
      message: error.message,
    });
  }
});

// Appliquer le routeur d'upload AVANT TOUS les autres middlewares
app.use('/admin', uploadRouter);

// Middleware de sécurité et logging
app.use(helmet());
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175', 'http://localhost:5176', 'http://localhost:5177', 'http://localhost:5178', 'http://localhost:5179', 'http://localhost:3001'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Servir les fichiers statiques avec CORS
app.use('/uploads', express.static('uploads', {
  setHeaders: (res, path) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET');
    res.set('Access-Control-Allow-Headers', 'Content-Type');
  }
}));
app.use(morgan('combined'));

// Middleware JSON - appliqué seulement aux routes qui en ont besoin
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Swagger documentation
// const { swaggerUi, specs } = require('./src/config/swagger');
// app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs));

// Routes
app.get('/', (req, res) => {
  res.json({ message: 'Payroll Management API' });
});

// Routes publiques
app.use('/auth', require('./src/routes/auth'));

// Routes nécessitant authentification
const { authenticate } = require('./src/middlewares/auth');

// Appliquer l'authentification UNIQUEMENT aux routes protégées
app.use('/admin', authenticate, require('./src/routes/admin'));
app.use('/superadmin', authenticate, require('./src/routes/superAdmin'));
app.use('/admin/caissier', authenticate, require('./src/routes/caissier'));
app.use('/employee', authenticate, require('./src/routes/employee'));
app.use('/webhooks', authenticate, require('./src/routes/webhooks'));
app.use('/integrations', authenticate, require('./src/routes/integrations'));

// TODO: Ajouter les autres routes des modules

const PORT = process.env.PORT || 3000;

// Middleware de gestion d'erreurs (doit être le dernier)
app.use(require('./src/middlewares/errorHandler'));

// Export pour les tests
module.exports = app;

// Démarrage du serveur seulement si ce fichier est exécuté directement
if (require.main === module) {
  app.listen(PORT, () => {

    // Initialiser le scheduler automatique des bulletins de paie
    const payrollService = require('./src/services/admin/payrollService');
    payrollService.scheduleAutomaticPayrunGeneration();
  });
}