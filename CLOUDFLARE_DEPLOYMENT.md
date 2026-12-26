# Deploying LCAPTECH on Cloudflare's free tier

The whole app (website, portal and API) runs as one Worker at $0/month, with Postgres on Neon's free plan. Limits were read from the official docs on 2026-12-24; [sources](#sources) are at the end.

> **Live at** <https://lcaptech.lcaptech-website.workers.dev> since 2026-12-24. Steps 1 to 5 are done for this deployment; they are kept for reference. The Cloudflare docs are inconsistent about Durable Object CPU limits on the Free plan, so this was tested live: 12 of 12 logins succeeded at 315 to 522 ms of CPU each.

## Architecture

```text
Browser
  ├─ /, /assets/*, SPA routes ──► Static Assets     free, unlimited, no Worker run
  └─ /api/* ──► Worker (thin proxy) ──► one Durable Object running the Express app
                                          ├─ Postgres (Neon), pool of 5
                                          ├─ Its own SQLite storage (attachments, payment proofs)
                                          └─ Resend (email over HTTPS)
```

| Decision | Reason |
| --- | --- |
| Express runs in a Durable Object, not a plain Worker | One bcrypt cost-12 hash used 188 ms of CPU on a dev machine. A free Worker gets 10 ms. |
| Exactly one Durable Object | Rate limits and live updates (SSE) are held in memory, so every request must reach the same instance. |
| No Hyperdrive | Its Free plan stops at 100,000 queries/day, and each API call makes several. One long-lived pool already does its job. |
| Uploads in the Durable Object's SQLite storage | The Workers filesystem is temporary. Unlike R2, this storage fails at its free limit instead of billing. |
| `run_worker_first` only for `/api/*` | Page and asset requests never count against the 100,000/day limit. |
| Same origin for site and API | No CORS preflights, and session cookies work unchanged. |

## Free limits and what they mean here

| Resource | Free allowance | Effect on this app |
| --- | --- | --- |
| Static asset requests | Unlimited | The public website cannot exhaust the quota |
| Worker requests | 100,000/day | **The limit you will reach first** |
| Durable Object requests | 100,000/day | One per API call, so the same ceiling |
| Durable Object duration | 13,000 GB-s/day | One object running 24 h uses about 11,060. **A second always-on object would exceed it.** |
| Worker size | 64 MiB | The bundle is about 8 MiB |
| Subrequests | 50/request | Not a concern: queries reuse pooled connections |
| Durable Object storage | 1 GB per object | About 200 files at the 5 MB cap, about 3,000 at 300 KB |
| Neon | 1 GB storage, 100 CU-hours/month, 5 GB transfer | About 400 h awake at 0.25 CU; sleeps after 5 idle minutes |
| Resend | 100 emails/day, 3,000/month | OTPs, notifications and contact form share this |

Cloudflare daily limits reset at 00:00 UTC (05:30 IST). Over the limit, API calls fail but the static site stays up.

### Polling reduction

Live updates already arrive over SSE, so the backup polling is slower:

| Per open employee dashboard | Before | After |
| --- | --- | --- |
| Session heartbeat | every 15 s | every 60 s |
| Dashboard and notification refresh | every 60 s | every 5 min |
| Background requests | about 10/min | about 2.2/min |
| Users per day (8 h each, polling only) | about 20 | about 90 |

These are estimates, and normal clicks reduce them. The "Active now" threshold moves from 20 s to 75 s to match the slower heartbeat.

## 1. Generate secrets

Use new values in production, never ones from a development machine or another host. Run this three times, for `JWT_SECRET`, `ENCRYPTION_KEY` and `OTP_HMAC_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`ENCRYPTION_KEY` protects Aadhaar, PAN and bank details. **Back it up, and never change it once real data exists**, or that data becomes unreadable. If you are migrating an existing database, its data must be re-encrypted before you switch keys.

## 2. Install dependencies

The code changes are already in this branch. From the repo root:

```powershell
npm install
npx prisma generate
```

What differs from the plain Node setup:

- **`worker/index.ts`, `wrangler.jsonc`**: the Worker, the Durable Object and their configuration.
- **`server/src/app.ts`**: Express setup, split from the code that opens a port. `npm start` still works.
- **`server/src/services/storage.ts`**: uploads go to Durable Object storage on Cloudflare and to disk under Node.
- **Prisma**: uses the `pg` adapter, without the native engine that Workers cannot run.
- **`public/_headers`**: restores the CSP, HSTS and cache headers that Express used to add to pages.
- **PDF fonts and QR codes**: Wrangler picks browser builds of `pdfkit` and `qrcode`, which break PDFs, receipts and 2FA setup. Both are corrected.

> Attachments already stored on another server's disk are not migrated. They would need a one-off import.

## 3. Create the database

The current `DATABASE_URL` points to `127.0.0.1`, which Cloudflare cannot reach.

1. Create a free Neon project in the Singapore region, which matches the `apac-se` location hint in `worker/index.ts`. If you choose another region, change the hint **before the first deploy**, because the object does not move afterwards.
2. Copy the **direct** (non-pooled) connection string.
3. Create the tables and the admin account:

```powershell
$env:DATABASE_URL="postgresql://USER:PASSWORD@HOST/DB?sslmode=verify-full"
$env:ADMIN_EMAIL="you@example.com"
$env:ADMIN_SEED_PASSWORD="a-new-strong-password"
npx prisma db push
npx tsx prisma/seed.ts
```

> **Do not use `prisma migrate deploy` on an empty database.** It fails at `20261212230100_direct_admin_leave_approval`, because no earlier migration creates the `LeaveRequestStatus` type. `db push` works, and it is what `railway.json` already uses.

## 4. Configure

```powershell
npx wrangler login
```

In `wrangler.jsonc`, set `APP_URL` and `API_URL` to the exact public origin, with no trailing slash. If they are wrong, every login fails with `403 Invalid request origin`.

Create `.env.production` (already covered by `.gitignore`):

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DB?sslmode=verify-full"
JWT_SECRET="new value"
ENCRYPTION_KEY="new value"
OTP_HMAC_SECRET="new value"
ADMIN_EMAIL="you@example.com"
EMAIL_PROVIDER="resend"
RESEND_API_KEY="re_..."
EMAIL_FROM="LCAPTECH Portal <no-reply@lcaptech.com>"
PASSWORD_RESET_ENABLED="true"
```

