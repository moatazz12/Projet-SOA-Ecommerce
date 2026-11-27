import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Database,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  Server,
  Shield,
  Terminal,
  Workflow,
  XCircle,
} from 'lucide-react';
import { ProtocolBadge } from './ui/ProtocolBadge';
import { ProductArtwork3D } from './ui/ProductArtwork3D';
import { soaApi } from '../lib/api';
import type {
  ApiCallResult,
  AuthSession,
  Order,
  Product,
  ResilienceStatus,
  SagaErrorResponse,
} from '../types/soa';

type ScenarioMode = 'NOMINAL' | 'COMPENSATION' | 'RESILIENCE';
type PipelineVisualState = 'idle' | 'running' | 'confirmed' | 'compensated' | 'degraded' | 'error';

interface SagaCheckoutViewProps {
  products: Product[];
  preselectedProductId: string | null;
  session: AuthSession | null;
  apiBaseUrl: string;
  resilienceStatus: ResilienceStatus | null;
  onOpenAuthModal: () => void;
  onOrderExecuted: () => Promise<void>;
  onNotify: (tone: 'success' | 'error' | 'warning' | 'info', title: string, desc?: string) => void;
}

export const SagaCheckoutView: React.FC<SagaCheckoutViewProps> = ({
  products,
  preselectedProductId,
  session,
  apiBaseUrl,
  resilienceStatus,
  onOpenAuthModal,
  onOrderExecuted,
  onNotify,
}) => {
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [customerId, setCustomerId] = useState<string>('client-moataz');
  const [scenario, setScenario] = useState<ScenarioMode>('NOMINAL');
  const [faultMethod, setFaultMethod] = useState<'CARD_EXPIRED' | 'INSUFFICIENT_FUNDS'>('CARD_EXPIRED');

  const [executing, setExecuting] = useState(false);
  const [pipelineState, setPipelineState] = useState<PipelineVisualState>('idle');
  const [lastResult, setLastResult] = useState<ApiCallResult<Order> | null>(null);
  const [stockBefore, setStockBefore] = useState<number | null>(null);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedProductId) {
      setSelectedProductId(preselectedProductId);
    } else if (!selectedProductId && products.length > 0) {
      setSelectedProductId(String(products[0].id));
    }
  }, [preselectedProductId, products, selectedProductId]);

  useEffect(() => {
    if (session?.username) {
      setCustomerId(`client-${session.username}`);
    }
  }, [session?.username]);

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === selectedProductId) ?? products[0] ?? null,
    [products, selectedProductId]
  );

  const computedTotal = useMemo(() => {
    if (!selectedProduct || typeof selectedProduct.price !== 'number') return 0;
    return Number((selectedProduct.price * quantity).toFixed(2));
  }, [selectedProduct, quantity]);

  const effectivePaymentMethod =
    scenario === 'COMPENSATION' ? faultMethod : 'CARD';

  const handleExecuteSaga = async () => {
    if (!session) {
      onNotify(
        'warning',
        'Jeton JWT requis',
        'POST /api/v1/orders est protégé par la Gateway. Connectez-vous d’abord.'
      );
      onOpenAuthModal();
      return;
    }
    if (!selectedProduct) {
      onNotify('warning', 'Aucun produit sélectionné', 'Ajoutez ou sélectionnez un produit du catalogue.');
      return;
    }

    setStockBefore(typeof selectedProduct.stock === 'number' ? selectedProduct.stock : null);
    setExecuting(true);
    setPipelineState('running');
    setLastResult(null);

    const res = await soaApi.createOrder(
      {
        customerId: customerId.trim() || 'client-demo',
        productId: String(selectedProduct.id),
        quantity,
        totalAmount: computedTotal,
        paymentMethod: effectivePaymentMethod,
      },
      apiBaseUrl,
      session.token
    );

    setLastResult(res);
    setExecuting(false);

    if (res.status === 201 && res.data?.status === 'CONFIRMED') {
      setPipelineState('confirmed');
      onNotify(
        'success',
        `Commande #${res.data.id} CONFIRMED`,
        `Stock gRPC réservé, paiement SOAP validé et notification RabbitMQ publiée (${res.elapsedMs} ms).`
      );
    } else if (res.status === 202 || res.data?.status === 'PENDING_PAYMENT_RETRY') {
      setPipelineState('degraded');
      onNotify(
        'warning',
        `Mode Dégradé Resilience4j · PENDING_PAYMENT_RETRY`,
        `Commande #${res.data?.id ?? '?'} mise en attente gracieusement sans erreur HTTP 500.`
      );
    } else if (res.status === 402) {
      setPipelineState('compensated');
      const err = res.errorBody as SagaErrorResponse | null;
      onNotify(
        'error',
        `HTTP 402 · Compensation SAGA exécutée`,
        err?.stockCompensated
          ? 'SOAP Fault capturé : gRPC ReleaseStock a automatiquement restitué le stock !'
          : String(err?.message ?? 'Paiement refusé')
      );
    } else {
      setPipelineState('error');
      const err = res.errorBody as SagaErrorResponse | null;
      onNotify(
        'error',
        `Échec HTTP ${res.status}`,
        String(err?.message ?? 'Impossible d’exécuter la commande.')
      );
    }

    await onOrderExecuted();
  };

  const copyCommand = async (cmd: string) => {
    await navigator.clipboard.writeText(cmd);
    setCopiedCmd(cmd);
    window.setTimeout(() => setCopiedCmd(null), 1600);
  };

  const sagaError = (lastResult?.errorBody as SagaErrorResponse | null) ?? null;
  const stockAfter = typeof selectedProduct?.stock === 'number' ? selectedProduct.stock : null;
  const cbState = resilienceStatus?.circuitBreaker.state ?? 'CLOSED';

  // Compute per-node status for the 6-node animated SAGA pipeline
  const nodes = [
    {
      id: 'gateway',
      title: 'API Gateway',
      sub: 'JWT Filter',
      protocol: 'JWT' as const,
      icon: Shield,
      status:
        pipelineState === 'idle'
          ? 'idle'
          : lastResult?.status === 401
          ? 'failed'
          : 'ok',
    },
    {
      id: 'order',
      title: 'Order Service',
      sub: 'Orchestrateur SAGA',
      protocol: 'REST' as const,
      icon: Workflow,
      status:
        pipelineState === 'idle'
          ? 'idle'
          : pipelineState === 'running'
          ? 'active'
          : pipelineState === 'degraded'
          ? 'degraded'
          : pipelineState === 'compensated'
          ? 'compensated'
          : pipelineState === 'confirmed'
          ? 'ok'
          : 'failed',
    },
    {
      id: 'product',
      title: 'Product Service',
      sub: pipelineState === 'compensated' ? 'gRPC ReleaseStock ↩' : 'gRPC ReserveStock',
      protocol: 'gRPC' as const,
      icon: Database,
      status:
        pipelineState === 'idle'
          ? 'idle'
          : pipelineState === 'running'
          ? 'active'
          : pipelineState === 'compensated'
          ? 'compensated'
          : lastResult?.status === 409
          ? 'failed'
          : 'ok',
    },
    {
      id: 'payment',
      title: 'Payment Service',
      sub:
        pipelineState === 'degraded'
          ? 'Fallback Resilience4j'
          : pipelineState === 'compensated'
          ? `SOAP Fault (${sagaError?.paymentFaultCode ?? '402'})`
          : 'SOAP + Resilience4j',
      protocol: 'SOAP' as const,
      icon: CreditCard,
      status:
        pipelineState === 'idle'
          ? 'idle'
          : pipelineState === 'running'
          ? 'active'
          : pipelineState === 'confirmed'
          ? 'ok'
          : pipelineState === 'degraded'
          ? 'degraded'
          : pipelineState === 'compensated'
          ? 'failed'
          : 'idle',
    },
    {
      id: 'rabbit',
      title: 'RabbitMQ',
      sub: 'order.paid',
      protocol: 'RabbitMQ' as const,
      icon: Server,
      status:
        pipelineState === 'confirmed'
          ? 'ok'
          : pipelineState === 'running'
          ? 'active'
          : 'idle',
    },
    {
      id: 'notif',
      title: 'Notification',
      sub: 'MongoDB Persist',
      protocol: 'MongoDB' as const,
      icon: Bell,
      status:
        pipelineState === 'confirmed'
          ? 'ok'
          : 'idle',
    },
  ];

  const nodeStyle = (st: string) => {
    switch (st) {
      case 'ok':
        return 'border-emerald-400/50 bg-emerald-500/12 text-emerald-200 shadow-glowEmerald';
      case 'failed':
        return 'border-rose-500/60 bg-rose-500/15 text-rose-200 shadow-glowRose';
      case 'compensated':
        return 'border-amber-400/60 bg-amber-500/15 text-amber-200';
      case 'degraded':
        return 'border-amber-400/60 bg-amber-500/15 text-amber-200';
      case 'active':
        return 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200 shadow-glowCyan';
      default:
        return 'border-white/10 bg-[#0B1020] text-slate-400';
    }
  };

  return (
    <div className="space-y-6">
      {/* Animated Live SAGA Architecture Pipeline */}
      <div className="obsidian-glass rounded-3xl p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-xl font-bold text-white">
                Pipeline SAGA Distribué en Direct
              </h2>
              <ProtocolBadge protocol="gRPC" />
              <ProtocolBadge protocol="SOAP" />
              <ProtocolBadge protocol="Resilience4j" pulse={cbState !== 'CLOSED'} />
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Visualisation temps réel de l’orchestration <code className="text-indigo-300">OrderSagaService</code> : chaque nœud réagit à la réponse HTTP réelle de la Gateway.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[#070B14] px-3 py-1.5 font-mono text-[11px]">
            <span className="text-slate-400">Circuit Breaker :</span>
            <span
              className={`font-bold ${
                cbState === 'OPEN'
                  ? 'text-rose-400'
                  : cbState === 'HALF_OPEN'
                  ? 'text-amber-300'
                  : 'text-emerald-400'
              }`}
            >
              {cbState}
            </span>
          </div>
        </div>

        {/* 6 Connected Nodes */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {nodes.map((node, index) => {
            const Icon = node.icon;
            return (
              <div key={node.id} className="relative flex items-center">
                <motion.div
                  animate={
                    node.status === 'active'
                      ? { scale: [1, 1.03, 1] }
                      : { scale: 1 }
                  }
                  transition={
                    node.status === 'active'
                      ? { repeat: Infinity, duration: 1.2 }
                      : undefined
                  }
                  className={`flex h-full w-full flex-col justify-between rounded-2xl border p-3.5 transition-all duration-300 ${nodeStyle(
                    node.status
                  )}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <Icon className="h-4 w-4 shrink-0" />
                    <ProtocolBadge protocol={node.protocol} className="px-1.5 py-0 text-[9px]" />
                  </div>
                  <div className="mt-3">
                    <p className="font-display text-xs font-bold text-white">{node.title}</p>
                    <p className="mt-0.5 text-[11px] opacity-85">{node.sub}</p>
                  </div>
                </motion.div>

                {index < nodes.length - 1 && (
                  <div className="pointer-events-none hidden items-center justify-center px-1 text-slate-600 lg:flex">
                    <ArrowRight
                      className={`h-4 w-4 ${
                        pipelineState === 'confirmed'
                          ? 'text-emerald-400'
                          : pipelineState === 'compensated' && index < 3
                          ? 'text-amber-400'
                          : 'text-slate-600'
                      }`}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Compensation Rollback Callout */}
        {pipelineState === 'compensated' && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-100"
          >
            <div className="flex items-center gap-2.5">
              <RotateCcw className="h-4 w-4 shrink-0 text-amber-300" />
              <span>
                <strong>Compensation SAGA déclenchée :</strong> Payment Service a renvoyé un SOAP Fault ({sagaError?.paymentFaultCode ?? '402'}) ➔ Order Service a immédiatement appelé{' '}
                <code className="text-amber-200">gRPC ReleaseStock</code> ➔ statut final <code className="text-white">COMPENSATED</code>.
              </span>
            </div>
            {stockBefore !== null && stockAfter !== null && (
              <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-200">
                Stock intact : {stockBefore} ➔ {stockAfter}
              </span>
            )}
          </motion.div>
        )}
      </div>

      {/* Checkout Configurator + Live Response Receipt */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Scenario Selector & Order Form */}
        <div className="obsidian-glass rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-white">
              Configurateur de Scénario SAGA
            </h3>
            {!session && (
              <button
                onClick={onOpenAuthModal}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
              >
                <Lock className="h-3 w-3" />
                <span>Connexion JWT requise</span>
              </button>
            )}
          </div>

          {/* 3 Scenario Cards */}
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            {[
              {
                id: 'NOMINAL' as ScenarioMode,
                title: 'Nominal (CARD)',
                badge: 'HTTP 201 · CONFIRMED',
                desc: 'Stock décrémenté, paiement SOAP validé, RabbitMQ + MongoDB.',
                activeBorder: 'border-emerald-400/60 bg-emerald-500/12',
                badgeColor: 'text-emerald-300',
              },
              {
                id: 'COMPENSATION' as ScenarioMode,
                title: 'Compensation SAGA',
                badge: 'HTTP 402 · COMPENSATED',
                desc: 'Déclenche un SOAP Fault bancaire et prouve le rollback gRPC.',
                activeBorder: 'border-rose-400/60 bg-rose-500/12',
                badgeColor: 'text-rose-300',
              },
              {
                id: 'RESILIENCE' as ScenarioMode,
                title: 'Fallback Resilience4j',
                badge: 'HTTP 202 · DEGRADED',
                desc: 'À tester avec payment-service arrêté (Retry 3× + Circuit Breaker).',
                activeBorder: 'border-amber-400/60 bg-amber-500/12',
                badgeColor: 'text-amber-300',
              },
            ].map((sc) => {
              const active = scenario === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setScenario(sc.id)}
                  className={`rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? sc.activeBorder
                      : 'border-white/10 bg-[#070B14]/70 hover:border-white/20'
                  }`}
                >
                  <p className="font-display text-sm font-bold text-white">{sc.title}</p>
                  <p className={`mt-1 font-mono text-[10px] font-semibold ${sc.badgeColor}`}>
                    {sc.badge}
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{sc.desc}</p>
                </button>
              );
            })}
          </div>

          {/* Sub-options for Compensation */}
          {scenario === 'COMPENSATION' && (
            <div className="mb-5 rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] p-3.5">
              <p className="mb-2 text-xs font-semibold text-rose-200">
                Choisir la faute bancaire SOAP (ignorée par le Circuit Breaker ➔ Compensation SAGA) :
              </p>
              <div className="flex flex-wrap gap-2">
                {(['CARD_EXPIRED', 'INSUFFICIENT_FUNDS'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setFaultMethod(m)}
                    className={`rounded-xl border px-3 py-1.5 font-mono text-xs transition ${
                      faultMethod === m
                        ? 'border-rose-400 bg-rose-500/25 text-white'
                        : 'border-white/10 bg-[#070B14] text-slate-400 hover:text-white'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Jury guide for Resilience4j */}
          {scenario === 'RESILIENCE' && (
            <div className="mb-5 rounded-2xl border border-amber-400/30 bg-amber-500/[0.07] p-4">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-amber-200">
                <Terminal className="h-4 w-4" />
                <span>Guide Démo Jury — Coupure Payment Service</span>
              </div>
              <p className="mb-3 text-[11px] leading-relaxed text-slate-300">
                Arrêtez le conteneur SOAP puis lancez 1 à 4 commandes ci-dessous pour observer le Retry exponentiel (500ms, 1s, 2s), le statut <code className="text-amber-200">PENDING_PAYMENT_RETRY</code> (HTTP 202), puis l’ouverture automatique du Circuit Breaker (<code className="text-rose-300">OPEN</code>).
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  { label: '1. Simuler panne SOAP', cmd: 'docker stop payment-service' },
                  { label: '2. Rétablir SOAP', cmd: 'docker start payment-service' },
                ].map((item) => (
                  <div
                    key={item.cmd}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#070B14] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400">{item.label}</p>
                      <code className="block truncate font-mono text-[11px] text-amber-200">
                        {item.cmd}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyCommand(item.cmd)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                    >
                      {copiedCmd === item.cmd ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Product, Quantity, Customer Form */}
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-12">
              <div className="sm:col-span-8">
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Produit réel (PostgreSQL Product Service)
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#070B14] px-3.5 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
                >
                  {products.map((p) => (
                    <option key={String(p.id)} value={String(p.id)} className="bg-[#0D1322]">
                      #{p.id} — {p.name ?? 'Produit'} ({typeof p.price === 'number' ? `${p.price.toFixed(2)} €` : '—'} · Stock: {p.stock ?? '?'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Quantité</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-xl border border-white/10 bg-[#070B14] px-3.5 py-2.5 font-mono text-sm text-white focus:border-indigo-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Customer ID</label>
                <input
                  type="text"
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#070B14] px-3.5 py-2.5 font-mono text-sm text-white focus:border-indigo-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Payment Method envoyé au SOAP
                </label>
                <div className="flex h-[42px] items-center justify-between rounded-xl border border-white/10 bg-[#070B14]/70 px-3.5 font-mono text-xs">
                  <span className="text-cyan-300">{effectivePaymentMethod}</span>
                  <span className="text-slate-500">Total: {computedTotal.toFixed(2)} €</span>
                </div>
              </div>
            </div>

            {/* Selected Product Mini Preview */}
            {selectedProduct && (
              <div className="flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-[#070B14]/70 p-3">
                <div className="w-28 shrink-0">
                  <ProductArtwork3D
                    category={selectedProduct.category}
                    name={selectedProduct.name}
                    compact
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-bold text-white">
                    {selectedProduct.name}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                    Vendeur: {selectedProduct.sellerId} · Stock temps réel:{' '}
                    <span className="font-bold text-emerald-300">{selectedProduct.stock}</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[10px] uppercase text-slate-500">Montant SAGA</p>
                  <p className="font-display text-xl font-bold text-cyan-300">
                    {computedTotal.toFixed(2)} €
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleExecuteSaga()}
              disabled={executing || products.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-cyan-500 py-3.5 text-sm font-bold text-white shadow-glowIndigo transition hover:brightness-110 disabled:opacity-50"
            >
              {executing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              <span>
                {executing
                  ? 'Orchestration SAGA en cours (gRPC ➔ SOAP ➔ RabbitMQ)...'
                  : `Exécuter POST /api/v1/orders (${effectivePaymentMethod})`}
              </span>
            </button>
          </div>
        </div>

        {/* Right: Live Execution Receipt & Stock Delta Proof */}
        <div className="obsidian-glass flex flex-col justify-between rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                Reçu & Preuve SAGA Live
              </h3>
              {lastResult && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                    lastResult.status === 201
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                      : lastResult.status === 202
                      ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                      : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                  }`}
                >
                  HTTP {lastResult.status} · {lastResult.elapsedMs}ms
                </span>
              )}
            </div>

            {lastResult ? (
              <div className="space-y-4">
                {/* Outcome Banner */}
                <div
                  className={`rounded-2xl border p-4 ${
                    pipelineState === 'confirmed'
                      ? 'border-emerald-400/35 bg-emerald-500/10'
                      : pipelineState === 'degraded'
                      ? 'border-amber-400/35 bg-amber-500/10'
                      : 'border-rose-500/35 bg-rose-500/10'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {pipelineState === 'confirmed' ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                    ) : pipelineState === 'degraded' ? (
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-bold text-white">
                        {pipelineState === 'confirmed'
                          ? `Commande #${lastResult.data?.id} Confirmée`
                          : pipelineState === 'degraded'
                          ? `Mode Dégradé — PENDING_PAYMENT_RETRY`
                          : pipelineState === 'compensated'
                          ? `Paiement Refusé — Stock Compensé (402)`
                          : `Erreur HTTP ${lastResult.status}`}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-200">
                        {pipelineState === 'confirmed'
                          ? 'gRPC ReserveStock OK · SOAP Payment COMPLETED · Notification RabbitMQ publiée dans MongoDB.'
                          : pipelineState === 'degraded'
                          ? 'Fallback Resilience4j activé sans HTTP 500 : le stock reste réservé en attendant la reprise du service de paiement.'
                          : sagaError?.compensationDetails || sagaError?.message || 'Requête rejetée par le backend.'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Stock Before/After Proof */}
                {stockBefore !== null && stockAfter !== null && (
                  <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/[0.07] bg-[#070B14] p-3 text-center">
                    <div>
                      <p className="font-mono text-[10px] text-slate-500">Stock Avant</p>
                      <p className="font-display text-lg font-bold text-slate-200">{stockBefore}</p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] text-slate-500">Delta</p>
                      <p
                        className={`font-mono text-lg font-bold ${
                          stockAfter - stockBefore === 0 ? 'text-amber-300' : 'text-cyan-300'
                        }`}
                      >
                        {stockAfter - stockBefore >= 0
                          ? `+${stockAfter - stockBefore}`
                          : stockAfter - stockBefore}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] text-slate-500">Stock Après</p>
                      <p className="font-display text-lg font-bold text-emerald-300">{stockAfter}</p>
                    </div>
                  </div>
                )}

                {/* Raw JSON Response */}
                <div className="rounded-2xl border border-white/[0.07] bg-[#070B14] p-3.5">
                  <div className="mb-2 flex items-center justify-between border-b border-white/[0.06] pb-1.5 font-mono text-[10px] text-slate-400">
                    <span>POST /api/v1/orders</span>
                    <span>{lastResult.bytes} B</span>
                  </div>
                  <pre className="max-h-60 overflow-auto font-mono text-[11px] leading-relaxed text-slate-200">
                    {JSON.stringify(lastResult.data ?? lastResult.errorBody, null, 2)}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#070B14]/60 py-16 text-center">
                <Workflow className="mb-3 h-9 w-9 text-slate-600" />
                <p className="text-sm font-medium text-slate-300">Prêt pour l’orchestration</p>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  Choisissez un scénario à gauche et exécutez une commande réelle pour inspecter le payload HTTP et le delta de stock gRPC.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
