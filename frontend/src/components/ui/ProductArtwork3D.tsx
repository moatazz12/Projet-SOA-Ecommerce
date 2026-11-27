import React, { useId, useState } from 'react';

interface ProductArtwork3DProps {
  category?: string;
  name?: string;
  compact?: boolean;
}

type ArtworkTheme = 'electronics' | 'audio' | 'accessories' | 'home' | 'lifestyle';

function resolveTheme(category = '', name = ''): ArtworkTheme {
  const haystack = `${category} ${name}`.toLowerCase();
  if (
    haystack.includes('audio') ||
    haystack.includes('casque') ||
    haystack.includes('headphone') ||
    haystack.includes('écouteur') ||
    haystack.includes('ecouteur') ||
    haystack.includes('pods')
  ) {
    return 'audio';
  }
  if (
    haystack.includes('informatique') ||
    haystack.includes('tech') ||
    haystack.includes('elec') ||
    haystack.includes('laptop') ||
    haystack.includes('macbook') ||
    haystack.includes('clavier') ||
    haystack.includes('pc') ||
    haystack.includes('phone') ||
    haystack.includes('écran') ||
    haystack.includes('camera')
  ) {
    return 'electronics';
  }
  if (
    haystack.includes('access') ||
    haystack.includes('watch') ||
    haystack.includes('montre') ||
    haystack.includes('wear')
  ) {
    return 'accessories';
  }
  if (
    haystack.includes('home') ||
    haystack.includes('maison') ||
    haystack.includes('enceinte') ||
    haystack.includes('speaker') ||
    haystack.includes('lampe') ||
    haystack.includes('deco')
  ) {
    return 'home';
  }
  return 'lifestyle';
}

