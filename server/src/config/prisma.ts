import { AsyncLocalStorage } from 'node:async_hooks';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const requestPrismaStorage = new AsyncLocalStorage<PrismaClient>();

/**
 * Runs a Cloudflare Worker request with a fresh per-request pg.Pool + PrismaClient
 * so TCP sockets are never shared across isolated Worker request contexts.
 */
export async function runWithRequestPrisma<T>(
  fn: () => Promise<T>,
  waitUntil?: (promise: Promise<unknown>) => void
): Promise<T> {
  const connectionString = (process.env.DATABASE_URL || '').trim();
  if (!connectionString) {
    throw new Error('DATABASE_URL must be configured as a Cloudflare Worker secret.');
  }

  const requiresSsl =
    /[?&]sslmode=(require|verify-full|verify-ca)\b/i.test(connectionString) ||
    /\.neon\.tech\b/i.test(connectionString);

  const pool = new pg.Pool({
    connectionString,
    max: 5,
    ...(requiresSsl ? { ssl: { rejectUnauthorized: true } } : {}),
  });
  const adapter = new PrismaPg(pool);
  const client = new PrismaClient({
    adapter,
    log: ['error'],
  });

  try {
    return await requestPrismaStorage.run(client, fn);
  } finally {
    const cleanup = pool.end().catch(() => {});
    if (waitUntil) {
      waitUntil(cleanup);
    } else {
      await cleanup;
    }
  }
}

function getNodePrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });
  }
  return globalForPrisma.prisma;
}

export const prisma: PrismaClient =
  process.env.CLOUDFLARE_WORKER === 'true'
    ? new Proxy({} as PrismaClient, {
        get(_target, prop, receiver) {
          const client = requestPrismaStorage.getStore();
          if (!client) {
            throw new Error(
              'Worker PrismaClient accessed outside of an active request context.'
            );
          }
          const value = Reflect.get(client, prop, client);
          return typeof value === 'function' ? value.bind(client) : value;
        },
      })
    : getNodePrisma();
