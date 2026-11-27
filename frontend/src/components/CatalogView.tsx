import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckSquare,
  Code2,
  Edit3,
  Gauge,
  Layers,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Square,
  Store,
  Trash2,
  Zap,
} from 'lucide-react';
import { Tilt3DCard } from './ui/Tilt3DCard';
import { ProductArtwork3D } from './ui/ProductArtwork3D';
import { ProtocolBadge } from './ui/ProtocolBadge';
import { buildProductsGraphQLQuery } from '../lib/api';
import type { ApiCallResult, GraphQLProductField, Product } from '../types/soa';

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
  products: Product[];
  loading: boolean;
  mode: CatalogProtocolMode;
  gqlFields: GraphQLProductField[];
  restTelemetry: ApiCallResult<Product[]> | null;
  gqlTelemetry: ApiCallResult<unknown> | null;
  isAuthenticated: boolean;
  onModeChange: (mode: CatalogProtocolMode) => void;
  onGqlFieldsChange: (fields: GraphQLProductField[]) => void;
  onRefresh: () => void;
  onCompareBoth: () => void;
  onCreateClick: () => void;
  onEditClick: (product: Product) => void;
  onDeleteClick: (product: Product) => void;
  onOrderProduct: (product: Product) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  products,
  loading,
  mode,
  gqlFields,
  restTelemetry,
  gqlTelemetry,
  isAuthenticated,
  onModeChange,
  onGqlFieldsChange,
  onRefresh,
  onCompareBoth,
  onCreateClick,
  onEditClick,
  onDeleteClick,
  onOrderProduct,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedSeller, setSelectedSeller] = useState<string>('ALL');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [showRawPayloads, setShowRawPayloads] = useState(false);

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
    return products.filter((p) => {
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
      if (selectedSeller !== 'ALL' && p.sellerId !== selectedSeller) return false;
      if (inStockOnly && (p.stock ?? 0) <= 0) return false;
      if (q) {
        const matchName = (p.name ?? '').toLowerCase().includes(q);
        const matchSeller = (p.sellerId ?? '').toLowerCase().includes(q);
        const matchCat = (p.category ?? '').toLowerCase().includes(q);
        const matchId = String(p.id).toLowerCase().includes(q);
        return matchName || matchSeller || matchCat || matchId;
      }
      return true;
    });
  }, [products, search, selectedCategory, selectedSeller, inStockOnly]);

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
      {/* Protocol Switcher & Anti Over-Fetching Cockpit */}
      <div className="obsidian-glass rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl font-bold text-white">
                Catalogue Multi-Vendeurs
              </h2>
              <ProtocolBadge protocol={mode === 'REST' ? 'REST' : 'GraphQL'} pulse />
              <ProtocolBadge protocol="Redis" />
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Basculez en direct entre <code className="text-indigo-300">GET /api/v1/products</code> (cache Redis) et{' '}
              <code className="text-fuchsia-300">POST /graphql</code> pour démontrer l’anti over-fetching au jury.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Animated REST <-> GraphQL Switch */}
            <div className="flex items-center rounded-full border border-white/10 bg-[#070B14] p-1">
              {(['REST', 'GraphQL'] as CatalogProtocolMode[]).map((m) => {
                const active = mode === m;
                return (
                  <button
                    key={m}
                    onClick={() => onModeChange(m)}
                    className={`relative rounded-full px-4 py-1.5 font-mono text-xs font-semibold transition-colors ${
                      active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="catalogProtocolPill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className={`absolute inset-0 rounded-full ${
                          m === 'REST'
                            ? 'bg-gradient-to-r from-indigo-600 to-blue-600 shadow-glowIndigo'
                            : 'bg-gradient-to-r from-fuchsia-600 to-indigo-600'
                        }`}
                      />
                    )}
                    <span className="relative z-10">{m === 'REST' ? 'Mode REST' : 'Mode GraphQL'}</span>
                  </button>
                );
              })}
            </div>

            <button
              onClick={onCompareBoth}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
              title="Exécuter REST et GraphQL côte à côte"
            >
              <Gauge className="h-3.5 w-3.5" />
              <span>Benchmark Live</span>
            </button>

            <button
              onClick={onRefresh}
              disabled={loading}
              className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-300 transition hover:border-white/20 hover:text-white"
              title="Rafraîchir"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
            </button>

            <button
              onClick={onCreateClick}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-3.5 py-2 text-xs font-semibold text-white shadow-glowIndigo transition hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
              <span>Nouveau Produit</span>
            </button>
          </div>
        </div>

        {/* Live Anti Over-Fetching Inspector */}
        <div className="mt-5 grid gap-4 rounded-2xl border border-white/[0.07] bg-[#070B14]/85 p-4 lg:grid-cols-12">
          {/* Selectable GraphQL fields */}
          <div className="lg:col-span-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-fuchsia-300">
                <Sparkles className="h-3.5 w-3.5" />
                Projection GraphQL ({gqlFields.length}/6 champs)
              </span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => onGqlFieldsChange(['id', 'name', 'price'])}
                  className="rounded-md border border-fuchsia-400/30 bg-fuchsia-500/10 px-2 py-0.5 font-mono text-[10px] text-fuchsia-200 hover:bg-fuchsia-500/20"
                >
                  Léger (3)
                </button>
                <button
                  onClick={() =>
                    onGqlFieldsChange(['id', 'name', 'price', 'stock', 'sellerId', 'category'])
                  }
                  className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-slate-300 hover:text-white"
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
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] transition ${
                      checked
                        ? 'border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-100'
                        : 'border-white/10 bg-white/[0.02] text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="h-3 w-3 text-fuchsia-300" />
                    ) : (
                      <Square className="h-3 w-3" />
                    )}
                    {label}
                  </button>
                );
              })}
            </div>

            <pre className="max-h-32 overflow-auto rounded-xl border border-white/[0.06] bg-[#0B1020] p-2.5 font-mono text-[11px] leading-relaxed text-cyan-200">
              {liveQuery}
            </pre>
          </div>

          {/* Side-by-side Live Telemetry Comparison */}
          <div className="flex flex-col justify-between gap-3 lg:col-span-7">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/[0.06] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold text-indigo-300">
                    REST · GET /api/v1/products
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">6 champs fixes</span>
                </div>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="font-display text-2xl font-bold text-white">
                    {restTelemetry ? `${restTelemetry.bytes} B` : '—'}
                  </span>
                  <span className="font-mono text-xs text-indigo-300">
                    {restTelemetry ? `${restTelemetry.elapsedMs} ms` : 'En attente'}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[10px] text-slate-400">
                  HTTP {restTelemetry?.status ?? '—'} · Payload complet systématique
                </p>
              </div>

              <div className="rounded-xl border border-fuchsia-400/25 bg-fuchsia-500/[0.06] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold text-fuchsia-300">
                    GraphQL · POST /graphql
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {gqlFields.length} champ(s) choisis
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="font-display text-2xl font-bold text-white">
                    {gqlTelemetry ? `${gqlTelemetry.bytes} B` : '—'}
                  </span>
                  <span className="font-mono text-xs text-fuchsia-300">
                    {gqlTelemetry ? `${gqlTelemetry.elapsedMs} ms` : 'Cliquez Benchmark'}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[10px] text-slate-400">
                  HTTP {gqlTelemetry?.status ?? '—'} · Zéro champ superflu
                </p>
              </div>
            </div>

            {/* Bandwidth delta gauge */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#0B1020] px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <Zap className="h-4 w-4 text-emerald-400" />
                <span className="text-xs text-slate-300">
                  {savedPct !== null ? (
                    savedPct > 0 ? (
                      <>
                        Économie bande passante mesurée :{' '}
                        <strong className="font-mono text-emerald-300">-{savedPct}%</strong> ({restBytes - gqlBytes} octets économisés)
                      </>
                    ) : (
                      <>
                        Enveloppe GraphQL <code className="text-fuchsia-300">{"{\"data\":...}"}</code> — décochez des champs pour réduire le payload !
                      </>
                    )
                  ) : (
                    'Cliquez sur « Benchmark Live » ou décochez des champs pour comparer REST vs GraphQL en direct.'
                  )}
                </span>
              </div>

              <button
                onClick={() => setShowRawPayloads((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-slate-300 hover:border-indigo-400/40 hover:text-white"
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>{showRawPayloads ? 'Masquer JSON' : 'Inspecter JSON'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Optional raw JSON diff viewer */}
        <AnimatePresence>
          {showRawPayloads && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-4 grid gap-4 overflow-hidden lg:grid-cols-2"
            >
              <div className="rounded-xl border border-indigo-400/20 bg-[#070B14] p-3">
                <p className="mb-1.5 font-mono text-[10px] uppercase text-indigo-300">
                  Réponse Brute REST ({restBytes} B)
                </p>
                <pre className="max-h-52 overflow-auto font-mono text-[11px] text-slate-300">
                  {restTelemetry?.rawText
                    ? safePrettyJson(restTelemetry.rawText)
                    : '// Pas encore appelé'}
                </pre>
              </div>
              <div className="rounded-xl border border-fuchsia-400/20 bg-[#070B14] p-3">
                <p className="mb-1.5 font-mono text-[10px] uppercase text-fuchsia-300">
                  Réponse Brute GraphQL ({gqlBytes} B)
                </p>
                <pre className="max-h-52 overflow-auto font-mono text-[11px] text-slate-300">
                  {gqlTelemetry?.rawText
                    ? safePrettyJson(gqlTelemetry.rawText)
                    : '// Basculez en GraphQL ou lancez Benchmark Live'}
                </pre>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Multi-Vendor Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher produit, vendeur, catégorie..."
              className="w-full rounded-xl border border-white/10 bg-[#0D1322] py-2 pl-10 pr-3.5 text-xs text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  selectedCategory === cat
                    ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-100'
                    : 'border-white/10 bg-[#0D1322] text-slate-400 hover:border-white/20 hover:text-white'
                }`}
              >
                {cat === 'ALL' ? 'Toutes catégories' : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0D1322] px-3 py-1.5">
            <Store className="h-3.5 w-3.5 text-cyan-400" />
            <select
              value={selectedSeller}
              onChange={(e) => setSelectedSeller(e.target.value)}
              className="bg-transparent text-xs text-slate-200 focus:outline-none"
            >
              {sellers.map((s) => (
                <option key={s} value={s} className="bg-[#0D1322] text-white">
                  {s === 'ALL' ? 'Tous vendeurs' : s}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => setInStockOnly((v) => !v)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              inStockOnly
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                : 'border-white/10 bg-[#0D1322] text-slate-400 hover:text-white'
            }`}
          >
            En stock uniquement
          </button>
        </div>
      </div>

      {/* Product Grid */}
      {loading && products.length === 0 ? (
        <div className="obsidian-glass flex flex-col items-center justify-center rounded-3xl py-20">
          <Loader2 className="mb-3 h-8 w-8 animate-spin text-indigo-400" />
          <p className="text-sm text-slate-300">Chargement du catalogue en direct...</p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="obsidian-glass flex flex-col items-center justify-center rounded-3xl py-16 text-center">
          <Package className="mb-3 h-10 w-10 text-slate-600" />
          <p className="font-display text-base font-semibold text-white">
            Aucun produit trouvé
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-400">
            Modifiez vos filtres ou créez un nouveau produit dans le catalogue PostgreSQL via{' '}
            <code className="text-indigo-300">POST /api/v1/products</code>.
          </p>
          <button
            onClick={onCreateClick}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            <span>Ajouter un premier produit</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product, idx) => {
            const stockVal = product.stock;
            const stockKnown = typeof stockVal === 'number';
            const stockBadge = !stockKnown
              ? 'border-slate-500/30 bg-slate-500/10 text-slate-400'
              : stockVal === 0
              ? 'border-rose-500/35 bg-rose-500/15 text-rose-300'
              : stockVal <= 5
              ? 'border-amber-500/35 bg-amber-500/15 text-amber-300'
              : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300';

            return (
              <motion.div
                key={String(product.id)}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: Math.min(idx * 0.04, 0.25) }}
              >
                <Tilt3DCard maxTilt={8}>
                  <div className="obsidian-glass group flex h-full flex-col justify-between rounded-2xl p-4">
                    <div>
                      <ProductArtwork3D category={product.category} name={product.name} />

                      <div className="mt-3.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-indigo-200">
                          <Layers className="h-3 w-3 text-indigo-400" />
                          {product.category ?? 'Non projeté'}
                        </span>
                        <span className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${stockBadge}`}>
                          {stockKnown ? `${stockVal} en stock` : 'stock omis'}
                        </span>
                      </div>

                      <h3 className="mt-3 font-display text-lg font-bold text-white line-clamp-1">
                        {product.name ?? `Produit #${product.id}`}
                      </h3>

                      <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
                        <span className="flex items-center gap-1.5 font-mono text-[11px]">
                          <Store className="h-3.5 w-3.5 text-cyan-400" />
                          {product.sellerId ?? 'sellerId omis'}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">ID #{product.id}</span>
                      </div>
                    </div>

                    <div className="mt-4 border-t border-white/[0.07] pt-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-mono text-[10px] uppercase text-slate-500">Prix unitaire</p>
                          <p className="font-display text-xl font-bold text-white">
                            {typeof product.price === 'number'
                              ? `${product.price.toFixed(2)} €`
                              : '—'}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => onEditClick(product)}
                            title={isAuthenticated ? 'Modifier' : 'Connexion JWT requise pour modifier'}
                            className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-300 transition hover:border-indigo-400/40 hover:text-white"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteClick(product)}
                            title={isAuthenticated ? 'Supprimer' : 'Connexion JWT requise pour supprimer'}
                            className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-300 transition hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => onOrderProduct(product)}
                            disabled={stockKnown && stockVal <= 0}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-3.5 py-2 text-xs font-semibold text-white shadow-glowIndigo transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <ShoppingBag className="h-3.5 w-3.5" />
                            <span>Commander</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </Tilt3DCard>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
