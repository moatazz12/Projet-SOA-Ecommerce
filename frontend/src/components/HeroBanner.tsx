import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Plus, ShoppingBag, Sparkles, Store, Workflow } from 'lucide-react';
import { Tilt3DCard } from './ui/Tilt3DCard';
import { HeroShowcase3D } from './ui/HeroShowcase3D';
import { ProtocolBadge } from './ui/ProtocolBadge';
import { AnimatedNumber } from './ui/AnimatedNumber';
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
  const badgeText =
    role === 'CLIENT'
      ? 'MOSAIK Sélection · Boutiques officielles & livraison suivie'
      : role === 'SELLER'
      ? 'Vitrine Marketplace · Vos articles en ligne en direct'
      : 'Administration Catalogue · Protocoles REST & GraphQL';

  return (
    <section className="surface-card relative mb-6 overflow-hidden rounded-3xl p-5 sm:mb-8 sm:p-8 lg:p-10">
      <div className="grid-backdrop-light pointer-events-none absolute inset-0 opacity-70" />
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-12 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl" />

      <div className="relative z-10 grid items-center gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="min-w-0 lg:col-span-7">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mb-3 inline-flex max-w-full items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/90 px-3 py-1 text-xs font-semibold text-indigo-700 sm:mb-4 sm:px-3.5 sm:text-sm"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
            <span className="truncate">{badgeText}</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.05 }}
            className="font-display text-2xl font-bold leading-[1.12] tracking-tight text-slate-900 sm:text-4xl xl:text-[46px]"
          >
            {role === 'ADMIN' ? (
              <>
                Vitrine <span className="text-gradient-brand">Multi-Vendeurs</span> & Pilotage Catalogue
              </>
            ) : (
              <>
                Sélection <span className="text-gradient-brand">Design & Tech</span> des Meilleures Boutiques
              </>
            )}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1 }}
            className="mt-3.5 max-w-2xl text-base leading-relaxed text-slate-600"
          >
            {role === 'ADMIN'
              ? 'Supervisez les articles multi-vendeurs, comparez les requêtes REST et GraphQL en direct et testez les commandes distribuées.'
              : 'Explorez des produits soigneusement sélectionnés auprès de nos vendeurs partenaires, ajoutez vos coups de cœur au panier et suivez vos achats à chaque étape.'}
          </motion.p>

          {role === 'ADMIN' && (
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <ProtocolBadge protocol="REST" />
              <ProtocolBadge protocol="GraphQL" />
              <ProtocolBadge protocol="Redis" />
              <ProtocolBadge protocol="gRPC" />
              <ProtocolBadge protocol="SOAP" />
              <ProtocolBadge protocol="JWT" />
            </div>
          )}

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
                  className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-5 py-2.5 text-[15px] font-semibold text-white shadow-brand transition hover:brightness-105"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>Voir mon Panier</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </button>
                <button
                  onClick={() => onNavigate('orders')}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[15px] font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700"
                >
                  <Store className="h-4 w-4 text-emerald-600" />
                  <span>Mes Commandes</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={onCreateProduct}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-5 py-2.5 text-[15px] font-semibold text-white shadow-brand transition hover:brightness-105"
                >
                  <Plus className="h-4 w-4" />
                  <span>Publier un Produit</span>
                </button>
                {role === 'ADMIN' && (
                  <button
                    onClick={() => onNavigate('saga')}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[15px] font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700"
                  >
                    <Workflow className="h-4 w-4 text-indigo-600" />
                    <span>Tunnel SAGA</span>
                  </button>
                )}
              </>
            )}

            <div className="ml-auto hidden items-center gap-6 border-l border-slate-200 pl-6 lg:flex">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Articles
                </p>
                <p className="font-display text-2xl font-bold text-slate-900">
                  <AnimatedNumber value={productsCount} />
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Boutiques
                </p>
                <p className="font-display text-2xl font-bold text-indigo-600">
                  <AnimatedNumber value={sellersCount} />
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Commandes
                </p>
                <p className="font-display text-2xl font-bold text-emerald-600">
                  <AnimatedNumber value={ordersCount} />
                </p>
              </div>
            </div>
          </motion.div>

          {/* Compact Mobile KPI Strip */}
          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-200/80 pt-4 lg:hidden">
            <div className="rounded-xl bg-slate-50/90 px-3 py-2 text-center">
              <p className="font-display text-lg font-bold text-slate-900">
                <AnimatedNumber value={productsCount} />
              </p>
              <p className="text-[11px] font-semibold text-slate-500">Articles</p>
            </div>
            <div className="rounded-xl bg-indigo-50/70 px-3 py-2 text-center">
              <p className="font-display text-lg font-bold text-indigo-600">
                <AnimatedNumber value={sellersCount} />
              </p>
              <p className="text-[11px] font-semibold text-indigo-700/80">Boutiques</p>
            </div>
            <div className="rounded-xl bg-emerald-50/70 px-3 py-2 text-center">
              <p className="font-display text-lg font-bold text-emerald-600">
                <AnimatedNumber value={ordersCount} />
              </p>
              <p className="text-[11px] font-semibold text-emerald-700/80">Commandes</p>
            </div>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-5">
          <Tilt3DCard maxTilt={6} glowColor="rgba(79, 70, 229, 0.16)">
            <HeroShowcase3D compact label="Coups de cœur · MOSAIK" />
          </Tilt3DCard>
        </div>
      </div>
    </section>
  );
};
