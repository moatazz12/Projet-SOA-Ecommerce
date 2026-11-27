import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  Box,
  KeyRound,
  LogIn,
  LogOut,
  Settings2,
  ShieldCheck,
  Workflow,
  X,
} from 'lucide-react';
import type { ActiveTab, AuthSession } from '../types/soa';
import { decodeJwt, formatRemainingTime } from '../lib/jwt';

interface NavbarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  session: AuthSession | null;
  gatewayOnline: boolean | null;
  apiBaseUrl: string;
  onApiBaseUrlChange: (url: string) => void;
  onOpenAuthModal: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'catalog', label: 'Catalogue 3D', icon: Box },
  { id: 'saga', label: 'SAGA & Checkout', icon: Workflow },
  { id: 'observability', label: 'Observabilité', icon: Activity },
  { id: 'security', label: 'Sécurité JWT', icon: ShieldCheck },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onTabChange,
  session,
  gatewayOnline,
  apiBaseUrl,
  onApiBaseUrlChange,
  onOpenAuthModal,
  onLogout,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftBaseUrl, setDraftBaseUrl] = useState(apiBaseUrl);
  const [countdown, setCountdown] = useState<string>('');

  useEffect(() => {
    setDraftBaseUrl(apiBaseUrl);
  }, [apiBaseUrl]);

  useEffect(() => {
    if (!session) {
      setCountdown('');
      return;
    }
    const decoded = decodeJwt(session.token);
    const update = () => {
      const rem = formatRemainingTime(decoded?.payload.exp);
      setCountdown(rem.label);
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [session]);

  const roleShort = session?.role?.replace('ROLE_', '') ?? '';

  const roleBadgeClass =
    roleShort === 'ADMIN'
      ? 'border-indigo-400/35 bg-indigo-500/20 text-indigo-200'
      : roleShort === 'SELLER'
      ? 'border-cyan-400/35 bg-cyan-500/20 text-cyan-200'
      : 'border-emerald-400/35 bg-emerald-500/20 text-emerald-200';

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#070B14]/80 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <button
          onClick={() => onTabChange('catalog')}
          className="group flex items-center gap-3 text-left"
        >
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-400/30 bg-gradient-to-br from-indigo-500/25 via-[#0D1322] to-cyan-500/25 shadow-glowIndigo">
            <svg className="h-5 w-5 text-indigo-300 transition-transform duration-500 group-hover:rotate-90" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L20.5 7V17L12 22L3.5 17V7L12 2Z" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="12" cy="12" r="3" fill="#22D3EE" />
            </svg>
          </div>
          <div className="hidden sm:block">
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-bold tracking-tight text-white">
                AETHERIA
              </span>
              <span className="rounded-md border border-cyan-400/25 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-cyan-300">
                SOA v4
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Multi-Vendor Microservices Cockpit</p>
          </div>
        </button>

        {/* Center Navigation Pills */}
        <nav className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-[#0D1322]/90 p-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`relative flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-[13px] ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="activeNavPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full border border-indigo-400/35 bg-gradient-to-r from-indigo-600/80 to-cyan-600/70 shadow-glowIndigo"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10 hidden md:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls: Gateway Status + API Target + Auth Session */}
        <div className="flex items-center gap-2">
          {/* Gateway status + target popover */}
          <div className="relative">
            <button
              onClick={() => setSettingsOpen((prev) => !prev)}
              className="flex items-center gap-2 rounded-full border border-white/10 bg-[#0D1322] px-3 py-1.5 text-xs text-slate-300 transition hover:border-white/20 hover:text-white"
              title="Configurer la cible API Gateway"
            >
              <span className="relative flex h-2 w-2">
                {gatewayOnline && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                )}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    gatewayOnline === true
                      ? 'bg-emerald-400'
                      : gatewayOnline === false
                      ? 'bg-rose-400'
                      : 'bg-amber-400'
                  }`}
                />
              </span>
              <span className="hidden font-mono text-[11px] lg:inline">
                {apiBaseUrl ? apiBaseUrl.replace(/^https?:\/\//, '') : 'Proxy Nginx'}
              </span>
              <Settings2 className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {settingsOpen && (
              <div className="obsidian-glass absolute right-0 mt-2.5 w-80 rounded-2xl p-4 shadow-2xl">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-display text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Cible API Gateway
                  </span>
                  <button
                    onClick={() => setSettingsOpen(false)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mb-3 text-xs leading-relaxed text-slate-400">
                  Laissez vide pour utiliser le reverse proxy Nginx intégré (<code className="text-cyan-300">/api/*</code>), ou renseignez une URL directe avec CORS.
                </p>
                <input
                  type="text"
                  value={draftBaseUrl}
                  onChange={(e) => setDraftBaseUrl(e.target.value)}
                  placeholder="Vide = Proxy Nginx (ou http://localhost:8080)"
                  className="mb-2.5 w-full rounded-xl border border-white/10 bg-[#070B14] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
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
                      className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[10px] text-slate-300 hover:border-indigo-400/40 hover:text-white"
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
                  className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 py-2 text-xs font-semibold text-white transition hover:brightness-110"
                >
                  Appliquer la cible
                </button>
              </div>
            )}
          </div>

          {/* Auth Session Pill */}
          {session ? (
            <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0D1322] py-1 pl-3 pr-1.5">
              <button
                onClick={() => onTabChange('security')}
                className="flex items-center gap-2 text-left"
                title="Inspecter le JWT actif"
              >
                <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-xs font-semibold text-white">{session.username}</span>
                <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${roleBadgeClass}`}>
                  {roleShort}
                </span>
                {countdown && (
                  <span className="hidden font-mono text-[10px] text-slate-400 xl:inline">
                    {countdown}
                  </span>
                )}
              </button>
              <button
                onClick={onLogout}
                className="ml-1 rounded-full p-1.5 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-300"
                title="Déconnexion"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuthModal}
              className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 to-cyan-600 px-4 py-1.5 text-xs font-semibold text-white shadow-glowIndigo transition hover:brightness-110"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Connexion JWT</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
