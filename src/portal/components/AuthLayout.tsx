import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Clock, FileCheck2, Receipt, Shield, Users } from 'lucide-react';
import { Logo } from '../../components/ui/Logo';
import { ThemeToggle } from '../../components/ThemeToggle';
import '../pages/AuthLayout.css';

export type AuthRoleVariant = 'employee' | 'manager' | 'admin';

interface AuthLayoutProps {
  variant: AuthRoleVariant;
  formMaxWidth?: 'login' | 'signup';
  children: React.ReactNode;
}

const WORKSPACE_BY_ROLE: Record<
  AuthRoleVariant,
  {
    description: string;
    cards: Array<{
      title: string;
      subtitle: string;
      statusText: string;
      statusTone: 'blue' | 'green';
      icon: React.ComponentType<{ className?: string }>;
    }>;
  }
> = {
  employee: {
    description:
      'Manage your daily work logs, manager approvals, and salary receipts in one connected enterprise workspace.',
    cards: [
      {
        title: 'Daily Work Logs',
        subtitle: 'Track project hours & deliverables with clarity',
        statusText: 'Active',
        statusTone: 'blue',
        icon: Clock,
      },
      {
        title: 'Manager Approvals',
        subtitle: 'Instant status updates on submitted timesheets',
        statusText: 'Approved',
        statusTone: 'green',
        icon: CheckCircle2,
      },
      {
        title: 'Salary Receipts',
        subtitle: 'Official downloadable A4 payment records',
        statusText: 'Ready',
        statusTone: 'blue',
        icon: Receipt,
      },
    ],
  },
  manager: {
    description:
      'Oversee assigned team timesheets, streamline work log approvals, and keep enterprise delivery on schedule.',
    cards: [
      {
        title: 'Daily Work Logs',
        subtitle: 'Review detailed team entries in real time',
        statusText: 'Queue Ready',
        statusTone: 'blue',
        icon: Users,
      },
      {
        title: 'Manager Approvals',
        subtitle: 'Single & bulk sign-off with clear audit remarks',
        statusText: 'Verified',
        statusTone: 'green',
        icon: CheckCircle2,
      },
      {
        title: 'Productivity Reports',
        subtitle: 'Export team approval hours to CSV & Excel',
        statusText: 'Synced',
        statusTone: 'blue',
        icon: FileCheck2,
      },
    ],
  },
  admin: {
    description:
      'Govern employee onboarding, manager hierarchies, hourly compensation rates, and payroll settlements.',
    cards: [
      {
        title: 'Employee Onboarding',
        subtitle: 'Approve accounts, KYC checks & reporting managers',
        statusText: 'Governed',
        statusTone: 'blue',
        icon: Shield,
      },
      {
        title: 'Approval Monitoring',
        subtitle: 'Track company-wide work log verification',
        statusText: 'Approved',
        statusTone: 'green',
        icon: CheckCircle2,
      },
      {
        title: 'Salary Receipts',
        subtitle: 'Automated A4 PDF receipts for every settlement',
        statusText: 'Archived',
        statusTone: 'blue',
        icon: Receipt,
      },
    ],
  },
};

export function AuthLayout({
  variant,
  formMaxWidth = 'login',
  children,
}: AuthLayoutProps) {
  const shouldReduceMotion = useReducedMotion();
  const content = WORKSPACE_BY_ROLE[variant];

  return (
    <div className="lcap-auth-page">
      {/* Left 45% Light-Blue Branding & Workspace Panel */}
      <aside className="lcap-auth-left" aria-label="LCAPTECH Workspace Showcase">
        <div className="lcap-auth-left-top">
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>
            <Logo />
          </Link>
        </div>

        <div className="lcap-auth-left-center">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 className="lcap-auth-left-heading">
              Work smarter.
              <span className="lcap-auth-left-heading-accent">Grow together.</span>
            </h2>
            <p className="lcap-auth-left-desc">{content.description}</p>
          </motion.div>

          <div className="lcap-auth-showcase">
            {content.cards.map((card, index) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.title}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: 0.1 + index * 0.08,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="lcap-auth-showcase-item"
                >
                  <div className="lcap-auth-showcase-left">
                    <div className="lcap-auth-showcase-icon">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <p className="lcap-auth-showcase-title">{card.title}</p>
                      <p className="lcap-auth-showcase-sub">{card.subtitle}</p>
                    </div>
                  </div>
                  <span
                    className={`lcap-auth-showcase-pill ${
                      card.statusTone === 'green'
                        ? 'lcap-auth-showcase-pill--green'
                        : 'lcap-auth-showcase-pill--blue'
                    }`}
                  >
                    {card.statusTone === 'green' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : null}
                    <span>{card.statusText}</span>
                  </span>
                </motion.div>
              );
            })}
          </div>
        </div>

        <div className="lcap-auth-left-foot">
          LCAPTECH Enterprise Workforce &amp; Payroll Portal
        </div>
      </aside>

      {/* Right 55% Authentication Form Panel */}
      <div className="lcap-auth-right">
        <header className="lcap-auth-header">
          <Link to="/" className="lcap-auth-mobile-logo" aria-label="LCAPTECH Home">
            <Logo compact />
          </Link>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
            <ThemeToggle variant="auth" />
            <Link to="/" className="lcap-auth-back-link">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Website</span>
            </Link>
          </div>
        </header>

        <main className="lcap-auth-main">
          <div
            className={`lcap-auth-form-box ${
              formMaxWidth === 'signup' ? 'lcap-auth-form-box--signup' : ''
            }`}
          >
            {children}
          </div>
        </main>

        <footer className="lcap-auth-footer">
          <span>&copy; {new Date().getFullYear()} LCAPTECH. All rights reserved.</span>
          <span>Pune, India</span>
        </footer>
      </div>
    </div>
  );
}

