import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowLeftRight,
  Bell,
  ChevronDown,
  LogOut,
  PackageCheck,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Store,
  Workflow,
  X,
} from 'lucide-react';
import { BrandLogo } from './ui/BrandLogo';
import type { ActiveTab, AuthSession, UserRole } from '../types/soa';
import { decodeJwt, formatRemainingTime } from '../lib/jwt';
import { DEMO_ACCOUNTS, extractUserRole } from '../lib/roles';

interface NavbarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  session: AuthSession;
  cartCount: number;
  gatewayOnline: boolean | null;
  apiBaseUrl: string;
  onApiBaseUrlChange: (url: string) => void;
  onOpenCart: () => void;
  onSwitchAccount: (username: string, password: string) => Promise<void>;
  onLogout: () => void;
}

const ROLE_NAV_ITEMS: Record<
  UserRole,
  Array<{ id: ActiveTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }>
> = {
  CLIENT: [
    { id: 'store', label: 'Boutique', shortLabel: 'Boutique', icon: Store },
    { id: 'orders', label: 'Mes Commandes', shortLabel: 'Commandes', icon: PackageCheck },
    { id: 'notifications', label: 'Notifications', shortLabel: 'Alertes', icon: Bell },
  ],
  SELLER: [
    { id: 'seller-studio', label: 'Ma Boutique', shortLabel: 'Boutique', icon: ShoppingBag },
    { id: 'store', label: 'Catalogue Global', shortLabel: 'Catalogue', icon: Store },
    { id: 'orders', label: 'Ventes & Suivi', shortLabel: 'Ventes', icon: PackageCheck },
  ],
  ADMIN: [
    { id: 'observability', label: 'Supervision', shortLabel: 'Monitor', icon: Activity },
    { id: 'store', label: 'Catalogue', shortLabel: 'Catalogue', icon: Store },
    { id: 'saga', label: 'Tunnel SAGA', shortLabel: 'SAGA', icon: Workflow },
    { id: 'security', label: 'Sécurité JWT', shortLabel: 'Sécurité', icon: ShieldCheck },
  ],
};

