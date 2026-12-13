# LCAPTECH — AWS Production Deployment Guide

## 1. Recommended AWS Architecture

- **Compute (Amazon EC2)**: Ubuntu 24.04 LTS (`t3.small` or `t3.medium`) running Node.js 22 LTS, PM2 (`ecosystem.config.cjs`), and Nginx reverse proxy.
- **Database (Amazon RDS for PostgreSQL)**: PostgreSQL 16 (`db.t4g.micro` or `db.t4g.small`) in a private subnet with TLS (`sslmode=require`) and automated daily snapshots.
- **Object Storage (Amazon S3)**: Private S3 bucket (`lcaptech-portal-storage`) for persistent payment proofs, employee documents, and generated salary receipts, accessed via an EC2 IAM Instance Profile.
- **Reverse Proxy & SSL**: Nginx terminating TLS 1.2/1.3 (Let's Encrypt Certbot) and serving static Vite assets (`dist/`) while proxying `/api/*` to `127.0.0.1:4000`.
- **Monitoring & Logs**: Amazon CloudWatch Agent shipping `/var/log/lcaptech/*.log` and Nginx logs, plus a CloudWatch alarm on `/api/health` and CPU/memory utilization.

---

## 2. EC2 Setup Instructions

```bash
# 1. Update OS & install Node.js 22 LTS, Nginx, Git, and PostgreSQL client
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs nginx git postgresql-client

# 2. Install PM2 globally & configure auto-start on EC2 reboot
sudo npm install -g pm2
pm2 startup systemd -u $USER --hp $HOME

# 3. Prepare application & log directories
sudo mkdir -p /var/www/lcaptech /var/log/lcaptech
sudo chown -R $USER:$USER /var/www/lcaptech /var/log/lcaptech

# 4. Clone repository
git clone https://github.com/Pritishjadhav/LcapTech.git /var/www/lcaptech
cd /var/www/lcaptech
```

**Security Group Rules (EC2):**
- Inbound `80` (HTTP) and `443` (HTTPS): `0.0.0.0/0`
- Inbound `22` (SSH): Restricted to your office/admin IP only
- Never expose port `4000` publicly.

---

## 3. Amazon RDS PostgreSQL Configuration

1. Create an RDS PostgreSQL 16 instance in the same VPC as EC2 (`Public access: No`).
2. **RDS Security Group**: Allow inbound TCP `5432` **only** from the EC2 Security Group ID.
3. Enable **Automated Backups** (7–30 day retention) and **Deletion Protection**.
4. Format `DATABASE_URL` with SSL enforced and connection pooling limits:
   ```text
   postgresql://<DB_USER>:<DB_PASSWORD>@<RDS_ENDPOINT>:5432/lcaptech_ems?schema=public&sslmode=require&connection_limit=10
   ```

---

## 4. Amazon S3 Configuration

1. Create a private S3 bucket (e.g., `lcaptech-prod-documents`) with **Block All Public Access** enabled and **SSE-S3 (AES-256)** default encryption.
2. Attach a least-privilege IAM Role to the EC2 instance granting only `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject` on `arn:aws:s3:::lcaptech-prod-documents/*`.
3. Set `AWS_REGION=ap-south-1` and `AWS_S3_BUCKET=lcaptech-prod-documents` in production environment variables.

---

## 5. Required Environment Variables

Store production secrets in **AWS Secrets Manager** or **AWS Systems Manager Parameter Store (SecureString)** and inject them into `/var/www/lcaptech/.env` (with `chmod 600 .env`) without committing `.env` to Git.

See `.env.example` for all keys:
- `NODE_ENV=production`
- `PORT=4000`
- `APP_URL=https://lcaptech.com`
- `API_URL=https://lcaptech.com`
- `CORS_ORIGINS=https://www.lcaptech.com`
- `DATABASE_URL=...` (RDS endpoint with `sslmode=require`)
- `JWT_SECRET=...` (64+ char random hex: `openssl rand -hex 32`)
- `ENCRYPTION_KEY=...` (exact 64-char hex: `openssl rand -hex 32`)
- `ADMIN_EMAIL=...`
- `ADMIN_SEED_PASSWORD=...`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- `AWS_REGION`, `AWS_S3_BUCKET`

---

## 6. Nginx Configuration

Copy `deploy/nginx.conf` to Nginx and replace `lcaptech.com` with your domain:

```bash
sudo cp /var/www/lcaptech/deploy/nginx.conf /etc/nginx/sites-available/lcaptech.conf
sudo ln -sf /etc/nginx/sites-available/lcaptech.conf /etc/nginx/sites-enabled/lcaptech.conf
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

---

## 7. Domain and SSL Setup (Route 53 + Certbot)

1. Point your domain's `A` record (and `www` `A` or `CNAME` record) in Route 53 to your EC2 Elastic IP.
2. Issue and auto-renew TLS certificates:
   ```bash
   sudo apt install -y certbot python3-certbot-nginx
   sudo certbot --nginx -d lcaptech.com -d www.lcaptech.com
   sudo systemctl status certbot.timer
   ```

---

## 8. Production Build & Startup Commands

```bash
cd /var/www/lcaptech
npm ci
npx prisma migrate deploy
npm run build
# First-time Super Admin seed only (safe & idempotent; never resets existing accounts):
npm run db:seed

# Start or reload PM2 process and save for reboot persistence
pm2 startOrReload ecosystem.config.cjs --env production
pm2 save
```

Verify health endpoint:
```bash
curl -fsS https://lcaptech.com/api/health
# Expected: {"status":"ok","database":"connected","timezone":"Asia/Kolkata"}
```

---

## 9. Database Migration Procedure

- **Always** use `npx prisma migrate deploy` in production.
- **Never** run `prisma migrate reset`, `prisma db push --force-reset`, or destructive drops on production RDS.
- Before applying any migration:
  1. Take a manual RDS snapshot.
  2. Run `npx prisma migrate status`.
  3. Run `npx prisma migrate deploy`.
  4. Verify `GET /api/health` and core portal queries.

---

## 10. Backup & Rollback Procedure

- **Automated Backups**: RDS automated snapshots daily + 7-day transaction logs for point-in-time recovery.
- **Manual Pre-Deploy Backup**:
  ```bash
  pg_dump "$DATABASE_URL" -Fc -f "backup_$(date +%Y%m%d_%H%M%S).dump"
  ```
- **Application Rollback**:
  ```bash
  git checkout <previous_release_tag_or_commit>
  npm ci && npm run build
  pm2 reload ecosystem.config.cjs --env production
  ```
- **Database Rollback**: Restore from the pre-deploy RDS snapshot or `pg_restore` dump if a migration requires reversal.

---

## 11. Estimated AWS Monthly Operating Costs (Approximate, `ap-south-1` / Mumbai)

*Assumptions: Low-to-moderate enterprise internal workforce traffic (10–150 employees, ~10 GB storage, standard outbound transfer).*

| Service | Tier / Configuration | Est. Monthly Cost (USD) |
| --- | --- | --- |
| **Amazon EC2** | `t3.small` (2 vCPU, 2 GB RAM, 30 GB gp3 EBS) | ~$17 – $20 |
| **Amazon RDS PostgreSQL** | `db.t4g.micro` Single-AZ (20 GB gp3 + backups) | ~$14 – $17 |
| **Amazon S3** | 10 GB standard storage + minimal requests | ~$0.50 – $1 |
| **Route 53 & Elastic IP** | 1 Hosted Zone + attached EIP (free while attached) | ~$0.50 |
| **CloudWatch Logs & Alarms** | Basic logs (<5 GB/mo) & 2–3 alarms | ~$2 – $4 |
| **Estimated Total** | | **~$34 – $43 / month** |

*(For high-availability Multi-AZ RDS and an `Application Load Balancer`, add ~$35–$50/month.)*
