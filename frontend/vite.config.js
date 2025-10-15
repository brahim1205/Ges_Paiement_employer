import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/auth': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
        configure: (proxy) => {
          proxy.on('error', (err) => {
          });
          proxy.on('proxyReq', (proxyReq, req) => {
            // Assurer que les headers sont correctement transférés
            proxyReq.setHeader('Accept', 'application/json');
            proxyReq.setHeader('Content-Type', 'application/json');
            proxyReq.setHeader('Cache-Control', 'no-cache');
            // Forward Authorization header
            if (req.headers.authorization) {
              proxyReq.setHeader('Authorization', req.headers.authorization);
            }
          });
          proxy.on('proxyRes', (proxyRes, req) => {
            // Ajouter des headers pour éviter le cache
            proxyRes.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
            proxyRes.headers['Pragma'] = 'no-cache';
            proxyRes.headers['Expires'] = '0';
          });
        },
      },
      '/superadmin': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
        configure: (proxy) => {
          proxy.on('error', (err) => {
          });
          proxy.on('proxyReq', (proxyReq, req) => {
            // Assurer que les headers sont correctement transférés
            proxyReq.setHeader('Accept', 'application/json');
            proxyReq.setHeader('Content-Type', 'application/json');
            proxyReq.setHeader('Cache-Control', 'no-cache');
            // Forward Authorization header
            if (req.headers.authorization) {
              proxyReq.setHeader('Authorization', req.headers.authorization);
            }
          });
          proxy.on('proxyRes', (proxyRes, req) => {
            // Ajouter des headers pour éviter le cache
            proxyRes.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
            proxyRes.headers['Pragma'] = 'no-cache';
            proxyRes.headers['Expires'] = '0';
          });
        },
      },
      '/api/caissier': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api\/caissier/, '/admin/caissier'),
        configure: (proxy) => {
          proxy.on('error', (err) => {
          });
          proxy.on('proxyReq', (proxyReq, req) => {
            // Assurer que les headers sont correctement transférés
            proxyReq.setHeader('Accept', 'application/json');
            proxyReq.setHeader('Content-Type', 'application/json');
            proxyReq.setHeader('Cache-Control', 'no-cache');
            // Forward Authorization header
            if (req.headers.authorization) {
              proxyReq.setHeader('Authorization', req.headers.authorization);
            }
          });
          proxy.on('proxyRes', (proxyRes, req) => {
            // Ajouter des headers pour éviter le cache
            proxyRes.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
            proxyRes.headers['Pragma'] = 'no-cache';
            proxyRes.headers['Expires'] = '0';
          });
        },
      },
      '/api/contract-types': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api\/contract-types/, '/admin/contract-types'),
        configure: (proxy) => {
          proxy.on('error', (err) => {
          });
          proxy.on('proxyReq', (proxyReq, req) => {
            // Assurer que les headers sont correctement transférés
            proxyReq.setHeader('Accept', 'application/json');
            proxyReq.setHeader('Content-Type', 'application/json');
            proxyReq.setHeader('Cache-Control', 'no-cache');
            // Forward Authorization header
            if (req.headers.authorization) {
              proxyReq.setHeader('Authorization', req.headers.authorization);
            }
          });
          proxy.on('proxyRes', (proxyRes, req) => {
            // Ajouter des headers pour éviter le cache
            proxyRes.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
            proxyRes.headers['Pragma'] = 'no-cache';
            proxyRes.headers['Expires'] = '0';
          });
        },
      },
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api/, ''),
        configure: (proxy) => {
          proxy.on('error', (err) => {
          });
          proxy.on('proxyReq', (proxyReq, req) => {
            // Assurer que les headers sont correctement transférés
            proxyReq.setHeader('Accept', 'application/json');
            proxyReq.setHeader('Content-Type', 'application/json');
            proxyReq.setHeader('Cache-Control', 'no-cache');
            // Forward Authorization header
            if (req.headers.authorization) {
              proxyReq.setHeader('Authorization', req.headers.authorization);
            }
          });
          proxy.on('proxyRes', (proxyRes, req) => {
            // Ajouter des headers pour éviter le cache
            proxyRes.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
            proxyRes.headers['Pragma'] = 'no-cache';
            proxyRes.headers['Expires'] = '0';
          });
        },
      }
    }
  }
})
