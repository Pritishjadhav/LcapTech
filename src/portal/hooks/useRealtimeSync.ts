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
    let retryAttempt = 0;

    const closeStream = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (es) {
        es.close();
        es = null;
      }
      setConnected(false);
    };

    const connect = () => {
      if (closed || document.visibilityState !== 'visible') return;
      if (es) return;
      try {
        es = new EventSource(`${API_BASE}/api/events/stream`, { withCredentials: true });
        es.addEventListener('connected', () => {
          retryAttempt = 0;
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
          if (!closed && document.visibilityState === 'visible' && reconnectTimer === null) {
            retryAttempt += 1;
            const base = Math.min(3500 * Math.pow(2, retryAttempt - 1), 30000);
            const jitter = Math.floor(Math.random() * 1000);
            reconnectTimer = window.setTimeout(() => {
              reconnectTimer = null;
              connect();
            }, base + jitter);
          }
        };
      } catch {
        setConnected(false);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        retryAttempt = 0;
        connect();
      } else {
        closeStream();
      }
    };

    if (document.visibilityState === 'visible') {
      connect();
    }
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      closeStream();
    };
  }, [enabled]);

  return { connected };
}
