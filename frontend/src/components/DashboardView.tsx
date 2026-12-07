import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  Bell,
  Box,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  X,
} from 'lucide-react';
import { ProtocolBadge } from './ui/ProtocolBadge';
import { AnimatedNumber } from './ui/AnimatedNumber';
import type {
  GatewayHealth,
  NotificationItem,
  Order,
  Product,
  ResilienceStatus,
} from '../types/soa';

interface DashboardViewProps {
  products: Product[];
  orders: Order[];
  notifications: NotificationItem[];
  resilienceStatus: ResilienceStatus | null;
  gatewayHealth: GatewayHealth | null;
  autoRefresh: boolean;
  refreshing: boolean;
  seedingCatalog: boolean;
  onToggleAutoRefresh: () => void;
  onManualRefresh: () => void;
  onSeedCatalog: () => Promise<void>;
}

const SOA_TOOLS = [
  {
    name: 'Swagger Product API',
    url: 'http://localhost:8081/swagger-ui.html',
    port: ':8081',
    protocol: 'REST' as const,
    desc: 'Documentation OpenAPI 3 interactive du catalogue produits',
  },
  {
    name: 'GraphiQL Studio',
    url: 'http://localhost:8080/graphiql',
    port: ':8080',
    protocol: 'GraphQL' as const,
    desc: 'IDE de requêtes GraphQL en direct avec auto-complétion du schéma',
  },
  {
    name: 'Zipkin Distributed Tracing',
    url: 'http://localhost:9411',
    port: ':9411',
    protocol: 'gRPC' as const,
    desc: 'Graphe de dépendances et traces Micrometer multi-microservices',
  },
  {
    name: 'RabbitMQ Management',
    url: 'http://localhost:15672',
    port: ':15672',
    protocol: 'RabbitMQ' as const,
    desc: 'Exchanges, queues order.paid & Dead Letter Queue (guest/guest)',
  },
  {
    name: 'Swagger Order API',
    url: 'http://localhost:8084/swagger-ui.html',
    port: ':8084',
    protocol: 'Resilience4j' as const,
    desc: 'Endpoints REST commandes SAGA et monitoring Resilience4j',
  },
  {
    name: 'Payment SOAP WSDL',
    url: 'http://localhost:8080/ws/payment.wsdl',
    port: ':8080',
    protocol: 'SOAP' as const,
    desc: 'Contrat XML/XSD officiel du service bancaire Spring-WS',
  },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  products,
  orders,
  notifications,
  resilienceStatus,
  gatewayHealth,
  autoRefresh,
  refreshing,
  seedingCatalog,
  onToggleAutoRefresh,
  onManualRefresh,
  onSeedCatalog,
}) => {
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const confirmedCount = orders.filter((o) => o.status === 'CONFIRMED').length;
  const compensatedCount = orders.filter((o) => o.status === 'COMPENSATED').length;
  const pendingRetryCount = orders.filter((o) => o.status === 'PENDING_PAYMENT_RETRY').length;

  const cb = resilienceStatus?.circuitBreaker;
  const retry = resilienceStatus?.retry;
  const cbState = cb?.state ?? 'CLOSED';

  const cbColor =
    cbState === 'OPEN'
      ? { text: 'text-rose-600', stroke: '#E11D48', bg: 'bg-rose-50 border-rose-200' }
      : cbState === 'HALF_OPEN'
      ? { text: 'text-amber-600', stroke: '#D97706', bg: 'bg-amber-50 border-amber-200' }
      : { text: 'text-emerald-600', stroke: '#059669', bg: 'bg-emerald-50 border-emerald-200' };

  const failureRate = cb && cb.failureRate >= 0 ? cb.failureRate : 0;
  const gaugeDashOffset = 220 - (Math.min(100, failureRate) / 100) * 220;

  const filteredOrders = [...orders]
    .filter((o) => statusFilter === 'ALL' || o.status === statusFilter)
    .sort((a, b) => Number(b.id) - Number(a.id));

  const orderStatusBadge = (st: string) => {
    switch (st) {
      case 'CONFIRMED':
        return 'border-emerald-200 bg-emerald-50 text-emerald-700';
      case 'COMPENSATED':
        return 'border-rose-200 bg-rose-50 text-rose-700';
      case 'PENDING_PAYMENT_RETRY':
        return 'border-amber-200 bg-amber-50 text-amber-700';
      default:
        return 'border-indigo-200 bg-indigo-50 text-indigo-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Supervision Plateforme & Observabilité Temps Réel
            </h2>
            <ProtocolBadge protocol="Resilience4j" pulse={autoRefresh} />
            <ProtocolBadge protocol="MongoDB" />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Métriques live de <code className="text-indigo-600">order-service</code>, Circuit Breaker{' '}
            <code className="text-sky-700">paymentService</code> et flux asynchrone RabbitMQ ➔ MongoDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {products.length < 20 && (
            <button
              onClick={() => void onSeedCatalog()}
              disabled={seedingCatalog}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-60"
            >
              {seedingCatalog ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>Compléter Catalogue (20 articles)</span>
            </button>
          )}

          <button
            onClick={onToggleAutoRefresh}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              autoRefresh
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${autoRefresh ? 'animate-pulse text-emerald-600' : ''}`} />
            <span>Polling 5s : {autoRefresh ? 'ON' : 'OFF'}</span>
          </button>

          <button
            onClick={onManualRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
        </div>
      </div>

      {/* 5 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          {
            label: 'Catalogue Produits',
            value: <AnimatedNumber value={products.length} />,
            sub: 'PostgreSQL + Redis',
            icon: Box,
            accent: 'text-indigo-600',
            bg: 'bg-indigo-50',
          },
          {
            label: 'Commandes Totales',
            value: <AnimatedNumber value={orders.length} />,
            sub: `${confirmedCount} confirmées`,
            icon: ShoppingCart,
            accent: 'text-sky-600',
            bg: 'bg-sky-50',
          },
          {
            label: 'Compensations SAGA',
            value: <AnimatedNumber value={compensatedCount} />,
            sub: `${pendingRetryCount} en retry dégradé`,
            icon: ShieldAlert,
            accent: 'text-rose-600',
            bg: 'bg-rose-50',
          },
          {
            label: 'Notifications Mongo',
            value: <AnimatedNumber value={notifications.length} />,
            sub: 'Flux RabbitMQ order.paid',
            icon: Bell,
            accent: 'text-emerald-600',
            bg: 'bg-emerald-50',
          },
          {
            label: 'Circuit Breaker',
            value: cbState,
            sub: `Gateway : ${gatewayHealth?.status ?? '—'}`,
            icon: Activity,
            accent: cbColor.text,
            bg: cbColor.bg.split(' ')[0],
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="surface-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-600">{kpi.label}</span>
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${kpi.bg} ${kpi.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className={`mt-2.5 font-display text-3xl font-bold ${kpi.accent}`}>{kpi.value}</p>
              <p className="mt-1 font-mono text-xs text-slate-500">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Resilience4j Monitor + Notifications Stream */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="surface-card rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Moniteur Resilience4j Live
              </h3>
              <p className="font-mono text-[10px] text-slate-400">
                GET /api/v1/orders/resilience/status
              </p>
            </div>
            <span
              className={`rounded-full border px-3 py-1 font-mono text-xs font-bold ${cbColor.bg} ${cbColor.text}`}
            >
              {cbState}
            </span>
          </div>

          <div className="my-4 flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/70 py-5">
            <svg viewBox="0 0 180 105" className="h-28 w-48">
              <path
                d="M 20 90 A 70 70 0 0 1 160 90"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <motion.path
                d="M 20 90 A 70 70 0 0 1 160 90"
                fill="none"
                stroke={cbColor.stroke}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray="220"
                initial={{ strokeDashoffset: 220 }}
                animate={{ strokeDashoffset: gaugeDashOffset }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
              />
              <text
                x="90"
                y="72"
                textAnchor="middle"
                className="fill-slate-900 font-display text-2xl font-bold"
              >
                {cb && cb.failureRate >= 0 ? `${cb.failureRate.toFixed(0)}%` : '0%'}
              </text>
              <text
                x="90"
                y="92"
                textAnchor="middle"
                className="fill-slate-500 font-mono text-[10px]"
              >
                FAILURE RATE (SEUIL 50%)
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Appels Bufferisés', val: cb?.bufferedCalls ?? 0, color: 'text-slate-900' },
              { label: 'Appels Réussis', val: cb?.successfulCalls ?? 0, color: 'text-emerald-600' },
              { label: 'Échecs Techniques', val: cb?.failedCalls ?? 0, color: 'text-rose-600' },
              { label: 'Bloqués (OPEN)', val: cb?.notPermittedCalls ?? 0, color: 'text-amber-600' },
            ].map((m) => (
              <div key={m.label} className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
                <p className="text-[10px] font-medium text-slate-500">{m.label}</p>
                <p className={`mt-0.5 font-mono text-base font-bold ${m.color}`}>{m.val}</p>
              </div>
            ))}
          </div>

          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 font-mono text-[11px] text-slate-700">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase text-indigo-600">
              <span>Politique Retry (3× backoff 500ms)</span>
              <span>paymentService</span>
            </div>
            <div className="flex justify-between">
              <span>Succès direct : {retry?.successfulCallsWithoutRetry ?? 0}</span>
              <span>Succès après retry : {retry?.successfulCallsWithRetry ?? 0}</span>
            </div>
            <div className="mt-1 flex justify-between text-slate-500">
              <span>Échecs directs : {retry?.failedCallsWithoutRetry ?? 0}</span>
              <span className="font-semibold text-rose-600">
                Échecs après retry : {retry?.failedCallsWithRetry ?? 0}
              </span>
            </div>
          </div>
        </div>

        {/* MongoDB Notifications Live Timeline */}
        <div className="surface-card flex flex-col rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Flux Notifications MongoDB
              </h3>
              <p className="font-mono text-[10px] text-slate-400">
                GET /api/v1/notifications · Consommateur asynchrone RabbitMQ
              </p>
            </div>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">
              {notifications.length} document(s)
            </span>
          </div>

          {notifications.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-14 text-center">
              <Bell className="mb-2.5 h-8 w-8 text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">Aucune notification persistée</p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Exécutez une commande nominale dans le Tunnel SAGA pour voir apparaître l’événement <code className="text-emerald-700">ORDER_PAID</code>.
              </p>
            </div>
          ) : (
            <div className="max-h-[370px] space-y-2.5 overflow-y-auto pr-1">
              {notifications.slice(0, 25).map((n) => (
                <div
                  key={n.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 transition hover:border-emerald-300 hover:bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
                        {n.type}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-900">
                        Commande #{n.orderId}
                      </span>
                    </div>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-slate-400">
                      <Clock className="h-3 w-3" />
                      {n.createdAt ? new Date(n.createdAt).toLocaleTimeString('fr-FR') : '—'}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-700">{n.message}</p>
                  <div className="mt-2 flex flex-wrap gap-3 font-mono text-[10px] text-slate-500">
                    <span>Client : {n.customerId}</span>
                    <span>Produit : #{n.productId}</span>
                    <span>Qté : {n.quantity}</span>
                    <span className="font-semibold text-indigo-700">
                      Montant : {typeof n.totalAmount === 'number' ? `${n.totalAmount.toFixed(2)} €` : '—'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Orders Table */}
      <div className="surface-card rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Journal des Commandes SAGA
            </h3>
            <p className="font-mono text-[10px] text-slate-400">
              GET /api/v1/orders · PostgreSQL order-db
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'CONFIRMED', 'COMPENSATED', 'PENDING_PAYMENT_RETRY'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`rounded-full border px-3 py-1 font-mono text-[10px] font-semibold transition ${
                  statusFilter === st
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300'
                }`}
              >
                {st === 'ALL' ? `Toutes (${orders.length})` : st}
              </button>
            ))}
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500">
            Aucune commande à afficher pour ce filtre.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 font-mono text-[10px] uppercase text-slate-500">
                  <th className="py-2.5 pr-4">ID</th>
                  <th className="py-2.5 pr-4">Client</th>
                  <th className="py-2.5 pr-4">Produit</th>
                  <th className="py-2.5 pr-4">Qté</th>
                  <th className="py-2.5 pr-4">Montant</th>
                  <th className="py-2.5 pr-4">Statut SAGA</th>
                  <th className="py-2.5 text-right">Horodatage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.slice(0, 20).map((ord) => (
                  <tr
                    key={ord.id}
                    onClick={() => setSelectedOrder(ord)}
                    className="cursor-pointer transition hover:bg-slate-50"
                  >
                    <td className="py-3 pr-4 font-mono font-bold text-slate-900">#{ord.id}</td>
                    <td className="py-3 pr-4 font-mono text-slate-600">{ord.customerId}</td>
                    <td className="py-3 pr-4 font-mono font-semibold text-indigo-700">#{ord.productId}</td>
                    <td className="py-3 pr-4 font-mono text-slate-700">{ord.quantity}</td>
                    <td className="py-3 pr-4 font-mono font-bold text-slate-900">
                      {typeof ord.totalAmount === 'number' ? `${ord.totalAmount.toFixed(2)} €` : '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${orderStatusBadge(
                          ord.status
                        )}`}
                      >
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-3 text-right font-mono text-[11px] text-slate-500">
                      {ord.createdAt ? new Date(ord.createdAt).toLocaleString('fr-FR') : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* SOA Tools Launchpad */}
      <div className="surface-card rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          <h3 className="font-display text-base font-bold text-slate-900">
            Accès Direct Écosystème SOA
          </h3>
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {SOA_TOOLS.map((tool) => (
            <a
              key={tool.name}
              href={tool.url}
              target="_blank"
              rel="noreferrer"
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-white hover:shadow-card"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <ProtocolBadge protocol={tool.protocol} />
                  <span className="flex items-center gap-1 font-mono text-[10px] font-semibold text-slate-500 group-hover:text-indigo-600">
                    {tool.port}
                    <ExternalLink className="h-3 w-3" />
                  </span>
                </div>
                <p className="mt-3 font-display text-sm font-bold text-slate-900">{tool.name}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{tool.desc}</p>
              </div>
              <p className="mt-3 truncate font-mono text-[10px] text-indigo-600">{tool.url}</p>
            </a>
          ))}
        </div>
      </div>

      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setSelectedOrder(null)}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <div className="surface-card relative z-10 w-full max-w-md rounded-3xl p-6 shadow-elevated">
            <div className="mb-4 flex items-center justify-between">
              <h4 className="font-display text-lg font-bold text-slate-900">
                Détails Commande #{selectedOrder.id}
              </h4>
              <button
                onClick={() => setSelectedOrder(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre className="overflow-auto rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-800">
              {JSON.stringify(selectedOrder, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
