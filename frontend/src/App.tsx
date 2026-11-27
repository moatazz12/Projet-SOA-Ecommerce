import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Navbar } from './components/Navbar';
import { HeroBanner } from './components/HeroBanner';
import { AuthModal } from './components/AuthModal';
import { CatalogView, type CatalogProtocolMode } from './components/CatalogView';
import { ProductFormModal } from './components/ProductFormModal';
import { SagaCheckoutView } from './components/SagaCheckoutView';
import { DashboardView } from './components/DashboardView';
import { SecurityLabView } from './components/SecurityLabView';
import { ToastContainer } from './components/ui/ToastContainer';
import {
  getStoredApiBaseUrl,
  getStoredSession,
  setStoredApiBaseUrl,
  setStoredSession,
  soaApi,
} from './lib/api';
import type {
  ActiveTab,
  ApiCallResult,
  AuthSession,
  GatewayHealth,
  GraphQLProductField,
  NotificationItem,
  Order,
  Product,
  ProductPayload,
  ResilienceStatus,
  ToastItem,
} from './types/soa';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('catalog');
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(() => getStoredApiBaseUrl());
  const [session, setSession] = useState<AuthSession | null>(() => getStoredSession());

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);

  const [catalogMode, setCatalogMode] = useState<CatalogProtocolMode>('REST');
  const [gqlFields, setGqlFields] = useState<GraphQLProductField[]>([
    'id',
    'name',
    'price',
    'stock',
    'sellerId',
    'category',
  ]);

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [restTelemetry, setRestTelemetry] = useState<ApiCallResult<Product[]> | null>(null);
  const [gqlTelemetry, setGqlTelemetry] = useState<ApiCallResult<unknown> | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [resilienceStatus, setResilienceStatus] = useState<ResilienceStatus | null>(null);
  const [gatewayHealth, setGatewayHealth] = useState<GatewayHealth | null>(null);
  const [gatewayOnline, setGatewayOnline] = useState<boolean | null>(null);

  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshingDashboard, setRefreshingDashboard] = useState(false);
  const [preselectedProductId, setPreselectedProductId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (tone: ToastItem['tone'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchProducts = useCallback(
    async (modeOverride?: CatalogProtocolMode, fieldsOverride?: GraphQLProductField[]) => {
      const mode = modeOverride ?? catalogMode;
      const fields = fieldsOverride ?? gqlFields;
      setLoadingProducts(true);

      if (mode === 'REST') {
        const res = await soaApi.getProductsRest(apiBaseUrl, session?.token);
        setRestTelemetry(res);
        if (res.ok && Array.isArray(res.data)) {
          setProducts(res.data);
        }
      } else {
        const res = await soaApi.getProductsGraphQL(fields, apiBaseUrl, session?.token);
        setGqlTelemetry(res);
        const list = res.data?.data?.allProducts;
        if (res.ok && Array.isArray(list)) {
          setProducts(list);
        }
      }
      setLoadingProducts(false);
    },
    [apiBaseUrl, catalogMode, gqlFields, session?.token]
  );

  const handleCompareRestVsGraphQL = useCallback(async () => {
    setLoadingProducts(true);
    const [restRes, gqlRes] = await Promise.all([
      soaApi.getProductsRest(apiBaseUrl, session?.token),
      soaApi.getProductsGraphQL(gqlFields, apiBaseUrl, session?.token),
    ]);
    setRestTelemetry(restRes);
    setGqlTelemetry(gqlRes);

    if (catalogMode === 'REST' && restRes.ok && Array.isArray(restRes.data)) {
      setProducts(restRes.data);
    } else if (gqlRes.ok && Array.isArray(gqlRes.data?.data?.allProducts)) {
      setProducts(gqlRes.data.data.allProducts);
    }
    setLoadingProducts(false);

    if (restRes.ok && gqlRes.ok) {
      const diff = restRes.bytes - gqlRes.bytes;
      pushToast(
        'info',
        'Benchmark REST vs GraphQL mesuré',
        `REST: ${restRes.bytes} B (${restRes.elapsedMs}ms) vs GraphQL: ${gqlRes.bytes} B (${gqlRes.elapsedMs}ms)${
          diff > 0 ? ` — ${diff} B économisés` : ''
        }.`
      );
    }
  }, [apiBaseUrl, catalogMode, gqlFields, pushToast, session?.token]);

  const fetchObservabilityData = useCallback(async () => {
    setRefreshingDashboard(true);
    const healthRes = await soaApi.getGatewayHealth(apiBaseUrl);
    setGatewayOnline(healthRes.ok);
    if (healthRes.ok && healthRes.data) {
      setGatewayHealth(healthRes.data);
    }

    if (session?.token) {
      const [ordersRes, notifRes, resilienceRes] = await Promise.all([
        soaApi.getOrders(apiBaseUrl, session.token),
        soaApi.getNotifications(apiBaseUrl, session.token),
        soaApi.getResilienceStatus(apiBaseUrl, session.token),
      ]);
      if (ordersRes.ok && Array.isArray(ordersRes.data)) {
        setOrders([...ordersRes.data].sort((a, b) => b.id - a.id));
      }
      if (notifRes.ok && Array.isArray(notifRes.data)) {
        setNotifications(notifRes.data);
      }
      if (resilienceRes.ok && resilienceRes.data) {
        setResilienceStatus(resilienceRes.data);
      }
    }
    setRefreshingDashboard(false);
  }, [apiBaseUrl, session?.token]);

  // Initial load & reload on baseUrl/session changes
  useEffect(() => {
    void fetchProducts();
    void fetchObservabilityData();
  }, [fetchProducts, fetchObservabilityData]);

  // Real-time auto-polling for observability
  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      void fetchObservabilityData();
    }, 5000);
    return () => window.clearInterval(id);
  }, [autoRefresh, fetchObservabilityData]);

  const handleApiBaseUrlChange = (url: string) => {
    setApiBaseUrl(url);
    setStoredApiBaseUrl(url);
    pushToast(
      'info',
      'Cible API Gateway mise à jour',
      url ? `Appels directs vers ${url}` : 'Reverse proxy Nginx relatif (/api/*) activé'
    );
  };

  const handleAuthenticated = (newSession: AuthSession) => {
    setSession(newSession);
    setStoredSession(newSession);
  };

  const handleLogout = () => {
    setSession(null);
    setStoredSession(null);
    setOrders([]);
    setNotifications([]);
    setResilienceStatus(null);
    pushToast('info', 'Session JWT révoquée', 'Les routes protégées renverront désormais HTTP 401.');
  };

  const handleOpenCreateProduct = () => {
    if (!session) {
      pushToast('warning', 'Connexion JWT requise', 'POST /api/v1/products est protégé par la Gateway.');
      setAuthModalOpen(true);
      return;
    }
    setEditingProduct(null);
    setProductModalOpen(true);
  };

  const handleOpenEditProduct = (product: Product) => {
    if (!session) {
      pushToast('warning', 'Connexion JWT requise', 'PUT /api/v1/products/{id} exige un Bearer token.');
      setAuthModalOpen(true);
      return;
    }
    setEditingProduct(product);
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (payload: ProductPayload, editId?: number | string) => {
    if (!session) return;
    setSavingProduct(true);
    const res =
      editId !== undefined
        ? await soaApi.updateProduct(editId, payload, apiBaseUrl, session.token)
        : await soaApi.createProduct(payload, apiBaseUrl, session.token);
    setSavingProduct(false);

    if (res.ok) {
      setProductModalOpen(false);
      pushToast(
        'success',
        editId !== undefined ? `Produit #${editId} mis à jour` : 'Produit créé avec succès',
        `Cache Redis invalidé automatiquement (${res.elapsedMs} ms).`
      );
      await fetchProducts();
    } else {
      pushToast(
        'error',
        `Erreur HTTP ${res.status}`,
        String(res.errorBody?.message ?? 'Échec lors de la sauvegarde du produit.')
      );
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!session) {
      pushToast('warning', 'Connexion JWT requise', 'DELETE /api/v1/products/{id} exige un Bearer token.');
      setAuthModalOpen(true);
      return;
    }
    const res = await soaApi.deleteProduct(product.id, apiBaseUrl, session.token);
    if (res.ok) {
      pushToast('success', `Produit #${product.id} supprimé`, 'Catalogue et cache Redis synchronisés.');
      await fetchProducts();
    } else {
      pushToast(
        'error',
        `Suppression refusée (HTTP ${res.status})`,
        String(res.errorBody?.message ?? 'Erreur lors de la suppression.')
      );
    }
  };

  const handleOrderProduct = (product: Product) => {
    setPreselectedProductId(String(product.id));
    setActiveTab('saga');
  };

  const handleCatalogModeChange = (mode: CatalogProtocolMode) => {
    setCatalogMode(mode);
    void fetchProducts(mode, gqlFields);
  };

  const handleGqlFieldsChange = (fields: GraphQLProductField[]) => {
    setGqlFields(fields);
    if (catalogMode === 'GraphQL') {
      void fetchProducts('GraphQL', fields);
    } else {
      void soaApi.getProductsGraphQL(fields, apiBaseUrl, session?.token).then(setGqlTelemetry);
    }
  };

  const handleOrderExecuted = async () => {
    // Always fetch fresh REST stock + observability data so stock delta is immediately accurate
    await Promise.all([fetchProducts('REST'), fetchObservabilityData()]);
    if (catalogMode === 'GraphQL') {
      await fetchProducts('GraphQL', gqlFields);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        session={session}
        gatewayOnline={gatewayOnline}
        apiBaseUrl={apiBaseUrl}
        onApiBaseUrlChange={handleApiBaseUrlChange}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {activeTab === 'catalog' && (
          <HeroBanner
            productsCount={products.length}
            ordersCount={orders.length}
            circuitBreakerState={resilienceStatus?.circuitBreaker.state ?? 'CLOSED'}
            onNavigate={setActiveTab}
          />
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
          >
            {activeTab === 'catalog' && (
              <CatalogView
                products={products}
                loading={loadingProducts}
                mode={catalogMode}
                gqlFields={gqlFields}
                restTelemetry={restTelemetry}
                gqlTelemetry={gqlTelemetry}
                isAuthenticated={Boolean(session)}
                onModeChange={handleCatalogModeChange}
                onGqlFieldsChange={handleGqlFieldsChange}
                onRefresh={() => void fetchProducts()}
                onCompareBoth={() => void handleCompareRestVsGraphQL()}
                onCreateClick={handleOpenCreateProduct}
                onEditClick={handleOpenEditProduct}
                onDeleteClick={(p) => void handleDeleteProduct(p)}
                onOrderProduct={handleOrderProduct}
              />
            )}

            {activeTab === 'saga' && (
              <SagaCheckoutView
                products={products}
                preselectedProductId={preselectedProductId}
                session={session}
                apiBaseUrl={apiBaseUrl}
                resilienceStatus={resilienceStatus}
                onOpenAuthModal={() => setAuthModalOpen(true)}
                onOrderExecuted={handleOrderExecuted}
                onNotify={pushToast}
              />
            )}

            {activeTab === 'observability' && (
              <DashboardView
                products={products}
                orders={orders}
                notifications={notifications}
                resilienceStatus={resilienceStatus}
                gatewayHealth={gatewayHealth}
                session={session}
                autoRefresh={autoRefresh}
                refreshing={refreshingDashboard}
                onToggleAutoRefresh={() => setAutoRefresh((v) => !v)}
                onManualRefresh={() => void fetchObservabilityData()}
                onOpenAuthModal={() => setAuthModalOpen(true)}
              />
            )}

            {activeTab === 'security' && (
              <SecurityLabView
                session={session}
                apiBaseUrl={apiBaseUrl}
                onAuthenticated={handleAuthenticated}
                onLogout={handleLogout}
                onNotify={pushToast}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="mt-14 border-t border-white/[0.06] py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <span className="font-mono">
            AETHERIA SOA · Spring Boot 3.3 · React 18 + Vite + Tailwind + Framer Motion
          </span>
          <span className="font-mono">
            REST · GraphQL · gRPC · SOAP · RabbitMQ · Redis · JWT · Resilience4j
          </span>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        apiBaseUrl={apiBaseUrl}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(s) => {
          handleAuthenticated(s);
          pushToast('success', `Bienvenue ${s.username}`, `Jeton JWT actif (${s.role}).`);
        }}
      />

      <ProductFormModal
        open={productModalOpen}
        editingProduct={editingProduct}
        submitting={savingProduct}
        onClose={() => setProductModalOpen(false)}
        onSubmit={handleSaveProduct}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default App;
