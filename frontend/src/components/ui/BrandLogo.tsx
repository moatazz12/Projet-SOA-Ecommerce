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
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-600 to-sky-500 text-white shadow-brand transition-transform duration-300 group-hover:scale-105">
        {/* Custom 3D geometric VELORA ribbon V emblem */}
        <svg className="h-5 w-5" viewBox="0 0 28 28" fill="none">
          <path
            d="M5.5 7.5L12.6 21.5L14 18.7L8.9 7.5H5.5Z"
            fill="white"
            fillOpacity="0.95"
          />
          <path
            d="M22.5 7.5L15.4 21.5L14 18.7L19.1 7.5H22.5Z"
            fill="#E0F2FE"
          />
          <circle cx="14" cy="7.5" r="2.2" fill="#FFFFFF" />
        </svg>
      </div>

      {!compact && (
        <div className="hidden sm:block">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              VELORA
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
          </div>
          {subtitle && <p className="text-[11px] font-medium text-slate-500">{subtitle}</p>}
        </div>
      )}
    </div>
  );
};
