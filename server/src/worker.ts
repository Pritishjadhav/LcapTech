// @ts-expect-error cloudflare:node is provided at runtime by Cloudflare Workers (nodejs_compat)
import { httpServerHandler } from 'cloudflare:node';
import { runWithRequestPrisma } from './config/prisma.js';
import { KvNamespaceLike, runWithRateLimitKv } from './middleware/cfRateLimitStore.js';

interface WorkerEnv {
  RATE_LIMIT_KV?: KvNamespaceLike;
  [key: string]: unknown;
}

interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

let handlerPromise: Promise<{
  fetch: (req: Request, env: WorkerEnv, ctx: WorkerExecutionContext) => Promise<Response>;
}> | null = null;

function syncWorkerEnv(env: WorkerEnv) {
  if (!env || typeof env !== 'object') return;
  for (const [key, val] of Object.entries(env)) {
    if (typeof val === 'string' && !process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function getHandler() {
  if (!handlerPromise) {
    handlerPromise = (async () => {
      const { createApp } = await import('./index.js');
      const app = createApp();
      const server = app.listen(0);
      return httpServerHandler(server);
    })();
  }
  return handlerPromise;
}

export default {
  async fetch(
    request: Request,
    env: WorkerEnv,
    ctx: WorkerExecutionContext
  ): Promise<Response> {
    syncWorkerEnv(env);
    const handler = await getHandler();
    return runWithRateLimitKv(env?.RATE_LIMIT_KV, () =>
      runWithRequestPrisma(
        () => handler.fetch(request, env, ctx),
        (p) => ctx.waitUntil(p)
      )
    );
  },
};
