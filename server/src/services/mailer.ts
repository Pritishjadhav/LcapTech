import nodemailer, { Transporter } from 'nodemailer';
import { Resend } from 'resend';
import { env } from '../config/env.js';

let cachedTransporter: Transporter | null = null;
let cachedResend: Resend | null = null;

export interface MailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
  from?: string;
  replyTo?: string;
}

type TestMailTransport = (payload: MailPayload) => Promise<{ delivered: boolean; id?: string }>;
let testTransport: TestMailTransport | null = null;

/**
 * Registers an in-memory email transport for automated tests ONLY.
 * Ignored outside NODE_ENV === 'test'.
 */
export function setTestEmailTransport(transport: TestMailTransport | null): void {
  if (process.env.NODE_ENV !== 'test') return;
  testTransport = transport;
}

export function isResendConfigured(): boolean {
  return (
    env.emailProvider === 'resend' &&
    Boolean(env.resendApiKey) &&
    Boolean(env.emailFrom)
  );
}

export function isPasswordRecoveryConfigured(): boolean {
  if (process.env.NODE_ENV === 'test' && testTransport) {
    return env.passwordResetEnabled;
  }
  return (
    env.passwordResetEnabled &&
    isResendConfigured() &&
    env.otpHmacSecret.length >= 32
  );
}

function getResendClient(): Resend | null {
  if (!isResendConfigured()) return null;
  if (!cachedResend) {
    cachedResend = new Resend(env.resendApiKey);
  }
  return cachedResend;
}

function getSmtpTransporter(): Transporter | null {
  if (!env.smtpHost || !env.smtpUser || !env.smtpPass) {
    return null;
  }
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }
  return cachedTransporter;
}

/**
 * Sends a strict transactional email (used for Password Reset OTP, Confirmation, and Contact Enquiries).
 * Uses Resend when configured, or authenticated SMTP if configured.
 * Throws when no provider is configured or delivery fails.
 */
export async function sendTransactionalEmail(
  payload: MailPayload
): Promise<{ delivered: boolean; mode: 'resend' | 'smtp' | 'test-mock'; messageId?: string }> {
  if (process.env.NODE_ENV === 'test' && testTransport) {
    const res = await testTransport(payload);
    if (!res.delivered) {
      throw new Error('Test email transport rejected delivery.');
    }
    return { delivered: true, mode: 'test-mock', messageId: res.id };
  }

  const resend = getResendClient();
  if (resend) {
    const replyTo = payload.replyTo || env.emailReplyTo;
    const result = await resend.emails.send({
      from: payload.from || env.emailFrom,
      to: [payload.to],
      ...(replyTo ? { replyTo } : {}),
      subject: payload.subject,
      text: payload.text,
      html:
        payload.html ??
        `<div style="font-family:Inter,Arial,sans-serif;color:#0F172A;line-height:1.6;"><p>${payload.text.replace(/\n/g, '<br/>')}</p></div>`,
    });

    if (result.error) {
      throw new Error(`Email provider delivery failed: ${result.error.message || 'unknown error'}`);
    }

    return { delivered: true, mode: 'resend', messageId: result.data?.id };
  }

  const transporter = getSmtpTransporter();
  if (transporter) {
    const replyTo = payload.replyTo || env.emailReplyTo;
    const info = await transporter.sendMail({
      from: payload.from || env.smtpFrom || env.emailFrom,
      to: payload.to,
      ...(replyTo ? { replyTo } : {}),
      subject: payload.subject,
      text: payload.text,
      html:
        payload.html ??
        `<div style="font-family:Inter,Arial,sans-serif;color:#0F172A;line-height:1.6;"><p>${payload.text.replace(/\n/g, '<br/>')}</p></div>`,
    });
    return { delivered: true, mode: 'smtp', messageId: info?.messageId };
  }

  throw new Error('Email provider is not configured.');
}

/**
 * General-purpose mailer (used by onboarding/verification flows); falls back to dev-log
 * when neither Resend nor SMTP is configured.
 */
export async function sendMail(
  payload: MailPayload
): Promise<{ delivered: boolean; mode: 'resend' | 'smtp' | 'dev-log' | 'test-mock' }> {
  if (process.env.NODE_ENV === 'test' && testTransport) {
    const res = await testTransport(payload);
    return { delivered: res.delivered, mode: 'test-mock' };
  }

  if (isResendConfigured()) {
    const res = await sendTransactionalEmail(payload);
    return res;
  }

  const transporter = getSmtpTransporter();
  if (!transporter) {
    if (!env.isProduction) {
      console.info(
        `[mailer:dev] Email queued (configure RESEND_API_KEY or SMTP_* for live delivery) -> to=${payload.to} subject="${payload.subject}"`
      );
    }
    return { delivered: false, mode: 'dev-log' };
  }

  await transporter.sendMail({
    from: env.smtpFrom,
    to: payload.to,
    subject: payload.subject,
    text: payload.text,
    html:
      payload.html ??
      `<div style="font-family:Inter,Arial,sans-serif;color:#0F172A;line-height:1.6;"><p>${payload.text.replace(/\n/g, '<br/>')}</p><p style="color:#64748B;font-size:12px;">LCAPTECH Enterprise Portal</p></div>`,
  });

  return { delivered: true, mode: 'smtp' };
}
