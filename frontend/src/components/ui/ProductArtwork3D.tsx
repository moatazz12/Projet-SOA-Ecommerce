import React, { useState } from 'react';

interface ProductArtwork3DProps {
  category?: string;
  name?: string;
  compact?: boolean;
  animIndex?: number;
}

interface ResolvedPhoto {
  src: string;
  fit: 'cover' | 'contain';
  label: string;
  imgClassName?: string;
}

const FALLBACK_CUTOUT_SRC = '/assets/3d/prod-laptop-xps.webp';

const ORBIT_CLASSES = [
  'animate-orbit-3d-0',
  'animate-orbit-3d-1',
  'animate-orbit-3d-2',
  'animate-orbit-3d-3',
] as const;

const SHADOW_ORBIT_CLASSES = [
  'animate-shadow-orbit-0',
  'animate-shadow-orbit-1',
  'animate-shadow-orbit-2',
  'animate-shadow-orbit-3',
] as const;

function resolveProductPhoto(category = '', name = ''): ResolvedPhoto {
  const haystack = `${category} ${name}`.toLowerCase();

  if (haystack.includes('zenbook') || haystack.includes('dual')) {
    return {
      src: '/assets/3d/prod-laptop-zenbook.webp',
      fit: 'contain',
      label: 'Ultrabook Dual',
    };
  }
  if (
    haystack.includes('dell') ||
    haystack.includes('xps') ||
    haystack.includes('macbook') ||
    haystack.includes('laptop') ||
    haystack.includes('ordinateur')
  ) {
    return {
      src: '/assets/3d/prod-laptop-xps.webp',
      fit: 'contain',
      label: 'Ultrabook Studio',
    };
  }
  if (
    haystack.includes('ipad') ||
    haystack.includes('tablet') ||
    haystack.includes('clavier') ||
    haystack.includes('informatique')
  ) {
    return {
      src: '/assets/3d/prod-tablet-3d.webp',
      fit: 'contain',
      label: 'Informatique',
    };
  }
  if (haystack.includes('max')) {
    return {
      src: '/assets/3d/prod-headphones-max.webp',
      fit: 'contain',
      label: 'Audio Hi-Fi',
    };
  }
  if (
    haystack.includes('aura') ||
    haystack.includes('pearl') ||
    haystack.includes('casque') ||
    haystack.includes('headphone')
  ) {
    return {
      src: '/assets/3d/prod-headphones-max.webp',
      fit: 'contain',
      label: 'Studio Audio Pearl',
      imgClassName: '-scale-x-100 sepia-[0.16] saturate-110 brightness-[1.03]',
    };
  }
  if (
    haystack.includes('écouteur') ||
    haystack.includes('ecouteur') ||
    haystack.includes('pods') ||
    haystack.includes('audio')
  ) {
    return {
      src: '/assets/3d/prod-earbuds-3d.webp',
      fit: 'contain',
      label: 'Audio Sans-Fil',
    };
  }
  if (haystack.includes('acier') || haystack.includes('prestige') || haystack.includes('automatique')) {
    return {
      src: '/assets/3d/prod-watch-steel.webp',
      fit: 'contain',
      label: 'Horlogerie Acier',
    };
  }
  if (haystack.includes('montre') || haystack.includes('watch')) {
    return {
      src: '/assets/3d/prod-watch-3d.webp',
      fit: 'contain',
      label: 'Montre Connectée',
    };
  }
  if (
    haystack.includes('charge') ||
    haystack.includes('airpower') ||
    haystack.includes('magsafe') ||
    haystack.includes('accessoire')
  ) {
    return {
      src: '/assets/3d/prod-charger-magsafe.webp',
      fit: 'contain',
      label: 'Accessoire Studio',
    };
  }
  if (haystack.includes('echo')) {
    return {
      src: '/assets/3d/prod-speaker-echo.webp',
      fit: 'contain',
      label: 'Audio Connecté',
    };
  }
  if (haystack.includes('enceinte') || haystack.includes('speaker') || haystack.includes('homepod')) {
    return {
      src: '/assets/3d/prod-speaker-3d.webp',
      fit: 'contain',
      label: 'Son & Maison',
    };
  }
  if (haystack.includes('vase') || haystack.includes('botanique') || haystack.includes('plant')) {
    return {
      src: '/assets/3d/prod-plant-decor.webp',
      fit: 'contain',
      label: 'Décoration',
    };
  }
  if (haystack.includes('lampe') || haystack.includes('maison') || haystack.includes('deco')) {
    return {
      src: '/assets/3d/prod-lamp-3d.webp',
      fit: 'contain',
      label: 'Design Maison',
    };
  }
  if (
    haystack.includes('sac') ||
    haystack.includes('cuir') ||
    haystack.includes('bag') ||
    haystack.includes('maroquinerie')
  ) {
    return {
      src: '/assets/3d/prod-bag-leather.webp',
      fit: 'contain',
      label: 'Maroquinerie Atelier',
    };
  }
  if (haystack.includes('lunette') || haystack.includes('soleil') || haystack.includes('sunglass')) {
    return {
      src: '/assets/3d/prod-sunglasses-3d.webp',
      fit: 'contain',
      label: 'Optique Mode',
    };
  }
  if (
    haystack.includes('heritage') ||
    haystack.includes('limitee') ||
    haystack.includes('limitée') ||
    haystack.includes('jordan')
  ) {
    return {
      src: '/assets/3d/prod-sneaker-jordan.webp',
      fit: 'contain',
      label: 'Édition Limitée',
    };
  }
  if (
    haystack.includes('sneaker') ||
    haystack.includes('chaussure') ||
    haystack.includes('mode') ||
    haystack.includes('sport')
  ) {
    return {
      src: '/assets/3d/prod-sneaker-3d.webp',
      fit: 'contain',
      label: 'Collection Mode',
    };
  }
  if (haystack.includes('galaxy') || haystack.includes('s25') || haystack.includes('ultra')) {
    return {
      src: '/assets/3d/prod-phone-galaxy.webp',
      fit: 'contain',
      label: 'Smartphone Galaxy',
    };
  }
  if (haystack.includes('pixel') || haystack.includes('ceramic')) {
    return {
      src: '/assets/3d/prod-phone-pixel.webp',
      fit: 'contain',
      label: 'Smartphone Ceramic',
    };
  }
  if (
    haystack.includes('phone') ||
    haystack.includes('iphone') ||
    haystack.includes('mobile') ||
    haystack.includes('smartphone')
  ) {
    return {
      src: '/assets/3d/prod-phone-3d.webp',
      fit: 'contain',
      label: 'Smartphone',
    };
  }

  return {
    src: FALLBACK_CUTOUT_SRC,
    fit: 'contain',
    label: 'Collection MOSAIK',
  };
}

