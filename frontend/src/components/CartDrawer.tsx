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
  productName: string;
  httpStatus: number;
  statusLabel: string;
  detail: string;
  kind: 'confirmed' | 'compensated' | 'degraded' | 'error';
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
          productName: item.product.name ?? `Produit #${item.product.id}`,
          httpStatus: 201,
          statusLabel: `Commande #${res.data.id} Confirmée`,
          detail: 'Stock réservé en temps réel, paiement validé et notification envoyée.',
          kind: 'confirmed',
        });
      } else if (res.status === 202 || res.data?.status === 'PENDING_PAYMENT_RETRY') {
        allConfirmed = false;
        results.push({
          productName: item.product.name ?? `Produit #${item.product.id}`,
          httpStatus: 202,
          statusLabel: 'Paiement en attente (Resilience4j)',
          detail: 'Service bancaire temporairement indisponible : commande mise en file de reprise sans perte.',
          kind: 'degraded',
        });
      } else if (res.status === 402) {
        allConfirmed = false;
        const err = res.errorBody as SagaErrorResponse | null;
        results.push({
          productName: item.product.name ?? `Produit #${item.product.id}`,
          httpStatus: 402,
          statusLabel: 'Paiement refusé · Stock restitué (SAGA)',
          detail: err?.compensationDetails || err?.message || 'Compensation automatique exécutée.',
          kind: 'compensated',
        });
      } else {
        allConfirmed = false;
        const err = res.errorBody as SagaErrorResponse | null;
        results.push({
          productName: item.product.name ?? `Produit #${item.product.id}`,
          httpStatus: res.status,
          statusLabel: `Erreur HTTP ${res.status}`,
          detail: String(err?.message ?? 'Échec lors du passage de commande.'),
          kind: 'error',
        });
      }
    }

    setOutcomes(results);
    setSubmitting(false);

    if (allConfirmed) {
      onClearCart();
      onNotify('success', 'Commande validée !', 'Toutes vos commandes ont été confirmées et payées.');
    } else if (results.some((r) => r.kind === 'compensated')) {
      onNotify(
        'warning',
        'Paiement refusé — Stock protégé',
        'La compensation SAGA a restauré les stocks instantanément.'
      );
    } else if (results.some((r) => r.kind === 'degraded')) {
      onClearCart();
      onNotify('info', 'Commande mise en attente', 'Reprise automatique activée (PENDING_PAYMENT_RETRY).');
    }

    await onCheckoutDone();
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
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <ShoppingBag className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">Mon Panier</h2>
                  <p className="text-xs text-slate-500">
                    {items.length} article(s) · Paiement SAGA sécurisé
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

            {/* Items & Outcomes */}
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {items.length === 0 && outcomes.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-16 text-center">
                  <ShoppingBag className="mb-3 h-9 w-9 text-slate-300" />
                  <p className="font-display text-sm font-bold text-slate-700">Votre panier est vide</p>
                  <p className="mt-1 max-w-xs text-xs text-slate-500">
                    Ajoutez des produits depuis la boutique pour lancer votre commande.
                  </p>
                </div>
              ) : (
                <>
                  {items.map((item) => (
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
                            <p className="truncate font-display text-sm font-bold text-slate-900">
                              {item.product.name}
                            </p>
                            <button
                              onClick={() => onRemoveItem(item.product.id)}
                              className="text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {formatVendorName(item.product.sellerId)}
                          </p>
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-1 py-0.5">
                            <button
                              onClick={() => onUpdateQty(item.product.id, -1)}
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center font-mono text-xs font-bold text-slate-900">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => onUpdateQty(item.product.id, 1)}
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="font-display text-sm font-bold text-slate-900">
                            {((item.product.price ?? 0) * item.quantity).toFixed(2)} €
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </>
              )}

              {/* SAGA Execution Receipts */}
              {outcomes.length > 0 && (
                <div className="space-y-2.5 border-t border-slate-200 pt-4">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Reçu de transaction SAGA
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
                      <div className="flex items-center justify-between gap-2 font-bold">
                        <span className="flex items-center gap-1.5">
                          {o.kind === 'confirmed' ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          ) : o.kind === 'compensated' ? (
                            <RotateCcw className="h-4 w-4 text-rose-600" />
                          ) : (
                            <AlertTriangle className="h-4 w-4 text-amber-600" />
                          )}
                          {o.statusLabel}
                        </span>
                        <span className="font-mono text-[10px]">HTTP {o.httpStatus}</span>
                      </div>
                      <p className="mt-1 font-medium">{o.productName}</p>
                      <p className="mt-0.5 text-[11px] opacity-85">{o.detail}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Payment & Total */}
            {items.length > 0 && (
              <div className="border-t border-slate-200 bg-slate-50/80 px-6 py-5">
                <div className="mb-4">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <CreditCard className="h-3.5 w-3.5 text-indigo-600" />
                    Moyen de paiement
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(
                        e.target.value as 'CARD' | 'CARD_EXPIRED' | 'INSUFFICIENT_FUNDS'
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="CARD">Carte Bancaire Visa •••• 4242 (Paiement nominal)</option>
                    <option value="CARD_EXPIRED">Carte Expirée (Test Compensation SAGA 402)</option>
                    <option value="INSUFFICIENT_FUNDS">Solde Insuffisant (Test Compensation SAGA 402)</option>
                  </select>
                </div>

                <div className="mb-4 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-600">Total TTC</span>
                  <span className="font-display text-2xl font-bold text-slate-900">
                    {totalAmount.toFixed(2)} €
                  </span>
                </div>

                <button
                  onClick={() => void handleCheckout()}
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-sky-600 py-3.5 text-sm font-bold text-white shadow-brand transition hover:brightness-105 disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CreditCard className="h-4 w-4" />
                  )}
                  <span>{submitting ? 'Traitement sécurisé...' : 'Valider & Payer'}</span>
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
