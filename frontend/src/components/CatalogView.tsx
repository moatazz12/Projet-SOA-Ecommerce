import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpDown,
  Check,
  CheckSquare,
  Code2,
  Edit3,
  Eye,
  Gauge,
  Layers,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Square,
  Store,
  Trash2,
  Zap,
} from 'lucide-react';
import { Tilt3DCard } from './ui/Tilt3DCard';
import { ProductArtwork3D } from './ui/ProductArtwork3D';
import { ProtocolBadge } from './ui/ProtocolBadge';
import { AnimatedNumber } from './ui/AnimatedNumber';
import { ModernSelect } from './ui/ModernSelect';
import { ProductDetailModal } from './ProductDetailModal';
import { buildProductsGraphQLQuery } from '../lib/api';
import { formatVendorName } from '../lib/roles';
import type { ApiCallResult, GraphQLProductField, Product, UserRole } from '../types/soa';

export type CatalogProtocolMode = 'REST' | 'GraphQL';

const ALL_GQL_FIELDS: Array<{ field: GraphQLProductField; label: string; required?: boolean }> = [
  { field: 'id', label: 'id', required: true },
  { field: 'name', label: 'name' },
  { field: 'price', label: 'price' },
  { field: 'stock', label: 'stock' },
  { field: 'sellerId', label: 'sellerId' },
  { field: 'category', label: 'category' },
];

