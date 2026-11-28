import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface AnimatedNumberProps {
  value: number;
  durationMs?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  locale?: string;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  durationMs = 850,
  decimals = 0,
  prefix = '',
  suffix = '',
  locale = 'fr-FR',
  className = '',
}) => {
  const target = Number.isFinite(value) ? value : 0;

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [displayValue, setDisplayValue] = useState<number>(() =>
    prefersReducedMotion ? target : 0
  );
  const currentValueRef = useRef<number>(prefersReducedMotion ? target : 0);

  const formatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }),
    [locale, decimals]
  );

  useEffect(() => {
    if (prefersReducedMotion || durationMs <= 0) {
      currentValueRef.current = target;
      setDisplayValue(target);
      return;
    }

    const from = currentValueRef.current;
    if (from === target) {
      setDisplayValue(target);
      return;
    }

    let rafId = 0;
    let startTime: number | null = null;

    const tick = (timestamp: number) => {
      if (startTime === null) {
        startTime = timestamp;
      }
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      // Cubic ease-out: 1 - (1 - t)^3
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = from + (target - from) * eased;

      currentValueRef.current = nextValue;
      setDisplayValue(nextValue);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentValueRef.current = target;
        setDisplayValue(target);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [target, durationMs, prefersReducedMotion]);

  const rounded =
    decimals === 0 ? Math.round(displayValue) : Number(displayValue.toFixed(decimals));

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatter.format(rounded)}
      {suffix}
    </span>
  );
};
