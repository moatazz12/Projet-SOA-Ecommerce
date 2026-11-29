import React, { useCallback, useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, ShieldCheck, Sparkles, Store } from 'lucide-react';

interface LoginHero3DProps {
  fillHeight?: boolean;
}

export const LoginHero3D: React.FC<LoginHero3DProps> = ({ fillHeight = true }) => {
  const [imgSrc, setImgSrc] = useState('/assets/3d/login-ecosystem-3d.jpg');
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glowX: 50, glowY: 45 });

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rotateX: (0.5 - py) * 7,
      rotateY: (px - 0.5) * 9,
      glowX: px * 100,
      glowY: py * 100,
    });
  }, []);

  const handleMouseLeave = useCallback(() => {
    setTilt({ rotateX: 0, rotateY: 0, glowX: 50, glowY: 45 });
  }, []);

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ perspective: 1200 }}
      className={`group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-[#F8FAFC] to-indigo-50/50 shadow-card ${
        fillHeight ? 'flex h-full min-h-[200px] flex-col justify-between xl:min-h-[290px]' : 'h-[320px]'
      }`}
    >
      {/* Dynamic cursor-reactive studio glow */}
      <div
        className="pointer-events-none absolute inset-0 opacity-80 transition-opacity duration-300"
        style={{
          background: `radial-gradient(circle 320px at ${tilt.glowX}% ${tilt.glowY}%, rgba(79, 70, 229, 0.14), rgba(14, 165, 233, 0.08) 45%, transparent 72%)`,
        }}
      />

      {/* Orbital 3D dashed studio rings */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="animate-spin-orbit-slow h-64 w-64 rounded-full border border-dashed border-indigo-300/45 sm:h-80 sm:w-80" />
        <div
          className="animate-spin-orbit-slow absolute h-44 w-44 rounded-full border border-sky-300/40 sm:h-56 sm:w-56"
          style={{ animationDirection: 'reverse', animationDuration: '22s' }}
        />
      </div>

      {/* Subtle studio sweep highlight */}
      <div className="animate-sheen-3d pointer-events-none absolute inset-y-0 left-0 z-10 w-1/3 bg-gradient-to-r from-transparent via-white/55 to-transparent" />

      {/* Top Left Experience Pill */}
      <div className="relative z-20 flex items-center justify-between px-4 pt-3.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-white/90 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700 shadow-sm backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
          Espace Multi-Vendeurs · MOSAIK
        </span>
      </div>

      {/* Interactive 3D Floating Marketplace Scene */}
      <motion.div
        animate={{ rotateX: tilt.rotateX, rotateY: tilt.rotateY }}
        transition={{ type: 'spring', stiffness: 180, damping: 20 }}
        style={{ transformStyle: 'preserve-3d' }}
        className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-3 py-1"
      >
        <div className="animate-orbit-3d-2 relative flex h-full max-h-[390px] w-full items-center justify-center">
          <img
            src={imgSrc}
            alt="Univers architectural 3D MOSAIK Market"
            onError={() => {
              if (imgSrc !== '/assets/3d/hero-light-3d.jpg') {
                setImgSrc('/assets/3d/hero-light-3d.jpg');
              }
            }}
            className="h-full w-full object-contain [mask-image:radial-gradient(closest-side,#000_64%,transparent_98%)] transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        </div>

        {/* Floating Glass Card Top-Right */}
        <motion.div
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transform: 'translateZ(36px)' }}
          className="pointer-events-none absolute right-4 top-2 hidden items-center gap-2 rounded-2xl border border-white/90 bg-white/90 px-3 py-1.5 shadow-elevated backdrop-blur-md sm:flex xl:px-3.5 xl:py-2"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 xl:h-8 xl:w-8">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900">Paiement Protégé</p>
            <p className="text-[11px] font-medium text-slate-500">Transactions sécurisées</p>
          </div>
        </motion.div>

        {/* Floating Glass Card Bottom-Left */}
        <motion.div
          animate={{ y: [0, 5, 0] }}
          transition={{ duration: 5.4, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
          style={{ transform: 'translateZ(42px)' }}
          className="pointer-events-none absolute bottom-2 left-4 hidden items-center gap-2 rounded-2xl border border-white/90 bg-white/90 px-3 py-1.5 shadow-elevated backdrop-blur-md sm:flex xl:px-3.5 xl:py-2"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 xl:h-8 xl:w-8">
            <Store className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900">Boutiques Certifiées</p>
            <p className="text-[11px] font-medium text-slate-500">5 créateurs sélectionnés</p>
          </div>
        </motion.div>

        {/* Floating Glass Card Bottom-Right */}
        <motion.div
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 5.1, repeat: Infinity, ease: 'easeInOut', delay: 1.1 }}
          style={{ transform: 'translateZ(32px)' }}
          className="pointer-events-none absolute bottom-2 right-4 hidden items-center gap-2 rounded-2xl border border-white/90 bg-white/90 px-3 py-1.5 shadow-elevated backdrop-blur-md md:flex xl:px-3.5 xl:py-2"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-sky-50 text-sky-600 xl:h-8 xl:w-8">
            <Bell className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900">Suivi Instantané</p>
            <p className="text-[11px] font-medium text-slate-500">Commandes & notifications</p>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
};
