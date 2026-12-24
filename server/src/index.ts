import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { createApp } from './app.js';

export { createApp };

if (process.env.NODE_ENV !== 'test') {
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

