import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { ProductArtwork3D } from './ui/ProductArtwork3D';
import { AnimatedNumber } from './ui/AnimatedNumber';
import { ModernSelect } from './ui/ModernSelect';
import { formatVendorName } from '../lib/roles';
import { soaApi } from '../lib/api';
import type { AuthSession, CartItem, SagaErrorResponse } from '../types/soa';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  session: AuthSession;
  apiBaseUrl: string;
  onClose: () => void;
  onUpdateQty: (productId: number | string, delta: number) => void;
  onRemoveItem: (productId: number | string) => void;
  onClearCart: () => void;
  onCheckoutDone: () => Promise<void>;
  onNotify: (tone: 'success' | 'error' | 'warning' | 'info', title: string, desc?: string) => void;
}

interface CheckoutOutcome {
  orderId?: number;
  productName: string;
  statusLabel: string;
  detail: string;
  kind: 'confirmed' | 'compensated' | 'degraded' | 'error';
  cancelling?: boolean;
}

function formatFriendlyPaymentError(
  paymentMethod: 'CARD' | 'CARD_EXPIRED' | 'INSUFFICIENT_FUNDS',
  err: SagaErrorResponse | null
): { title: string; detail: string } {
  const raw = `${err?.paymentFaultCode ?? ''} ${err?.message ?? ''}`.toLowerCase();
  if (paymentMethod === 'CARD_EXPIRED' || raw.includes('expir')) {
    return {
      title: 'Carte bancaire expirée · Aucun montant débité',
      detail:
        'Votre carte bancaire est expirée. Aucun montant n’a été prélevé et vos articles restent réservés dans votre panier — vous pouvez choisir une autre carte.',
    };
  }
  if (
    paymentMethod === 'INSUFFICIENT_FUNDS' ||
    raw.includes('insuffisant') ||
    raw.includes('insufficient') ||
    raw.includes('solde') ||
    raw.includes('plafond')
  ) {
    return {
      title: 'Autorisation refusée par votre banque · Aucun montant débité',
      detail:
        'Le plafond ou le solde disponible sur cette carte est insuffisant. Aucun montant n’a été prélevé et vos articles restent disponibles dans votre panier.',
    };
  }
  return {
    title: 'Paiement non autorisé · Aucun montant débité',
    detail:
      'Votre établissement bancaire n’a pas validé le règlement. Aucun montant n’a été prélevé et vous pouvez réessayer avec un autre moyen de paiement.',
  };
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  session,
  apiBaseUrl,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onCheckoutDone,
  onNotify,
}) => {
  const [paymentMethod, setPaymentMethod] = useState<'CARD' | 'CARD_EXPIRED' | 'INSUFFICIENT_FUNDS'>('CARD');
  const [submitting, setSubmitting] = useState(false);
  const [confirmCancelCart, setConfirmCancelCart] = useState(false);
  const [outcomes, setOutcomes] = useState<CheckoutOutcome[]>([]);

  const totalAmount = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (item.product.price ?? 0) * item.quantity,
        0
      ),
    [items]
  );

  const handleCheckout = async () => {
    if (items.length === 0) return;
    setSubmitting(true);
    setOutcomes([]);

    const results: CheckoutOutcome[] = [];
    let allConfirmed = true;

    for (const item of items) {
      const amount = Number(((item.product.price ?? 0) * item.quantity).toFixed(2));
      const res = await soaApi.createOrder(
        {
          customerId: `client-${session.username}`,
          productId: String(item.product.id),
          quantity: item.quantity,
          totalAmount: amount,
          paymentMethod,
        },
        apiBaseUrl,
        session.token
      );

      if (res.status === 201 && res.data?.status === 'CONFIRMED') {
        results.push({
          orderId: res.data.id,
          productName: item.product.name ?? `Produit #${item.product.id}`,
          statusLabel: `Commande #${res.data.id} confirmée`,
          detail: 'Paiement accepté, article réservé et confirmation envoyée.',
          kind: 'confirmed',
        });
      } else if (res.status === 202 || res.data?.status === 'PENDING_PAYMENT_RETRY') {
        allConfirmed = false;
        results.push({
          orderId: res.data?.id,
          productName: item.product.name ?? `Produit #${item.product.id}`,
          statusLabel: `Commande #${res.data?.id ?? ''} en attente de validation`,
          detail:
            'Votre commande est bien enregistrée et sera validée dès confirmation définitive par la boutique.',
          kind: 'degraded',
        });
      } else if (res.status === 402) {
        allConfirmed = false;
        const err = res.errorBody as SagaErrorResponse | null;
        const friendly = formatFriendlyPaymentError(paymentMethod, err);
        results.push({
          orderId: err?.orderId,
          productName: item.product.name ?? `Produit #${item.product.id}`,
          statusLabel: friendly.title,
          detail: friendly.detail,
          kind: 'compensated',
        });
      } else {
        allConfirmed = false;
        const err = res.errorBody as SagaErrorResponse | null;
        const friendly = formatFriendlyPaymentError(paymentMethod, err);
        results.push({
          productName: item.product.name ?? `Produit #${item.product.id}`,
          statusLabel: 'Commande non finalisée · Aucun montant débité',
          detail: err?.status === 400 ? friendly.detail : 'Impossible de finaliser le paiement pour le moment. Vous pouvez réessayer dans quelques instants.',
          kind: 'error',
        });
      }
    }

    setOutcomes(results);
    setSubmitting(false);
    setConfirmCancelCart(false);

    if (allConfirmed) {
      onClearCart();
      onNotify(
        'success',
        'Commande confirmée et payée !',
        'Merci pour votre achat. Vous pouvez annuler & demander un remboursement sous 15 minutes ci-dessous ou dans « Mes Commandes ».'
      );
    } else if (results.some((r) => r.kind === 'compensated')) {
      onNotify(
        'warning',
        paymentMethod === 'CARD_EXPIRED' ? 'Carte bancaire expirée' : 'Paiement refusé par votre banque',
        'Aucun montant débité — vos articles restent disponibles dans le panier.'
      );
    } else if (results.some((r) => r.kind === 'degraded')) {
      onClearCart();
      onNotify(
        'info',
        'Commande enregistrée en attente',
        'Votre commande est en attente de validation par la boutique.'
      );
    }

    await onCheckoutDone();
  };

  const handleRefundOutcome = async (idx: number, orderId: number) => {
    setOutcomes((prev) =>
      prev.map((o, i) => (i === idx ? { ...o, cancelling: true } : o))
    );
    const res = await soaApi.cancelOrder(orderId, apiBaseUrl, session.token);
    if (res.ok) {
      setOutcomes((prev) =>
        prev.map((o, i) =>
          i === idx
            ? {
                ...o,
                cancelling: false,
                kind: 'compensated',
                statusLabel: `Commande #${orderId} annulée · Remboursée`,
                detail:
                  'Remboursement effectué sur votre moyen de paiement et articles remis en rayon.',
              }
            : o
        )
      );
      onNotify(
        'info',
        `Commande #${orderId} annulée et remboursée`,
        'Le montant a été remboursé et le stock immédiatement libéré.'
      );
      await onCheckoutDone();
    } else {
      setOutcomes((prev) =>
        prev.map((o, i) => (i === idx ? { ...o, cancelling: false } : o))
      );
      onNotify('error', 'Annulation impossible pour cette commande');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/35 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-elevated"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <ShoppingBag className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">Mon Panier</h2>
                  <p className="text-sm text-slate-500">
                    {items.length} article(s) · Paiement 100 % protégé
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {items.length === 0 && outcomes.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-16 text-center">
                  <ShoppingBag className="mb-3 h-9 w-9 text-slate-300" />
                  <p className="font-display text-base font-bold text-slate-700">Votre panier est vide</p>
                  <p className="mt-1 max-w-xs text-sm text-slate-500">
                    Ajoutez des articles depuis la boutique pour finaliser votre commande.
                  </p>
                </div>
              ) : (
                items.map((item) => (
                  <div
                    key={String(item.product.id)}
                    className="flex gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/60 p-3"
                  >
                    <div className="w-24 shrink-0">
                      <ProductArtwork3D
                        category={item.product.category}
                        name={item.product.name}
                        compact
                      />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate font-display text-base font-bold text-slate-900">
                            {item.product.name}
                          </p>
                          <button
                            onClick={() => onRemoveItem(item.product.id)}
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="text-xs text-slate-500">
                          {formatVendorName(item.product.sellerId)}
                        </p>
                      </div>

                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-1 py-0.5">
                          <button
                            onClick={() => onUpdateQty(item.product.id, -1)}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center font-mono text-sm font-bold text-slate-900">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => onUpdateQty(item.product.id, 1)}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="font-display text-base font-bold text-slate-900">
                          {((item.product.price ?? 0) * item.quantity).toFixed(2)} €
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}

              {outcomes.length > 0 && (
                <div className="space-y-2.5 border-t border-slate-200 pt-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Récapitulatif de paiement
                  </p>
                  {outcomes.map((o, idx) => (
                    <div
                      key={idx}
                      className={`rounded-2xl border p-3.5 text-xs ${
                        o.kind === 'confirmed'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : o.kind === 'compensated'
                          ? 'border-rose-200 bg-rose-50 text-rose-900'
                          : 'border-amber-200 bg-amber-50 text-amber-900'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold">
                        {o.kind === 'confirmed' ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : o.kind === 'compensated' ? (
                          <RotateCcw className="h-4 w-4 text-rose-600" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-amber-600" />
                        )}
                        <span>{o.statusLabel}</span>
                      </div>
                      <p className="mt-1 font-semibold">{o.productName}</p>
                      <p className="mt-0.5 text-[11px] opacity-85">{o.detail}</p>
                      {o.orderId && (o.kind === 'confirmed' || o.kind === 'degraded') && (
                        <button
                          type="button"
                          disabled={Boolean(o.cancelling)}
                          onClick={() => void handleRefundOutcome(idx, o.orderId!)}
                          className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-rose-700 shadow-sm transition hover:border-rose-300 hover:bg-rose-50 disabled:opacity-50"
                        >
                          {o.cancelling ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <RotateCcw className="h-3 w-3" />
                          )}
                          <span>
                            {o.cancelling
                              ? 'Remboursement...'
                              : o.kind === 'degraded'
                              ? 'Annuler la commande en attente'
                              : 'Changer d’avis ? Annuler & Rembourser (sous 15 min)'}
                          </span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-slate-200 bg-slate-50/80 px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-5">
                <div className="mb-4">
                  <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                    <CreditCard className="h-4 w-4 text-indigo-600" />
                    Moyen de paiement
                  </label>
                  <ModernSelect
                    fullWidth
                    openUp
                    value={paymentMethod}
                    onChange={(val) =>
                      setPaymentMethod(val as 'CARD' | 'CARD_EXPIRED' | 'INSUFFICIENT_FUNDS')
                    }
                    icon={<CreditCard className="h-4 w-4 text-indigo-600" />}
                    options={[
                      {
                        value: 'CARD',
                        label: 'Carte Bancaire Visa •••• 4242',
                        sublabel: 'Paiement immédiat sécurisé',
                      },
                      {
                        value: 'CARD_EXPIRED',
                        label: 'Carte Expirée •••• 0002',
                        sublabel: 'Tester un refus de carte expirée',
                      },
                      {
                        value: 'INSUFFICIENT_FUNDS',
                        label: 'Carte Plafond Atteint •••• 0009',
                        sublabel: 'Tester un refus bancaire',
                      },
                    ]}
                  />
                </div>

                <div className="mb-4 flex items-center justify-between text-base">
                  <span className="font-medium text-slate-600">Total TTC</span>
                  <span className="font-display text-2xl font-bold text-slate-900">
                    <AnimatedNumber value={totalAmount} decimals={2} suffix=" €" />
                  </span>
                </div>

                {confirmCancelCart ? (
                  <div className="mb-2.5 flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-rose-800">
                      Annuler et vider le panier ?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmCancelCart(false)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Garder
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClearCart();
                          setConfirmCancelCart(false);
                          setOutcomes([]);
                          onNotify('info', 'Panier annulé', 'Aucun paiement n’a été effectué.');
                        }}
                        className="rounded-lg bg-rose-600 px-2.5 py-1 font-semibold text-white hover:bg-rose-700"
                      >
                        Confirmer
                      </button>
                    </div>
                  </div>
                ) : null}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmCancelCart(true)}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                    title="Annuler le panier avant paiement"
                  >
                    <X className="h-4 w-4" />
                    <span>Annuler</span>
                  </button>

                  <button
                    onClick={() => void handleCheckout()}
                    disabled={submitting}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-sky-600 py-3.5 text-base font-bold text-white shadow-brand transition hover:brightness-105 disabled:opacity-60"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CreditCard className="h-4 w-4" />
                    )}
                    <span>{submitting ? 'Paiement en cours...' : 'Valider & Payer'}</span>
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
