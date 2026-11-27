import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  User,
} from 'lucide-react';
import { Tilt3DCard } from './ui/Tilt3DCard';
import { ProtocolBadge } from './ui/ProtocolBadge';
import { soaApi } from '../lib/api';
import { DEMO_ACCOUNTS } from '../lib/roles';
import type { ApiCallResult, AuthSession } from '../types/soa';

interface LoginPageProps {
  apiBaseUrl: string;
  gatewayOnline: boolean | null;
  onApiBaseUrlChange: (url: string) => void;
  onAuthenticated: (session: AuthSession) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  apiBaseUrl,
  gatewayOnline,
  onApiBaseUrlChange,
  onAuthenticated,
}) => {
  const [username, setUsername] = useState('client');
  const [password, setPassword] = useState('client123');
  const [loadingUser, setLoadingUser] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showGatewayConfig, setShowGatewayConfig] = useState(false);
  const [draftBaseUrl, setDraftBaseUrl] = useState(apiBaseUrl);
  const [testing401, setTesting401] = useState(false);
  const [result401, setResult401] = useState<ApiCallResult<unknown> | null>(null);

  const performLogin = async (u: string, p: string, tag?: string) => {
    setLoadingUser(tag ?? 'form');
    setErrorMsg(null);
    const res = await soaApi.login(u, p, apiBaseUrl);
    setLoadingUser(null);

    if (res.ok && res.data?.token) {
      onAuthenticated({
        ...res.data,
        issuedAt: Date.now(),
      });
      return;
    }

    const msg =
      (res.errorBody && typeof res.errorBody.message === 'string' && res.errorBody.message) ||
      (res.status === 0
        ? 'API Gateway injoignable. Vérifiez que Docker Compose est démarré.'
        : `Identifiants invalides (HTTP ${res.status})`);
    setErrorMsg(msg);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLogin(username, password, 'form');
  };

  const handleVerify401 = async () => {
    setTesting401(true);
    const res = await soaApi.testUnauthorized401(apiBaseUrl);
    setTesting401(false);
    setResult401(res);
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#F8FAFC] text-slate-900">
      <div className="grid-backdrop-light pointer-events-none absolute inset-0 opacity-75" />

      {/* Minimal Top Bar */}
      <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-brand">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L20.5 7V17L12 22L3.5 17V7L12 2Z" stroke="currentColor" strokeWidth="2" />
              <circle cx="12" cy="12" r="3" fill="currentColor" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-bold tracking-tight text-slate-900">
                AETHERIA
              </span>
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">
                Market
              </span>
            </div>
            <p className="text-[11px] text-slate-500">Plateforme E-Commerce Multi-Vendeurs</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs shadow-sm">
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
            <span className="font-medium text-slate-700">
              {gatewayOnline === true
                ? 'Passerelle API En Ligne'
                : gatewayOnline === false
                ? 'Passerelle Hors Ligne'
                : 'Vérification API...'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowGatewayConfig((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700"
            title="Configurer l'URL API Gateway"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Réseau</span>
          </button>
        </div>
      </header>

      {showGatewayConfig && (
        <div className="relative z-30 mx-auto max-w-7xl px-4 pb-2 sm:px-6 lg:px-8">
          <div className="ml-auto flex max-w-md flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-card">
            <input
              type="text"
              value={draftBaseUrl}
              onChange={(e) => setDraftBaseUrl(e.target.value)}
              placeholder="Vide = Proxy Nginx (/api/*) ou http://localhost:8080"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                onApiBaseUrlChange(draftBaseUrl.trim().replace(/\/+$/, ''));
                setShowGatewayConfig(false);
              }}
              className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Appliquer
            </button>
          </div>
        </div>
      )}

      {/* Main Split Production Auth Layout */}
      <main className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-4 pb-12 pt-4 sm:px-6 lg:grid-cols-12 lg:px-8 lg:pt-8">
        {/* Left Editorial 3D Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="space-y-6 lg:col-span-7"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/90 px-3.5 py-1.5 text-xs font-semibold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Marketplace Multi-Vendeurs · Authentification Unifiée JWT</span>
          </div>

          <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl">
            Achetez, vendez et pilotez votre <span className="text-gradient-brand">plateforme e-commerce</span> en toute sécurité.
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-slate-600">
            Connectez-vous pour accéder à votre espace personnalisé selon votre rôle : expérience shopping fluide pour les clients, studio inventaire pour les vendeurs, ou cockpit distribué complet pour l’administrateur.
          </p>

          {/* 3D Studio Hero Preview */}
          <Tilt3DCard maxTilt={5} glowColor="rgba(79, 70, 229, 0.16)">
            <div className="group relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-2.5 shadow-elevated">
              <div className="overflow-hidden rounded-2xl bg-[#F8FAFC]">
                <img
                  src="/assets/3d/hero-light-3d.jpg"
                  alt="Vitrine 3D AETHERIA Market"
                  className="aspect-[16/9] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-2 pb-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ProtocolBadge protocol="JWT" />
                  <ProtocolBadge protocol="REST" />
                  <ProtocolBadge protocol="GraphQL" />
                  <ProtocolBadge protocol="gRPC" />
                  <ProtocolBadge protocol="SOAP" />
                  <ProtocolBadge protocol="RabbitMQ" />
                </div>
                <span className="font-mono text-[11px] font-medium text-slate-500">
                  Accès protégé HMAC-SHA256
                </span>
              </div>
            </div>
          </Tilt3DCard>

          {/* 3 Production Trust Pillars */}
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                icon: Store,
                title: 'Boutiques Vérifiées',
                desc: 'Catalogue unifié multi-vendeurs avec stock temps réel.',
              },
              {
                icon: Layers,
                title: 'Transactions Garanties',
                desc: 'Paiement sécurisé et compensation automatique SAGA.',
              },
              {
                icon: ShieldCheck,
                title: 'Accès Par Rôle',
                desc: 'Redirection directe Client, Vendeur ou Administrateur.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200/90 bg-white/90 p-3.5 shadow-sm"
                >
                  <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="font-display text-sm font-bold text-slate-900">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Right Login Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="lg:col-span-5"
        >
          <div className="surface-card rounded-3xl p-6 shadow-elevated sm:p-8">
            <div className="mb-6">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Connexion à votre espace
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Authentification réelle via <code className="text-indigo-600">POST /api/v1/auth/login</code>
              </p>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Identifiant
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    placeholder="client, seller ou admin"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Mot de passe
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loadingUser !== null}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 py-3 text-sm font-semibold text-white shadow-brand transition hover:brightness-105 disabled:opacity-60"
              >
                {loadingUser === 'form' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                <span>{loadingUser === 'form' ? 'Vérification JWT...' : 'Se connecter'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Quick Role Redirection Profiles */}
            <div className="mt-7 border-t border-slate-200/90 pt-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Accès Rapide par Rôle
                </span>
                <span className="font-mono text-[10px] text-slate-400">Redirection auto</span>
              </div>

              <div className="space-y-2.5">
                {DEMO_ACCOUNTS.map((acc) => {
                  const busy = loadingUser === acc.username;
                  return (
                    <button
                      key={acc.username}
                      type="button"
                      disabled={loadingUser !== null}
                      onClick={() => {
                        setUsername(acc.username);
                        setPassword(acc.password);
                        void performLogin(acc.username, acc.password, acc.username);
                      }}
                      className={`group flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 text-left transition ${acc.ringClass}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-slate-900">
                            {acc.label}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${acc.badgeClass}`}
                          >
                            {acc.shortRole}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500">
                            ➔ {acc.spaceLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{acc.desc}</p>
                      </div>
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition group-hover:border-indigo-300 group-hover:text-indigo-600">
                        {busy ? (
                          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                        ) : (
                          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Subtle 401 verification tool */}
            <div className="mt-5 border-t border-slate-200/80 pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">
                  Preuve sécurité sans token :
                </span>
                <button
                  type="button"
                  onClick={() => void handleVerify401()}
                  disabled={testing401}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  {testing401 ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <ShieldAlert className="h-3 w-3" />
                  )}
                  <span>Tester HTTP 401</span>
                </button>
              </div>
              {result401 && (
                <div className="mt-2.5 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 font-mono text-[11px] text-rose-800">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-rose-600" />
                    GET /api/v1/orders sans JWT ➔ HTTP {result401.status}
                  </span>
                  <span>{result401.elapsedMs}ms</span>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
};
