import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';

export interface ModernSelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

export interface ModernSelectProps {
  value: string;
  options: ModernSelectOption[];
  onChange: (value: string) => void;
  icon?: React.ReactNode;
  placeholder?: string;
  fullWidth?: boolean;
  openUp?: boolean;
  alignRight?: boolean;
  className?: string;
}

export const ModernSelect: React.FC<ModernSelectProps> = ({
  value,
  options,
  onChange,
  icon,
  placeholder = 'Sélectionner...',
  fullWidth = false,
  openUp = false,
  alignRight = false,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className={`relative ${fullWidth ? 'w-full' : 'inline-block'} ${className}`}
    >
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex cursor-pointer items-center justify-between gap-2.5 rounded-xl border bg-white px-3.5 py-2.5 text-left text-sm font-medium text-slate-800 shadow-sm transition ${
          open
            ? 'border-indigo-500 ring-2 ring-indigo-500/15'
            : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50/70'
        } ${fullWidth ? 'w-full' : 'min-w-[200px]'}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {icon && <span className="shrink-0">{icon}</span>}
          <span className="truncate">{selected?.label ?? placeholder}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 ${
            open ? 'rotate-180 text-indigo-600' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            initial={{ opacity: 0, y: openUp ? 6 : -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: openUp ? 6 : -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className={`absolute z-50 max-h-64 w-full min-w-[185px] overflow-y-auto rounded-2xl border border-slate-200/90 bg-white/95 p-1.5 shadow-elevated backdrop-blur-xl ${
              alignRight ? 'right-0' : 'left-0'
            } ${
              openUp ? 'bottom-full mb-2' : 'top-full mt-2'
            }`}
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition ${
                    isSelected
                      ? 'bg-indigo-50 font-semibold text-indigo-700'
                      : 'font-medium text-slate-700 hover:bg-slate-100/90 hover:text-slate-900'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate">{opt.label}</p>
                    {opt.sublabel && (
                      <p className="truncate text-xs font-normal text-slate-500">{opt.sublabel}</p>
                    )}
                  </div>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-indigo-600" />}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
