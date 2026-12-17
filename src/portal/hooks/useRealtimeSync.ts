import { useEffect, useRef, useState } from 'react';

export interface RealtimePortalEvent {
  type:
    | 'profile.updated'
    | 'worklog.updated'
    | 'leave.updated'
    | 'payment.recorded'
    | 'account.updated'
    | 'rates.updated'
    | 'notification.created'
    | 'session.updated';
  employeeId?: string;
  managerId?: string | null;
  targetUserId?: string;
  entityId?: string;
  timestamp: string;
}

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function useRealtimeSync(
  enabled: boolean,
  onEvent: (event: RealtimePortalEvent) => void
) {
  const [connected, setConnected] = useState(false);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof EventSource === 'undefined') {
      setConnected(false);
      return;
    }

    let es: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      try {
        es = new EventSource(`${API_BASE}/api/events/stream`, { withCredentials: true });
        es.addEventListener('connected', () => {
          setConnected(true);
        });
        es.addEventListener('portal', (raw) => {
          try {
            const parsed = JSON.parse((raw as MessageEvent).data) as RealtimePortalEvent;
            onEventRef.current(parsed);
          } catch {
            // ignore malformed event payload
          }
        });
        es.onerror = () => {
          setConnected(false);
          es?.close();
          es = null;
          if (!closed && reconnectTimer === null) {
            reconnectTimer = window.setTimeout(() => {
              reconnectTimer = null;
              connect();
            }, 3500);
          }
        };
      } catch {
        setConnected(false);
      }
    };

    connect();

    return () => {
      closed = true;
      setConnected(false);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      es?.close();
    };
  }, [enabled]);

  return { connected };
}
