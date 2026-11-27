import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { KeyRound, Loader2, Lock, ShieldCheck, User, X } from 'lucide-react';
import { soaApi } from '../lib/api';
import type { AuthSession } from '../types/soa';

interface AuthModalProps {
  open: boolean;
  apiBaseUrl: string;
  onClose: () => void;
  onAuthenticated: (session: AuthSession) => void;
}

export const DEMO_ACCOUNTS = [
  {
    username: 'admin',
    password: 'admin123',
    role: 'ROLE_ADMIN',
    label: 'Administrateur',
    desc: 'Accès complet CRUD Produits, Commandes SAGA, Notifications & Observabilité',
    accent: 'from-indigo-500/20 to-indigo-500/5 border-indigo-400/30 text-indigo-200',
  },
  {
    username: 'client',
    password: 'client123',
    role: 'ROLE_CLIENT',
    label: 'Client Acheteur',
    desc: 'Parcours achat e-commerce, tunnel SAGA, suivi des commandes & alertes',
    accent: 'from-emerald-500/20 to-emerald-500/5 border-emerald-400/30 text-emerald-200',
  },
  {
    username: 'seller',
    password: 'seller123',
    role: 'ROLE_SELLER',
    label: 'Vendeur Tiers',
    desc: 'Gestion multi-vendeurs du catalogue produits et suivi des stocks gRPC',
    accent: 'from-cyan-500/20 to-cyan-500/5 border-cyan-400/30 text-cyan-200',
  },
];

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  apiBaseUrl,
  onClose,
  onAuthenticated,
}) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const submitLogin = async (u: string, p: string) => {
    setLoading(true);
    setErrorMsg(null);
    const res = await soaApi.login(u, p, apiBaseUrl);
    setLoading(false);

    if (res.ok && res.data?.token) {
      onAuthenticated({
        ...res.data,
        issuedAt: Date.now(),
      });
      onClose();
      return;
    }

    const msg =
      (res.errorBody && typeof res.errorBody.message === 'string' && res.errorBody.message) ||
      `Échec authentification (HTTP ${res.status})`;
    setErrorMsg(msg);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitLogin(username, password);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="obsidian-glass relative z-10 grid w-full max-w-2xl overflow-hidden rounded-3xl md:grid-cols-12"
          >
            {/* Left panel: 1-click demo accounts */}
            <div className="border-b border-white/[0.08] bg-[#080D1A]/90 p-6 md:col-span-5 md:border-b-0 md:border-r">
              <div className="mb-4 flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-400/30 bg-indigo-500/15">
                  <ShieldCheck className="h-5 w-5 text-indigo-300" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-white">Comptes Démo</h3>
                  <p className="font-mono text-[10px] text-slate-400">POST /api/v1/auth/login</p>
                </div>
              </div>
              <p className="mb-4 text-xs leading-relaxed text-slate-400">
                Cliquez sur un profil réel déclaré dans <code className="text-indigo-300">AuthController</code> pour obtenir instantanément un jeton JWT HMAC-SHA256.
              </p>
              <div className="space-y-2.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setUsername(acc.username);
                      setPassword(acc.password);
                      void submitLogin(acc.username, acc.password);
                    }}
                    className={`w-full rounded-xl border bg-gradient-to-br p-3 text-left transition hover:scale-[1.01] hover:brightness-110 ${acc.accent}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{acc.label}</span>
                      <span className="font-mono text-[10px] opacity-90">{acc.role}</span>
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-slate-300">
                      {acc.username} / {acc.password}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Right panel: Login Form */}
            <div className="p-6 md:col-span-7">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">Authentification JWT</h2>
                  <p className="text-xs text-slate-400">Spring Cloud Gateway · Bearer Token</p>
                </div>
                <button
                  onClick={onClose}
                  className="rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Nom d’utilisateur
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                      className="w-full rounded-xl border border-white/10 bg-[#070B14] py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
                      placeholder="admin"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Mot de passe
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full rounded-xl border border-white/10 bg-[#070B14] py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
                      placeholder="••••••••"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 py-2.5 text-sm font-semibold text-white shadow-glowIndigo transition hover:brightness-110 disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  <span>{loading ? 'Signature HMAC-SHA256...' : 'Obtenir le Token JWT'}</span>
                </button>
              </form>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
