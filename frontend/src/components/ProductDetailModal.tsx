import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  Layers,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { ProductArtwork3D } from './ui/ProductArtwork3D';
import { getProductEnrichedInfo } from '../lib/productDetails';
import { formatVendorName } from '../lib/roles';
import type { Product } from '../types/soa';

interface ProductDetailModalProps {
  product: Product | null;
  allProducts: Product[];
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  allProducts,
  onClose,
  onSelectProduct,
  onAddToCart,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [addedFlash, setAddedFlash] = useState(false);

  useEffect(() => {
    setQuantity(1);
    setAddedFlash(false);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  const info = useMemo(() => (product ? getProductEnrichedInfo(product) : null), [product]);

  const recommended = useMemo(() => {
    if (!product) return [];
    const others = allProducts.filter((p) => String(p.id) !== String(product.id));
    const sameCategory = others.filter((p) => p.category === product.category);
    const sameSeller = others.filter(
      (p) => p.category !== product.category && p.sellerId === product.sellerId
    );
    const rest = others.filter(
      (p) => p.category !== product.category && p.sellerId !== product.sellerId
    );
    return [...sameCategory, ...sameSeller, ...rest].slice(0, 3);
  }, [allProducts, product]);

  const stockVal = product?.stock;
  const stockKnown = typeof stockVal === 'number';
  const outOfStock = stockKnown && stockVal <= 0;
  const maxQty = stockKnown && stockVal > 0 ? stockVal : 10;

  const handleAdd = () => {
    if (!product || outOfStock) return;
    onAddToCart(product, quantity);
    setAddedFlash(true);
    window.setTimeout(() => setAddedFlash(false), 1300);
  };

  return (
    <AnimatePresence>
      {product && info && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="surface-card relative z-10 max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl p-5 shadow-elevated sm:p-7"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la fiche produit"
              className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/90 text-slate-500 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Main 2-column Product Showcase */}
            <div className="grid gap-6 md:grid-cols-12">
              {/* Left 3D Visual Showcase */}
              <div className="flex flex-col gap-3 md:col-span-5">
                <div className="group rounded-2xl border border-slate-200/80 bg-gradient-to-br from-slate-50/70 via-white to-indigo-50/30 p-3">
                  <ProductArtwork3D category={product.category} name={product.name} animIndex={0} />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                      <Truck className="h-3.5 w-3.5" />
                      <span>Expédition</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-600">{info.delivery}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Garantie</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-600">{info.warranty}</p>
                  </div>
                </div>
              </div>

              {/* Right Details & Purchase Controls */}
              <div className="flex flex-col justify-between gap-4 md:col-span-7">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 pr-8">
                    <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      <Layers className="h-3 w-3" />
                      {product.category ?? 'Collection'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                      <Store className="h-3 w-3" />
                      {formatVendorName(product.sellerId)}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                        outOfStock
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {stockKnown
                        ? stockVal > 0
                          ? `${stockVal} disponibles`
                          : 'Rupture de stock'
                        : 'Disponible'}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-display text-2xl font-bold leading-tight text-slate-900 sm:text-[26px]">
                      {product.name ?? `Article #${product.id}`}
                    </h2>
                    <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {info.rating}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span>{info.reviewCount} avis clients vérifiés</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono text-slate-500">Réf. #{product.id}</span>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-slate-600">{info.description}</p>

                  {/* Highlights */}
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                      <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                      <span>Points forts</span>
                    </p>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {info.highlights.map((h) => (
                        <div key={h} className="flex items-start gap-2 text-xs text-slate-700">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span>{h}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Price + Quantity + Add to Cart */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Prix unitaire TTC
                    </p>
                    <p className="font-display text-3xl font-bold text-slate-900">
                      {typeof product.price === 'number' ? `${product.price.toFixed(2)} €` : '—'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
                      <button
                        type="button"
                        disabled={quantity <= 1 || outOfStock}
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-white hover:text-slate-900 disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[2.2rem] text-center font-mono text-sm font-bold text-slate-900">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        disabled={quantity >= maxQty || outOfStock}
                        onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-white hover:text-slate-900 disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={handleAdd}
                      className={`group/add inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${
                        addedFlash
                          ? 'bg-emerald-600 shadow-[0_10px_24px_-6px_rgba(5,150,105,0.55)]'
                          : 'bg-gradient-to-r from-indigo-600 to-sky-600 shadow-brand hover:-translate-y-0.5 hover:scale-[1.03] hover:shadow-[0_12px_26px_-6px_rgba(79,70,229,0.55)] hover:ring-2 hover:ring-indigo-400/40'
                      }`}
                    >
                      {addedFlash ? (
                        <>
                          <Check className="h-4 w-4" />
                          <span>Ajouté au panier</span>
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="h-4 w-4 transition-transform duration-200 group-hover/add:-rotate-12 group-hover/add:scale-110" />
                          <span>Ajouter au panier</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Recommended Products */}
            {recommended.length > 0 && (
              <div className="mt-6 border-t border-slate-200 pt-5">
                <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Articles recommandés pour vous</span>
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {recommended.map((rec, i) => (
                    <button
                      key={String(rec.id)}
                      type="button"
                      onClick={() => onSelectProduct(rec)}
                      className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-2.5 text-left transition hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-white hover:shadow-card"
                    >
                      <div className="w-16 shrink-0">
                        <ProductArtwork3D category={rec.category} name={rec.name} compact animIndex={i} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] font-semibold text-indigo-600">
                          {rec.category ?? 'Sélection'}
                        </p>
                        <p className="truncate font-display text-xs font-bold text-slate-900 group-hover:text-indigo-700">
                          {rec.name}
                        </p>
                        <p className="mt-0.5 font-display text-sm font-bold text-slate-800">
                          {typeof rec.price === 'number' ? `${rec.price.toFixed(2)} €` : '—'}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
