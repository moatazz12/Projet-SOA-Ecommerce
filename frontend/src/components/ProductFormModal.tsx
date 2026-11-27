import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, PackagePlus, Save, X } from 'lucide-react';
import type { Product, ProductPayload } from '../types/soa';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: Product | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: ProductPayload, editId?: number | string) => Promise<void>;
}

const SUGGESTED_CATEGORIES = ['High-Tech', 'Accessoires', 'Maison', 'Audio', 'Lifestyle'];

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  open,
  editingProduct,
  submitting,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('499.99');
  const [stock, setStock] = useState('25');
  const [sellerId, setSellerId] = useState('seller-tech-01');
  const [category, setCategory] = useState('High-Tech');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (editingProduct) {
      setName(editingProduct.name ?? '');
      setPrice(String(editingProduct.price ?? 0));
      setStock(String(editingProduct.stock ?? 0));
      setSellerId(editingProduct.sellerId ?? 'seller-01');
      setCategory(editingProduct.category ?? 'High-Tech');
    } else {
      setName('');
      setPrice('699.00');
      setStock('15');
      setSellerId('seller-studio-01');
      setCategory('High-Tech');
    }
    setLocalError(null);
  }, [editingProduct, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numPrice = Number(price);
    const numStock = Number(stock);
    if (!name.trim() || !sellerId.trim() || !category.trim()) {
      setLocalError('Tous les champs texte sont obligatoires (@NotBlank).');
      return;
    }
    if (Number.isNaN(numPrice) || numPrice < 0) {
      setLocalError('Le prix doit être supérieur ou égal à 0 (@PositiveOrZero).');
      return;
    }
    if (!Number.isInteger(numStock) || numStock < 0) {
      setLocalError('Le stock doit être un entier supérieur ou égal à 0.');
      return;
    }
    setLocalError(null);
    await onSubmit(
      {
        name: name.trim(),
        price: numPrice,
        stock: numStock,
        sellerId: sellerId.trim(),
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
            className="absolute inset-0 bg-black/75 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="obsidian-glass relative z-10 w-full max-w-lg rounded-3xl p-6"
          >
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-400/30 bg-indigo-500/15">
                  <PackagePlus className="h-5 w-5 text-indigo-300" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    {editingProduct ? `Modifier Produit #${editingProduct.id}` : 'Nouveau Produit Multi-Vendeur'}
                  </h3>
                  <p className="font-mono text-[11px] text-slate-400">
                    {editingProduct ? `PUT /api/v1/products/${editingProduct.id}` : 'POST /api/v1/products'} · Cache Redis invalidé
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Nom du produit</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Ex: MacBook Pro M4 Obsidian"
                  className="w-full rounded-xl border border-white/10 bg-[#070B14] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">Prix unitaire (EUR)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    required
                    className="w-full rounded-xl border border-white/10 bg-[#070B14] px-3.5 py-2.5 font-mono text-sm text-white focus:border-indigo-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">Stock disponible</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    required
                    className="w-full rounded-xl border border-white/10 bg-[#070B14] px-3.5 py-2.5 font-mono text-sm text-white focus:border-indigo-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">Identifiant Vendeur</label>
                  <input
                    type="text"
                    value={sellerId}
                    onChange={(e) => setSellerId(e.target.value)}
                    required
                    placeholder="seller-42"
                    className="w-full rounded-xl border border-white/10 bg-[#070B14] px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">Catégorie</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    required
                    placeholder="High-Tech"
                    className="w-full rounded-xl border border-white/10 bg-[#070B14] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                      category === cat
                        ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                        : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {localError && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
                  {localError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/5"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-5 py-2 text-xs font-semibold text-white shadow-glowIndigo transition hover:brightness-110 disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  <span>{editingProduct ? 'Mettre à jour' : 'Créer le produit'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
