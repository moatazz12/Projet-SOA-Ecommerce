import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Cpu, Layers, ShieldAlert, Sparkles } from 'lucide-react';
import { Tilt3DCard } from './ui/Tilt3DCard';
import { ProtocolBadge } from './ui/ProtocolBadge';
import type { ActiveTab } from '../types/soa';

interface HeroBannerProps {
  productsCount: number;
  ordersCount: number;
  circuitBreakerState: string;
  onNavigate: (tab: ActiveTab) => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  productsCount,
  ordersCount,
  circuitBreakerState,
  onNavigate,
}) => {
  const [heroImgError, setHeroImgError] = useState(false);

  return (
    <section className="relative mb-8 overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0B1020]/90 p-6 shadow-glass sm:p-8">
      {/* Subtle architectural grid & glows */}
      <div className="grid-backdrop pointer-events-none absolute inset-0 opacity-60" />
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-indigo-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-10 h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl" />

      <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
        {/* Left copy & controls */}
        <div className="lg:col-span-7">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-200"
          >
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
            <span>Plateforme E-Commerce Multi-Vendeurs · Architecture Microservices Live</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.06 }}
            className="font-display text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl lg:text-[42px]"
          >
            Orchestration <span className="text-gradient-luminous">Polyglotte SOA</span> en Temps Réel
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.12 }}
            className="mt-3.5 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-[15px]"
          >
            Cockpit connecté en direct à l’API Gateway Spring Cloud : comparez REST et GraphQL contre l’over-fetching, pilotez des transactions SAGA distribuées (gRPC + SOAP + RabbitMQ) avec compensation automatique, et supervisez Resilience4j & JWT en direct.
          </motion.p>

          {/* Protocol Strip */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.18 }}
            className="mt-5 flex flex-wrap items-center gap-2"
          >
            <ProtocolBadge protocol="REST" />
            <ProtocolBadge protocol="GraphQL" />
            <ProtocolBadge protocol="gRPC" />
            <ProtocolBadge protocol="SOAP" />
            <ProtocolBadge protocol="RabbitMQ" />
            <ProtocolBadge protocol="JWT" />
            <ProtocolBadge protocol="Resilience4j" pulse />
          </motion.div>

          {/* CTAs & live mini metrics */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.22 }}
            className="mt-6 flex flex-wrap items-center gap-3"
          >
            <button
              onClick={() => onNavigate('saga')}
              className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white shadow-glowIndigo transition hover:brightness-110"
            >
              <Cpu className="h-4 w-4" />
              <span>Lancer le Lab SAGA</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <button
              onClick={() => onNavigate('security')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-indigo-400/40 hover:bg-white/[0.08]"
            >
              <ShieldAlert className="h-4 w-4 text-emerald-400" />
              <span>Tester JWT & 401</span>
            </button>

            <div className="ml-auto hidden items-center gap-4 border-l border-white/10 pl-4 xl:flex">
              <div>
                <p className="font-mono text-[10px] uppercase text-slate-400">Produits</p>
                <p className="font-display text-lg font-bold text-white">{productsCount}</p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase text-slate-400">Commandes</p>
                <p className="font-display text-lg font-bold text-cyan-300">{ordersCount}</p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase text-slate-400">Circuit Breaker</p>
                <p
                  className={`font-mono text-xs font-semibold ${
                    circuitBreakerState === 'OPEN'
                      ? 'text-rose-400'
                      : circuitBreakerState === 'HALF_OPEN'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}
                >
                  {circuitBreakerState}
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Right 3D Studio Hero Showcase */}
        <div className="lg:col-span-5">
          <Tilt3DCard maxTilt={8} glowColor="rgba(6, 182, 212, 0.35)">
            <div className="group relative overflow-hidden rounded-2xl border border-white/12 bg-[#070B14] shadow-2xl">
              {!heroImgError ? (
                <img
                  src="/assets/3d/hero-3d.jpg"
                  alt="Architecture Microservices SOA 3D"
                  onError={() => setHeroImgError(true)}
                  className="aspect-[16/10] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
              ) : (
                <div className="flex aspect-[16/10] w-full items-center justify-center bg-gradient-to-br from-indigo-950 via-[#0D1322] to-cyan-950">
                  <Layers className="h-16 w-16 text-indigo-400/70" />
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B14]/90 via-transparent to-transparent" />
              <div className="absolute inset-x-3 bottom-3 flex items-center justify-between rounded-xl border border-white/10 bg-[#070B14]/75 px-3.5 py-2 backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-400" />
                  </span>
                  <span className="font-mono text-[11px] text-slate-200">
                    5 Microservices · 4 Protocoles · 0 Simulation
                  </span>
                </div>
                <span className="font-mono text-[10px] font-semibold text-indigo-300">LIVE</span>
              </div>
            </div>
          </Tilt3DCard>
        </div>
      </div>
    </section>
  );
};
