import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Clock,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';
import { DEMO_ACCOUNTS } from './AuthModal';
import { ProtocolBadge } from './ui/ProtocolBadge';
import { decodeJwt, formatRemainingTime } from '../lib/jwt';
import { soaApi } from '../lib/api';
import type { ApiCallResult, AuthSession } from '../types/soa';

interface SecurityLabViewProps {
  session: AuthSession | null;
  apiBaseUrl: string;
  onAuthenticated: (session: AuthSession) => void;
  onLogout: () => void;
  onNotify: (tone: 'success' | 'error' | 'warning' | 'info', title: string, desc?: string) => void;
}

export const SecurityLabView: React.FC<SecurityLabViewProps> = ({
  session,
  apiBaseUrl,
  onAuthenticated,
  onLogout,
  onNotify,
}) => {
  const [loggingInUser, setLoggingInUser] = useState<string | null>(null);
  const [testing401, setTesting401] = useState(false);
  const [result401, setResult401] = useState<ApiCallResult<unknown> | null>(null);
  const [copied, setCopied] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const decoded = session ? decodeJwt(session.token) : null;
  void tick;
  const remaining = formatRemainingTime(decoded?.payload.exp);

  const handleQuickLogin = async (username: string, password: string) => {
    setLoggingInUser(username);
    const res = await soaApi.login(username, password, apiBaseUrl);
    setLoggingInUser(null);
    if (res.ok && res.data?.token) {
      onAuthenticated({ ...res.data, issuedAt: Date.now() });
      onNotify(
        'success',
        `Connecté en tant que ${res.data.username}`,
        `JWT signé (${res.data.role}) reçu en ${res.elapsedMs} ms.`
      );
    } else {
      onNotify(
        'error',
        'Échec de connexion',
        String(res.errorBody?.message ?? `HTTP ${res.status}`)
      );
    }
  };

  const handleTest401 = async () => {
    setTesting401(true);
    const res = await soaApi.testUnauthorized401(apiBaseUrl);
    setTesting401(false);
    setResult401(res);
    if (res.status === 401) {
      onNotify(
        'success',
        'HTTP 401 Unauthorized confirmé par la Gateway',
        'JwtAuthenticationFilter a bloqué GET /api/v1/orders sans Bearer token.'
      );
    } else if (res.status === 0) {
      onNotify('error', 'API Gateway injoignable', 'Vérifiez que les conteneurs Docker tournent.');
    } else {
      onNotify('warning', `Statut reçu : HTTP ${res.status}`, 'Vérifiez si JWT_ENABLED=true sur la Gateway.');
    }
  };

  const copyToken = async () => {
    if (!session) return;
    await navigator.clipboard.writeText(session.token);
    setCopied(true);
    onNotify('info', 'Jeton JWT copié', 'Prêt à être collé dans Authorization: Bearer <token>.');
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Header strip */}
      <div className="obsidian-glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-xl font-bold text-white">
              Laboratoire Sécurité & JWT Gateway
            </h2>
            <ProtocolBadge protocol="JWT" pulse />
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Validation HMAC-SHA256 sur <code className="text-indigo-300">Spring Cloud Gateway</code> avec propagation des en-têtes <code className="text-cyan-300">X-Auth-User</code> et <code className="text-cyan-300">X-Auth-Role</code>.
          </p>
        </div>

        <button
          onClick={handleTest401}
          disabled={testing401}
          className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-200 shadow-glowRose transition hover:bg-rose-500/25 disabled:opacity-60"
        >
          {testing401 ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldAlert className="h-4 w-4" />}
          <span>Tester 401 Unauthorized (Sans Token)</span>
        </button>
      </div>

      {/* 1-Click Demo Profiles */}
      <div className="grid gap-4 md:grid-cols-3">
        {DEMO_ACCOUNTS.map((acc) => {
          const isActive = session?.username === acc.username;
          const isBusy = loggingInUser === acc.username;
          return (
            <motion.div
              key={acc.username}
              whileHover={{ y: -3 }}
              className={`obsidian-glass relative flex flex-col justify-between rounded-2xl p-5 ${
                isActive ? 'ring-1 ring-emerald-400/50' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-bold text-white">{acc.label}</span>
                  <span className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-200">
                    {acc.role}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{acc.desc}</p>
                <div className="mt-3 rounded-xl border border-white/[0.06] bg-[#070B14] px-3 py-2 font-mono text-[11px] text-slate-300">
                  user: <span className="text-cyan-300">{acc.username}</span> · pass:{' '}
                  <span className="text-indigo-300">{acc.password}</span>
                </div>
              </div>

              <button
                onClick={() => void handleQuickLogin(acc.username, acc.password)}
                disabled={isBusy}
                className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition ${
                  isActive
                    ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                    : 'bg-white/10 text-white hover:bg-indigo-600'
                }`}
              >
                {isBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isActive ? (
                  <ShieldCheck className="h-3.5 w-3.5" />
                ) : (
                  <Zap className="h-3.5 w-3.5" />
                )}
                <span>{isActive ? 'Session Active' : `Connexion 1-Clic (${acc.username})`}</span>
              </button>
            </motion.div>
          );
        })}
      </div>

      {/* Bottom 2 columns: Active JWT Inspector + Live 401 Proof */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* JWT Inspector */}
        <div className="obsidian-glass rounded-2xl p-5 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-emerald-400" />
              <h3 className="font-display text-base font-bold text-white">
                Inspecteur de Claims JWT
              </h3>
            </div>
            {session && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => void copyToken()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1.5 font-mono text-[11px] text-slate-200 hover:border-indigo-400/40"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copié' : 'Copier Token'}</span>
                </button>
                <button
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200 hover:bg-rose-500/20"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Révoquer</span>
                </button>
              </div>
            )}
          </div>

          {session && decoded ? (
            <div className="space-y-4">
              {/* Expiration countdown bar */}
              <div className="rounded-xl border border-white/[0.07] bg-[#070B14] p-3.5">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-cyan-400" />
                    Validité restante du token
                  </span>
                  <span className={`font-mono font-semibold ${remaining.expired ? 'text-rose-400' : 'text-emerald-300'}`}>
                    {remaining.label}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 transition-all duration-700"
                    style={{ width: `${remaining.percentRemaining}%` }}
                  />
                </div>
              </div>

              {/* Raw Token Colorized */}
              <div className="rounded-xl border border-white/[0.07] bg-[#070B14] p-3.5">
                <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  Bearer Token (Header · Payload · Signature)
                </p>
                <p className="break-all font-mono text-[11px] leading-relaxed">
                  <span className="text-rose-300">{session.token.split('.')[0]}</span>
                  <span className="text-slate-500">.</span>
                  <span className="text-indigo-300">{session.token.split('.')[1]}</span>
                  <span className="text-slate-500">.</span>
                  <span className="text-cyan-300">{session.token.split('.')[2]}</span>
                </p>
              </div>

              {/* Decoded Header & Payload */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/[0.07] bg-[#070B14] p-3.5">
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-rose-300">
                    Decoded Header
                  </p>
                  <pre className="overflow-x-auto font-mono text-[11px] text-slate-200">
                    {JSON.stringify(decoded.header, null, 2)}
                  </pre>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-[#070B14] p-3.5">
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-indigo-300">
                    Decoded Payload Claims
                  </p>
                  <pre className="overflow-x-auto font-mono text-[11px] text-slate-200">
                    {JSON.stringify(decoded.payload, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#070B14]/60 py-12 text-center">
              <KeyRound className="mb-3 h-8 w-8 text-slate-600" />
              <p className="text-sm font-medium text-slate-300">Aucun jeton JWT actif</p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Sélectionnez l’un des 3 comptes démo ci-dessus pour inspecter les claims décodés et signer vos appels protégés.
              </p>
            </div>
          )}
        </div>

        {/* Live 401 Unauthorized Proof */}
        <div className="obsidian-glass flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-rose-400" />
                <h3 className="font-display text-base font-bold text-white">
                  Preuve Live HTTP 401
                </h3>
              </div>
              {result401 && (
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                    result401.status === 401
                      ? 'border border-rose-500/40 bg-rose-500/20 text-rose-200'
                      : 'border border-amber-500/40 bg-amber-500/20 text-amber-200'
                  }`}
                >
                  HTTP {result401.status} · {result401.elapsedMs}ms
                </span>
              )}
            </div>

            <p className="mb-4 text-xs leading-relaxed text-slate-400">
              Envoie une requête <code className="text-rose-300">GET /api/v1/orders</code> <strong>volontairement sans header Authorization</strong> afin de prouver le blocage immédiat au niveau du filtre <code className="text-indigo-300">JwtAuthenticationFilter</code>.
            </p>

            <div className="rounded-xl border border-white/[0.07] bg-[#070B14] p-3.5">
              <div className="mb-2 flex items-center justify-between border-b border-white/[0.06] pb-2 font-mono text-[10px] text-slate-400">
                <span>GET /api/v1/orders (No Auth Header)</span>
                <span>JSON Response</span>
              </div>
              {result401 ? (
                <pre className="max-h-64 overflow-auto font-mono text-[11px] leading-relaxed text-rose-200">
                  {JSON.stringify(result401.errorBody ?? result401.data, null, 2)}
                </pre>
              ) : (
                <p className="py-8 text-center font-mono text-xs text-slate-500">
                  Cliquez sur « Tester 401 Unauthorized » pour capturer la réponse brute de l’API Gateway.
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-indigo-400/20 bg-indigo-500/10 p-3 text-[11px] leading-relaxed text-indigo-200">
            <strong>Matrice des routes Gateway :</strong> <code className="text-cyan-200">GET /api/v1/products</code> & <code className="text-cyan-200">/graphql</code> sont publics en lecture ; <code className="text-rose-200">POST/PUT/DELETE /api/v1/products</code>, <code className="text-rose-200">/api/v1/orders/**</code> et <code className="text-rose-200">/api/v1/notifications/**</code> exigent un JWT valide.
          </div>
        </div>
      </div>
    </div>
  );
};
