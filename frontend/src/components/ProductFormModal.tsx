import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, PackagePlus, Save, Store, X } from 'lucide-react';
import { formatVendorName } from '../lib/roles';
import type { Product, ProductPayload, UserRole } from '../types/soa';

interface ProductFormModalProps {
  open: boolean;
  role: UserRole;
  editingProduct: Product | null;
  defaultSellerId: string;
  shopName?: string;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: ProductPayload, editId?: number | string) => Promise<void>;
}

const SUGGESTED_CATEGORIES = ['Informatique', 'Smartphones', 'Audio', 'Accessoires', 'Maison', 'Mode'];
const SUGGESTED_SELLERS = ['seller-novatech', 'seller-nordic', 'seller-kinetix', 'seller-lumiere', 'seller-atelier'];

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  open,
  role,
  editingProduct,
  defaultSellerId,
  shopName,
  submitting,
  onClose,
  onSubmit,
}) => {
  const isSellerRestricted = role === 'SELLER';
  const activeShopLabel = formatVendorName(defaultSellerId, shopName);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('349.00');
  const [stock, setStock] = useState('20');
  const [sellerId, setSellerId] = useState(defaultSellerId);
  const [category, setCategory] = useState('Informatique');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (editingProduct) {
      setName(editingProduct.name ?? '');
      setPrice(String(editingProduct.price ?? 0));
      setStock(String(editingProduct.stock ?? 0));
      setSellerId(editingProduct.sellerId ?? defaultSellerId);
      setCategory(editingProduct.category ?? 'Informatique');
    } else {
      setName('');
      setPrice('349.00');
      setStock('20');
      setSellerId(defaultSellerId);
      setCategory('Informatique');
    }
    setLocalError(null);
  }, [editingProduct, defaultSellerId, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numPrice = Number(price);
    const numStock = Number(stock);
    if (!name.trim() || !sellerId.trim() || !category.trim()) {
      setLocalError('Veuillez remplir le nom, la boutique et la catégorie.');
      return;
    }
    if (Number.isNaN(numPrice) || numPrice < 0) {
      setLocalError('Le prix doit être supérieur ou égal à 0.');
      return;
    }
    if (!Number.isInteger(numStock) || numStock < 0) {
      setLocalError('Le stock doit être un entier positif ou nul.');
      return;
    }
    setLocalError(null);
      await onSubmit(
      {
        name: name.trim(),
        price: numPrice,
        stock: numStock,
        sellerId: isSellerRestricted ? defaultSellerId : sellerId.trim(),
        category: category.trim(),
      },
      editingProduct?.id
    );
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
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="surface-card relative z-10 w-full max-w-lg rounded-3xl p-6 shadow-elevated"
          >
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <PackagePlus className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    {editingProduct
                      ? `Modifier l’article #${editingProduct.id}`
                      : 'Publier un nouvel article'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Enregistré durablement dans votre catalogue en ligne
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

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Nom du produit
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Ex: MacBook Air M4 Silver"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Prix unitaire (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Stock disponible
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {isSellerRestricted ? 'Votre boutique' : 'Nom / ID Boutique'}
                  </label>
                  {isSellerRestricted ? (
                    <div className="flex w-full items-center gap-2 rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-sm font-semibold text-sky-800">
                      <Store className="h-4 w-4 shrink-0 text-sky-600" />
                      <span className="truncate">{activeShopLabel}</span>
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={sellerId}
                      onChange={(e) => setSellerId(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  )}
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Catégorie
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                        category === cat
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                {!isSellerRestricted && (
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTED_SELLERS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSellerId(s)}
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] transition ${
                          sellerId === s
                            ? 'border-sky-500 bg-sky-50 font-semibold text-sky-700'
                            : 'border-slate-200 bg-white text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {localError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
                  {localError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-5 py-2 text-xs font-semibold text-white shadow-brand transition hover:brightness-105 disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>{editingProduct ? 'Enregistrer' : 'Publier l’article'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
