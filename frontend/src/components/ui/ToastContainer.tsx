import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { ToastItem } from '../../types/soa';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  onPause?: (id: string, paused: boolean) => void;
}

const TONE_MAP = {
  success: {
    icon: CheckCircle2,
    border: 'border-emerald-200',
    iconColor: 'text-emerald-600',
    bar: 'bg-emerald-500',
    progress: 'bg-emerald-500/80',
  },
  error: {
    icon: XCircle,
    border: 'border-rose-200',
    iconColor: 'text-rose-600',
    bar: 'bg-rose-500',
    progress: 'bg-rose-500/80',
  },
  warning: {
    icon: AlertTriangle,
    border: 'border-amber-200',
    iconColor: 'text-amber-600',
    bar: 'bg-amber-500',
    progress: 'bg-amber-500/80',
  },
  info: {
    icon: Info,
    border: 'border-indigo-200',
    iconColor: 'text-indigo-600',
    bar: 'bg-indigo-500',
    progress: 'bg-indigo-500/80',
  },
};

export const ToastContainer: React.FC<ToastContainerProps> = ({
  toasts,
  onDismiss,
  onPause,
}) => {
  return (
    <div className="pointer-events-none fixed bottom-20 left-3 right-3 z-[60] flex flex-col gap-3 sm:bottom-5 sm:left-5 sm:right-auto sm:w-full sm:max-w-md">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const t = TONE_MAP[toast.tone];
          const Icon = t.icon;
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, x: -24, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -24, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onMouseEnter={() => onPause?.(toast.id, true)}
              onMouseLeave={() => onPause?.(toast.id, false)}
              className={`pointer-events-auto relative overflow-hidden rounded-2xl border ${t.border} bg-white/95 p-4 shadow-elevated backdrop-blur-xl`}
            >
              <div className={`absolute inset-y-0 left-0 w-1.5 ${t.bar}`} />
              <div className="flex items-start gap-3 pl-2">
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${t.iconColor}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900">{toast.title}</p>
                  {toast.description && (
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {toast.description}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => onDismiss(toast.id)}
                  className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Fermer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {/* Smooth 6.5s reading progress bar */}
              <motion.div
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: 6.5, ease: 'linear' }}
                style={{ transformOrigin: 'left' }}
                className={`absolute bottom-0 left-0 right-0 h-0.5 ${t.progress}`}
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
