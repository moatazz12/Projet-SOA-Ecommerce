import React, { useState } from 'react';

interface ProductArtwork3DProps {
  category?: string;
  name?: string;
  compact?: boolean;
}

type ArtworkTheme = 'electronics' | 'accessories' | 'home' | 'lifestyle';

function resolveTheme(category = '', name = ''): ArtworkTheme {
  const haystack = `${category} ${name}`.toLowerCase();
  if (
    haystack.includes('tech') ||
    haystack.includes('elec') ||
    haystack.includes('info') ||
    haystack.includes('phone') ||
    haystack.includes('laptop') ||
    haystack.includes('macbook') ||
    haystack.includes('pc') ||
    haystack.includes('screen') ||
    haystack.includes('écran') ||
    haystack.includes('tablet') ||
    haystack.includes('camera') ||
    haystack.includes('gaming') ||
    haystack.includes('casque')
  ) {
    return 'electronics';
  }
  if (
    haystack.includes('access') ||
    haystack.includes('watch') ||
    haystack.includes('montre') ||
    haystack.includes('wear') ||
    haystack.includes('bag') ||
    haystack.includes('sac') ||
    haystack.includes('clavier') ||
    haystack.includes('souris')
  ) {
    return 'accessories';
  }
  if (
    haystack.includes('home') ||
    haystack.includes('maison') ||
    haystack.includes('audio') ||
    haystack.includes('speaker') ||
    haystack.includes('enceinte') ||
    haystack.includes('deco') ||
    haystack.includes('meuble') ||
    haystack.includes('bureau')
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
  const theme = resolveTheme(category, name);
  const [imgError, setImgError] = useState(false);
  const heightClass = compact ? 'h-24' : 'h-44';

  if (theme === 'electronics' && !imgError) {
    return (
      <div
        className={`relative ${heightClass} w-full overflow-hidden rounded-xl border border-white/10 bg-[#080D1A]`}
      >
        <img
          src="/assets/3d/cat-electronics-3d.jpg"
          alt={name || 'Electronics 3D Render'}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-110"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D1322] via-transparent to-indigo-500/10" />
        <div className="pointer-events-none absolute bottom-2 left-2.5 flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2 py-0.5 text-[10px] font-mono text-cyan-200 backdrop-blur-md">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
          3D STUDIO RENDER
        </div>
      </div>
    );
  }

  // Bespoke multi-layered 3D isometric obsidian sculptures for other categories
  const palettes: Record<
    Exclude<ArtworkTheme, 'electronics'> | 'electronics',
    { glow1: string; glow2: string; accent: string; label: string }
  > = {
    electronics: {
      glow1: 'rgba(99,102,241,0.35)',
      glow2: 'rgba(6,182,212,0.28)',
      accent: '#22D3EE',
      label: 'OBSIDIAN TECH 3D',
    },
    accessories: {
      glow1: 'rgba(16,185,129,0.32)',
      glow2: 'rgba(6,182,212,0.25)',
      accent: '#34D399',
      label: 'TITANIUM STUDIO 3D',
    },
    home: {
      glow1: 'rgba(245,158,11,0.28)',
      glow2: 'rgba(99,102,241,0.28)',
      accent: '#FBBF24',
      label: 'ACOUSTIC GLASS 3D',
    },
    lifestyle: {
      glow1: 'rgba(139,92,246,0.35)',
      glow2: 'rgba(244,63,94,0.24)',
      accent: '#A78BFA',
      label: 'ATELIER PRISM 3D',
    },
  };

  const p = palettes[theme];

  return (
    <div
      className={`relative ${heightClass} w-full overflow-hidden rounded-xl border border-white/10 bg-[#080D1A] preserve-3d`}
      style={{
        backgroundImage: `radial-gradient(circle at 28% 25%, ${p.glow1}, transparent 55%), radial-gradient(circle at 78% 75%, ${p.glow2}, transparent 58%)`,
      }}
    >
      {/* Subtle studio floor perspective grid */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-35"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
          transform: 'perspective(260px) rotateX(62deg)',
          transformOrigin: 'bottom',
        }}
      />

      {/* Levitating 3D SVG Sculpture */}
      <div className="relative z-10 flex h-full w-full items-center justify-center transition-transform duration-500 ease-out group-hover:-translate-y-1 group-hover:scale-105">
        {theme === 'accessories' && (
          <svg viewBox="0 0 220 150" className="h-36 w-48 drop-shadow-[0_18px_28px_rgba(16,185,129,0.28)]">
            <defs>
              <linearGradient id="accBody" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1E293B" />
                <stop offset="50%" stopColor="#0F172A" />
                <stop offset="100%" stopColor="#020617" />
              </linearGradient>
              <linearGradient id="accRim" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#34D399" />
                <stop offset="100%" stopColor="#06B6D4" />
              </linearGradient>
            </defs>
            <ellipse cx="110" cy="126" rx="54" ry="11" fill="rgba(16,185,129,0.22)" />
            <ellipse cx="110" cy="76" rx="64" ry="22" fill="none" stroke="url(#accRim)" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 4" />
            <rect x="82" y="24" width="56" height="92" rx="18" fill="url(#accBody)" stroke="url(#accRim)" strokeWidth="2.2" />
            <rect x="90" y="34" width="40" height="72" rx="12" fill="#06121C" stroke="rgba(255,255,255,0.12)" />
            <circle cx="110" cy="70" r="14" fill="none" stroke="#34D399" strokeWidth="2.4" strokeDasharray="62 24" />
            <circle cx="110" cy="70" r="5" fill="#22D3EE" />
            <rect x="139" y="56" width="5" height="18" rx="2.5" fill="#34D399" />
          </svg>
        )}

        {theme === 'home' && (
          <svg viewBox="0 0 220 150" className="h-36 w-48 drop-shadow-[0_18px_28px_rgba(245,158,11,0.24)]">
            <defs>
              <linearGradient id="homePod" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#263149" />
                <stop offset="100%" stopColor="#090E1B" />
              </linearGradient>
              <linearGradient id="homeGlow" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FBBF24" />
                <stop offset="100%" stopColor="#818CF8" />
              </linearGradient>
            </defs>
            <ellipse cx="110" cy="128" rx="52" ry="10" fill="rgba(245,158,11,0.2)" />
            <ellipse cx="110" cy="48" rx="48" ry="13" fill="none" stroke="url(#homeGlow)" strokeOpacity="0.4" strokeWidth="1.4" />
            <ellipse cx="110" cy="48" rx="64" ry="18" fill="none" stroke="url(#homeGlow)" strokeOpacity="0.22" strokeWidth="1.2" />
            <path d="M76 48 C76 34, 144 34, 144 48 L140 104 C140 116, 80 116, 80 104 Z" fill="url(#homePod)" stroke="rgba(255,255,255,0.15)" strokeWidth="1.5" />
            <ellipse cx="110" cy="48" rx="34" ry="9" fill="#131B2E" stroke="url(#homeGlow)" strokeWidth="2" />
            <ellipse cx="110" cy="48" rx="14" ry="4" fill="#FBBF24" fillOpacity="0.85" />
          </svg>
        )}

        {(theme === 'lifestyle' || theme === 'electronics') && (
          <svg viewBox="0 0 220 150" className="h-36 w-48 drop-shadow-[0_18px_28px_rgba(99,102,241,0.32)]">
            <defs>
              <linearGradient id="prismTop" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#818CF8" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.55" />
              </linearGradient>
              <linearGradient id="prismLeft" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1E293B" />
                <stop offset="100%" stopColor="#0B1120" />
              </linearGradient>
              <linearGradient id="prismRight" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#312E81" />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
            </defs>
            <ellipse cx="110" cy="126" rx="52" ry="10" fill="rgba(99,102,241,0.26)" />
            <ellipse cx="110" cy="76" rx="68" ry="20" fill="none" stroke="#818CF8" strokeOpacity="0.4" strokeWidth="1.5" transform="rotate(-12 110 76)" />
            <polygon points="110,22 154,46 110,70 66,46" fill="url(#prismTop)" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
            <polygon points="66,46 110,70 110,116 66,92" fill="url(#prismLeft)" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
            <polygon points="154,46 110,70 110,116 154,92" fill="url(#prismRight)" stroke="rgba(255,255,255,0.18)" strokeWidth="1.2" />
            <circle cx="164" cy="44" r="4" fill="#22D3EE" />
            <circle cx="56" cy="96" r="3" fill="#F43F5E" />
          </svg>
        )}
      </div>

      <div className="pointer-events-none absolute bottom-2 left-2.5 z-20 flex items-center gap-1.5 rounded-full border border-white/10 bg-black/50 px-2 py-0.5 text-[10px] font-mono text-slate-200 backdrop-blur-md">
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: p.accent }} />
        {p.label}
      </div>
    </div>
  );
};
