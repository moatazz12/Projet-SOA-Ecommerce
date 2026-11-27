import React from 'react';

interface BrandLogoProps {
  subtitle?: string;
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  subtitle = 'Marketplace Multi-Vendeurs',
  compact = false,
}) => {
  return (
    <div className="group flex items-center gap-3 text-left">
      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-600 to-sky-500 text-white shadow-brand transition-transform duration-300 group-hover:scale-105">
        {/* Custom 3D geometric MOSAIK interlocking facets emblem */}
        <svg className="h-6 w-6" viewBox="0 0 32 32" fill="none">
          <rect x="4.5" y="4.5" width="10" height="10" rx="3" fill="#FFFFFF" />
          <rect x="17.5" y="4.5" width="10" height="10" rx="3" fill="#BAE6FD" />
          <rect x="4.5" y="17.5" width="10" height="10" rx="3" fill="#E0F2FE" />
          <path
            d="M17.5 20.5C17.5 18.8431 18.8431 17.5 20.5 17.5H24.5C26.1569 17.5 27.5 18.8431 27.5 20.5V24.5C27.5 26.1569 26.1569 27.5 24.5 27.5H20.5C18.8431 27.5 17.5 26.1569 17.5 24.5V20.5Z"
            stroke="#FFFFFF"
            strokeWidth="2.4"
          />
          <circle cx="22.5" cy="22.5" r="2" fill="#FFFFFF" />
        </svg>
      </div>

      {!compact && (
        <div className="hidden sm:block">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              MOSAIK
            </span>
            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-indigo-700">
              Market
            </span>
          </div>
          {subtitle && <p className="text-[11px] font-medium text-slate-500">{subtitle}</p>}
        </div>
      )}
    </div>
  );
};
