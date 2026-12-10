# LCAPTECH — Low-Code. Real Impact.

Corporate website and integrated **Enterprise Workforce, Work Tracking, Leave, Payroll & Profit/Loss Management Platform** for **LCAPTECH**, a Microsoft Power Platform, Power BI, Microsoft Fabric, Mendix, and Agentic AI consulting company based in Pune, India.

---

## Tech Stack

- **Frontend:** Vite 5 + React 18 (TypeScript + JavaScript), Tailwind CSS v3, Framer Motion, Lucide React, React Hook Form + Zod, Recharts, SheetJS (`xlsx`)
- **Backend:** Node.js + Express 5 (TypeScript), HTTP-only JWT sessions backed by PostgreSQL session records, bcrypt password hashing, AES-256-GCM field-level encryption for PII & banking data, PDFKit + QRCode A4 receipt & report generation, Nodemailer SMTP
- **Database & ORM:** PostgreSQL + Prisma ORM v6

---

## Main Application Features

### 1. Public Website (`/`)
- Responsive landing site showcasing LCAPTECH services, Power BI & Microsoft Fabric studio, Mendix platform, Industries, Delivery Process, and Contact form (`VITE_FORM_KEY` Web3Forms/Formspree support with automatic `mailto:` fallback).

### 2. Employee Portal (`/employee/login`, `/employee/signup`, `/employee/dashboard`)
- **Overview (Signature Pearl UI):** `This Month` (default, `Asia/Kolkata`), `All Time`, `Month Wise`, and `Custom Range` filters with animated financial and working-hour metrics.
- **Profile & KYC:** AES-256-GCM encrypted and masked Aadhaar, PAN, UAN, PF, and bank account details with Admin-verified change requests.
- **Daily Work Logs & Work History:** Submit/edit drafts with `Asia/Kolkata` date validation, conflict prevention against approved full-day leaves, and correction requests.
- **Leave Management:** Live leave balance cards, interactive monthly Leave Calendar, Full-Day / Half-Day Paid & Unpaid leave applications, and pending request cancellation.
- **Salary & Receipts:** Real-time earned/paid/pending salary metrics and downloadable A4 PDF salary receipts.

### 3. Manager Portal (`/manager/login`, `/manager/activate`, `/manager/dashboard`)
- Admin-provisioned manager accounts with scoped visibility of assigned team members only (strictly isolated from employee KYC, bank accounts, and salary/billing rates).
- **Work Log Approvals:** Single and bulk approval/rejection with mandatory rejection reasons.
- **Leave Approvals:** Final manager-level leave approval/rejection with confirmation dialogs, automatic balance deduction, and employee/admin notifications.

### 4. Admin Control Tower (`/admin/login`, `/admin/dashboard`)
- **Control Tower Overview:** Company-wide directory counts, period-filtered work/salary summary, and company financial overview (`Revenue`, `Salary Expense`, `Gross Profit/Loss`, `Client Collections`).
- **Employee & Manager Management:** 4-column employee directory with full profile modal (Personal, Employment, KYC, Bank, Salary & Billing Config, Financial Performance, Leave Configuration, Work/Approval History, Payments, Receipts, Account & Security).
- **Salary & Payment Management:** Date-wise salary calculation studio with historical rate integrity, atomic external payout recording, A4 PDF receipt generation, and audit logging.
- **Profit & Loss & Client Revenue Collection:** Employee-wise P&L reports (`Total Revenue`, `Salary Expense`, `Gross Profit/Loss`, `Overall Profit Margin %`), client billing generation from unbilled approved work logs, partial/full client payment tracking, and CSV/Excel/PDF exports.
- **Leave Management & Reports & Analytics:** Company-wide leave monitoring, interactive Recharts analytics, and filtered CSV/Excel/PDF exports.

---

## Project Folder Structure

```text
LcapTech/
├── prisma/
│   ├── schema.prisma          # PostgreSQL schema & models
│   ├── migrations/            # Versioned Prisma migrations
│   └── seed.ts                # Authorised Admin bootstrap script
├── public/                    # Static public assets & logos
├── server/
│   ├── src/
│   │   ├── config/            # Environment & Prisma client setup
│   │   ├── middleware/        # Auth, CSRF origin, rate-limit guards
│   │   ├── routes/            # auth, employee, manager, admin, leaves, finance, notifications
│   │   ├── services/          # leaveService, financeService, pdfReceipt, audit, mailer, notifications
│   │   └── utils/             # AES-256-GCM crypto, Asia/Kolkata dates, paise math, Zod validators
│   └── tests/                 # Isolated Vitest + Supertest E2E suite
├── src/
│   ├── components/            # Public website sections & animations
│   ├── data/                  # Public website copy
│   └── portal/                # Employee, Manager & Admin portals
├── .env.example               # Safe environment variable template
├── package.json
├── tailwind.config.js
├── tsconfig.json
├── tsconfig.server.json
└── vite.config.js
```

---

## Prerequisites

- **Node.js** v20+ (tested on Node v24)
- **npm** v10+
- **PostgreSQL** 15+

---

## Setup & Installation

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   ```bash
   cp .env.example .env
   ```

   Update `.env` with your PostgreSQL `DATABASE_URL`, strong random 64-character hex `JWT_SECRET` and `ENCRYPTION_KEY`, `ADMIN_EMAIL`, `ADMIN_SEED_PASSWORD`, and optional SMTP / `VITE_FORM_KEY` values. **Never commit `.env`.**

3. **PostgreSQL & Prisma setup**

   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

4. **Run in local development** (Vite on `:5174` + Express API on `:4000`)

   ```bash
   npm run dev:all
   ```

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run Vite frontend dev server (`:5174`) |
| `npm run dev:server` | Run Express API in watch mode (`:4000`) |
| `npm run dev:all` | Run frontend + backend concurrently |
| `npm run typecheck` | Run `tsc --noEmit` on client and server |
| `npm test` | Run isolated Vitest + Supertest suite against `lcaptech_ems_test` |
| `npm run build` | Build production frontend bundle (`dist/`) |
| `npm run build:server` | Compile backend TypeScript (`server/dist/`) |
| `npm start` | Start production server serving API + `dist/` |

---

## Security Considerations

- All `.env` files, uploaded documents (`uploads/`), generated PDF receipts (`generated-receipts/`), database backups, and keys are excluded in `.gitignore`.
- Sensitive employee KYC and bank account numbers are encrypted at rest with AES-256-GCM (`ENCRYPTION_KEY`) and masked in standard API responses.
- Client billing rates, company revenue, profit margins, and P&L reports are strictly restricted to `ADMIN` role APIs.
- Sessions use HTTP-only cookies stored in PostgreSQL with CSRF origin validation and brute-force lockout protection.