export const ProductArtwork3D: React.FC<ProductArtwork3DProps> = ({
  category = '',
  name = '',
  compact = false,
  animIndex = 0,
}) => {
  const photo = resolveProductPhoto(category, name);
  const [imgError, setImgError] = useState(false);
  const heightClass = compact ? 'h-20' : 'h-52';
  const variant = animIndex % 4;
  const delaySec = `${((animIndex % 8) * 0.45).toFixed(2)}s`;

  return (
    <div
      className={`relative ${heightClass} w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-b from-white via-[#F8FAFC] to-slate-100/80 preserve-3d`}
    >
      {/* Subtle rotating 3D studio ring behind product */}
      {!compact && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className="animate-spin-orbit-slow h-36 w-36 rounded-full border border-dashed border-indigo-200/70"
            style={{ animationDelay: delaySec }}
          />
        </div>
      )}

      {/* Subtle studio sweep highlight */}
      {!compact && (
        <div
          className="animate-sheen-3d pointer-events-none absolute inset-y-0 left-0 z-10 w-1/3 bg-gradient-to-r from-transparent via-white/70 to-transparent"
          style={{ animationDelay: delaySec }}
        />
      )}

      {/* Ground 3D studio shadow synced to directional orbital motion */}
      {!compact && (
        <div
          className={`${SHADOW_ORBIT_CLASSES[variant]} pointer-events-none absolute bottom-2.5 left-1/2 h-3.5 w-3/5 rounded-full bg-slate-900/15 blur-md`}
          style={{ animationDelay: delaySec }}
        />
      )}

      <div
        className={`relative z-0 h-full w-full ${compact ? '' : ORBIT_CLASSES[variant]}`}
        style={compact ? undefined : { animationDelay: delaySec }}
      >
        <img
          src={!imgError ? photo.src : FALLBACK_CUTOUT_SRC}
          alt={name || photo.label}
          onError={() => setImgError(true)}
          className={`h-full w-full object-contain transition-transform duration-500 ease-out group-hover:scale-110 ${
            compact ? 'p-1.5' : 'p-4'
          } ${!imgError && photo.imgClassName ? photo.imgClassName : ''}`}
        />
      </div>
    </div>
  );
};
