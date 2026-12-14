import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import './LogoutConfirmModal.css';

interface LogoutConfirmModalProps {
  open: boolean;
  loading: boolean;
  success?: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function LogoutConfirmModal({
  open,
  loading,
  success = false,
  error,
  onCancel,
  onConfirm,
}: LogoutConfirmModalProps) {
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading && !success) {
        onCancel();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, loading, success, onCancel]);

  return (
    <AnimatePresence>
      {open ? (
        <div className="lcap-logout-overlay-wrap">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
            onClick={() => (!loading && !success ? onCancel() : null)}
            className="lcap-logout-backdrop"
            aria-hidden="true"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="lcap-logout-title"
            aria-describedby="lcap-logout-message"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="lcap-logout-dialog"
          >
            <AnimatePresence mode="wait">
              {success ? (
                <motion.div
                  key="logout-success"
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="lcap-logout-stage-success" aria-hidden="true">
                    <motion.div
                      initial={shouldReduceMotion ? false : { scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{
                        type: 'spring',
                        stiffness: 340,
                        damping: 20,
                      }}
                    >
                      <CheckCircle2 className="w-10 h-10 text-emerald-600" />
                    </motion.div>
                  </div>
                  <h2 id="lcap-logout-title" className="lcap-logout-title">
                    Signed out successfully
                  </h2>
                  <p id="lcap-logout-message" className="lcap-logout-message">
                    Redirecting you to your sign-in page...
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="logout-confirm"
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
                >
                  {/* Continuously looping animated walking-out-of-door illustration */}
                  <div className="lcap-logout-stage" aria-hidden="true">
                    <svg
                      width="116"
                      height="62"
                      viewBox="0 0 116 62"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      {/* Soft pastel blue doorway interior glow */}
                      <rect
                        x="72"
                        y="10"
                        width="26"
                        height="44"
                        rx="2.5"
                        fill="#DBEAFE"
                        className={shouldReduceMotion ? 'opacity-65' : 'lcap-modal-door-glow'}
                      />

                      {/* Doorframe */}
                      <path
                        d="M71 54V11.5C71 10.1 72.1 9 73.5 9H96.5C97.9 9 99 10.1 99 11.5V54"
                        stroke="#2563EB"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />

                      {/* Ground path */}
                      <path
                        d="M10 54H106"
                        stroke="#93C5FD"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />

                      {/* Hinged door leaf */}
                      <g className={shouldReduceMotion ? '' : 'lcap-modal-door-leaf'}>
                        <rect
                          x="72.4"
                          y="10.4"
                          width="25.2"
                          height="42.5"
                          rx="1.8"
                          fill="#EFF6FF"
                          stroke="#3B82F6"
                          strokeWidth="1.9"
                        />
                        <circle cx="77" cy="32" r="1.8" fill="#E11D48" />
                      </g>

                      {/* Animated person walking towards door and outside */}
                      <g className={shouldReduceMotion ? '' : 'lcap-modal-person'}>
                        {/* Back arm */}
                        <g className={shouldReduceMotion ? '' : 'lcap-modal-arm-back'}>
                          <path
                            d="M22 28.5L17.5 36.5"
                            stroke="#F43F5E"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                          />
                        </g>

                        {/* Back leg */}
                        <g className={shouldReduceMotion ? '' : 'lcap-modal-leg-back'}>
                          <path
                            d="M22 39.5L17.8 53"
                            stroke="#F43F5E"
                            strokeWidth="2.6"
                            strokeLinecap="round"
                          />
                        </g>

                        {/* Head */}
                        <circle cx="22" cy="19.5" r="4.2" fill="#1E3A8A" />

                        {/* Torso */}
                        <path
                          d="M22 25V40"
                          stroke="#2563EB"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />

                        {/* Front leg */}
                        <g className={shouldReduceMotion ? '' : 'lcap-modal-leg-front'}>
                          <path
                            d="M22 39.5L26.5 53"
                            stroke="#1D4ED8"
                            strokeWidth="2.6"
                            strokeLinecap="round"
                          />
                        </g>

                        {/* Front arm */}
                        <g className={shouldReduceMotion ? '' : 'lcap-modal-arm-front'}>
                          <path
                            d="M22 28.5L26.8 36.2"
                            stroke="#1D4ED8"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                          />
                        </g>
                      </g>
                    </svg>
                  </div>

                  <h2 id="lcap-logout-title" className="lcap-logout-title">
                    Ready to sign out?
                  </h2>
                  <p id="lcap-logout-message" className="lcap-logout-message">
                    Your workspace will be here when you return.
                  </p>

                  {error ? (
                    <div role="alert" className="lcap-logout-error">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  ) : null}

                  <div className="lcap-logout-actions">
                    <motion.button
                      type="button"
                      disabled={loading}
                      onClick={onCancel}
                      whileHover={shouldReduceMotion || loading ? undefined : { y: -1 }}
                      whileTap={shouldReduceMotion || loading ? undefined : { scale: 0.98 }}
                      className="lcap-logout-btn-stay"
                    >
                      Stay Connected
                    </motion.button>
                    <motion.button
                      type="button"
                      disabled={loading}
                      onClick={onConfirm}
                      whileHover={shouldReduceMotion || loading ? undefined : { y: -1 }}
                      whileTap={shouldReduceMotion || loading ? undefined : { scale: 0.98 }}
                      className="lcap-logout-btn-confirm"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Signing out...</span>
                        </>
                      ) : (
                        <span>Sign Out</span>
                      )}
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
