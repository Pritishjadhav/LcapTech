import { Response } from 'express';
import { Role } from '@prisma/client';

export type PortalEventType =
  | 'profile.updated'
  | 'worklog.updated'
  | 'leave.updated'
  | 'payment.recorded'
  | 'account.updated'
  | 'rates.updated'
  | 'notification.created'
  | 'session.updated';

export interface PortalRealtimeEvent {
  type: PortalEventType;
  employeeId?: string;
  managerId?: string | null;
  targetUserId?: string;
  entityId?: string;
  timestamp: string;
}

interface ConnectedClient {
  id: string;
  userId: string;
  role: Role;
  employeeProfileId?: string;
  managerProfileId?: string;
  res: Response;
}

const clients = new Map<string, ConnectedClient>();

export function registerRealtimeClient(client: ConnectedClient): () => void {
  clients.set(client.id, client);

  const heartbeat = setInterval(() => {
    try {
      client.res.write(`: keepalive ${Date.now()}\n\n`);
    } catch {
      clients.delete(client.id);
      clearInterval(heartbeat);
    }
  }, 25000);

  return () => {
    clearInterval(heartbeat);
    clients.delete(client.id);
  };
}

function isClientAuthorizedForEvent(
  client: ConnectedClient,
  event: PortalRealtimeEvent
): boolean {
  if (client.role === Role.ADMIN) {
    return true;
  }

  if (client.role === Role.EMPLOYEE) {
    return Boolean(
      (event.targetUserId && event.targetUserId === client.userId) ||
        (event.employeeId && event.employeeId === client.employeeProfileId)
    );
  }

  if (client.role === Role.MANAGER) {
    // Never broadcast confidential financial rates, salary payments, or private KYC/bank edits to managers
    if (
      event.type === 'rates.updated' ||
      event.type === 'payment.recorded' ||
      event.type === 'profile.updated' ||
      event.type === 'leave.updated'
    ) {
      return false;
    }
    return Boolean(
      (event.targetUserId && event.targetUserId === client.userId) ||
        (event.managerId && event.managerId === client.managerProfileId)
    );
  }

  return false;
}

/**
 * Publishes an authenticated real-time synchronization event to authorized portal sessions.
 * Only minimal non-confidential metadata is transmitted; clients fetch authorized state via API.
 */
export function publishPortalEvent(
  event: Omit<PortalRealtimeEvent, 'timestamp'>
): void {
  const payload: PortalRealtimeEvent = {
    ...event,
    timestamp: new Date().toISOString(),
  };
  const serialized = `event: portal\ndata: ${JSON.stringify(payload)}\n\n`;

  for (const [id, client] of clients.entries()) {
    if (!isClientAuthorizedForEvent(client, payload)) continue;
    try {
      client.res.write(serialized);
    } catch {
      clients.delete(id);
    }
  }
}

export function getRealtimeClientCount(): number {
  return clients.size;
}
