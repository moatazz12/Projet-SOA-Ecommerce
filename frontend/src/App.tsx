import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LoginPage } from './components/LoginPage';
import { Navbar } from './components/Navbar';
import { HeroBanner } from './components/HeroBanner';
import { CatalogView, type CatalogProtocolMode } from './components/CatalogView';
import { SellerStudioView } from './components/SellerStudioView';
import { ClientOrdersView } from './components/ClientOrdersView';
import { CartDrawer } from './components/CartDrawer';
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
import {
  extractUserRole,
  getDefaultTabForRole,
  INITIAL_SEED_PRODUCTS,
} from './lib/roles';
import type {
  ActiveTab,
  ApiCallResult,
  AuthSession,
  CartItem,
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
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(() => getStoredApiBaseUrl());
  const [session, setSession] = useState<AuthSession | null>(() => getStoredSession());
  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    session ? getDefaultTabForRole(extractUserRole(session.role)) : 'store'
  );

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [seedingCatalog, setSeedingCatalog] = useState(false);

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

  const userRole = extractUserRole(session?.role);

  const pushToast = useCallback(
    (tone: ToastItem['tone'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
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
        `REST : ${restRes.bytes} B (${restRes.elapsedMs}ms) vs GraphQL : ${gqlRes.bytes} B (${gqlRes.elapsedMs}ms)${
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

  useEffect(() => {
    void fetchObservabilityData();
    if (session?.token) {
      void fetchProducts();
    }
  }, [fetchObservabilityData, fetchProducts, session?.token]);

  useEffect(() => {
    if (!autoRefresh || !session?.token) return;
    const id = window.setInterval(() => {
      void fetchObservabilityData();
    }, 5000);
    return () => window.clearInterval(id);
  }, [autoRefresh, fetchObservabilityData, session?.token]);

  const handleApiBaseUrlChange = (url: string) => {
    setApiBaseUrl(url);
    setStoredApiBaseUrl(url);
    pushToast(
      'info',
      'Cible API Gateway mise à jour',
      url ? `Appels directs vers ${url}` : 'Reverse proxy Nginx relatif (/api/*) activé'
    );
  };

  const applyAuthenticatedSession = (newSession: AuthSession, redirectByRole: boolean) => {
    setSession(newSession);
    setStoredSession(newSession);
    const nextRole = extractUserRole(newSession.role);
    if (redirectByRole) {
      setActiveTab(getDefaultTabForRole(nextRole));
    }
    pushToast(
      'success',
      `Bienvenue ${newSession.username}`,
      `Redirigé vers votre espace ${
        nextRole === 'ADMIN' ? 'Administrateur' : nextRole === 'SELLER' ? 'Vendeur' : 'Boutique Client'
      }.`
    );
  };

  const handleSwitchAccount = async (username: string, password: string) => {
    const res = await soaApi.login(username, password, apiBaseUrl);
    if (res.ok && res.data?.token) {
      applyAuthenticatedSession({ ...res.data, issuedAt: Date.now() }, true);
    } else {
      pushToast('error', 'Impossible de changer de compte', `HTTP ${res.status}`);
    }
  };

  const handleLogout = () => {
    setSession(null);
    setStoredSession(null);
    setOrders([]);
    setNotifications([]);
    setResilienceStatus(null);
    setCart([]);
    setCartDrawerOpen(false);
    pushToast('info', 'Déconnexion réussie', 'Votre session JWT a été fermée proprement.');
  };

  const handleAddToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => String(i.product.id) === String(product.id));
      if (existing) {
        return prev.map((i) =>
          String(i.product.id) === String(product.id)
            ? { ...i, product, quantity: i.quantity + 1 }
            : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    pushToast('success', 'Ajouté au panier', `${product.name ?? `Produit #${product.id}`}`);
  };

  const handleUpdateCartQty = (productId: number | string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          String(item.product.id) === String(productId)
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: number | string) => {
    setCart((prev) => prev.filter((item) => String(item.product.id) !== String(productId)));
  };

  const handleOpenCreateProduct = () => {
    setEditingProduct(null);
    setProductModalOpen(true);
  };

  const handleOpenEditProduct = (product: Product) => {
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
        editId !== undefined ? `Produit #${editId} mis à jour` : 'Produit publié avec succès',
        `Cache Redis synchronisé (${res.elapsedMs} ms).`
      );
      await fetchProducts();
    } else {
      pushToast(
        'error',
        `Erreur HTTP ${res.status}`,
        String(res.errorBody?.message ?? 'Échec lors de la sauvegarde.')
      );
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!session) return;
    const res = await soaApi.deleteProduct(product.id, apiBaseUrl, session.token);
    if (res.ok) {
      pushToast('success', `Produit #${product.id} supprimé`, 'Catalogue mis à jour.');
      await fetchProducts();
    } else {
      pushToast(
        'error',
        `Suppression refusée (HTTP ${res.status})`,
        String(res.errorBody?.message ?? 'Erreur lors de la suppression.')
      );
    }
  };

  const handleQuickRestock = async (product: Product, addQty: number) => {
    if (!session) return;
    const res = await soaApi.updateProduct(
      product.id,
      {
        name: product.name ?? `Produit #${product.id}`,
        price: product.price ?? 0,
        stock: (product.stock ?? 0) + addQty,
        sellerId: product.sellerId ?? 'seller-novatech',
        category: product.category ?? 'Informatique',
      },
      apiBaseUrl,
      session.token
    );
    if (res.ok) {
      pushToast('success', `+${addQty} unités ajoutées`, `${product.name} réapprovisionné.`);
      await fetchProducts();
    } else {
      pushToast('error', `Erreur réapprovisionnement (HTTP ${res.status})`);
    }
  };

  const handleSeedCatalog = async () => {
    if (!session) return;
    setSeedingCatalog(true);
    const existingNames = new Set(products.map((p) => (p.name ?? '').toLowerCase()));
    let added = 0;
    for (const item of INITIAL_SEED_PRODUCTS) {
      if (!existingNames.has(item.name.toLowerCase())) {
        const res = await soaApi.createProduct(item, apiBaseUrl, session.token);
        if (res.ok) added++;
      }
    }
    setSeedingCatalog(false);
    await fetchProducts();
    pushToast(
      'success',
      'Catalogue complété',
      added > 0 ? `${added} nouveau(x) produit(s) multi-vendeurs ajoutés.` : 'Catalogue déjà complet.'
    );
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
    } else if (session?.token) {
      void soaApi.getProductsGraphQL(fields, apiBaseUrl, session.token).then(setGqlTelemetry);
    }
  };

  const handleOrderExecuted = async () => {
    await Promise.all([fetchProducts('REST'), fetchObservabilityData()]);
    if (catalogMode === 'GraphQL') {
      await fetchProducts('GraphQL', gqlFields);
    }
  };

  const sellersCount = useMemo(() => {
    const s = new Set<string>();
    products.forEach((p) => {
      if (p.sellerId) s.add(p.sellerId);
    });
    return s.size;
  }, [products]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  // Auth Gate: Mandatory Login Screen on first entry
  if (!session) {
    return (
      <>
        <LoginPage
          apiBaseUrl={apiBaseUrl}
          gatewayOnline={gatewayOnline}
          onApiBaseUrlChange={handleApiBaseUrlChange}
          onAuthenticated={(s) => applyAuthenticatedSession(s, true)}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        session={session}
        cartCount={cartCount}
        gatewayOnline={gatewayOnline}
        apiBaseUrl={apiBaseUrl}
        onApiBaseUrlChange={handleApiBaseUrlChange}
        onOpenCart={() => setCartDrawerOpen(true)}
        onSwitchAccount={handleSwitchAccount}
        onLogout={handleLogout}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {activeTab === 'store' && (
          <HeroBanner
            role={userRole}
            productsCount={products.length}
            sellersCount={sellersCount}
            ordersCount={orders.length}
            onNavigate={setActiveTab}
            onOpenCart={() => setCartDrawerOpen(true)}
            onCreateProduct={handleOpenCreateProduct}
          />
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'store' && (
              <CatalogView
                role={userRole}
                products={products}
                loading={loadingProducts}
                mode={catalogMode}
                gqlFields={gqlFields}
                restTelemetry={restTelemetry}
                gqlTelemetry={gqlTelemetry}
                onModeChange={handleCatalogModeChange}
                onGqlFieldsChange={handleGqlFieldsChange}
                onRefresh={() => void fetchProducts()}
                onCompareBoth={() => void handleCompareRestVsGraphQL()}
                onCreateClick={handleOpenCreateProduct}
                onEditClick={handleOpenEditProduct}
                onDeleteClick={(p) => void handleDeleteProduct(p)}
                onAddToCart={handleAddToCart}
                onOrderProduct={handleOrderProduct}
              />
            )}

            {activeTab === 'seller-studio' && (
              <SellerStudioView
                products={products}
                onCreateClick={handleOpenCreateProduct}
                onEditClick={handleOpenEditProduct}
                onDeleteClick={(p) => void handleDeleteProduct(p)}
                onQuickRestock={handleQuickRestock}
              />
            )}

            {(activeTab === 'orders' || activeTab === 'notifications') && (
              <ClientOrdersView
                section={activeTab}
                orders={orders}
                notifications={notifications}
                products={products}
                refreshing={refreshingDashboard}
                onRefresh={() => void fetchObservabilityData()}
                onGoToStore={() => setActiveTab('store')}
              />
            )}

            {activeTab === 'saga' && (
              <SagaCheckoutView
                products={products}
                preselectedProductId={preselectedProductId}
                session={session}
                apiBaseUrl={apiBaseUrl}
                resilienceStatus={resilienceStatus}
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
                autoRefresh={autoRefresh}
                refreshing={refreshingDashboard}
                seedingCatalog={seedingCatalog}
                onToggleAutoRefresh={() => setAutoRefresh((v) => !v)}
                onManualRefresh={() => void fetchObservabilityData()}
                onSeedCatalog={handleSeedCatalog}
              />
            )}

            {activeTab === 'security' && (
              <SecurityLabView
                session={session}
                apiBaseUrl={apiBaseUrl}
                onAuthenticated={(s) => applyAuthenticatedSession(s, false)}
                onLogout={handleLogout}
                onNotify={pushToast}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="mt-14 border-t border-slate-200 bg-white/70 py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <span className="font-medium">
            AETHERIA Market · Plateforme E-Commerce Multi-Vendeurs
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            Spring Boot 3.3 · React 18 + Vite · REST · GraphQL · gRPC · SOAP · RabbitMQ · JWT
          </span>
        </div>
      </footer>

      <CartDrawer
        open={cartDrawerOpen}
        items={cart}
        session={session}
        apiBaseUrl={apiBaseUrl}
        onClose={() => setCartDrawerOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
        onCheckoutDone={handleOrderExecuted}
        onNotify={pushToast}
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
