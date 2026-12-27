import fs from 'fs';
import path from 'path';
import express, { NextFunction, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import {
  apiRateLimiter,
  csrfOriginCheck,
  getAllowedOrigins,
  notificationsRateLimiter,
} from './middleware/auth.js';
import adminRoutes from './routes/admin.js';
import adminSecurityRoutes from './routes/adminSecurity.js';
import authRoutes from './routes/auth.js';
import employeeRoutes from './routes/employee.js';
import managerRoutes from './routes/manager.js';
import notificationRoutes from './routes/notifications.js';
import leaveRoutes from './routes/leaves.js';
import financeRoutes from './routes/finance.js';
import salarySlipsRoutes from './routes/salarySlips.js';
import eventsRoutes from './routes/events.js';
import contactRoutes from './routes/contact.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'same-origin' },
      hsts: env.isProduction
        ? { maxAge: 31536000, includeSubDomains: true, preload: true }
        : false,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          baseUri: ["'self'"],
          fontSrc: ["'self'", 'https:', 'data:'],
          formAction: ["'self'"],
          frameAncestors: ["'self'"],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          frameSrc: ["'self'", 'https://www.google.com', 'https://maps.google.com'],
          objectSrc: ["'none'"],
          scriptSrc: ["'self'", 'https://maps.googleapis.com', 'https://maps.gstatic.com'],
          scriptSrcAttr: ["'none'"],
          styleSrc: ["'self'", 'https:', "'unsafe-inline'"],
          connectSrc: ["'self'", 'https:'],
          upgradeInsecureRequests: env.isProduction ? [] : null,
        },
      },
    })
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const allowed = getAllowedOrigins();
        callback(null, allowed.has(origin));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cookieParser());
  app.use('/api', apiRateLimiter, csrfOriginCheck);

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ok', database: 'connected', timezone: 'Asia/Kolkata' });
    } catch {
      res.status(503).json({ status: 'error', database: 'disconnected', timezone: 'Asia/Kolkata' });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/employee', employeeRoutes);
  app.use('/api/manager', managerRoutes);
  app.use('/api/admin', salarySlipsRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/notifications', notificationsRateLimiter, notificationRoutes);
  app.use('/api/leaves', leaveRoutes);
  app.use('/api/admin/finance', financeRoutes);
  app.use('/api/admin/security', adminSecurityRoutes);
  app.use('/api/events', eventsRoutes);
  app.use('/api/contact', contactRoutes);

  // Serve built Vite SPA & agentic discovery files in production if `dist/` exists
  const distPath = path.resolve(process.cwd(), 'dist');
  if (env.isProduction && fs.existsSync(distPath)) {
    const llmsTxtPath = path.join(distPath, 'llms.txt');
    const ardJsonPath = path.join(distPath, '.well-known', 'ard.json');

    app.get('/llms.txt', (_req, res, next) => {
      if (!fs.existsSync(llmsTxtPath)) return next();
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.sendFile(llmsTxtPath);
    });

    app.get('/.well-known/ard.json', (_req, res, next) => {
      if (!fs.existsSync(ardJsonPath)) return next();
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.sendFile(ardJsonPath, { dotfiles: 'allow' });
    });

    app.use(
      express.static(distPath, {
        dotfiles: 'allow',
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      })
    );

    app.get(/^(?!\/(?:api\/|llms\.txt$|\.well-known\/)).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Centralized error handler — never expose internal secrets or stack traces to clients
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const isDbUnavailable =
      err?.code === 'P1001' ||
      err?.code === 'P1002' ||
      err?.name === 'PrismaClientInitializationError';

    console.error('[api:error]', {
      name: err?.name || 'Error',
      code: err?.code || null,
      statusCode: err?.statusCode || (isDbUnavailable ? 503 : 500),
      message: err?.message || 'Unexpected error',
    });

    if (isDbUnavailable) {
      res.status(503).json({
        error: 'Database service temporarily unavailable. Please try again shortly.',
      });
      return;
    }

    const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
    const message =
      status < 500 ? err.message : 'An unexpected server error occurred. Please try again.';
    res.status(status).json({ error: message });
  });

  return app;
}

if (process.env.NODE_ENV !== 'test' && process.env.CLOUDFLARE_WORKER !== 'true') {
  const app = createApp();
  const server = app.listen(env.port, '0.0.0.0', () => {
    console.log(`[server] LCAPTECH API server listening on http://0.0.0.0:${env.port}`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[server] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

