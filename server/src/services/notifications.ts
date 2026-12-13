import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { sendMail } from './mailer.js';
import { publishPortalEvent } from './realtime.js';

export interface NotificationInput {
  userId: string;
  notificationType: string;
  title: string;
  message: string;
  relatedRecordId?: string | null;
  linkPath?: string | null;
  metadata?: Prisma.InputJsonValue | null;
  emailTo?: string | null;
  tx?: Prisma.TransactionClient;
}

export async function createNotification({
  userId,
  notificationType,
  title,
  message,
  relatedRecordId,
  linkPath,
  metadata,
  emailTo,
  tx,
}: NotificationInput): Promise<void> {
  const db = tx ?? prisma;

  // Prevent duplicate notifications from retries, double-clicks, or repeated triggers for the same event
  const recentWindow = new Date(Date.now() - (relatedRecordId ? 60 * 1000 : 10 * 1000));
  const existingDuplicate = await db.notification.findFirst({
    where: {
      userId,
      notificationType,
      relatedRecordId: relatedRecordId ?? null,
      message,
      createdAt: { gte: recentWindow },
    },
    select: { id: true },
  });
  if (existingDuplicate) {
    return;
  }

  await db.notification.create({
    data: {
      userId,
      notificationType,
      title,
      message,
      relatedRecordId: relatedRecordId ?? null,
      linkPath: linkPath ?? null,
      ...(metadata ? { metadata } : {}),
    },
  });

  publishPortalEvent({
    type: 'notification.created',
    targetUserId: userId,
    entityId: relatedRecordId ?? undefined,
  });

  if (emailTo) {
    sendMail({
      to: emailTo,
      subject: `LCAPTECH Portal: ${title}`,
      text: `${message}\n\nSign in to your LCAPTECH portal to review the details.`,
    }).catch((err) => {
      console.warn('[notifications] Email dispatch skipped:', err?.message || 'unknown error');
    });
  }
}

