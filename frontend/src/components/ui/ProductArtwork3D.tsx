import React, { useState } from 'react';

interface ProductArtwork3DProps {
  category?: string;
  name?: string;
  compact?: boolean;
}

interface ResolvedPhoto {
  src: string;
  fit: 'cover' | 'contain';
  label: string;
}

function resolveProductPhoto(category = '', name = ''): ResolvedPhoto {
  const haystack = `${category} ${name}`.toLowerCase();

  if (haystack.includes('macbook') || haystack.includes('laptop') || haystack.includes('ordinateur') || haystack.includes('pc')) {
    return {
      src: '/assets/3d/prod-laptop-3d.jpg',
      fit: 'cover',
      label: 'Studio Tech',
    };
  }
  if (haystack.includes('casque') || haystack.includes('headphone')) {
    return {
      src: '/assets/3d/prod-headphones-3d.jpg',
      fit: 'cover',
      label: 'Studio Audio',
    };
  }
  if (haystack.includes('montre') || haystack.includes('watch') || haystack.includes('accessoire')) {
    return {
      src: '/assets/3d/prod-watch-3d.webp',
      fit: 'contain',
      label: 'Horlogerie',
    };
  }
  if (haystack.includes('enceinte') || haystack.includes('speaker') || haystack.includes('homepod')) {
    return {
      src: '/assets/3d/prod-speaker-3d.webp',
      fit: 'contain',
      label: 'Son & Maison',
    };
  }
  if (haystack.includes('sneaker') || haystack.includes('chaussure') || haystack.includes('mode') || haystack.includes('sport')) {
    return {
      src: '/assets/3d/prod-sneaker-3d.webp',
      fit: 'contain',
      label: 'Collection Mode',
    };
  }
  if (haystack.includes('clavier') || haystack.includes('tablet') || haystack.includes('ipad') || haystack.includes('informatique')) {
    return {
      src: '/assets/3d/prod-tablet-3d.webp',
      fit: 'contain',
      label: 'Informatique',
    };
  }
  if (haystack.includes('écouteur') || haystack.includes('ecouteur') || haystack.includes('pods') || haystack.includes('audio')) {
    return {
      src: '/assets/3d/prod-earbuds-3d.webp',
      fit: 'contain',
      label: 'Audio Sans-Fil',
    };
  }
  if (haystack.includes('lampe') || haystack.includes('maison') || haystack.includes('deco')) {
    return {
      src: '/assets/3d/prod-lamp-3d.webp',
      fit: 'contain',
      label: 'Design Maison',
    };
  }
  if (haystack.includes('phone') || haystack.includes('iphone') || haystack.includes('mobile')) {
    return {
      src: '/assets/3d/prod-phone-3d.webp',
      fit: 'contain',
      label: 'Mobile',
    };
  }

  return {
    src: '/assets/3d/prod-laptop-3d.jpg',
    fit: 'cover',
    label: 'Collection 3D',
  };
}

export const ProductArtwork3D: React.FC<ProductArtwork3DProps> = ({
  category = '',
  name = '',
  compact = false,
}) => {
  const photo = resolveProductPhoto(category, name);
  const [imgError, setImgError] = useState(false);
  const heightClass = compact ? 'h-20' : 'h-48';

  return (
    <div
      className={`relative ${heightClass} w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/90`}
    >
      {!imgError ? (
        <img
          src={photo.src}
          alt={name || photo.label}
          onError={() => setImgError(true)}
          className={`h-full w-full transition-transform duration-500 ease-out group-hover:scale-105 ${
            photo.fit === 'contain' ? 'object-contain p-3' : 'object-cover object-center'
          }`}
        />
      ) : (
        <img
          src="/assets/3d/prod-laptop-3d.jpg"
          alt={name || 'Produit'}
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
};