export const ProductArtwork3D: React.FC<ProductArtwork3DProps> = ({
  category = '',
  name = '',
  compact = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const theme = resolveTheme(category, name);
  const [imgError, setImgError] = useState(false);
  const heightClass = compact ? 'h-24' : 'h-48';

  const photoSrc =
    theme === 'electronics'
      ? '/assets/3d/prod-laptop-3d.jpg'
      : theme === 'audio'
      ? '/assets/3d/prod-headphones-3d.jpg'
      : null;

  if (photoSrc && !imgError) {
    return (
      <div
        className={`relative ${heightClass} w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-[#F8FAFC]`}
      >
        <img
          src={photoSrc}
          alt={name || 'Rendu studio 3D'}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900/10 via-transparent to-transparent opacity-60" />
      </div>
    );
  }

  const palettes: Record<
    ArtworkTheme,
    { bg1: string; bg2: string; accent: string; pill: string }
  > = {
    electronics: {
      bg1: 'rgba(79,70,229,0.08)',
      bg2: 'rgba(2,132,199,0.08)',
      accent: '#4F46E5',
      pill: 'Studio 3D Tech',
    },
    audio: {
      bg1: 'rgba(14,165,233,0.09)',
      bg2: 'rgba(99,102,241,0.07)',
      accent: '#0284C7',
      pill: 'Studio 3D Audio',
    },
    accessories: {
      bg1: 'rgba(79,70,229,0.09)',
      bg2: 'rgba(16,185,129,0.08)',
      accent: '#4F46E5',
      pill: 'Titane Studio 3D',
    },
    home: {
      bg1: 'rgba(245,158,11,0.1)',
      bg2: 'rgba(14,165,233,0.07)',
      accent: '#D97706',
      pill: 'Design Maison 3D',
    },
    lifestyle: {
      bg1: 'rgba(79,70,229,0.08)',
      bg2: 'rgba(2,132,199,0.09)',
      accent: '#2563EB',
      pill: 'Collection Aero 3D',
    },
  };

  const p = palettes[theme];

  return (
    <div
      className={`relative ${heightClass} w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-[#F8FAFC] preserve-3d`}
      style={{
        backgroundImage: `radial-gradient(circle at 25% 22%, ${p.bg1}, transparent 58%), radial-gradient(circle at 80% 78%, ${p.bg2}, transparent 60%)`,
      }}
    >
      {/* Porcelain studio pedestal shadow grid */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-40"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(15,23,42,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.05) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          transform: 'perspective(260px) rotateX(60deg)',
          transformOrigin: 'bottom',
        }}
      />

      <div className="relative z-10 flex h-full w-full items-center justify-center transition-transform duration-500 ease-out group-hover:-translate-y-1.5 group-hover:scale-105">
        {theme === 'accessories' && (
          <svg
            viewBox="0 0 220 160"
            className="h-40 w-52 drop-shadow-[0_18px_22px_rgba(79,70,229,0.18)]"
          >
            <defs>
              <linearGradient id={`strap-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#4F46E5" />
                <stop offset="100%" stopColor="#1D4ED8" />
              </linearGradient>
              <linearGradient id={`case-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="55%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#CBD5E1" />
              </linearGradient>
              <linearGradient id={`face-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1E293B" />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
            </defs>
            <ellipse cx="110" cy="142" rx="52" ry="9" fill="rgba(15,23,42,0.12)" />
            {/* Sport strap */}
            <rect x="92" y="16" width="36" height="120" rx="10" fill={`url(#strap-${uid})`} />
            {/* Titanium chassis */}
            <rect
              x="79"
              y="34"
              width="62"
              height="82"
              rx="18"
              fill={`url(#case-${uid})`}
              stroke="#94A3B8"
              strokeWidth="1.5"
            />
            {/* Sapphire screen */}
            <rect x="85" y="40" width="50" height="70" rx="13" fill={`url(#face-${uid})`} />
            {/* Glass reflection */}
            <path d="M89 45 L125 45 L100 84 L89 84 Z" fill="rgba(255,255,255,0.09)" />
            {/* Watch dials */}
            <circle cx="110" cy="75" r="16" fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeDasharray="72 28" />
            <circle cx="110" cy="75" r="9" fill="none" stroke="#818CF8" strokeWidth="2" strokeDasharray="40 16" />
            <circle cx="110" cy="75" r="3" fill="#34D399" />
            {/* Digital crown */}
            <rect x="141" y="58" width="5" height="16" rx="2.5" fill="#94A3B8" />
          </svg>
        )}

        {theme === 'home' && (
          <svg
            viewBox="0 0 220 160"
            className="h-40 w-52 drop-shadow-[0_18px_22px_rgba(217,119,6,0.16)]"
          >
            <defs>
              <linearGradient id={`wood-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#D97706" stopOpacity="0.6" />
              </linearGradient>
              <linearGradient id={`ceramic-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="65%" stopColor="#F1F5F9" />
                <stop offset="100%" stopColor="#CBD5E1" />
              </linearGradient>
            </defs>
            <ellipse cx="110" cy="142" rx="54" ry="9" fill="rgba(15,23,42,0.11)" />
            {/* Ambient acoustic rings */}
            <ellipse cx="110" cy="48" rx="56" ry="14" fill="none" stroke="#F59E0B" strokeOpacity="0.32" strokeWidth="1.5" />
            <ellipse cx="110" cy="48" rx="42" ry="10" fill="none" stroke="#4F46E5" strokeOpacity="0.28" strokeWidth="1.5" />
            {/* Ceramic sculptural body */}
            <path
              d="M74 48 C74 34, 146 34, 146 48 L142 112 C142 126, 78 126, 78 112 Z"
              fill={`url(#ceramic-${uid})`}
              stroke="#CBD5E1"
              strokeWidth="1.6"
            />
            {/* Warm oak collar */}
            <path
              d="M78 102 C78 114, 142 114, 142 102 L141 114 C141 125, 79 125, 79 114 Z"
              fill={`url(#wood-${uid})`}
            />
            {/* Top frosted diffuser */}
            <ellipse cx="110" cy="48" rx="36" ry="10" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.4" />
            <ellipse cx="110" cy="48" rx="18" ry="5" fill="#F59E0B" fillOpacity="0.72" />
            <ellipse cx="110" cy="48" rx="8" ry="2.2" fill="#FEF3C7" />
          </svg>
        )}

        {(theme === 'lifestyle' || theme === 'electronics' || theme === 'audio') && (
          <svg
            viewBox="0 0 220 160"
            className="h-40 w-52 drop-shadow-[0_18px_22px_rgba(37,99,235,0.18)]"
          >
            <defs>
              <linearGradient id={`sole-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#E2E8F0" />
              </linearGradient>
              <linearGradient id={`knit-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="60%" stopColor="#E0E7FF" />
                <stop offset="100%" stopColor="#C7D2FE" />
              </linearGradient>
              <linearGradient id={`cobalt-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#4F46E5" />
                <stop offset="100%" stopColor="#0284C7" />
              </linearGradient>
            </defs>
            <ellipse cx="112" cy="140" rx="64" ry="9" fill="rgba(15,23,42,0.11)" />
            <g transform="rotate(-8 110 86)">
              {/* Sculpted sneaker silhouette */}
              <path
                d="M46 104 C44 92, 54 78, 74 72 L96 50 C102 45, 110 47, 116 54 L132 68 C154 72, 174 82, 178 96 L178 106 Z"
                fill={`url(#knit-${uid})`}
                stroke="#94A3B8"
                strokeWidth="1.4"
              />
              {/* Cobalt dynamic swoosh / stabilizer */}
              <path
                d="M66 94 C94 94, 122 84, 148 72 L156 80 C130 94, 98 102, 68 102 Z"
                fill={`url(#cobalt-${uid})`}
              />
              {/* Air sole */}
              <path
                d="M42 104 L180 100 C183 108, 178 116, 166 117 L52 118 C42 118, 39 110, 42 104 Z"
                fill={`url(#sole-${uid})`}
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              <rect x="122" y="106" width="28" height="6" rx="3" fill="#38BDF8" fillOpacity="0.65" />
            </g>
          </svg>
        )}
      </div>

      {!compact && (
        <div className="pointer-events-none absolute bottom-2.5 left-3 z-20 flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/85 px-2.5 py-0.5 text-[10px] font-medium text-slate-600 shadow-sm backdrop-blur-md">
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: p.accent }} />
          {p.pill}
        </div>
      )}
    </div>
  );
};
