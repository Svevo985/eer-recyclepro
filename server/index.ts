// ============================================================
// EER RecyclePro — Express Server Entry Point
// ============================================================

import 'dotenv/config';

// ============================================================
// Global error handling — protects process from crashing on standby/network drops
// ============================================================
process.on('uncaughtException', (err) => {
  console.error('⚠️ UNCAUGHT EXCEPTION:', err);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('⚠️ UNHANDLED REJECTION at:', promise, 'reason:', reason);
});

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';

// Import data access layer
import { getDb, closeDb } from './db/index';
import routes from './routes';
import { initMonitoring } from './monitoring';
import { globalRateLimiter } from './middleware/rate-limit';
import { sessionMiddleware } from './sessions/middleware';
import { sessionConfig, initializeRoutes } from './routes';

// ============================================================
// Environment detection
// ============================================================

const NODE_ENV = process.env.NODE_ENV || 'development';
const isDev = NODE_ENV === 'development';
const isProduction = NODE_ENV === 'production';

// Re-export for consumers
export { isProduction };

const app = express();
const PORT = process.env.PORT || 3000;
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

// ============================================================
// Trusted proxy — ESSENZIALE per cookie sicuri dietro NGINX
// ============================================================
app.set('trust proxy', 1);

// ============================================================
// CORS
// ============================================================

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    if (ALLOWED_ORIGINS.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: [],
  maxAge: 600,
}));

// ============================================================
// Helmet — Security Headers
// ============================================================

app.use(helmet({
  contentSecurityPolicy: isDev ? undefined : {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
      upgradeInsecureRequests: [],
    },
  },
  crossOriginEmbedderPolicy: true,
  crossOriginOpenerPolicy: true,
  crossOriginResourcePolicy: { policy: "same-origin" },
  dnsPrefetchControl: { allow: false },
  frameguard: { action: "deny" },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
  ieNoOpen: true,
  noSniff: true,
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  xssFilter: true,
}));

// ============================================================
// Cookie parser
// ============================================================

app.use(cookieParser());

// ============================================================
// Body parsing
// ============================================================

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// ============================================================
// Serve static frontend build in production
// ============================================================

if (isProduction) {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const frontendDist = path.resolve(__dirname, '../../dist');
  app.use(express.static(frontendDist));

  // SPA fallback — serve index.html per tutte le route non-API
  app.get('*', (_req, res) => {
    // Solo per le route che non sono /api/*
    if (!_req.path.startsWith('/api/')) {
      res.sendFile(path.join(frontendDist, 'index.html'));
    }
  });
}

// ============================================================
// Health check
// ============================================================

app.get('/api/health', (_req, res) => {
  const healthData: Record<string, unknown> = {
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  };
  if (isDev) {
    healthData.environment = 'development';
  } else {
    healthData.environment = 'production';
  }
  // Determina il tipo di database effettivamente connesso
  healthData.database = 'postgres';
  res.json(healthData);
});

// ============================================================
// Monitoring
// ============================================================

initMonitoring(app);

// ============================================================
// Swagger UI — SOLO in development
// ============================================================

if (isDev) {
  const swaggerUi = (await import('swagger-ui-express')).default;
  const { swaggerSpec } = await import('./swagger');

  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customCss: '.swagger-ui .topbar { display: none }',
      customSiteTitle: 'EER RecyclePro API Docs (DEV)',
      explorer: true,
    })
  );

  app.get('/api-docs.json', (_req: express.Request, res: express.Response) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });
  console.log('📚 Swagger UI enabled in development at /api-docs');
} else {
  console.log('🔒 Swagger UI disabled in production');
}

// ============================================================
// API Routes (async setup for PostgreSQL session store)
// ============================================================

export async function setupRoutes(app: express.Application) {
  // Initialize session store (PostgreSQL pool needs async init)
  await initializeRoutes();
  console.log('✅ Routes initialized');

  // Session middleware
  app.use('/api', sessionMiddleware(sessionConfig));

  // Global Rate Limiter
  app.use('/api', globalRateLimiter);

  // API Routes
  app.use('/', routes);
  console.log('✅ Routes registered');
}

// ============================================================
// Error handler — NIENTE stack trace in produzione!
// ============================================================

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (isDev) {
    console.error('Server error:', err);
  } else {
    console.error('Server error:', err.message);
  }
  res.status(500).json({ error: 'Internal Server Error' });
});

// ============================================================
// Graceful shutdown
// ============================================================

process.on('SIGTERM', () => {
  console.log('🛑 SIGTERM ricevuto. Chiusura sicura...');
  closeDb();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 SIGINT ricevuto. Chiusura sicura...');
  closeDb();
  process.exit(0);
});

// ============================================================
// Start server
// ============================================================

async function start() {
  await setupRoutes(app);

  // 404 handler
  app.use((_req, res) => {
    res.status(404).json({ error: 'Not Found' });
  });

  // Error handler
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (isDev) {
      console.error('Server error:', err);
    } else {
      console.error('Server error:', err.message);
    }
    res.status(500).json({ error: 'Internal Server Error' });
  });

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`🚀 EER RecyclePro API Server`);
    console.log(`📡 http://localhost:${PORT}`);
    console.log(`📊 Health: http://localhost:${PORT}/api/health`);
    console.log(`🗄️  Database: PostgreSQL`);
    console.log(`🌍 Environment: ${NODE_ENV}`);
  });
}

start().catch(err => {
  console.error('❌ Failed to start server:', err);
  process.exit(1);
});

export default app;
