import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'currenpassword',
  'newpassword',
  'aadhaar',
  'aadhaarnumber',
  'encryptedaadhaarnumber',
  'pan',
  'pannumber',
  'encryptedpannumber',
  'uan',
  'uannumber',
  'encrypteduannumber',
  'pf',
  'pfnumber',
  'encryptedpfnumber',
  'accountnumber',
  'encryptedaccountnumber',
  'twofactorsecret',
  'token',
  'tokenhash',
]);

export function redactObject(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(redactObject);
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactObject(v);
      }
    }
    return out;
  }
  return value;
}

export interface AuditEntryInput {
  performedBy?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  previousValue?: unknown;
  newValue?: unknown;
  ipAddress?: string | null;
  tx?: Prisma.TransactionClient;
}

export async function recordAuditLog({
  performedBy,
  action,
  entityType,
  entityId,
  previousValue,
  newValue,
  ipAddress,
  tx,
}: AuditEntryInput): Promise<void> {
  const db = tx ?? prisma;
  await db.auditLog.create({
    data: {
      performedBy: performedBy ?? null,
      action,
      entityType,
      entityId,
      redactedPreviousValue:
        previousValue !== undefined
          ? (redactObject(previousValue) as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      redactedNewValue:
        newValue !== undefined
          ? (redactObject(newValue) as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      ipAddress: ipAddress ?? null,
    },
  });
}

