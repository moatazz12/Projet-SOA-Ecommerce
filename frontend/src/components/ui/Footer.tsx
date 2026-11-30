import React from 'react';
import {
  Activity,
  Bell,
  GitBranch,
  PlusCircle,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { AnimatedNumber } from './AnimatedNumber';
import type { ActiveTab, UserRole } from '../../types/soa';

export interface FooterProps {
  role: UserRole;
  activeTab: ActiveTab;
  productsCount: number;
  sellersCount: number;
  onNavigate: (tab: ActiveTab) => void;
  onCreateProduct?: () => void;
}

interface QuickLinkItem {
  id: string;
  label: string;
  tab?: ActiveTab;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  isActive: boolean;
}

const ACTIVE_TAB_LABELS: Record<ActiveTab, string> = {
  store: 'Boutique & Catalogue',
  'seller-studio': 'Ma Boutique Vendeur',
  orders: 'Mes Commandes',
  notifications: 'Notifications',
  saga: 'Tunnel SAGA',
  observability: 'Supervision Plateforme',
  security: 'Sécurité & JWT',
};

const ROLE_LABELS: Record<UserRole, string> = {
  CLIENT: 'Espace Client',
  SELLER: 'Espace Vendeur',
  ADMIN: 'Espace Administrateur',
};

export const Footer: React.FC<FooterProps> = ({
  role,
  activeTab,
  productsCount,
  sellersCount,
  onNavigate,
  onCreateProduct,
}) => {
  const quickLinks: QuickLinkItem[] =
    role === 'ADMIN'
      ? [
          {
            id: 'observability',
            label: 'Supervision',
            tab: 'observability',
            icon: Activity,
            onClick: () => onNavigate('observability'),
            isActive: activeTab === 'observability',
          },
          {
            id: 'store',
            label: 'Catalogue',
            tab: 'store',
            icon: ShoppingBag,
            onClick: () => onNavigate('store'),
            isActive: activeTab === 'store',
          },
          {
            id: 'saga',
            label: 'Tunnel SAGA',
            tab: 'saga',
            icon: GitBranch,
            onClick: () => onNavigate('saga'),
            isActive: activeTab === 'saga',
          },
          {
            id: 'security',
            label: 'Sécurité',
            tab: 'security',
            icon: ShieldCheck,
            onClick: () => onNavigate('security'),
            isActive: activeTab === 'security',
          },
        ]
      : role === 'SELLER'
      ? [
          {
            id: 'seller-studio',
            label: 'Ma Boutique',
            tab: 'seller-studio',
            icon: Store,
            onClick: () => onNavigate('seller-studio'),
            isActive: activeTab === 'seller-studio',
          },
          {
            id: 'store',
            label: 'Catalogue',
            tab: 'store',
            icon: ShoppingBag,
            onClick: () => onNavigate('store'),
            isActive: activeTab === 'store',
          },
          {
            id: 'new-product',
            label: 'Nouveau Produit',
            icon: PlusCircle,
            onClick: () => {
              if (onCreateProduct) {
                onCreateProduct();
              } else {
                onNavigate('seller-studio');
              }
            },
            isActive: false,
          },
        ]
      : [
          {
            id: 'store',
            label: 'Boutique',
            tab: 'store',
            icon: ShoppingBag,
            onClick: () => onNavigate('store'),
            isActive: activeTab === 'store',
          },
          {
            id: 'orders',
            label: 'Mes Commandes',
            tab: 'orders',
            icon: Truck,
            onClick: () => onNavigate('orders'),
            isActive: activeTab === 'orders',
          },
          {
            id: 'notifications',
            label: 'Notifications',
            tab: 'notifications',
            icon: Bell,
            onClick: () => onNavigate('notifications'),
            isActive: activeTab === 'notifications',
          },
        ];

  const adminStackBadges = [
    'Spring Boot 3.3',
    'REST',
    'GraphQL',
    'gRPC',
    'SOAP',
    'RabbitMQ',
    'JWT',
  ];

  const trustBadges = [
    { label: 'Paiement sécurisé', icon: ShieldCheck, tone: 'text-emerald-600' },
    { label: 'Boutiques certifiées', icon: Store, tone: 'text-indigo-600' },
    { label: 'Livraison suivie', icon: Truck, tone: 'text-sky-600' },
  ];

  return (
    <footer className="relative mt-auto border-t border-slate-200/90 bg-white/95 pb-20 backdrop-blur-md md:pb-0">
      {/* Subtle top indigo-to-sky hairline gradient */}
      <div className="pointer-events-none h-[2px] w-full bg-gradient-to-r from-indigo-500/80 via-sky-400/80 to-indigo-500/80" />

      <div className="w-full px-4 py-6 sm:px-6 lg:px-10 xl:px-14">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: BrandLogo + live status pill */}
          <div className="flex flex-wrap items-center gap-3.5">
            <BrandLogo subtitle="Marketplace Multi-Vendeurs" />
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-slate-50/90 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]" />
              <span>
                <AnimatedNumber value={productsCount} className="font-bold text-slate-900" /> articles
                <span className="mx-1.5 text-slate-400">·</span>
                <AnimatedNumber value={sellersCount} className="font-bold text-slate-900" /> boutiques
              </span>
            </div>
          </div>

          {/* Center: Role-tailored Quick Links */}
          <nav
            aria-label="Navigation rapide pied de page"
            className="flex flex-wrap items-center gap-2"
          >
            {quickLinks.map((link) => {
              const Icon = link.icon;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={link.onClick}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                    link.isActive
                      ? 'border-indigo-200 bg-gradient-to-r from-indigo-50 to-sky-50 text-indigo-700 shadow-sm'
                      : 'border-slate-200/80 bg-white text-slate-600 hover:border-indigo-200 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${link.isActive ? 'text-indigo-600' : 'text-slate-400'}`}
                  />
                  <span>{link.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Role-aware Trust or Tech Stack Badges */}
          <div className="flex flex-wrap items-center gap-2">
            {role === 'ADMIN'
              ? adminStackBadges.map((tech) => (
                  <span
                    key={tech}
                    className="rounded-lg border border-indigo-200/70 bg-indigo-50/70 px-2.5 py-1 font-mono text-xs font-semibold text-indigo-700"
                  >
                    {tech}
                  </span>
                ))
              : trustBadges.map((badge) => {
                  const Icon = badge.icon;
                  return (
                    <span
                      key={badge.label}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-50/80 px-3 py-1 text-xs font-semibold text-slate-700"
                    >
                      <Icon className={`h-3.5 w-3.5 ${badge.tone}`} />
                      <span>{badge.label}</span>
                    </span>
                  );
                })}
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4 text-sm text-slate-500">
          <span className="font-medium text-slate-700">
            © 2026 MOSAIK Market — Conçu par Moataz, Yassine, Mahdi, Ons R., Slim, Ons Y. & Melek
          </span>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 sm:text-sm">
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {ROLE_LABELS[role]}
            </span>
            <span className="text-slate-400">•</span>
            <span className="text-indigo-700">{ACTIVE_TAB_LABELS[activeTab]}</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