const ROLE_FRIENDLY_LABELS: Record<UserRole, string> = {
  CLIENT: 'Client',
  SELLER: 'Vendeur',
  ADMIN: 'Admin',
};

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onTabChange,
  session,
  cartCount,
  gatewayOnline,
  apiBaseUrl,
  onApiBaseUrlChange,
  onOpenCart,
  onSwitchAccount,
  onLogout,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [draftBaseUrl, setDraftBaseUrl] = useState(apiBaseUrl);
  const [countdown, setCountdown] = useState<string>('');

  const userRole = extractUserRole(session.role);
  const navItems = ROLE_NAV_ITEMS[userRole];
  const displayName = session.fullName || session.username;

  useEffect(() => {
    setDraftBaseUrl(apiBaseUrl);
  }, [apiBaseUrl]);

  useEffect(() => {
    if (userRole !== 'ADMIN') return;
    const decoded = decodeJwt(session.token);
    const update = () => {
      const rem = formatRemainingTime(decoded?.payload.exp);
      setCountdown(rem.label);
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [session, userRole]);

  const roleBadgeClass =
    userRole === 'ADMIN'
      ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
      : userRole === 'SELLER'
      ? 'border-sky-200 bg-sky-50 text-sky-700'
      : 'border-emerald-200 bg-emerald-50 text-emerald-700';

  const avatarGradient =
    userRole === 'ADMIN'
      ? 'from-indigo-600 to-violet-600'
      : userRole === 'SELLER'
      ? 'from-sky-600 to-cyan-600'
      : 'from-emerald-600 to-teal-600';

  return (
    <>
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/90 backdrop-blur-xl">
      <div className="flex w-full items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3 lg:px-10 xl:px-12">
        {/* Brand */}
        <button onClick={() => onTabChange(navItems[0].id)}>
          <BrandLogo
            subtitle={
              userRole === 'ADMIN'
                ? 'Administration Plateforme'
                : userRole === 'SELLER'
                ? 'Portail Vendeur'
                : 'Marketplace Multi-Vendeurs'
            }
          />
        </button>

        {/* Center Navigation Pills (Desktop/Tablet >= md) */}
        <nav className="hidden items-center gap-1 rounded-full border border-slate-200/90 bg-slate-100/80 p-1 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`relative flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                  active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="activeNavPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-indigo-600 to-sky-600 shadow-brand"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10 hidden md:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5">
          {/* Shopping Cart Button */}
          {(userRole === 'CLIENT' || activeTab === 'store') && (
            <button
              onClick={onOpenCart}
              className="relative flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700"
              title="Ouvrir mon panier"
            >
              <ShoppingCart className="h-4 w-4 text-indigo-600" />
              <span className="hidden sm:inline">Panier</span>
              {cartCount > 0 && (
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-indigo-600 px-1.5 font-mono text-xs font-bold text-white">
                  {cartCount}
                </span>
              )}
            </button>
          )}

          {/* Gateway Target Settings (ADMIN ONLY) */}
          {userRole === 'ADMIN' && (
            <div className="relative">
              <button
                onClick={() => {
                  setSettingsOpen((prev) => !prev);
                  setRoleMenuOpen(false);
                }}
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs text-slate-600 shadow-sm transition hover:border-slate-300 hover:text-slate-900"
                title="Configurer l'API Gateway"
              >
                <span className="relative flex h-2 w-2">
                  {gatewayOnline && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      gatewayOnline === true
                        ? 'bg-emerald-500'
                        : gatewayOnline === false
                        ? 'bg-rose-500'
                        : 'bg-amber-400'
                    }`}
                  />
                </span>
                <span className="hidden font-mono text-xs xl:inline">
                  {apiBaseUrl ? apiBaseUrl.replace(/^https?:\/\//, '') : 'Gateway'}
                </span>
                <Settings2 className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {settingsOpen && (
                <div className="surface-card absolute right-0 mt-2.5 w-80 rounded-2xl p-4 shadow-elevated">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="font-display text-xs font-bold uppercase tracking-wider text-slate-700">
                      Cible API Gateway
                    </span>
                    <button
                      onClick={() => setSettingsOpen(false)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mb-3 text-xs leading-relaxed text-slate-500">
                    Laissez vide pour le reverse proxy Nginx (<code className="text-indigo-600">/api/*</code>), ou indiquez une URL directe avec CORS.
                  </p>
                  <input
                    type="text"
                    value={draftBaseUrl}
                    onChange={(e) => setDraftBaseUrl(e.target.value)}
                    placeholder="Vide = Proxy Nginx"
                    className="mb-2.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {[
                      { label: 'Proxy (Relatif)', value: '' },
                      { label: ':8080 Direct', value: 'http://localhost:8080' },
                      { label: ':8088 Direct', value: 'http://localhost:8088' },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        onClick={() => setDraftBaseUrl(preset.value)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10px] text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => {
                      onApiBaseUrlChange(draftBaseUrl.trim().replace(/\/+$/, ''));
                      setSettingsOpen(false);
                    }}
                    className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 py-2 text-xs font-semibold text-white transition hover:brightness-105"
                  >
                    Appliquer la cible
                  </button>
                </div>
              )}
            </div>
          )}

          {/* User Profile Pill */}
          <div className="relative">
            <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-1.5 shadow-sm">
              <button
                onClick={() => {
                  setRoleMenuOpen((prev) => !prev);
                  setSettingsOpen(false);
                }}
                className="flex items-center gap-2 rounded-full pr-1.5 text-left transition hover:opacity-85"
                title="Profil du compte"
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br ${avatarGradient} text-xs font-bold uppercase text-white`}
                >
                  {displayName.slice(0, 1)}
                </span>
                <span className="hidden max-w-[140px] truncate text-sm font-bold text-slate-900 sm:inline">
                  {displayName}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${roleBadgeClass}`}
                >
                  {ROLE_FRIENDLY_LABELS[userRole]}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              <button
                onClick={onLogout}
                className="rounded-full p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                title="Se déconnecter"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>

            {roleMenuOpen && (
              <div className="surface-card absolute right-0 mt-2.5 w-72 rounded-2xl p-3.5 shadow-elevated">
                <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">{displayName}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      @{session.username}
                      {userRole === 'ADMIN' && countdown ? ` · ${countdown}` : ''}
                    </p>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${roleBadgeClass}`}>
                    {ROLE_FRIENDLY_LABELS[userRole]}
                  </span>
                </div>

                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <ArrowLeftRight className="h-3 w-3 text-indigo-600" />
                  Changer de profil :
                </p>
                <div className="space-y-1.5">
                  {DEMO_ACCOUNTS.map((acc) => {
                    const isCurrent = session.username === acc.username;
                    return (
                      <button
                        key={acc.username}
                        disabled={isCurrent}
                        onClick={() => {
                          setRoleMenuOpen(false);
                          void onSwitchAccount(acc.username, acc.password);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                          isCurrent
                            ? 'border-indigo-200 bg-indigo-50/70 font-semibold text-indigo-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-slate-50'
                        }`}
                      >
                        <span>
                          {acc.label} <span className="text-slate-400">➔ {acc.spaceLabel}</span>
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500">
                          {isCurrent ? 'Actif' : ROLE_FRIENDLY_LABELS[acc.shortRole]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => {
                    setRoleMenuOpen(false);
                    onLogout();
                  }}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Se déconnecter</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>

    {/* Native-like Fixed Bottom Navigation Bar on Mobile (< md) */}
    <nav
      aria-label="Navigation mobile"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 px-2 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-8px_rgba(15,23,42,0.1)] backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto flex max-w-md items-center justify-around gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-semibold transition ${
                active
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'text-indigo-600' : 'text-slate-500'}`} />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}

        {(userRole === 'CLIENT' || activeTab === 'store') && (
          <button
            type="button"
            onClick={onOpenCart}
            className="relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-semibold text-slate-600 transition hover:text-indigo-700"
          >
            <div className="relative">
              <ShoppingCart className="h-5 w-5 text-indigo-600" />
              {cartCount > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-600 px-1 font-mono text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </div>
            <span>Panier</span>
          </button>
        )}
      </div>
    </nav>
    </>
  );
};
