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
  Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }>
> = {
  CLIENT: [
    { id: 'store', label: 'Boutique', icon: Store },
    { id: 'orders', label: 'Mes Commandes', icon: PackageCheck },
    { id: 'notifications', label: 'Notifications', icon: Bell },
  ],
  SELLER: [
    { id: 'seller-studio', label: 'Espace Vendeur', icon: ShoppingBag },
    { id: 'store', label: 'Vitrine Boutique', icon: Store },
    { id: 'orders', label: 'Commandes & Suivi', icon: PackageCheck },
  ],
  ADMIN: [
    { id: 'observability', label: 'Supervision', icon: Activity },
    { id: 'store', label: 'Catalogue', icon: Store },
    { id: 'saga', label: 'Tunnel SAGA', icon: Workflow },
    { id: 'security', label: 'Sécurité JWT', icon: ShieldCheck },
  ],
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

  useEffect(() => {
    setDraftBaseUrl(apiBaseUrl);
  }, [apiBaseUrl]);

  useEffect(() => {
    const decoded = decodeJwt(session.token);
    const update = () => {
      const rem = formatRemainingTime(decoded?.payload.exp);
      setCountdown(rem.label);
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [session]);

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
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <button
          onClick={() => onTabChange(navItems[0].id)}
          className="group flex items-center gap-3 text-left"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-brand">
            <svg
              className="h-5 w-5 transition-transform duration-500 group-hover:rotate-90"
              viewBox="0 0 24 24"
              fill="none"
            >
              <path d="M12 2L20.5 7V17L12 22L3.5 17V7L12 2Z" stroke="currentColor" strokeWidth="2" />
              <circle cx="12" cy="12" r="3" fill="currentColor" />
            </svg>
          </div>
          <div className="hidden sm:block">
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-bold tracking-tight text-slate-900">
                AETHERIA
              </span>
              <span className="rounded-md border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">
                Market
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              {userRole === 'ADMIN'
                ? 'Administration Plateforme'
                : userRole === 'SELLER'
                ? 'Portail Vendeur Multi-Boutiques'
                : 'Marketplace Multi-Vendeurs'}
            </p>
          </div>
        </button>

        {/* Center Navigation Pills */}
        <nav className="flex items-center gap-1 rounded-full border border-slate-200/90 bg-slate-100/80 p-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`relative flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-[13px] ${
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
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10 hidden md:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Shopping Cart Button (Client & Store shopping) */}
          {(userRole === 'CLIENT' || activeTab === 'store') && (
            <button
              onClick={onOpenCart}
              className="relative flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700"
              title="Ouvrir le panier"
            >
              <ShoppingCart className="h-4 w-4 text-indigo-600" />
              <span className="hidden sm:inline">Panier</span>
              {cartCount > 0 && (
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-indigo-600 px-1.5 font-mono text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </button>
          )}

          {/* Gateway status + target popover */}
          <div className="relative">
            <button
              onClick={() => {
                setSettingsOpen((prev) => !prev);
                setRoleMenuOpen(false);
              }}
              className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 shadow-sm transition hover:border-slate-300 hover:text-slate-900"
              title="État et cible API Gateway"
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
              <span className="hidden font-mono text-[11px] xl:inline">
                {apiBaseUrl ? apiBaseUrl.replace(/^https?:\/\//, '') : 'API Live'}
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

          {/* User Profile & Role Switcher Pill */}
          <div className="relative">
            <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-1.5 shadow-sm">
              <button
                onClick={() => {
                  setRoleMenuOpen((prev) => !prev);
                  setSettingsOpen(false);
                }}
                className="flex items-center gap-2 rounded-full pr-1.5 text-left transition hover:opacity-85"
                title="Profil & changement de rôle"
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br ${avatarGradient} text-xs font-bold uppercase text-white`}
                >
                  {session.username.slice(0, 1)}
                </span>
                <span className="hidden text-xs font-bold text-slate-900 sm:inline">
                  {session.username}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${roleBadgeClass}`}
                >
                  {userRole}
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
                  <div>
                    <p className="text-xs font-bold text-slate-900">Session : {session.username}</p>
                    <p className="font-mono text-[10px] text-slate-500">
                      JWT valide : {countdown || 'actif'}
                    </p>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${roleBadgeClass}`}>
                    {userRole}
                  </span>
                </div>

                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <ArrowLeftRight className="h-3 w-3 text-indigo-600" />
                  Basculer d’espace (1 clic) :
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
                        <span className="font-mono text-[10px] text-slate-500">
                          {isCurrent ? 'Actif' : acc.shortRole}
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
                  <span>Déconnexion complète</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
