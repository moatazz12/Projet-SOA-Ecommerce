import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Layers, Plus, ShoppingBag, Sparkles, Store, Workflow } from 'lucide-react';
import { Tilt3DCard } from './ui/Tilt3DCard';
import { ProtocolBadge } from './ui/ProtocolBadge';
import type { ActiveTab, UserRole } from '../types/soa';

interface HeroBannerProps {
  role: UserRole;
  productsCount: number;
  sellersCount: number;
  ordersCount: number;
  onNavigate: (tab: ActiveTab) => void;
  onOpenCart: () => void;
  onCreateProduct: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  role,
  productsCount,
  sellersCount,
  ordersCount,
  onNavigate,
  onOpenCart,
  onCreateProduct,
}) => {
  const [heroImgError, setHeroImgError] = useState(false);

  const badgeText =
    role === 'CLIENT'
      ? 'Boutique Officielle Multi-Vendeurs · Livraison & Paiement Sécurisé'
      : role === 'SELLER'
      ? 'Vitrine Marketplace · Synchronisation Stocks gRPC & Cache Redis'
      : 'Pilotage Catalogue · Comparateur REST vs GraphQL & E-Commerce';

  return (
    <section className="surface-card relative mb-8 overflow-hidden rounded-3xl p-6 sm:p-8">
      <div className="grid-backdrop-light pointer-events-none absolute inset-0 opacity-70" />
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-12 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl" />

      <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
        {/* Left Editorial Copy */}
        <div className="lg:col-span-7">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/90 px-3 py-1 text-xs font-semibold text-indigo-700"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            <span>{badgeText}</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.05 }}
            className="font-display text-3xl font-bold leading-[1.1] tracking-tight text-slate-900 sm:text-4xl lg:text-[42px]"
          >
            {role === 'CLIENT' ? (
              <>
                Sélection <span className="text-gradient-brand">Design & Tech</span> des Meilleurs Vendeurs
              </>
            ) : (
              <>
                Vitrine <span className="text-gradient-brand">Multi-Vendeurs</span> & Architecture Polyglotte
              </>
            )}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1 }}
            className="mt-3.5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-[15px]"
          >
            {role === 'CLIENT'
              ? 'Explorez nos créations vérifiées, ajoutez vos articles au panier et profitez d’un tunnel de commande transactionnel avec garantie automatique en cas d’incident bancaire.'
              : 'Administrez le catalogue multi-boutiques, comparez en direct les payloads REST et GraphQL (anti over-fetching), et lancez des commandes SAGA sur l’architecture microservices.'}
          </motion.p>

          {role !== 'CLIENT' && (
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <ProtocolBadge protocol="REST" />
              <ProtocolBadge protocol="GraphQL" />
              <ProtocolBadge protocol="Redis" />
              <ProtocolBadge protocol="gRPC" />
              <ProtocolBadge protocol="SOAP" />
              <ProtocolBadge protocol="JWT" />
            </div>
          )}

          {/* Action Buttons & Live KPIs */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.16 }}
            className="mt-6 flex flex-wrap items-center gap-3"
          >
            {role === 'CLIENT' ? (
              <>
                <button
                  onClick={onOpenCart}
                  className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-5 py-2.5 text-sm font-semibold text-white shadow-brand transition hover:brightness-105"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>Voir mon Panier</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </button>
                <button
                  onClick={() => onNavigate('orders')}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700"
                >
                  <Store className="h-4 w-4 text-emerald-600" />
                  <span>Suivre mes Commandes</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={onCreateProduct}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-5 py-2.5 text-sm font-semibold text-white shadow-brand transition hover:brightness-105"
                >
                  <Plus className="h-4 w-4" />
                  <span>Publier un Produit</span>
                </button>
                {role === 'ADMIN' && (
                  <button
                    onClick={() => onNavigate('saga')}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700"
                  >
                    <Workflow className="h-4 w-4 text-indigo-600" />
                    <span>Ouvrir Tunnel SAGA</span>
                  </button>
                )}
              </>
            )}

            <div className="ml-auto hidden items-center gap-5 border-l border-slate-200 pl-5 xl:flex">
              <div>
                <p className="font-mono text-[10px] uppercase text-slate-400">Articles</p>
                <p className="font-display text-lg font-bold text-slate-900">{productsCount}</p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase text-slate-400">Boutiques</p>
                <p className="font-display text-lg font-bold text-indigo-600">{sellersCount}</p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase text-slate-400">Commandes</p>
                <p className="font-display text-lg font-bold text-emerald-600">{ordersCount}</p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Right 3D Light-Mode Studio Showcase */}
        <div className="lg:col-span-5">
          <Tilt3DCard maxTilt={7} glowColor="rgba(79, 70, 229, 0.16)">
            <div className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-card">
              {!heroImgError ? (
                <img
                  src="/assets/3d/hero-light-3d.jpg"
                  alt="Collection 3D AETHERIA"
                  onError={() => setHeroImgError(true)}
                  className="aspect-[16/10] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
              ) : (
                <div className="flex aspect-[16/10] w-full items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-sky-50">
                  <Layers className="h-14 w-14 text-indigo-400" />
                </div>
              )}
              <div className="absolute inset-x-3 bottom-3 flex items-center justify-between rounded-xl border border-slate-200/90 bg-white/90 px-3.5 py-2 shadow-sm backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  <span className="text-xs font-semibold text-slate-700">
                    Stocks synchronisés en temps réel
                  </span>
                </div>
                <span className="font-mono text-[10px] font-bold text-indigo-600">LIVE</span>
              </div>
            </div>
          </Tilt3DCard>
        </div>
      </div>
    </section>
  );
};
