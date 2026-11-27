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
import { formatVendorName } from '../lib/roles';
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
  session: AuthSession;
  apiBaseUrl: string;
  resilienceStatus: ResilienceStatus | null;
  onOrderExecuted: () => Promise<void>;
  onNotify: (tone: 'success' | 'error' | 'warning' | 'info', title: string, desc?: string) => void;
}

export const SagaCheckoutView: React.FC<SagaCheckoutViewProps> = ({
  products,
  preselectedProductId,
  session,
  apiBaseUrl,
  resilienceStatus,
  onOrderExecuted,
  onNotify,
}) => {
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [customerId, setCustomerId] = useState<string>(`client-${session.username}`);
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
    setCustomerId(`client-${session.username}`);
  }, [session.username]);

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === selectedProductId) ?? products[0] ?? null,
    [products, selectedProductId]
  );

  const computedTotal = useMemo(() => {
    if (!selectedProduct || typeof selectedProduct.price !== 'number') return 0;
    return Number((selectedProduct.price * quantity).toFixed(2));
  }, [selectedProduct, quantity]);

  const effectivePaymentMethod = scenario === 'COMPENSATION' ? faultMethod : 'CARD';

  const handleExecuteSaga = async () => {
    if (!selectedProduct) {
      onNotify('warning', 'Aucun produit sélectionné', 'Ajoutez d’abord un produit au catalogue.');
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
        `Commande #${res.data?.id ?? '?'} mise en attente sans erreur HTTP 500.`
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

  const nodes = [
    {
      id: 'gateway',
      title: 'API Gateway',
      sub: 'JWT Filter',
      protocol: 'JWT' as const,
      icon: Shield,
      status: pipelineState === 'idle' ? 'idle' : lastResult?.status === 401 ? 'failed' : 'ok',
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
        pipelineState === 'confirmed' ? 'ok' : pipelineState === 'running' ? 'active' : 'idle',
    },
    {
      id: 'notif',
      title: 'Notification',
      sub: 'MongoDB Persist',
      protocol: 'MongoDB' as const,
      icon: Bell,
      status: pipelineState === 'confirmed' ? 'ok' : 'idle',
    },
  ];

  const nodeStyle = (st: string) => {
    switch (st) {
      case 'ok':
        return 'border-emerald-300 bg-emerald-50/90 text-emerald-900 shadow-emeraldSoft';
      case 'failed':
        return 'border-rose-300 bg-rose-50/90 text-rose-900 shadow-roseSoft';
      case 'compensated':
      case 'degraded':
        return 'border-amber-300 bg-amber-50/90 text-amber-900';
      case 'active':
        return 'border-indigo-400 bg-indigo-50 text-indigo-900 shadow-brand';
      default:
        return 'border-slate-200 bg-slate-50/80 text-slate-600';
    }
  };

  return (
    <div className="space-y-6">
      {/* Animated Live SAGA Pipeline */}
      <div className="surface-card rounded-3xl p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl font-bold text-slate-900">
                Pipeline SAGA Distribué en Direct
              </h2>
              <ProtocolBadge protocol="gRPC" />
              <ProtocolBadge protocol="SOAP" />
              <ProtocolBadge protocol="Resilience4j" pulse={cbState !== 'CLOSED'} />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Orchestration <code className="text-indigo-600">OrderSagaService</code> : chaque nœud réagit en direct à la réponse HTTP de la Gateway.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 font-mono text-[11px]">
            <span className="text-slate-500">Circuit Breaker :</span>
            <span
              className={`font-bold ${
                cbState === 'OPEN'
                  ? 'text-rose-600'
                  : cbState === 'HALF_OPEN'
                  ? 'text-amber-600'
                  : 'text-emerald-600'
              }`}
            >
              {cbState}
            </span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {nodes.map((node, index) => {
            const Icon = node.icon;
            return (
              <div key={node.id} className="relative flex items-center">
                <motion.div
                  animate={node.status === 'active' ? { scale: [1, 1.03, 1] } : { scale: 1 }}
                  transition={
                    node.status === 'active' ? { repeat: Infinity, duration: 1.2 } : undefined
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
                    <p className="font-display text-xs font-bold text-slate-900">{node.title}</p>
                    <p className="mt-0.5 text-[11px] opacity-85">{node.sub}</p>
                  </div>
                </motion.div>

                {index < nodes.length - 1 && (
                  <div className="pointer-events-none hidden items-center justify-center px-1 lg:flex">
                    <ArrowRight
                      className={`h-4 w-4 ${
                        pipelineState === 'confirmed'
                          ? 'text-emerald-500'
                          : pipelineState === 'compensated' && index < 3
                          ? 'text-amber-500'
                          : 'text-slate-300'
                      }`}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {pipelineState === 'compensated' && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
          >
            <div className="flex items-center gap-2.5">
              <RotateCcw className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>Compensation SAGA déclenchée :</strong> Payment Service a renvoyé un SOAP Fault ({sagaError?.paymentFaultCode ?? '402'}) ➔ Order Service a immédiatement appelé{' '}
                <code className="font-semibold text-amber-800">gRPC ReleaseStock</code> ➔ statut final{' '}
                <code className="font-bold">COMPENSATED</code>.
              </span>
            </div>
            {stockBefore !== null && stockAfter !== null && (
              <span className="rounded-full border border-emerald-300 bg-white px-3 py-1 font-mono text-[11px] font-bold text-emerald-700">
                Stock intact : {stockBefore} ➔ {stockAfter}
              </span>
            )}
          </motion.div>
        )}
      </div>

      {/* Checkout Configurator + Live Receipt */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="surface-card rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-slate-900">
              Configurateur de Scénario SAGA
            </h3>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-[10px] font-semibold text-emerald-700">
              Session : {session.username}
            </span>
          </div>

          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            {[
              {
                id: 'NOMINAL' as ScenarioMode,
                title: 'Nominal (CARD)',
                badge: 'HTTP 201 · CONFIRMED',
                desc: 'Stock décrémenté, paiement SOAP validé, RabbitMQ + MongoDB.',
                activeBorder: 'border-emerald-400 bg-emerald-50/70',
                badgeColor: 'text-emerald-700',
              },
              {
                id: 'COMPENSATION' as ScenarioMode,
                title: 'Compensation SAGA',
                badge: 'HTTP 402 · COMPENSATED',
                desc: 'Déclenche un SOAP Fault bancaire et prouve le rollback gRPC.',
                activeBorder: 'border-rose-400 bg-rose-50/70',
                badgeColor: 'text-rose-700',
              },
              {
                id: 'RESILIENCE' as ScenarioMode,
                title: 'Fallback Resilience4j',
                badge: 'HTTP 202 · DEGRADED',
                desc: 'À tester avec payment-service arrêté (Retry 3× + Circuit Breaker).',
                activeBorder: 'border-amber-400 bg-amber-50/70',
                badgeColor: 'text-amber-700',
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
                      : 'border-slate-200 bg-slate-50/70 hover:border-indigo-300'
                  }`}
                >
                  <p className="font-display text-sm font-bold text-slate-900">{sc.title}</p>
                  <p className={`mt-1 font-mono text-[10px] font-bold ${sc.badgeColor}`}>
                    {sc.badge}
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-600">{sc.desc}</p>
                </button>
              );
            })}
          </div>

          {scenario === 'COMPENSATION' && (
            <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5">
              <p className="mb-2 text-xs font-semibold text-rose-800">
                Choisir la faute bancaire SOAP (ignorée par le Circuit Breaker ➔ Compensation SAGA) :
              </p>
              <div className="flex flex-wrap gap-2">
                {(['CARD_EXPIRED', 'INSUFFICIENT_FUNDS'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setFaultMethod(m)}
                    className={`rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold transition ${
                      faultMethod === m
                        ? 'border-rose-500 bg-rose-600 text-white'
                        : 'border-rose-200 bg-white text-rose-700 hover:bg-rose-100'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )}

          {scenario === 'RESILIENCE' && (
            <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold text-amber-800">
                <Terminal className="h-4 w-4" />
                <span>Guide Démo — Coupure Payment Service</span>
              </div>
              <p className="mb-3 text-[11px] leading-relaxed text-amber-900">
                Arrêtez le conteneur SOAP puis lancez 1 à 4 commandes pour observer le Retry exponentiel, le statut <code className="font-bold">PENDING_PAYMENT_RETRY</code> (HTTP 202), puis l’ouverture automatique du Circuit Breaker.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  { label: '1. Simuler panne SOAP', cmd: 'docker stop payment-service' },
                  { label: '2. Rétablir SOAP', cmd: 'docker start payment-service' },
                ].map((item) => (
                  <div
                    key={item.cmd}
                    className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-500">{item.label}</p>
                      <code className="block truncate font-mono text-[11px] font-semibold text-amber-800">
                        {item.cmd}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyCommand(item.cmd)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      {copiedCmd === item.cmd ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-12">
              <div className="sm:col-span-8">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Produit réel (PostgreSQL Product Service)
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                >
                  {products.map((p) => (
                    <option key={String(p.id)} value={String(p.id)}>
                      #{p.id} — {p.name ?? 'Produit'} ({typeof p.price === 'number' ? `${p.price.toFixed(2)} €` : '—'} · Stock: {p.stock ?? '?'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Quantité</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Customer ID
                </label>
                <input
                  type="text"
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Payment Method SOAP
                </label>
                <div className="flex h-[42px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono text-xs">
                  <span className="font-semibold text-indigo-700">{effectivePaymentMethod}</span>
                  <span className="text-slate-500">Total : {computedTotal.toFixed(2)} €</span>
                </div>
              </div>
            </div>

            {selectedProduct && (
              <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="w-28 shrink-0">
                  <ProductArtwork3D
                    category={selectedProduct.category}
                    name={selectedProduct.name}
                    compact
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-bold text-slate-900">
                    {selectedProduct.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatVendorName(selectedProduct.sellerId)} · Stock temps réel :{' '}
                    <span className="font-mono font-bold text-emerald-700">
                      {selectedProduct.stock}
                    </span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[10px] uppercase text-slate-400">Montant SAGA</p>
                  <p className="font-display text-xl font-bold text-indigo-700">
                    {computedTotal.toFixed(2)} €
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleExecuteSaga()}
              disabled={executing || products.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-sky-600 py-3.5 text-sm font-bold text-white shadow-brand transition hover:brightness-105 disabled:opacity-50"
            >
              {executing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              <span>
                {executing
                  ? 'Orchestration SAGA en cours (gRPC ➔ SOAP ➔ RabbitMQ)...'
                  : `Exécuter POST /api/v1/orders (${effectivePaymentMethod})`}
              </span>
            </button>
          </div>
        </div>

        <div className="surface-card flex flex-col justify-between rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Reçu & Preuve SAGA Live
              </h3>
              {lastResult && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                    lastResult.status === 201
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : lastResult.status === 202
                      ? 'border-amber-200 bg-amber-50 text-amber-700'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  HTTP {lastResult.status} · {lastResult.elapsedMs}ms
                </span>
              )}
            </div>

            {lastResult ? (
              <div className="space-y-4">
                <div
                  className={`rounded-2xl border p-4 ${
                    pipelineState === 'confirmed'
                      ? 'border-emerald-200 bg-emerald-50/80'
                      : pipelineState === 'degraded'
                      ? 'border-amber-200 bg-amber-50/80'
                      : 'border-rose-200 bg-rose-50/80'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {pipelineState === 'confirmed' ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                    ) : pipelineState === 'degraded' ? (
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                    ) : (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-bold text-slate-900">
                        {pipelineState === 'confirmed'
                          ? `Commande #${lastResult.data?.id} Confirmée`
                          : pipelineState === 'degraded'
                          ? 'Mode Dégradé — PENDING_PAYMENT_RETRY'
                          : pipelineState === 'compensated'
                          ? 'Paiement Refusé — Stock Compensé (402)'
                          : `Erreur HTTP ${lastResult.status}`}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-700">
                        {pipelineState === 'confirmed'
                          ? 'gRPC ReserveStock OK · SOAP Payment COMPLETED · Notification RabbitMQ publiée dans MongoDB.'
                          : pipelineState === 'degraded'
                          ? 'Fallback Resilience4j activé sans HTTP 500 : le stock reste réservé en attendant la reprise du service de paiement.'
                          : sagaError?.compensationDetails || sagaError?.message || 'Requête rejetée par le backend.'}
                      </p>
                    </div>
                  </div>
                </div>

                {stockBefore !== null && stockAfter !== null && (
                  <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
                    <div>
                      <p className="font-mono text-[10px] text-slate-500">Stock Avant</p>
                      <p className="font-display text-lg font-bold text-slate-800">{stockBefore}</p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] text-slate-500">Delta</p>
                      <p
                        className={`font-mono text-lg font-bold ${
                          stockAfter - stockBefore === 0 ? 'text-amber-600' : 'text-indigo-600'
                        }`}
                      >
                        {stockAfter - stockBefore >= 0
                          ? `+${stockAfter - stockBefore}`
                          : stockAfter - stockBefore}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] text-slate-500">Stock Après</p>
                      <p className="font-display text-lg font-bold text-emerald-600">{stockAfter}</p>
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-1.5 font-mono text-[10px] text-slate-500">
                    <span>POST /api/v1/orders</span>
                    <span>{lastResult.bytes} B</span>
                  </div>
                  <pre className="max-h-60 overflow-auto font-mono text-[11px] leading-relaxed text-slate-800">
                    {JSON.stringify(lastResult.data ?? lastResult.errorBody, null, 2)}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 py-16 text-center">
                <Workflow className="mb-3 h-9 w-9 text-slate-300" />
                <p className="text-sm font-semibold text-slate-700">Prêt pour l’orchestration</p>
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
