import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { KeyRound, Loader2, Lock, ShieldCheck, User, X } from 'lucide-react';
import { soaApi } from '../lib/api';
import { DEMO_ACCOUNTS } from '../lib/roles';
import type { AuthSession } from '../types/soa';

export { DEMO_ACCOUNTS };

interface AuthModalProps {
  open: boolean;
  apiBaseUrl: string;
  onClose: () => void;
  onAuthenticated: (session: AuthSession) => void;
}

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
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="surface-card relative z-10 grid w-full max-w-2xl overflow-hidden rounded-3xl shadow-elevated md:grid-cols-12"
          >
            <div className="border-b border-slate-200 bg-slate-50/90 p-6 md:col-span-5 md:border-b-0 md:border-r">
              <div className="mb-4 flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900">Comptes Rôles</h3>
                  <p className="font-mono text-[10px] text-slate-500">POST /api/v1/auth/login</p>
                </div>
              </div>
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
                    className={`w-full rounded-xl border border-slate-200 bg-white p-3 text-left transition ${acc.ringClass}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">{acc.label}</span>
                      <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${acc.badgeClass}`}>
                        {acc.shortRole}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-slate-500">
                      {acc.username} / {acc.password}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-6 md:col-span-7">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">Changement de session</h2>
                  <p className="text-xs text-slate-500">Spring Cloud Gateway · Bearer Token</p>
                </div>
                <button
                  onClick={onClose}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Nom d’utilisateur
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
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
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 py-2.5 text-sm font-semibold text-white shadow-brand transition hover:brightness-105 disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                  <span>{loading ? 'Connexion...' : 'Obtenir le Token JWT'}</span>
                </button>
              </form>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
