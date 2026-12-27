import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { getClientIp } from '../middleware/auth.js';
import { HybridRateLimitStore } from '../middleware/cfRateLimitStore.js';
import { buildContactEnquiryEmail } from '../services/emailTemplates.js';
import { sendTransactionalEmail } from '../services/mailer.js';

const router = Router();

// Fixed recipient address enforced strictly on the backend
const CONTACT_RECIPIENT_EMAIL = 'info@lcaptech.com';

const ALLOWED_SERVICES = new Set([
  'Power BI & Analytics',
  'Microsoft Fabric Implementation',
  'Power Apps Development',
  'Power Automate & Workflows',
  'Mendix Development',
  'Agentic AI',
  'Integration & Migration',
  'UI/UX, Web & Graphic Design',
  'Full Power Platform Suite',
  'Other / General Enquiry',
]);

/**
 * Strips CR/LF and control characters from single-line fields to prevent email header injection.
 */
function sanitizeSingleLine(value: string): string {
  return value.replace(/[\r\n\0\x0B\x0C\x1F\x7F]+/g, ' ').trim();
}

/**
 * Normalizes multi-line project description while stripping null bytes and control characters.
 */
function sanitizeMultiLine(value: string): string {
  return value
    .replace(/\r\n/g, '\n')
    .replace(/[\0\x0B\x0C\x1F\x7F]/g, '')
    .trim();
}

const contactSchema = z.object({
  name: z
    .string()
    .transform(sanitizeSingleLine)
    .pipe(
      z
        .string()
        .min(2, 'Full Name must be at least 2 characters.')
        .max(120, 'Full Name must not exceed 120 characters.')
    ),
  email: z
    .string()
    .transform((v) => sanitizeSingleLine(v).toLowerCase())
    .pipe(
      z
        .string()
        .email('Please enter a valid email address.')
        .max(180, 'Email address must not exceed 180 characters.')
    ),
  company: z
    .string()
    .transform(sanitizeSingleLine)
    .pipe(
      z
        .string()
        .min(2, 'Company Name must be at least 2 characters.')
        .max(150, 'Company Name must not exceed 150 characters.')
    ),
  phone: z
    .string()
    .transform(sanitizeSingleLine)
    .pipe(
      z
        .string()
        .min(7, 'Please enter a valid phone number.')
        .max(24, 'Phone Number must not exceed 24 characters.')
        .regex(/^[+\d\s().-]{7,24}$/, 'Please enter a valid phone number.')
        .refine((val) => {
          const digits = val.replace(/\D/g, '');
          return digits.length >= 7 && digits.length <= 18;
        }, 'Phone Number must contain between 7 and 18 digits.')
    ),
  service: z
    .string()
    .transform(sanitizeSingleLine)
    .pipe(
      z
        .string()
        .min(2, 'Please select a service.')
        .max(120, 'Selected service is invalid.')
        .refine((val) => ALLOWED_SERVICES.has(val), 'Please select a valid service option.')
    ),
  message: z
    .string()
    .transform(sanitizeMultiLine)
    .pipe(
      z
        .string()
        .min(10, 'Project Description must be at least 10 characters.')
        .max(3000, 'Project Description must not exceed 3000 characters.')
    ),
  botcheck: z.string().optional().default(''),
});

export const contactRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 100 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  store: new HybridRateLimitStore('contact'),
  keyGenerator: (req) => `contact:${getClientIp(req)}`,
  handler: (_req, res) => {
    const retryAfter = Number(res.getHeader('Retry-After')) || 60;
    res.status(429).json({
      error: 'Too many contact requests. Please wait a few minutes before trying again.',
      retryAfterSeconds: retryAfter,
    });
  },
});

function formatIstDateTime(date: Date): { submittedDate: string; submittedTime: string } {
  const submittedDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);

  const timePart = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);

  return {
    submittedDate,
    submittedTime: `${timePart} IST`,
  };
}

router.post('/', contactRateLimiter, async (req: Request, res: Response): Promise<void> => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] || 'form');
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please check the highlighted fields and try again.',
      fieldErrors,
    });
    return;
  }

  const { name, email, company, phone, service, message, botcheck } = parsed.data;

  // Honeypot spam protection: reject automated bot submissions without sending mail
  if (botcheck.trim().length > 0) {
    res.status(400).json({
      error: 'Unable to process your request.',
    });
    return;
  }

  const { submittedDate, submittedTime } = formatIstDateTime(new Date());
  const emailContent = buildContactEnquiryEmail({
    fullName: name,
    email,
    companyName: company,
    phoneNumber: phone,
    service,
    description: message,
    submittedDate,
    submittedTime,
  });

  try {
    await sendTransactionalEmail({
      to: CONTACT_RECIPIENT_EMAIL,
      replyTo: email,
      subject: emailContent.subject,
      text: emailContent.text,
      html: emailContent.html,
    });

    res.status(200).json({
      success: true,
      message: 'Message Sent Successfully!',
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Email delivery error';
    console.error('[contact:email_failed]', { reason });

    res.status(503).json({
      error:
        'Unable to send your message. Please try again or contact us directly at info@lcaptech.com.',
    });
  }
});

export default router;
