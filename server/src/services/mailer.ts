import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env.js';

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter | null {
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

export interface MailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendMail(payload: MailPayload): Promise<{ delivered: boolean; mode: 'smtp' | 'dev-log' }> {
  const transporter = getTransporter();
  if (!transporter) {
    if (!env.isProduction) {
      console.info(
        `[mailer:dev] Email queued (configure SMTP_* env vars for live delivery) -> to=${payload.to} subject="${payload.subject}"`
      );
    }
    return { delivered: false, mode: 'dev-log' };
  }

  await transporter.sendMail({
    from: env.smtpFrom,
    to: payload.to,
    subject: payload.subject,
    text: payload.text,
    html: payload.html ?? `<div style="font-family:Inter,Arial,sans-serif;color:#0F172A;line-height:1.6;"><p>${payload.text.replace(/\n/g, '<br/>')}</p><p style="color:#64748B;font-size:12px;">LCAPTECH Enterprise Portal</p></div>`,
  });

  return { delivered: true, mode: 'smtp' };
}
