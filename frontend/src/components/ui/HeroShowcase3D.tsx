import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';

interface ShowcaseItem {
  id: string;
  title: string;
  category: string;
  price: string;
  src: string;
  accent: string;
}

const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'zenbook',
    title: 'Asus ZenBook Pro Dual',
    category: 'Informatique',
    price: '1 899 €',
    src: '/assets/3d/prod-laptop-zenbook.webp',
    accent: 'from-indigo-500/15 via-sky-400/10 to-transparent',
  },
  {
    id: 'airpods-max',
    title: 'Casque AirPods Max',
    category: 'Audio Hi-Fi',
    price: '579 €',
    src: '/assets/3d/prod-headphones-max.webp',
    accent: 'from-sky-500/15 via-indigo-400/10 to-transparent',
  },
  {
    id: 'watch-ultra',
    title: 'Montre Titanium Ultra',
    category: 'Accessoires',
    price: '479 €',
    src: '/assets/3d/prod-watch-3d.webp',
    accent: 'from-emerald-500/15 via-sky-400/10 to-transparent',
  },
  {
    id: 'nova-phone',
    title: 'Smartphone Nova 15 Pro',
    category: 'Smartphones',
    price: '1 099 €',
    src: '/assets/3d/prod-phone-3d.webp',
    accent: 'from-violet-500/15 via-indigo-400/10 to-transparent',
  },
  {
    id: 'lumina-speaker',
    title: 'Enceinte Sculpturale Lumina',
    category: 'Maison',
    price: '299 €',
    src: '/assets/3d/prod-speaker-3d.webp',
    accent: 'from-amber-500/15 via-orange-300/10 to-transparent',
  },
  {
    id: 'sneaker-aero',
    title: 'Sneaker AeroKnit Cobalt',
    category: 'Mode',
    price: '219 €',
    src: '/assets/3d/prod-sneaker-3d.webp',
    accent: 'from-blue-500/15 via-cyan-400/10 to-transparent',
  },
  {
    id: 'galaxy-ultra',
    title: 'Smartphone Galaxy S25 Ultra',
    category: 'Smartphones',
    price: '1 249 €',
    src: '/assets/3d/prod-phone-galaxy.webp',
    accent: 'from-indigo-500/15 via-violet-400/10 to-transparent',
  },
  {
    id: 'bag-atelier',
    title: 'Sac Cuir Minimaliste Atelier',
    category: 'Mode',
    price: '329 €',
    src: '/assets/3d/prod-bag-leather.webp',
    accent: 'from-sky-500/15 via-teal-400/10 to-transparent',
  },
];

interface DirectionVector {
  enterX: number;
  enterY: number;
  enterRotateY: number;
  enterRotateX: number;
  enterRotateZ: number;
  exitX: number;
  exitY: number;
  exitRotateY: number;
  exitRotateX: number;
  exitRotateZ: number;
}

const DIRECTION_CYCLE: DirectionVector[] = [
  // Axis 1: From left sweep -> out to bottom-right
  {
    enterX: -120,
    enterY: 18,
    enterRotateY: 28,
    enterRotateX: -8,
    enterRotateZ: -6,
    exitX: 110,
    exitY: 28,
    exitRotateY: -26,
    exitRotateX: 10,
    exitRotateZ: 6,
  },
  // Axis 2: From top-right diagonal -> out to bottom-left
  {
    enterX: 95,
    enterY: -75,
    enterRotateY: -24,
    enterRotateX: 18,
    enterRotateZ: 8,
    exitX: -95,
    exitY: 65,
    exitRotateY: 22,
    exitRotateX: -14,
    exitRotateZ: -7,
  },
  // Axis 3: From right sweep -> out to top-left
  {
    enterX: 125,
    enterY: -12,
    enterRotateY: -30,
    enterRotateX: 6,
    enterRotateZ: 5,
    exitX: -115,
    exitY: -45,
    exitRotateY: 26,
    exitRotateX: 14,
    exitRotateZ: -5,
  },
  // Axis 4: From bottom-left diagonal -> out to top-right
  {
    enterX: -90,
    enterY: 78,
    enterRotateY: 24,
    enterRotateX: -18,
    enterRotateZ: -8,
    exitX: 100,
    exitY: -60,
    exitRotateY: -24,
    exitRotateX: 16,
    exitRotateZ: 7,
  },
];

interface HeroShowcase3DProps {
  compact?: boolean;
  label?: string;
  fillHeight?: boolean;
}