What happens to the rest of your current `.env`:

| Variable | Action |
| --- | --- |
| `VITE_API_URL` | Leave empty (same origin) |
| `VITE_FORM_KEY`, `VITE_FORM_PROVIDER` | Remove; the code does not use them |
| `PORT` | Remove; not used on Cloudflare |
| `NODE_ENV`, `APP_URL`, `API_URL` | Set in `wrangler.jsonc` |
| `ADMIN_SEED_PASSWORD` | Use locally for seeding only; never upload it |
| `SMTP_*` | Remove and use Resend. Workers block port 25, and Cloudflare's own free email only sends to verified addresses. |

Verify `lcaptech.com` in Resend before sending from it.

## 5. Deploy

First deploy, which also uploads the secrets:

```powershell
npx vite build
npx wrangler deploy --secrets-file .env.production
```

Later deploys keep the existing secrets:

```powershell
npm run deploy:cf
```

### Automatic deploys

`.github/workflows/cloudflare.yml` type-checks and tests every push. A push to `main` that passes is then deployed. It needs two repository secrets:

- `CLOUDFLARE_ACCOUNT_ID`: shown by `npx wrangler whoami`.
- `CLOUDFLARE_API_TOKEN`: create it from the **Edit Cloudflare Workers** template, limited to this account.

App secrets stay in Cloudflare and are kept between deploys. The workflow does not change the production database, so apply schema changes with `npx prisma db push` before merging them.

**Custom domain:** with `lcaptech.com` on Cloudflare DNS, add this to `wrangler.jsonc`, update `APP_URL` and `API_URL`, and redeploy:

```jsonc
"routes": [{ "pattern": "lcaptech.com", "custom_domain": true }]
```

## 6. Verify

```powershell
curl.exe https://YOUR-DOMAIN/api/health
npx wrangler tail
```

Health should report `"database":"connected"`. Then, with `tail` running:

1. **CPU test:** sign in and out about 10 times. Any `1102` error or `exceededCpu` outcome means the Free plan is applying the 10 ms limit; use the [fallback](#fallback).
2. Download a report PDF.
3. Upload a work-log attachment and download it again.
4. Open the portal in two browsers and confirm that a change in one appears in the other.
5. Request a password reset and check that the email arrives.

## Operations

- **Logs:** `npx wrangler tail`, or Workers Logs in the dashboard.
- **Undo a deploy:** `npx wrangler rollback`. This does not undo database changes.
- **Schema changes:** run `npx prisma db push` against production before deploying. Stop if it warns about data loss.
- **Uploaded files are not in `pg_dump`.** They exist only inside the `ApiServer` Durable Object. Never delete or rename that class in `wrangler.jsonc`, or they are lost.
- **Backups:** Neon Free keeps only 6 hours of history. Run `pg_dump` regularly, since this is payroll data.
- **Updates apply immediately** because of `code_update_strategy` in `wrangler.jsonc`. Without it, the running API can keep the old code and secrets for up to 5 minutes after a deploy.
- **Restarts:** each deploy resets rate-limit counters and briefly drops live updates; browsers reconnect automatically.
- **Do not add an uptime pinger on `/api/health`.** It queries the database, so Neon would never sleep and would run out of CU-hours before the month ends.
- **First request after idle** is slower while Neon wakes up.

## Fallback

If the CPU test fails, choose one:

1. **Workers Paid, from $5/month.** No code changes. Upgrade, then redeploy, because CPU limits are fixed when a version is uploaded.
2. **Keep the site on Cloudflare and host the API elsewhere**, for example with the existing `railway.json`. The frontend then needs `VITE_API_URL`, plus CORS and cross-site cookie changes.

Do not lower the bcrypt cost to fit 10 ms. That would leave passwords for a payroll system poorly protected.

## What was tested

Tested locally in Cloudflare's `workerd` runtime with PostgreSQL 18: login, CSRF rejection, spoofed-IP protection, SSE between requests, a 5 MB upload and download, payment recording, receipt and report PDFs, 2FA QR setup, SPA routing and headers. The repo's 25 tests also pass on the patched code under Node.

Tested on the live site: database connection over TLS, logins, session check, live-update stream, logout, CSRF rejection, SPA routing, security headers, employee signup, email verification, OTP password reset, work-log upload and download, and the contact form.

**Not tested live:** admin and manager screens, payroll, payments and PDFs, because the admin must first change the temporary password.

## Sources

- Workers: [limits](https://developers.cloudflare.com/workers/platform/limits/), [static assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [SPA routing](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/), [node:http](https://developers.cloudflare.com/workers/runtime-apis/nodejs/http/), [node:fs](https://developers.cloudflare.com/workers/runtime-apis/nodejs/fs/), [TCP sockets](https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/)
- Durable Objects: [limits](https://developers.cloudflare.com/durable-objects/platform/limits/), [pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [lifecycle](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/), [location](https://developers.cloudflare.com/durable-objects/reference/data-location/)
- [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/), [Email Service pricing](https://developers.cloudflare.com/email-service/platform/pricing/)
- [Neon plans](https://neon.com/docs/introduction/plans), [Resend quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits)
