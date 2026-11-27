import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { ToastItem } from '../../types/soa';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const TONE_MAP = {
  success: {
    icon: CheckCircle2,
    border: 'border-emerald-500/35',
    iconColor: 'text-emerald-400',
    glow: 'from-emerald-500/15',
  },
  error: {
    icon: XCircle,
    border: 'border-rose-500/35',
    iconColor: 'text-rose-400',
    glow: 'from-rose-500/15',
  },
  warning: {
    icon: AlertTriangle,
    border: 'border-amber-500/35',
    iconColor: 'text-amber-400',
    glow: 'from-amber-500/15',
  },
  info: {
    icon: Info,
    border: 'border-cyan-500/35',
    iconColor: 'text-cyan-400',
    glow: 'from-cyan-500/15',
  },
};

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const t = TONE_MAP[toast.tone];
          const Icon = t.icon;
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className={`pointer-events-auto relative overflow-hidden rounded-xl border ${t.border} bg-[#0D1322]/95 p-3.5 shadow-2xl backdrop-blur-xl`}
            >
              <div className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${t.glow} to-transparent opacity-60`} />
              <div className="relative flex items-start gap-3">
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${t.iconColor}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white">{toast.title}</p>
                  {toast.description && (
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-300">{toast.description}</p>
                  )}
                </div>
                <button
                  onClick={() => onDismiss(toast.id)}
                  className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
                  aria-label="Fermer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
