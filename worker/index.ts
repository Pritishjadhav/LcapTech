import { DurableObject } from 'cloudflare:workers';
import { handleAsNodeRequest } from 'cloudflare:node';
import { createServer } from 'node:http';

interface Env {
  API: DurableObjectNamespace<ApiServer>;
}

const PORT = 4000;

export class ApiServer extends DurableObject<Env> {
  private ready: Promise<void>;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ready = this.boot();
  }

  private async boot() {
    // Dynamic imports: rate limiters start timers on load, which global scope forbids.
    const { setFileStore } = await import('../server/src/services/storage.js');
    // Uploads live in this object's own SQLite: at the free limit writes fail, they never bill.
    const sql = this.ctx.storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS files (key TEXT PRIMARY KEY, body BLOB NOT NULL)');
    setFileStore({
      put: async (key, body) => {
        sql.exec('INSERT INTO files (key, body) VALUES (?, ?)', key, new Uint8Array(body).buffer);
      },
      get: async (key) => {
        const row = sql.exec<{ body: ArrayBuffer }>('SELECT body FROM files WHERE key = ?', key).toArray()[0];
        return row ? Buffer.from(row.body) : null;
      },
    });
    // Wrangler resolves pdfkit to its browser build, which ships no fonts by default.
    const [{ registerStdFonts }, helvetica, helveticaBold] = await Promise.all([
      import('pdfkit'),
      import('pdfkit/standard-fonts/Helvetica'),
      import('pdfkit/standard-fonts/HelveticaBold'),
    ]);
    registerStdFonts(helvetica.default, helveticaBold.default);
    const { createApp } = await import('../server/src/app.js');
    createServer(createApp()).listen(PORT);
  }

  async fetch(request: Request): Promise<Response> {
    await this.ready;
    return handleAsNodeRequest(PORT, request);
  }
}

export default {
  fetch(request, env) {
    // Overwrite, never append: a client-sent X-Forwarded-For must not reach the rate limiter.
    const headers = new Headers(request.headers);
    headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') ?? '127.0.0.1');
    headers.set('X-Forwarded-Proto', 'https');
    const stub = env.API.get(env.API.idFromName('main'), { locationHint: 'apac-se' });
    return stub.fetch(new Request(request, { headers }));
  },
} satisfies ExportedHandler<Env>;
