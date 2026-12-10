import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, Loader2, LogOut } from 'lucide-react';
import './LogoutConfirmModal.css';

interface LogoutConfirmModalProps {
  open: boolean;
  loading: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function LogoutConfirmModal({
  open,
  loading,
  error,
  onCancel,
  onConfirm,
}: LogoutConfirmModalProps) {
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onCancel();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onCancel]);

  return (
    <AnimatePresence>
      {open ? (
        <div className="lcap-logout-overlay-wrap">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => (!loading ? onCancel() : null)}
            className="lcap-logout-backdrop"
            aria-hidden="true"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="lcap-logout-title"
            aria-describedby="lcap-logout-message"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="lcap-logout-dialog"
          >
            <div className="lcap-logout-header">
              <div className="lcap-logout-icon-badge" aria-hidden="true">
                <LogOut className="w-5 h-5" />
              </div>
              <div>
                <h2 id="lcap-logout-title" className="lcap-logout-title">
                  End your session?
                </h2>
                <p id="lcap-logout-message" className="lcap-logout-message">
                  Are you sure you want to sign out of your LCAPTECH workspace?
                </p>
              </div>
            </div>

            {error ? (
              <div role="alert" className="lcap-logout-error">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            ) : null}

            <div className="lcap-logout-actions">
              <button
                type="button"
                disabled={loading}
                onClick={onCancel}
                className="lcap-logout-btn-stay"
              >
                No, Cancel
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={onConfirm}
                className="lcap-logout-btn-confirm"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
                <span>{loading ? 'Signing out...' : 'Yes, Sign Out'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
