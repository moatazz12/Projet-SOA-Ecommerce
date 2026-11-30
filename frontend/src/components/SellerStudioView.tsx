import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  Edit3,
  PackageCheck,
  Plus,
  Search,
  Sparkles,
  Store,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { ProductArtwork3D } from './ui/ProductArtwork3D';
import { AnimatedNumber } from './ui/AnimatedNumber';
import { formatVendorName } from '../lib/roles';
import type { Product } from '../types/soa';

interface SellerStudioViewProps {
  products: Product[];
  defaultSellerId: string;
  shopName?: string;
  onCreateClick: () => void;
  onEditClick: (product: Product) => void;
  onDeleteClick: (product: Product) => void;
  onQuickRestock: (product: Product, addQty: number) => Promise<void>;
}

export const SellerStudioView: React.FC<SellerStudioViewProps> = ({
  products,
  defaultSellerId,
  shopName,
  onCreateClick,
  onEditClick,
  onDeleteClick,
  onQuickRestock,
}) => {
  const [search, setSearch] = useState('');
  const [restockingId, setRestockingId] = useState<string | number | null>(null);

  const activeShopLabel = formatVendorName(defaultSellerId, shopName);

  const myProducts = useMemo(
    () => products.filter((p) => p.sellerId === defaultSellerId),
    [products, defaultSellerId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return myProducts;
    return myProducts.filter(
      (p) =>
        (p.name ?? '').toLowerCase().includes(q) ||
        (p.category ?? '').toLowerCase().includes(q) ||
        String(p.id).toLowerCase().includes(q)
    );
  }, [myProducts, search]);

  const totalUnits = myProducts.reduce((acc, p) => acc + (p.stock ?? 0), 0);
  const inventoryValue = myProducts.reduce(
    (acc, p) => acc + (p.price ?? 0) * (p.stock ?? 0),
    0
  );
  const lowStockCount = myProducts.filter((p) => (p.stock ?? 0) <= 5).length;

  const handleRestock = async (p: Product) => {
    setRestockingId(p.id);
    await onQuickRestock(p, 5);
    setRestockingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-sm font-semibold text-sky-700">
            <Store className="h-4 w-4" />
            <span>Portail Vendeur MOSAIK · {activeShopLabel}</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            Gestion de votre Boutique « {activeShopLabel} »
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Vous gérez ici exclusivement les articles de votre boutique. Publiez vos nouveautés, ajustez vos tarifs et réapprovisionnez votre stock en un clic.
          </p>
        </div>

        <button
          onClick={onCreateClick}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-5 py-2.5 text-[15px] font-semibold text-white shadow-brand transition hover:brightness-105"
        >
          <Plus className="h-4 w-4" />
          <span>Publier un Produit</span>
        </button>
      </div>

      {/* 4 Seller KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Articles de ma boutique',
            value: <AnimatedNumber value={myProducts.length} />,
            sub: activeShopLabel,
            icon: PackageCheck,
            color: 'text-indigo-600',
            bg: 'bg-indigo-50',
          },
          {
            label: 'Unités disponibles',
            value: <AnimatedNumber value={totalUnits} />,
            sub: 'Quantité totale en rayon',
            icon: Boxes,
            color: 'text-sky-600',
            bg: 'bg-sky-50',
          },
          {
            label: 'Valeur du stock',
            value: <AnimatedNumber value={Math.round(inventoryValue)} suffix=" €" />,
            sub: 'Estimation inventaire actif',
            icon: TrendingUp,
            color: 'text-emerald-600',
            bg: 'bg-emerald-50',
          },
          {
            label: 'Alertes stock faible (≤ 5)',
            value: <AnimatedNumber value={lowStockCount} />,
            sub: lowStockCount === 0 ? 'Tous vos stocks sont confortables' : 'Réapprovisionnement conseillé',
            icon: AlertTriangle,
            color: lowStockCount > 0 ? 'text-amber-600' : 'text-slate-500',
            bg: lowStockCount > 0 ? 'bg-amber-50' : 'bg-slate-100',
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="surface-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-600">{kpi.label}</span>
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${kpi.bg} ${kpi.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className={`mt-2.5 font-display text-3xl font-bold ${kpi.color}`}>{kpi.value}</p>
              <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Filters & Inventory Table */}
      <div className="surface-card rounded-3xl p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher dans vos articles..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-600">
            <Store className="h-3.5 w-3.5 text-sky-600" />
            <span>
              Boutique isolée : <strong className="text-slate-900">{activeShopLabel}</strong> ({filtered.length} article{filtered.length > 1 ? 's' : ''})
            </span>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 py-14 text-center">
            <Store className="mb-3 h-10 w-10 text-sky-500" />
            <p className="font-display text-lg font-bold text-slate-900">
              {myProducts.length === 0
                ? `Votre boutique « ${activeShopLabel} » est prête`
                : 'Aucun article ne correspond à votre recherche'}
            </p>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              {myProducts.length === 0
                ? 'Vous êtes le seul gestionnaire de cet espace. Publiez votre premier article pour le rendre visible sur la marketplace MOSAIK.'
                : 'Essayez un autre mot-clé ou réinitialisez la recherche.'}
            </p>
            <button
              onClick={onCreateClick}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-5 py-2.5 text-sm font-semibold text-white shadow-brand transition hover:brightness-105"
            >
              <Plus className="h-4 w-4" />
              <span>Publier mon premier article</span>
            </button>
          </div>
        ) : (
        <>
          {/* Mobile Touch Cards (< md) */}
          <div className="grid gap-3 md:hidden">
            {filtered.map((p) => {
              const stockVal = p.stock ?? 0;
              return (
                <div
                  key={`m-${String(p.id)}`}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-16 shrink-0 overflow-hidden rounded-xl">
                      <ProductArtwork3D category={p.category} name={p.name} compact />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-display text-sm font-bold leading-snug text-slate-900">
                          {p.name}
                        </p>
                        <span className="shrink-0 font-display text-sm font-bold text-slate-900">
                          {typeof p.price === 'number' ? `${p.price.toFixed(2)} €` : '—'}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                          {p.category}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                            stockVal === 0
                              ? 'border-rose-200 bg-rose-50 text-rose-700'
                              : stockVal <= 5
                              ? 'border-amber-200 bg-amber-50 text-amber-700'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {stockVal} en stock
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-200/80 pt-2.5">
                    <button
                      onClick={() => void handleRestock(p)}
                      disabled={restockingId === p.id}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{restockingId === p.id ? '...' : '+5 Stock'}</span>
                    </button>
                    <button
                      onClick={() => onEditClick(p)}
                      className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-indigo-300 hover:text-indigo-700"
                      title="Modifier"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => onDeleteClick(p)}
                      className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
                      title="Supprimer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-4">Article</th>
                <th className="py-3 pr-4">Boutique</th>
                <th className="py-3 pr-4">Catégorie</th>
                <th className="py-3 pr-4">Prix</th>
                <th className="py-3 pr-4">Disponibilité</th>
                <th className="py-3 text-right">Gestion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => {
                const stockVal = p.stock ?? 0;
                return (
                  <tr key={String(p.id)} className="group transition hover:bg-slate-50/90">
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-3">
                        <div className="w-16 shrink-0 overflow-hidden rounded-xl">
                          <ProductArtwork3D category={p.category} name={p.name} compact />
                        </div>
                        <div>
                          <p className="font-display text-[15px] font-bold text-slate-900">{p.name}</p>
                          <p className="text-xs text-slate-400">Réf. #{p.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 text-sm font-medium text-slate-700">
                      {formatVendorName(p.sellerId)}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {p.category}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 font-display text-[15px] font-bold text-slate-900">
                      {typeof p.price === 'number' ? `${p.price.toFixed(2)} €` : '—'}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                          stockVal === 0
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : stockVal <= 5
                            ? 'border-amber-200 bg-amber-50 text-amber-700'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {stockVal} en stock
                      </span>
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => void handleRestock(p)}
                          disabled={restockingId === p.id}
                          className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                          title="Ajouter +5 unités en stock"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{restockingId === p.id ? '...' : '+5 Stock'}</span>
                        </button>
                        <button
                          onClick={() => onEditClick(p)}
                          className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-indigo-300 hover:text-indigo-700"
                          title="Modifier"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => onDeleteClick(p)}
                          className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
                          title="Supprimer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
        )}
      </div>
    </div>
  );
};