function safePrettyJson(raw?: string): string {
  if (!raw) return '';
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

interface CatalogViewProps {
  role: UserRole;
  currentSellerId?: string;
  products: Product[];
  loading: boolean;
  mode: CatalogProtocolMode;
  gqlFields: GraphQLProductField[];
  restTelemetry: ApiCallResult<Product[]> | null;
  gqlTelemetry: ApiCallResult<unknown> | null;
  onModeChange: (mode: CatalogProtocolMode) => void;
  onGqlFieldsChange: (fields: GraphQLProductField[]) => void;
  onRefresh: () => void;
  onCompareBoth: () => void;
  onCreateClick: () => void;
  onEditClick: (product: Product) => void;
  onDeleteClick: (product: Product) => void;
  onAddToCart: (product: Product, quantity?: number) => void;
  onOrderProduct: (product: Product) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  role,
  currentSellerId,
  products,
  loading,
  mode,
  gqlFields,
  restTelemetry,
  gqlTelemetry,
  onModeChange,
  onGqlFieldsChange,
  onRefresh,
  onCompareBoth,
  onCreateClick,
  onEditClick,
  onDeleteClick,
  onAddToCart,
  onOrderProduct,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedSeller, setSelectedSeller] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'stock_desc'>('featured');
  const [showTechPanel, setShowTechPanel] = useState(role === 'ADMIN');
  const [showRawPayloads, setShowRawPayloads] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const triggerAddFromCard = (product: Product, e: React.MouseEvent) => {
    e.stopPropagation();
    onAddToCart(product, 1);
    const idKey = String(product.id);
    setJustAddedId(idKey);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === idKey ? null : curr));
    }, 1200);
  };

  const isAdmin = role === 'ADMIN';
  const canManageCatalog = role === 'ADMIN' || role === 'SELLER';

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['ALL', ...Array.from(set).sort()];
  }, [products]);

  const sellers = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.sellerId) set.add(p.sellerId);
    });
    return ['ALL', ...Array.from(set).sort()];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
      if (selectedSeller !== 'ALL' && p.sellerId !== selectedSeller) return false;
      if (q) {
        const matchName = (p.name ?? '').toLowerCase().includes(q);
        const matchSeller = (p.sellerId ?? '').toLowerCase().includes(q);
        const matchVendor = formatVendorName(p.sellerId).toLowerCase().includes(q);
        const matchCat = (p.category ?? '').toLowerCase().includes(q);
        const matchId = String(p.id).toLowerCase().includes(q);
        return matchName || matchSeller || matchVendor || matchCat || matchId;
      }
      return true;
    });
    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
    }
    if (sortBy === 'stock_desc') {
      return [...list].sort((a, b) => (b.stock ?? 0) - (a.stock ?? 0));
    }
    return list;
  }, [products, search, selectedCategory, selectedSeller, sortBy]);

  const toggleField = (field: GraphQLProductField) => {
    if (field === 'id') return;
    if (gqlFields.includes(field)) {
      const next = gqlFields.filter((f) => f !== field);
      if (next.length > 0) onGqlFieldsChange(next);
    } else {
      onGqlFieldsChange([...gqlFields, field]);
    }
  };

  const liveQuery = buildProductsGraphQLQuery(gqlFields);
  const restBytes = restTelemetry?.bytes ?? 0;
  const gqlBytes = gqlTelemetry?.bytes ?? 0;
  const savedPct =
    restBytes > 0 && gqlBytes > 0
      ? Math.round(((restBytes - gqlBytes) / restBytes) * 100)
      : null;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="surface-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
                {isAdmin ? 'Catalogue & Comparateur REST / GraphQL' : 'Nos Articles Disponibles'}
              </h2>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 text-sm font-semibold text-slate-700">
                <AnimatedNumber value={filteredProducts.length} /> article(s)
              </span>
              {isAdmin && showTechPanel && (
                <ProtocolBadge protocol={mode === 'REST' ? 'REST' : 'GraphQL'} pulse />
              )}
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {isAdmin
                ? 'Basculez entre REST (/api/v1/products) et GraphQL (/graphql) ou gérez le catalogue.'
                : 'Parcourez toutes nos boutiques partenaires et ajoutez vos articles favoris en un clic.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                onClick={() => setShowTechPanel((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                  showTechPanel
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>{showTechPanel ? 'Masquer REST / GraphQL' : 'Mode REST ↔ GraphQL'}</span>
              </button>
            )}

            <button
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-600 transition hover:border-indigo-300 hover:text-indigo-700"
              title="Actualiser les produits"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-indigo-600' : ''}`} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>

            {canManageCatalog && (
              <button
                onClick={onCreateClick}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-brand transition hover:brightness-105"
              >
                <Plus className="h-4 w-4" />
                <span>Nouveau Produit</span>
              </button>
            )}
          </div>
        </div>

        {/* Technical REST <-> GraphQL Anti Over-Fetching Inspector (ADMIN ONLY) */}
        <AnimatePresence>
          {isAdmin && showTechPanel && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-5 space-y-4 border-t border-slate-200 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center rounded-full border border-slate-200 bg-slate-100 p-1">
                    {(['REST', 'GraphQL'] as CatalogProtocolMode[]).map((m) => {
                      const active = mode === m;
                      return (
                        <button
                          key={m}
                          onClick={() => onModeChange(m)}
                          className={`relative rounded-full px-4 py-1.5 font-mono text-xs font-semibold transition-colors ${
                            active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="catalogProtocolPill"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className={`absolute inset-0 rounded-full ${
                                m === 'REST'
                                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 shadow-brand'
                                  : 'bg-gradient-to-r from-fuchsia-600 to-indigo-600 shadow-brand'
                              }`}
                            />
                          )}
                          <span className="relative z-10">
                            {m === 'REST' ? 'Mode REST' : 'Mode GraphQL'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    onClick={onCompareBoth}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-700 transition hover:bg-sky-100"
                  >
                    <Gauge className="h-3.5 w-3.5" />
                    <span>Benchmark Live REST vs GraphQL</span>
                  </button>
                </div>

                <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-fuchsia-700">
                        <Sparkles className="h-3.5 w-3.5" />
                        Projection GraphQL ({gqlFields.length}/6)
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => onGqlFieldsChange(['id', 'name', 'price'])}
                          className="rounded-md border border-fuchsia-200 bg-fuchsia-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-fuchsia-700 hover:bg-fuchsia-100"
                        >
                          Léger (3)
                        </button>
                        <button
                          onClick={() =>
                            onGqlFieldsChange([
                              'id',
                              'name',
                              'price',
                              'stock',
                              'sellerId',
                              'category',
                            ])
                          }
                          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600 hover:text-slate-900"
                        >
                          Complet (6)
                        </button>
                      </div>
                    </div>

                    <div className="mb-3 flex flex-wrap gap-1.5">
                      {ALL_GQL_FIELDS.map(({ field, label, required }) => {
                        const checked = gqlFields.includes(field);
                        return (
                          <button
                            key={field}
                            type="button"
                            disabled={required}
                            onClick={() => toggleField(field)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                              checked
                                ? 'border-fuchsia-300 bg-fuchsia-50 text-fuchsia-800'
                                : 'border-slate-200 bg-white text-slate-400 hover:text-slate-700'
                            }`}
                          >
                            {checked ? (
                              <CheckSquare className="h-3 w-3 text-fuchsia-600" />
                            ) : (
                              <Square className="h-3 w-3" />
                            )}
                            {label}
                          </button>
                        );
                      })}
                    </div>

                    <pre className="max-h-32 overflow-auto rounded-xl border border-slate-200 bg-white p-2.5 font-mono text-[11px] leading-relaxed text-slate-800">
                      {liveQuery}
                    </pre>
                  </div>

                  <div className="flex flex-col justify-between gap-3 lg:col-span-7">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-indigo-200 bg-white p-3.5 shadow-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] font-semibold text-indigo-700">
                            REST · GET /api/v1/products
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">6 champs fixes</span>
                        </div>
                        <div className="mt-2 flex items-baseline gap-3">
                          <span className="font-display text-2xl font-bold text-slate-900">
                            {restTelemetry ? `${restTelemetry.bytes} B` : '—'}
                          </span>
                          <span className="font-mono text-xs font-semibold text-indigo-600">
                            {restTelemetry ? `${restTelemetry.elapsedMs} ms` : 'En attente'}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-[10px] text-slate-500">
                          HTTP {restTelemetry?.status ?? '—'} · Payload complet systématique
                        </p>
                      </div>

                      <div className="rounded-xl border border-fuchsia-200 bg-white p-3.5 shadow-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] font-semibold text-fuchsia-700">
                            GraphQL · POST /graphql
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {gqlFields.length} champ(s) choisis
                          </span>
                        </div>
                        <div className="mt-2 flex items-baseline gap-3">
                          <span className="font-display text-2xl font-bold text-slate-900">
                            {gqlTelemetry ? `${gqlTelemetry.bytes} B` : '—'}
                          </span>
                          <span className="font-mono text-xs font-semibold text-fuchsia-600">
                            {gqlTelemetry ? `${gqlTelemetry.elapsedMs} ms` : 'Cliquez Benchmark'}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-[10px] text-slate-500">
                          HTTP {gqlTelemetry?.status ?? '—'} · Zéro champ superflu
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <Zap className="h-4 w-4 text-emerald-600" />
                        <span className="text-xs text-slate-700">
                          {savedPct !== null ? (
                            savedPct > 0 ? (
                              <>
                                Économie bande passante :{' '}
                                <strong className="font-mono text-emerald-700">-{savedPct}%</strong> (
                                {restBytes - gqlBytes} octets économisés)
                              </>
                            ) : (
                              <>
                                Décochez des champs ci-contre pour observer l’anti over-fetching en direct.
                              </>
                            )
                          ) : (
                            'Lancez « Benchmark Live » pour comparer la taille réelle REST vs GraphQL.'
                          )}
                        </span>
                      </div>

                      <button
                        onClick={() => setShowRawPayloads((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-700 hover:border-indigo-300"
                      >
                        <Code2 className="h-3.5 w-3.5" />
                        <span>{showRawPayloads ? 'Masquer JSON' : 'Inspecter JSON'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <AnimatePresence>
                  {showRawPayloads && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="grid gap-4 overflow-hidden lg:grid-cols-2"
                    >
                      <div className="rounded-xl border border-indigo-200 bg-slate-50 p-3">
                        <p className="mb-1.5 font-mono text-[10px] font-bold uppercase text-indigo-700">
                          Réponse Brute REST ({restBytes} B)
                        </p>
                        <pre className="max-h-48 overflow-auto font-mono text-[11px] text-slate-800">
                          {restTelemetry?.rawText
                            ? safePrettyJson(restTelemetry.rawText)
                            : '// Pas encore appelé'}
                        </pre>
                      </div>
                      <div className="rounded-xl border border-fuchsia-200 bg-slate-50 p-3">
                        <p className="mb-1.5 font-mono text-[10px] font-bold uppercase text-fuchsia-700">
                          Réponse Brute GraphQL ({gqlBytes} B)
                        </p>
                        <pre className="max-h-48 overflow-auto font-mono text-[11px] text-slate-800">
                          {gqlTelemetry?.rawText
                            ? safePrettyJson(gqlTelemetry.rawText)
                            : '// Basculez en GraphQL ou lancez Benchmark Live'}
                        </pre>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Multi-Vendor Filter Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full sm:min-w-[230px] sm:max-w-sm sm:flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un article, une boutique..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto py-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
                  selectedCategory === cat
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700'
                }`}
              >
                {cat === 'ALL' ? 'Toutes catégories' : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2.5">
          <ModernSelect
            fullWidth
            value={selectedSeller}
            onChange={setSelectedSeller}
            icon={<Store className="h-4 w-4 text-indigo-600" />}
            className="sm:w-auto sm:min-w-[190px]"
            options={sellers.map((s) => ({
              value: s,
              label: s === 'ALL' ? 'Toutes les boutiques' : formatVendorName(s),
            }))}
          />

          <ModernSelect
            fullWidth
            alignRight
            value={sortBy}
            onChange={(v) => setSortBy(v as 'featured' | 'price_asc' | 'price_desc' | 'stock_desc')}
            icon={<ArrowUpDown className="h-4 w-4 text-indigo-600" />}
            className="sm:w-auto sm:min-w-[175px]"
            options={[
              { value: 'featured', label: 'Tri : Pertinence' },
              { value: 'price_asc', label: 'Prix croissant' },
              { value: 'price_desc', label: 'Prix décroissant' },
              { value: 'stock_desc', label: 'Plus disponibles' },
            ]}
          />
        </div>
      </div>

      {/* Full-Width Responsive Grid (up to 5 cols on ultra-wide) */}
      {loading && products.length === 0 ? (
        <div className="surface-card flex flex-col items-center justify-center rounded-3xl py-20">
          <Loader2 className="mb-3 h-8 w-8 animate-spin text-indigo-600" />
          <p className="text-sm font-medium text-slate-600">Chargement du catalogue...</p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="surface-card flex flex-col items-center justify-center rounded-3xl py-16 text-center">
          <Package className="mb-3 h-10 w-10 text-slate-300" />
          <p className="font-display text-base font-bold text-slate-900">Aucun article trouvé</p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Ajustez vos critères de recherche ou explorez une autre catégorie.
          </p>
          {canManageCatalog && (
            <button
              onClick={onCreateClick}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span>Ajouter un produit</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {filteredProducts.map((product, idx) => {
            const stockVal = product.stock;
            const stockKnown = typeof stockVal === 'number';
            const stockBadge = !stockKnown
              ? 'border-slate-200 bg-slate-100 text-slate-500'
              : stockVal === 0
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : stockVal <= 5
              ? 'border-amber-200 bg-amber-50 text-amber-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700';

            const directionalOrigins = [
              { x: -34, y: 12, rotateY: 14, rotateX: 0 },
              { x: 0, y: 34, rotateY: 0, rotateX: -12 },
              { x: 34, y: 12, rotateY: -14, rotateX: 0 },
              { x: -16, y: -24, rotateY: 8, rotateX: 12 },
            ];
            const enterFrom = directionalOrigins[idx % directionalOrigins.length];

            return (
              <motion.div
                key={String(product.id)}
                style={{ perspective: 1000 }}
                initial={{
                  opacity: 0,
                  x: enterFrom.x,
                  y: enterFrom.y,
                  rotateY: enterFrom.rotateY,
                  rotateX: enterFrom.rotateX,
                  scale: 0.94,
                }}
                animate={{
                  opacity: 1,
                  x: 0,
                  y: 0,
                  rotateY: 0,
                  rotateX: 0,
                  scale: 1,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 210,
                  damping: 22,
                  delay: Math.min(idx * 0.065, 0.72),
                }}
              >
                <Tilt3DCard maxTilt={6} glowColor="rgba(79, 70, 229, 0.14)">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedProduct(product)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedProduct(product);
                      }
                    }}
                    className="surface-card group flex h-full cursor-pointer flex-col justify-between rounded-2xl p-4 transition-all duration-300 hover:border-indigo-200 hover:shadow-card-hover"
                  >
                    <div>
                      <div className="relative">
                        <ProductArtwork3D category={product.category} name={product.name} animIndex={idx} />
                        <span className="pointer-events-none absolute right-2.5 top-2.5 z-20 inline-flex items-center gap-1 rounded-full border border-indigo-200/80 bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 opacity-0 shadow-sm backdrop-blur-sm transition-all duration-200 group-hover:opacity-100">
                          <Eye className="h-3 w-3" />
                          <span>Voir détails</span>
                        </span>
                      </div>

                      <div className="mt-3.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200/80 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                          <Layers className="h-3 w-3" />
                          {product.category ?? 'Général'}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${stockBadge}`}
                        >
                          {stockKnown
                            ? stockVal > 0
                              ? `${stockVal} disponibles`
                              : 'Rupture'
                            : 'Non affiché'}
                        </span>
                      </div>

                      <h3 className="mt-3 line-clamp-2 font-display text-[17px] font-bold leading-snug text-slate-900 transition-colors group-hover:text-indigo-700">
                        {product.name ?? `Produit #${product.id}`}
                      </h3>

                      <div className="mt-1.5 flex items-center justify-between text-sm text-slate-500">
                        <span className="flex items-center gap-1.5 font-medium text-slate-600">
                          <Store className="h-4 w-4 text-sky-600" />
                          {product.sellerId ? formatVendorName(product.sellerId) : 'Boutique partenaire'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-3.5">
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Prix
                          </p>
                          <p className="font-display text-2xl font-bold text-slate-900">
                            {typeof product.price === 'number'
                              ? `${product.price.toFixed(2)} €`
                              : '—'}
                          </p>
                        </div>

                        {(() => {
                          const isAdded = justAddedId === String(product.id);
                          const isOwnProduct = !currentSellerId || product.sellerId === currentSellerId;
                          const canEditThisProduct = isAdmin || (role === 'SELLER' && isOwnProduct);

                          if (canManageCatalog && canEditThisProduct) {
                            return (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onEditClick(product);
                                  }}
                                  title="Modifier"
                                  className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteClick(product);
                                  }}
                                  title="Supprimer"
                                  className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    if (isAdmin) {
                                      e.stopPropagation();
                                      onOrderProduct(product);
                                    } else {
                                      triggerAddFromCard(product, e);
                                    }
                                  }}
                                  disabled={stockKnown && stockVal <= 0}
                                  className={`group/add inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-white transition-all duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 ${
                                    isAdded
                                      ? 'bg-emerald-600 shadow-[0_8px_20px_-6px_rgba(5,150,105,0.55)]'
                                      : 'bg-gradient-to-r from-indigo-600 to-sky-600 shadow-sm hover:-translate-y-0.5 hover:scale-[1.04] hover:shadow-[0_10px_24px_-6px_rgba(79,70,229,0.58)] hover:ring-2 hover:ring-indigo-400/40'
                                  }`}
                                >
                                  {isAdded ? (
                                    <Check className="h-4 w-4" />
                                  ) : (
                                    <ShoppingBag className="h-4 w-4 transition-transform duration-200 group-hover/add:-rotate-12 group-hover/add:scale-110" />
                                  )}
                                  <span>{isAdmin ? 'Tester' : isAdded ? 'Ajouté' : 'Panier'}</span>
                                </button>
                              </div>
                            );
                          }

                          return (
                            <button
                              type="button"
                              onClick={(e) => triggerAddFromCard(product, e)}
                              disabled={stockKnown && stockVal <= 0}
                              className={`group/add inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white transition-all duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 ${
                                isAdded
                                  ? 'bg-emerald-600 shadow-[0_8px_20px_-6px_rgba(5,150,105,0.55)]'
                                  : 'bg-gradient-to-r from-indigo-600 to-sky-600 shadow-sm hover:-translate-y-0.5 hover:scale-[1.04] hover:from-indigo-500 hover:to-sky-500 hover:shadow-[0_10px_24px_-6px_rgba(79,70,229,0.58)] hover:ring-2 hover:ring-indigo-400/40'
                              }`}
                            >
                              {isAdded ? (
                                <Check className="h-4 w-4" />
                              ) : (
                                <ShoppingCart className="h-4 w-4 transition-transform duration-200 group-hover/add:-rotate-12 group-hover/add:scale-110" />
                              )}
                              <span>{isAdded ? 'Ajouté !' : 'Ajouter'}</span>
                            </button>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                </Tilt3DCard>
              </motion.div>
            );
          })}
        </div>
      )}

      <ProductDetailModal
        product={selectedProduct}
        allProducts={products}
        onClose={() => setSelectedProduct(null)}
        onSelectProduct={(p) => setSelectedProduct(p)}
        onAddToCart={onAddToCart}
      />
    </div>
  );
};
