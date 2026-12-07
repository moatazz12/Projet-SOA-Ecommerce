import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  Loader2,
  Package,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
} from 'lucide-react';
import { AnimatedNumber } from './ui/AnimatedNumber';
import type { NotificationItem, Order, Product, UserRole } from '../types/soa';

interface ClientOrdersViewProps {
  section: 'orders' | 'notifications';
  role: UserRole;
  username: string;
  defaultSellerId?: string;
  orders: Order[];
  notifications: NotificationItem[];
  products: Product[];
  refreshing: boolean;
  onRefresh: () => void;
  onGoToStore: () => void;
  onCancelOrder: (orderId: number) => Promise<void>;
  onApproveOrder: (orderId: number) => Promise<void>;
}

const CANCEL_WINDOW_MS = 15 * 60 * 1000;

const isOrderPending = (status: string) =>
  status === 'PENDING_PAYMENT_RETRY' ||
  status === 'PENDING' ||
  status === 'STOCK_RESERVED';

export const ClientOrdersView: React.FC<ClientOrdersViewProps> = ({
  section,
  role,
  username,
  defaultSellerId,
  orders,
  notifications,
  products,
  refreshing,
  onRefresh,
  onGoToStore,
  onCancelOrder,
  onApproveOrder,
}) => {
  const [filter, setFilter] = useState<'ALL' | 'CONFIRMED' | 'COMPENSATED' | 'PENDING_PAYMENT_RETRY'>('ALL');
  const [scopeMine, setScopeMine] = useState(role === 'CLIENT');
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const handleCancelClick = async (orderId: number) => {
    setBusyOrderId(orderId);
    setConfirmCancelId(null);
    await onCancelOrder(orderId);
    setBusyOrderId(null);
  };

  const handleApproveClick = async (orderId: number) => {
    setBusyOrderId(orderId);
    await onApproveOrder(orderId);
    setBusyOrderId(null);
  };

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => map.set(String(p.id), p));
    return map;
  }, [products]);

  const belongsToCurrentUser = (customerId: string) =>
    customerId === `client-${username}` || customerId === username;

  const belongsToCurrentSeller = (productId: string | number) => {
    if (!defaultSellerId) return true;
    const p = productMap.get(String(productId));
    return p?.sellerId === defaultSellerId;
  };

  const scopedOrders = useMemo(() => {
    const list =
      role === 'SELLER'
        ? orders.filter((o) => belongsToCurrentSeller(o.productId))
        : scopeMine
        ? orders.filter((o) => belongsToCurrentUser(o.customerId))
        : orders;
    return [...list].sort((a, b) => Number(b.id) - Number(a.id));
  }, [orders, role, scopeMine, username, defaultSellerId, productMap]);

  const scopedNotifications = useMemo(() => {
    const list =
      role === 'SELLER'
        ? notifications.filter((n) => belongsToCurrentSeller(n.productId))
        : scopeMine
        ? notifications.filter((n) => belongsToCurrentUser(n.customerId))
        : notifications;
    return [...list].sort(
      (a, b) => Number(b.orderId ?? b.id ?? 0) - Number(a.orderId ?? a.id ?? 0)
    );
  }, [notifications, role, scopeMine, username, defaultSellerId, productMap]);

  const filteredOrders = scopedOrders.filter((o) =>
    filter === 'ALL'
      ? true
      : filter === 'PENDING_PAYMENT_RETRY'
      ? isOrderPending(o.status)
      : o.status === filter
  );
  const confirmedCount = scopedOrders.filter((o) => o.status === 'CONFIRMED').length;
  const compensatedCount = scopedOrders.filter((o) => o.status === 'COMPENSATED').length;
  const pendingOrdersCount = scopedOrders.filter((o) => isOrderPending(o.status)).length;

  const badgeForStatus = (status: string) => {
    switch (status) {
      case 'CONFIRMED':
        return {
          label: 'Confirmée & Payée',
          cls: 'border-emerald-200 bg-emerald-50 text-emerald-700',
          icon: CheckCircle2,
        };
      case 'COMPENSATED':
        return {
          label: 'Annulée · Remboursée',
          cls: 'border-rose-200 bg-rose-50 text-rose-700',
          icon: RotateCcw,
        };
      case 'PENDING_PAYMENT_RETRY':
      case 'PENDING':
      case 'STOCK_RESERVED':
        return {
          label: role === 'SELLER' ? 'En attente de validation' : 'Validation en cours',
          cls: 'border-amber-200 bg-amber-50 text-amber-700',
          icon: Clock,
        };
      default:
        return {
          label: status,
          cls: 'border-slate-200 bg-slate-100 text-slate-700',
          icon: Package,
        };
    }
  };

  if (section === 'notifications') {
    return (
      <div className="space-y-6">
        <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                Mes Notifications
              </h1>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-sm font-semibold text-emerald-700">
                <AnimatedNumber value={scopedNotifications.length} /> alerte(s)
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Suivez vos achats, vos paiements et l’avancement de vos livraisons.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {role === 'CLIENT' && (
              <button
                onClick={() => setScopeMine((v) => !v)}
                className={`rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                  scopeMine
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {scopeMine ? 'Mes notifications uniquement' : 'Toutes les notifications'}
              </button>
            )}
            <button
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:border-indigo-300"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-indigo-600' : ''}`} />
              <span>Actualiser</span>
            </button>
          </div>
        </div>

        {scopedNotifications.length === 0 ? (
          <div className="surface-card flex flex-col items-center justify-center rounded-3xl py-16 text-center">
            <Bell className="mb-3 h-10 w-10 text-slate-300" />
            <p className="font-display text-lg font-bold text-slate-800">
              Aucune notification pour votre compte
            </p>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              Passez une commande dans la boutique pour recevoir votre confirmation instantanée.
            </p>
            <button
              onClick={onGoToStore}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Explorer la Boutique</span>
            </button>
          </div>
        ) : (
          <div className="grid gap-3.5">
            {scopedNotifications.map((n) => {
              const p = productMap.get(String(n.productId));
              return (
                <div
                  key={n.id}
                  className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:p-5 transition hover:border-emerald-200"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <CheckCircle2 className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-slate-900">
                          Commande #{n.orderId}
                        </span>
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                          Paiement validé
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-700">{n.message}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {p?.name ?? `Article #${n.productId}`} · Quantité : {n.quantity}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-lg font-bold text-slate-900">
                      {typeof n.totalAmount === 'number' ? `${n.totalAmount.toFixed(2)} €` : '—'}
                    </p>
                    <p className="text-xs text-slate-400">
                      {n.createdAt ? new Date(n.createdAt).toLocaleString('fr-FR') : '—'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              {role === 'SELLER' ? 'Ventes & Suivi Commandes' : 'Mes Commandes'}
            </h1>
            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-0.5 text-sm font-semibold text-indigo-700">
              <AnimatedNumber value={scopedOrders.length} /> commande(s)
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Retrouvez l’historique complet de vos commandes et leur statut de paiement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {role === 'CLIENT' && (
            <button
              onClick={() => setScopeMine((v) => !v)}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
                scopeMine
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {scopeMine ? 'Mes achats' : 'Tous les achats'}
            </button>
          )}

          {(['ALL', 'CONFIRMED', 'COMPENSATED', 'PENDING_PAYMENT_RETRY'] as const).map((st) => {
            const countLabel =
              st === 'ALL'
                ? scopedOrders.length
                : st === 'CONFIRMED'
                ? confirmedCount
                : st === 'COMPENSATED'
                ? compensatedCount
                : pendingOrdersCount;
            const highlightPending = st === 'PENDING_PAYMENT_RETRY' && pendingOrdersCount > 0 && filter !== st;
            return (
              <button
                key={st}
                onClick={() => setFilter(st)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
                  filter === st
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : highlightPending
                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-400'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300'
                }`}
              >
                {st === 'ALL' ? (
                  <>
                    Toutes (<AnimatedNumber value={countLabel} />)
                  </>
                ) : st === 'CONFIRMED' ? (
                  `Confirmées (${countLabel})`
                ) : st === 'COMPENSATED' ? (
                  `Remboursées (${countLabel})`
                ) : (
                  `En attente (${countLabel})`
                )}
              </button>
            );
          })}

          <button
            onClick={onRefresh}
            disabled={refreshing}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:border-indigo-300"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-indigo-600' : ''}`} />
          </button>
        </div>
      </div>

      {role === 'SELLER' && pendingOrdersCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-5 py-3.5 text-sm text-amber-900">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
            <span>
              <strong>{pendingOrdersCount} commande(s)</strong> en attente de confirmation pour votre boutique. Validez-les pour déclencher l’expédition et notifier le client.
            </span>
          </div>
          {filter !== 'PENDING_PAYMENT_RETRY' && (
            <button
              type="button"
              onClick={() => setFilter('PENDING_PAYMENT_RETRY')}
              className="rounded-xl border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-bold text-amber-800 shadow-sm transition hover:bg-amber-100"
            >
              Voir les commandes en attente
            </button>
          )}
        </div>
      )}

      {filteredOrders.length === 0 ? (
        <div className="surface-card flex flex-col items-center justify-center rounded-3xl py-16 text-center">
          <Package className="mb-3 h-10 w-10 text-slate-300" />
          <p className="font-display text-lg font-bold text-slate-800">Aucune commande trouvée</p>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            {role === 'SELLER' && filter === 'PENDING_PAYMENT_RETRY'
              ? 'Aucune commande n’est actuellement en attente de validation : les paiements par carte valide sont confirmés automatiquement, et une commande passe en attente si payment-service est indisponible (mode dégradé Resilience4j).'
              : role === 'SELLER'
              ? 'Aucune commande de votre boutique ne correspond à ce filtre.'
              : 'Ajoutez des articles au panier dans la boutique pour passer votre première commande.'}
          </p>
          <button
            onClick={onGoToStore}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Retour à la Boutique</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredOrders.map((ord) => {
            const p = productMap.get(String(ord.productId));
            const st = badgeForStatus(ord.status);
            const StatusIcon = st.icon;
            const isPending = isOrderPending(ord.status);
            const createdMs = ord.createdAt ? new Date(ord.createdAt).getTime() : NaN;
            const elapsedMs = Number.isNaN(createdMs) ? 0 : Math.max(0, nowMs - createdMs);
            const withinCancelWindow = Number.isNaN(createdMs) || elapsedMs <= CANCEL_WINDOW_MS;
            const remainingCancelMin = Math.max(
              1,
              Math.ceil((CANCEL_WINDOW_MS - elapsedMs) / 60_000)
            );
            const canClientRefund =
              role === 'CLIENT' && (isPending || (ord.status === 'CONFIRMED' && withinCancelWindow));
            const isExpiredConfirmed =
              role === 'CLIENT' && ord.status === 'CONFIRMED' && !withinCancelWindow;
            const isBusy = busyOrderId === ord.id;
            const isConfirming = confirmCancelId === ord.id;

            return (
              <div
                key={ord.id}
                className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                    <StatusIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display text-base font-bold text-slate-900">
                        Commande #{ord.id}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${st.cls}`}
                      >
                        {st.label}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-700">
                      {p?.name ?? `Article #${ord.productId}`} · Quantité :{' '}
                      <strong>{ord.quantity}</strong>
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Passée le {ord.createdAt ? new Date(ord.createdAt).toLocaleString('fr-FR') : '—'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  {/* Seller Approval / Rejection for Pending Orders */}
                  {role === 'SELLER' && isPending && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleApproveClick(ord.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>Valider &amp; Encaisser</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleCancelClick(ord.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Refuser &amp; Libérer</span>
                      </button>
                    </div>
                  )}

                  {isExpiredConfirmed && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Expédiée · Annulation clôturée (15 min)</span>
                    </span>
                  )}

                  {/* Client Cancel & Refund Controls */}
                  {canClientRefund && (
                    isConfirming ? (
                      <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs">
                        <span className="font-semibold text-rose-800">
                          {isPending ? 'Annuler la commande ?' : 'Confirmer le remboursement ?'}
                        </span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleCancelClick(ord.id)}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 font-bold text-white hover:bg-rose-700"
                        >
                          {isPending ? 'Oui, annuler' : 'Oui, rembourser'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(null)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          Garder
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {ord.status === 'CONFIRMED' && !Number.isNaN(createdMs) && (
                          <span className="rounded-full border border-indigo-100 bg-indigo-50/70 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
                            Rétractation : {remainingCancelMin} min
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmCancelId(ord.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="h-3.5 w-3.5" />
                          )}
                          <span>{isPending ? 'Annuler la commande' : 'Annuler & Rembourser'}</span>
                        </button>
                      </div>
                    )
                  )}

                  <div className="text-right">
                    <p className="text-xs font-medium text-slate-400">Montant</p>
                    <p className="font-display text-xl font-bold text-slate-900">
                      {typeof ord.totalAmount === 'number' ? `${ord.totalAmount.toFixed(2)} €` : '—'}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
