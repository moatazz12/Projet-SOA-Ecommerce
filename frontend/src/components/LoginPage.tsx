import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
  User,
  UserPlus,
} from 'lucide-react';
import { Tilt3DCard } from './ui/Tilt3DCard';
import { BrandLogo } from './ui/BrandLogo';
import { AnimatedNumber } from './ui/AnimatedNumber';
import { soaApi } from '../lib/api';
import { DEMO_ACCOUNTS } from '../lib/roles';
import type { AuthSession } from '../types/soa';

interface LoginPageProps {
  apiBaseUrl: string;
  onAuthenticated: (session: AuthSession, isNewAccount?: boolean) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  apiBaseUrl,
  onAuthenticated,
}) => {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');

  // Login state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Registration state
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regShopName, setRegShopName] = useState('');
  const [regRole, setRegRole] = useState<'ROLE_CLIENT' | 'ROLE_SELLER'>('ROLE_CLIENT');
  const [showRegPass, setShowRegPass] = useState(false);

  const [loadingTag, setLoadingTag] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const performLogin = async (u: string, p: string, tag: string) => {
    if (!u.trim() || !p) {
      setErrorMsg('Veuillez saisir votre identifiant et votre mot de passe.');
      return;
    }
    setLoadingTag(tag);
    setErrorMsg(null);
    const res = await soaApi.login(u.trim(), p, apiBaseUrl);
    setLoadingTag(null);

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
        ? 'Service temporairement inaccessible. Vérifiez que la plateforme est démarrée.'
        : 'Identifiant ou mot de passe incorrect.');
    setErrorMsg(msg);
  };

  const performRegister = async () => {
    if (regUsername.trim().length < 3) {
      setErrorMsg("L'identifiant doit contenir au moins 3 caractères.");
      return;
    }
    if (regRole === 'ROLE_SELLER' && regShopName.trim().length < 2) {
      setErrorMsg('Veuillez indiquer le nom de votre boutique (2 caractères min.).');
      return;
    }
    if (regPassword.length < 6) {
      setErrorMsg('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }

    setLoadingTag('register');
    setErrorMsg(null);
    const res = await soaApi.register(
      {
        username: regUsername.trim(),
        fullName: regFullName.trim() || regUsername.trim(),
        email: regEmail.trim(),
        password: regPassword,
        role: regRole,
        shopName: regRole === 'ROLE_SELLER' ? regShopName.trim() : undefined,
      },
      apiBaseUrl
    );
    setLoadingTag(null);

    if (res.ok && res.data?.token) {
      onAuthenticated(
        {
          ...res.data,
          issuedAt: Date.now(),
        },
        true
      );
      return;
    }

    const msg =
      (res.errorBody && typeof res.errorBody.message === 'string' && res.errorBody.message) ||
      'Impossible de créer le compte pour le moment.';
    setErrorMsg(msg);
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#F8FAFC] text-slate-900 lg:h-screen lg:overflow-hidden">
      <div className="grid-backdrop-light pointer-events-none absolute inset-0 opacity-75" />

      {/* Full-Width Compact Top Bar */}
      <header className="relative z-20 flex w-full shrink-0 items-center justify-between px-4 py-2.5 sm:px-6 lg:px-10 xl:px-14 xl:py-3.5">
        <BrandLogo subtitle="Marketplace Multi-Vendeurs" />

        <div className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Paiements protégés
          </span>
          <span className="flex items-center gap-1.5">
            <Store className="h-4 w-4 text-indigo-600" />
            Boutiques certifiées
          </span>
          <span className="flex items-center gap-1.5">
            <Truck className="h-4 w-4 text-sky-600" />
            Livraison suivie
          </span>
        </div>
      </header>

      {/* Main Edge-to-Edge Split Layout (Full-Viewport Fit & Horizontal Alignment) */}
      <main className="relative z-10 grid w-full min-h-0 flex-1 items-stretch gap-5 px-4 py-2 sm:px-6 lg:grid-cols-12 lg:gap-7 lg:px-10 xl:px-14 xl:py-3">
        {/* Left Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex min-h-0 flex-col justify-between gap-2.5 lg:col-span-7 xl:gap-4"
        >
          <div className="space-y-2.5 xl:space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/90 px-3 py-1 text-xs font-semibold text-indigo-700 xl:text-sm">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Votre destination shopping & boutiques créateurs</span>
            </div>

            <h1 className="font-display text-[26px] font-bold leading-[1.12] tracking-tight text-slate-900 sm:text-4xl xl:text-[48px]">
              Découvrez, achetez et vendez sur
              <br />
              <span className="whitespace-nowrap text-gradient-brand">MOSAIK Market.</span>
            </h1>

            <p className="max-w-2xl pt-0.5 text-sm leading-relaxed text-slate-600 xl:text-base">
              Créez votre compte personnel ou connectez-vous pour retrouver votre espace dédié : catalogue multi-vendeurs, panier instantané, gestion de boutique et suivi de commandes sauvegardés durablement.
            </p>
          </div>

          <div className="relative min-h-[240px] flex-1 sm:min-h-[290px] lg:min-h-0">
            <Tilt3DCard className="flex h-full min-h-[240px] flex-col sm:min-h-[290px] lg:min-h-0" maxTilt={5} glowColor="rgba(79, 70, 229, 0.16)">
              <div className="group relative h-full min-h-[240px] w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-elevated sm:min-h-[290px] lg:min-h-0">
                <img
                  src="/assets/3d/hero-light-3d.jpg"
                  alt="Univers e-commerce MOSAIK Market"
                  className="animate-hero-stage-3d absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                />

                {/* Subtle rotating studio orbital rings */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="animate-spin-orbit-slow h-44 w-44 rounded-full border border-dashed border-indigo-300/35 sm:h-72 sm:w-72 xl:h-96 xl:w-96" />
                </div>

                {/* Animated Multi-Category 3D Floating Satellites (Mode, Maison, Smartphones, Accessoires) */}
                <img
                  src="/assets/3d/prod-lamp-3d.webp"
                  alt="Maison & Décoration"
                  title="Maison & Décoration"
                  className="animate-hero-satellite-a absolute left-[3%] top-[16%] z-10 h-14 w-14 object-contain drop-shadow-[0_14px_18px_rgba(15,23,42,0.16)] transition-transform duration-500 hover:scale-125 sm:h-24 sm:w-24 xl:left-[4%] xl:top-[14%] xl:h-32 xl:w-32"
                />
                <img
                  src="/assets/3d/prod-bag-leather.webp"
                  alt="Mode & Maroquinerie"
                  title="Mode & Maroquinerie"
                  className="animate-hero-satellite-c absolute bottom-[18%] left-[3.5%] z-10 h-14 w-14 object-contain drop-shadow-[0_14px_18px_rgba(15,23,42,0.16)] transition-transform duration-500 hover:scale-125 sm:bottom-[15%] sm:h-24 sm:w-24 xl:bottom-[14%] xl:left-[4.5%] xl:h-32 xl:w-32"
                />
                <img
                  src="/assets/3d/prod-sneaker-3d.webp"
                  alt="Mode & Sneakers"
                  title="Mode & Sneakers"
                  className="animate-hero-satellite-b absolute right-[3.5%] top-[10%] z-10 h-14 w-14 object-contain drop-shadow-[0_14px_18px_rgba(15,23,42,0.16)] transition-transform duration-500 hover:scale-125 sm:right-[4%] sm:top-[8%] sm:h-24 sm:w-24 xl:right-[4.5%] xl:top-[9%] xl:h-32 xl:w-32"
                />
                <img
                  src="/assets/3d/prod-phone-galaxy.webp"
                  alt="Smartphones"
                  title="Smartphones"
                  className="animate-hero-satellite-d absolute bottom-[19%] right-[13%] z-10 h-11 w-11 object-contain drop-shadow-[0_14px_18px_rgba(15,23,42,0.18)] transition-transform duration-500 hover:scale-125 sm:bottom-[15%] sm:h-20 sm:w-20 xl:bottom-[14%] xl:right-[13.5%] xl:h-24 xl:w-24"
                />
                <img
                  src="/assets/3d/prod-sunglasses-3d.webp"
                  alt="Optique & Accessoires"
                  title="Optique & Accessoires"
                  className="animate-hero-satellite-a absolute bottom-[29%] right-[2.5%] z-10 h-11 w-11 object-contain drop-shadow-[0_12px_16px_rgba(15,23,42,0.16)] transition-transform duration-500 hover:scale-125 sm:bottom-[27%] sm:h-20 sm:w-20 xl:bottom-[26%] xl:right-[3%] xl:h-24 xl:w-24"
                  style={{ animationDelay: '1.2s' }}
                />

                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-900/55 via-slate-900/15 to-transparent" />
                <div className="pointer-events-none absolute inset-0 animate-sheen-3d opacity-35" />

                <div className="absolute left-3.5 top-3.5 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/85 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700 shadow-sm backdrop-blur-md">
                  <Sparkles className="h-3 w-3" />
                  <span>Marketplace Multi-Vendeurs · MOSAIK</span>
                </div>

                <div className="absolute inset-x-2.5 bottom-2.5 z-10 flex items-center justify-between gap-2 rounded-xl border border-white/50 bg-white/85 px-3 py-1.5 shadow-sm backdrop-blur-md sm:inset-x-3 sm:bottom-3 sm:rounded-2xl sm:px-3.5 sm:py-2">
                  <span className="truncate text-[11px] font-semibold text-slate-800 sm:text-xs xl:text-[13px]">
                    Tech, Audio, Smartphones, Accessoires, Maison & Mode
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] font-semibold text-emerald-700 sm:text-xs xl:text-[13px]">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span className="hidden sm:inline">Stocks synchronisés</span>
                    <span className="sm:hidden">En direct</span>
                  </span>
                </div>
              </div>
            </Tilt3DCard>
          </div>
        </motion.div>

        {/* Right Login / Registration Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.06 }}
          className="flex min-h-0 flex-col lg:col-span-5"
        >
          <div className="surface-card flex h-full min-h-0 flex-col justify-between gap-2.5 rounded-3xl p-4 shadow-elevated sm:p-5 xl:gap-4 xl:p-6">
            <div>
              {/* Switch Se connecter / Créer un compte */}
              <div className="mb-3 grid grid-cols-2 rounded-2xl border border-slate-200 bg-slate-100/80 p-1 xl:mb-4">
                {[
                  { id: 'login' as const, label: 'Se connecter', icon: KeyRound },
                  { id: 'register' as const, label: 'Créer un compte', icon: UserPlus },
                ].map((t) => {
                  const Icon = t.icon;
                  const active = authTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setAuthTab(t.id);
                        setErrorMsg(null);
                      }}
                      className={`relative flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${
                        active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="authTabPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 shadow-brand"
                        />
                      )}
                      <Icon className="relative z-10 h-4 w-4" />
                      <span className="relative z-10">{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {authTab === 'login' ? (
                <div
                  className="space-y-3 xl:space-y-3.5"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void performLogin(username, password, 'form');
                    }
                  }}
                >
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900 xl:text-xl">
                      Ravi de vous revoir
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 xl:text-sm">
                      Entrez vos identifiants pour accéder à votre espace personnel.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 xl:text-sm">
                      Nom d’utilisateur
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        name="mosaik_account_id"
                        autoComplete="off"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Votre identifiant"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 xl:py-2.5 xl:text-[15px]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 xl:text-sm">
                      Mot de passe
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        name="mosaik_access_secret"
                        autoComplete="off"
                        spellCheck={false}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className={`w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-10 pr-10 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 xl:py-2.5 xl:text-[15px] ${
                          showPass ? '' : 'password-masked'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                        tabIndex={-1}
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 xl:text-sm">
                      {errorMsg}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={loadingTag !== null}
                    onClick={() => void performLogin(username, password, 'form')}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 py-2.5 text-sm font-semibold text-white shadow-brand transition hover:brightness-105 disabled:opacity-60 xl:py-3 xl:text-[15px]"
                  >
                    {loadingTag === 'form' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <KeyRound className="h-4 w-4" />
                    )}
                    <span>{loadingTag === 'form' ? 'Connexion...' : 'Se connecter'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div
                  className={regRole === 'ROLE_SELLER' ? 'space-y-1.5' : 'space-y-2.5'}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void performRegister();
                    }
                  }}
                >
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900 xl:text-xl">
                      Créer votre compte MOSAIK
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Profil enregistré durablement sur la plateforme.
                    </p>
                  </div>

                  {/* Role choice */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      {
                        role: 'ROLE_CLIENT' as const,
                        title: 'Client Acheteur',
                        sub: 'Acheter & suivre',
                      },
                      {
                        role: 'ROLE_SELLER' as const,
                        title: 'Vendeur Boutique',
                        sub: 'Vendre & gérer',
                      },
                    ].map((opt) => {
                      const selected = regRole === opt.role;
                      return (
                        <button
                          key={opt.role}
                          type="button"
                          onClick={() => setRegRole(opt.role)}
                          className={`rounded-xl border px-3 py-1.5 text-left transition ${
                            selected
                              ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500/25'
                              : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                          }`}
                        >
                          <p className="text-xs font-bold text-slate-900 xl:text-sm">{opt.title}</p>
                          <p className="text-[11px] text-slate-500">{opt.sub}</p>
                        </button>
                      );
                    })}
                  </div>

                  {regRole === 'ROLE_SELLER' && (
                    <div>
                      <label className="mb-0.5 block text-xs font-semibold text-slate-700">
                        Nom de votre boutique *
                      </label>
                      <div className="relative">
                        <Store className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sky-600" />
                        <input
                          type="text"
                          autoComplete="off"
                          value={regShopName}
                          onChange={(e) => setRegShopName(e.target.value)}
                          placeholder="Ex: Atelier Lumière Paris"
                          className="w-full rounded-xl border border-sky-200 bg-sky-50/40 py-1.5 pl-8 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nom complet
                      </label>
                      <input
                        type="text"
                        autoComplete="off"
                        value={regFullName}
                        onChange={(e) => setRegFullName(e.target.value)}
                        placeholder="Ex: Sarah Ben Ali"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Identifiant *
                      </label>
                      <input
                        type="text"
                        autoComplete="off"
                        value={regUsername}
                        onChange={(e) => setRegUsername(e.target.value)}
                        placeholder="sarah.b"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Adresse e-mail
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="email"
                          autoComplete="off"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="sarah@exemple.com"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Mot de passe *
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          autoComplete="off"
                          spellCheck={false}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Min. 6 car."
                          className={`w-full rounded-xl border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-8 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none ${
                            showRegPass ? '' : 'password-masked'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPass((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                          tabIndex={-1}
                        >
                          {showRegPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 xl:text-sm">
                      {errorMsg}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={loadingTag !== null}
                    onClick={() => void performRegister()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 py-2.5 text-sm font-semibold text-white shadow-brand transition hover:brightness-105 disabled:opacity-60 xl:py-3 xl:text-[15px]"
                  >
                    {loadingTag === 'register' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <UserPlus className="h-4 w-4" />
                    )}
                    <span>
                      {loadingTag === 'register' ? 'Création du compte...' : 'Créer mon compte et entrer'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Compact 3-Column Horizontal Highlight Strip (rendered smoothly when height >= 820px so laptops never clip) */}
            <div className="login-bento-strip rounded-2xl border border-slate-200/80 bg-gradient-to-br from-slate-50/90 via-white to-indigo-50/40 p-2.5 xl:p-3.5">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                {authTab === 'login' ? 'Inclus dans votre espace MOSAIK' : 'Avantages de votre compte'}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(authTab === 'login'
                  ? [
                      {
                        icon: CheckCircle2,
                        title: 'Panier sauvegardé',
                        sub: 'Historique persistant',
                        cls: 'text-emerald-600 bg-emerald-50 border-emerald-200/80',
                      },
                      {
                        icon: ShieldCheck,
                        title: 'Paiement protégé',
                        sub: 'Remboursement auto',
                        cls: 'text-indigo-600 bg-indigo-50 border-indigo-200/80',
                      },
                      {
                        icon: Truck,
                        title: 'Suivi instantané',
                        sub: 'Alertes en direct',
                        cls: 'text-sky-600 bg-sky-50 border-sky-200/80',
                      },
                    ]
                  : [
                      {
                        icon: Sparkles,
                        title: 'Accès immédiat',
                        sub: '20 articles · 5 boutiques',
                        cls: 'text-indigo-600 bg-indigo-50 border-indigo-200/80',
                      },
                      {
                        icon: Store,
                        title: 'Client ou Vendeur',
                        sub: 'Espace sur mesure',
                        cls: 'text-sky-600 bg-sky-50 border-sky-200/80',
                      },
                      {
                        icon: ShieldCheck,
                        title: 'Compte durable',
                        sub: 'Profil sécurisé',
                        cls: 'text-emerald-600 bg-emerald-50 border-emerald-200/80',
                      },
                    ]
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="rounded-xl border border-slate-200/70 bg-white/80 p-2">
                      <div
                        className={`mb-1 flex h-6 w-6 items-center justify-center rounded-lg border ${item.cls}`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <p className="truncate text-xs font-bold text-slate-900">{item.title}</p>
                      <p className="truncate text-[11px] text-slate-500">{item.sub}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Access Profiles (Horizontal compact 3-column grid for no-scroll viewport) */}
            <div className="border-t border-slate-200/90 pt-2.5 xl:pt-3.5">
              <div className="mb-1.5 flex items-center justify-between xl:mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 xl:text-xs">
                  Accès rapide par profil
                </span>
                <span className="text-[11px] font-medium text-slate-400 xl:text-xs">1 clic</span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {DEMO_ACCOUNTS.map((acc) => {
                  const busy = loadingTag === acc.username;
                  return (
                    <button
                      key={acc.username}
                      type="button"
                      disabled={loadingTag !== null}
                      onClick={() => void performLogin(acc.username, acc.password, acc.username)}
                      className={`group flex flex-col justify-between gap-1.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5 text-left text-sm transition xl:p-3 ${acc.ringClass}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`truncate rounded-full border px-2 py-0.5 text-[11px] font-bold xl:text-xs ${acc.badgeClass}`}
                        >
                          {acc.spaceLabel}
                        </span>
                        {busy ? (
                          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-indigo-600" />
                        ) : (
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                        )}
                      </div>
                      <p className="truncate font-display text-xs font-bold text-slate-900 xl:text-sm">
                        {acc.label}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>
      </main>

      {/* Bottom Trust / KPI Bar */}
      <div className="relative z-10 w-full shrink-0 border-t border-slate-200/80 bg-white/85 px-6 py-2.5 backdrop-blur-md lg:px-10 xl:px-14 xl:py-3.5">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="flex items-center gap-2.5">
            <span className="font-display text-xl font-bold text-indigo-600">
              <AnimatedNumber value={20} />
            </span>
            <span className="text-sm font-medium text-slate-600">Articles sélectionnés</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="font-display text-xl font-bold text-sky-600">
              <AnimatedNumber value={5} />
            </span>
            <span className="text-sm font-medium text-slate-600">Boutiques vérifiées</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="font-display text-xl font-bold text-emerald-600">
              <AnimatedNumber value={100} suffix=" %" />
            </span>
            <span className="text-sm font-medium text-slate-600">Paiement sécurisé</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="font-display text-xl font-bold text-slate-900">
              <AnimatedNumber value={24} suffix="/7" />
            </span>
            <span className="text-sm font-medium text-slate-600">Suivi des commandes</span>
          </div>
        </div>
      </div>
    </div>
  );
};