export const HeroShowcase3D: React.FC<HeroShowcase3DProps> = ({
  compact = false,
  label = 'Sélection MOSAIK',
  fillHeight = false,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SHOWCASE_ITEMS.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [paused]);

  const total = SHOWCASE_ITEMS.length;
  const active = SHOWCASE_ITEMS[activeIndex];
  const prevItem = SHOWCASE_ITEMS[(activeIndex - 1 + total) % total];
  const nextItem = SHOWCASE_ITEMS[(activeIndex + 1) % total];
  const dir = DIRECTION_CYCLE[activeIndex % DIRECTION_CYCLE.length];

  const handleStep = (delta: number) => {
    setActiveIndex((prev) => (prev + delta + total) % total);
  };

  const stageHeight = fillHeight
    ? 'flex-1 min-h-[190px] xl:min-h-[240px]'
    : compact
    ? 'h-[205px] sm:h-[220px]'
    : 'h-[280px] sm:h-[310px]';

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-[#F8FAFC] to-indigo-50/40 shadow-card ${
        fillHeight ? 'flex h-full flex-col justify-between' : ''
      }`}
    >
      {/* Ambient studio pedestal & 3D orbit rings */}
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-tr ${active.accent} transition-colors duration-700`}
      />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="animate-spin-orbit-slow h-56 w-56 rounded-full border border-dashed border-indigo-300/50 sm:h-64 sm:w-64" />
        <div
          className="animate-spin-orbit-slow absolute h-40 w-40 rounded-full border border-sky-300/45 sm:h-48 sm:w-48"
          style={{ animationDirection: 'reverse', animationDuration: '22s' }}
        />
        <div className="absolute h-44 w-44 rounded-full bg-indigo-500/10 blur-3xl" />
      </div>

      {/* Top micro header */}
      <div className="relative z-20 flex items-center justify-between px-4 pt-3.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-white/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700 shadow-sm backdrop-blur">
          <Sparkles className="h-3 w-3 text-indigo-600" />
          {label}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label="Produit précédent"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/90 bg-white/90 text-slate-600 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label="Produit suivant"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/90 bg-white/90 text-slate-600 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 3D Interactive Stage */}
      <div
        className={`relative z-10 flex ${stageHeight} items-center justify-center overflow-hidden px-4 pb-16 pt-2`}
        style={{ perspective: 1200 }}
      >
        {/* Left peripheral 3D satellite */}
        <motion.button
          type="button"
          key={`left-${prevItem.id}`}
          onClick={() => handleStep(-1)}
          title={`Voir ${prevItem.title}`}
          initial={{ opacity: 0, x: -35, scale: 0.72, rotateY: 25 }}
          animate={{ opacity: 0.72, x: 0, scale: 0.86, rotateY: 18 }}
          whileHover={{ opacity: 1, scale: 0.96, rotateY: 8 }}
          transition={{ type: 'spring', stiffness: 220, damping: 22 }}
          className="animate-orbit-3d-1 relative hidden h-20 w-20 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-slate-200/80 bg-white/80 p-2 shadow-md backdrop-blur sm:flex"
          style={{ animationDelay: '0.4s' }}
        >
          <img
            src={prevItem.src}
            alt={prevItem.title}
            className="h-full w-full object-contain"
          />
        </motion.button>

        {/* Center Featured 3D Product with Simultaneous Multi-Directional Cross-Fly */}
        <div className="relative flex h-44 flex-1 items-center justify-center sm:h-48" style={{ perspective: 1200 }}>
          {/* Synchronized 3D floor shadow */}
          <div className="animate-shadow-orbit-0 pointer-events-none absolute -bottom-2 h-4 w-44 rounded-full bg-slate-900/20 blur-md" />

          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={active.id}
              initial={{
                opacity: 0,
                x: dir.enterX,
                y: dir.enterY,
                scale: 0.74,
                rotateY: dir.enterRotateY,
                rotateX: dir.enterRotateX,
                rotateZ: dir.enterRotateZ,
              }}
              animate={{
                opacity: 1,
                x: 0,
                y: 0,
                scale: 1,
                rotateY: 0,
                rotateX: 0,
                rotateZ: 0,
              }}
              exit={{
                opacity: 0,
                x: dir.exitX,
                y: dir.exitY,
                scale: 0.72,
                rotateY: dir.exitRotateY,
                rotateX: dir.exitRotateX,
                rotateZ: dir.exitRotateZ,
              }}
              transition={{
                type: 'spring',
                stiffness: 185,
                damping: 20,
                mass: 0.9,
              }}
              className="absolute inset-0 mx-auto flex h-full w-full max-w-[260px] items-center justify-center sm:max-w-[290px]"
            >
              <div className="animate-orbit-3d-2 flex h-full w-full items-center justify-center">
                <img
                  src={active.src}
                  alt={active.title}
                  className="max-h-full max-w-full object-contain drop-shadow-[0_18px_28px_rgba(15,23,42,0.18)] transition-transform duration-500 ease-out group-hover:scale-105"
                />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Right peripheral 3D satellite */}
        <motion.button
          type="button"
          key={`right-${nextItem.id}`}
          onClick={() => handleStep(1)}
          title={`Voir ${nextItem.title}`}
          initial={{ opacity: 0, x: 35, scale: 0.72, rotateY: -25 }}
          animate={{ opacity: 0.72, x: 0, scale: 0.86, rotateY: -18 }}
          whileHover={{ opacity: 1, scale: 0.96, rotateY: -8 }}
          transition={{ type: 'spring', stiffness: 220, damping: 22 }}
          className="animate-orbit-3d-3 relative hidden h-20 w-20 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-slate-200/80 bg-white/80 p-2 shadow-md backdrop-blur sm:flex"
          style={{ animationDelay: '0.9s' }}
        >
          <img
            src={nextItem.src}
            alt={nextItem.title}
            className="h-full w-full object-contain"
          />
        </motion.button>
      </div>

      {/* Bottom Interactive Light Glass HUD */}
      <div className="absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white/92 px-3.5 py-2 shadow-sm backdrop-blur-md">
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-bold text-slate-900 sm:text-base">
            {active.title}
          </p>
          <p className="text-xs font-medium text-slate-500 sm:text-sm">
            {active.category} · <span className="font-bold text-indigo-600">{active.price}</span>
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {SHOWCASE_ITEMS.map((item, idx) => {
            const isCurrent = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Afficher ${item.title}`}
                className={`h-2 rounded-full transition-all duration-300 ${
                  isCurrent
                    ? 'w-6 bg-gradient-to-r from-indigo-600 to-sky-500'
                    : 'w-2 bg-slate-300 hover:bg-indigo-300'
                }`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
