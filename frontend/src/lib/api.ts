import type {
  ApiCallResult,
  AuthSession,
  GatewayHealth,
  GraphQLProductField,
  NotificationItem,
  Order,
  OrderRequest,
  Product,
  ProductPayload,
  RegisterPayload,
  ResilienceStatus,
} from '../types/soa';

const STORAGE_BASE_URL_KEY = 'mosaik_soa_api_base';
const STORAGE_SESSION_KEY = 'mosaik_soa_jwt_session';

export function getStoredApiBaseUrl(): string {
  try {
    return localStorage.getItem(STORAGE_BASE_URL_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setStoredApiBaseUrl(url: string): void {
  try {
    const cleaned = url.trim().replace(/\/+$/, '');
    localStorage.setItem(STORAGE_BASE_URL_KEY, cleaned);
  } catch {
    // ignore storage quota errors
  }
}

export function getStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function setStoredSession(session: AuthSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(STORAGE_SESSION_KEY);
    } else {
      localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string | null;
  baseUrl?: string;
  skipAuth?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<ApiCallResult<T>> {
  const { method = 'GET', body, token, baseUrl = '', skipAuth = false } = options;
  const fullUrl = `${baseUrl}${path}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (!skipAuth && token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const start = performance.now();
  try {
    const response = await fetch(fullUrl, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const rawText = await response.text();
    const elapsedMs = Math.round(performance.now() - start);
    const bytes = new TextEncoder().encode(rawText).length;

    let parsed: unknown = null;
    if (rawText.trim().length > 0) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = { message: rawText };
      }
    }

    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      data: response.ok ? (parsed as T) : null,
      errorBody: response.ok ? null : ((parsed as Record<string, unknown>) ?? { message: response.statusText }),
      rawText,
      bytes,
      elapsedMs,
      method,
      url: fullUrl,
    };
  } catch (err) {
    const elapsedMs = Math.round(performance.now() - start);
    const message = err instanceof Error ? err.message : 'Erreur réseau — API Gateway injoignable';
    return {
      ok: false,
      status: 0,
      statusText: 'NETWORK_ERROR',
      data: null,
      errorBody: { status: 0, error: 'Network Error', message },
      rawText: JSON.stringify({ error: 'Network Error', message }),
      bytes: 0,
      elapsedMs,
      method,
      url: fullUrl,
    };
  }
}

export function buildProductsGraphQLQuery(
  fields: GraphQLProductField[],
  filter?: { category?: string; sellerId?: string; availableOnly?: boolean }
): string {
  const safeFields = fields.length > 0 ? fields : (['id', 'name', 'price'] as GraphQLProductField[]);
  const selection = safeFields.join('\n    ');

  if (filter?.category) {
    return `query ProductsByCategory {\n  productsByCategory(category: ${JSON.stringify(filter.category)}) {\n    ${selection}\n  }\n}`;
  }
  if (filter?.sellerId) {
    return `query ProductsBySeller {\n  productsBySeller(sellerId: ${JSON.stringify(filter.sellerId)}) {\n    ${selection}\n  }\n}`;
  }
  if (filter?.availableOnly) {
    return `query AvailableProducts {\n  availableProducts {\n    ${selection}\n  }\n}`;
  }
  return `query AllProducts {\n  allProducts {\n    ${selection}\n  }\n}`;
}

export const soaApi = {
  login(username: string, password: string, baseUrl: string) {
    return apiRequest<{
      token: string;
      tokenType: string;
      username: string;
      fullName?: string;
      email?: string;
      role: string;
      expiresInMs: number;
    }>('/api/v1/auth/login', {
      method: 'POST',
      body: { username, password },
      baseUrl,
      skipAuth: true,
    });
  },

  register(payload: RegisterPayload, baseUrl: string) {
    return apiRequest<{
      token: string;
      tokenType: string;
      username: string;
      fullName?: string;
      email?: string;
      role: string;
      expiresInMs: number;
    }>('/api/v1/auth/register', {
      method: 'POST',
      body: payload,
      baseUrl,
      skipAuth: true,
    });
  },

  testUnauthorized401(baseUrl: string) {
    return apiRequest<Order[]>('/api/v1/orders', {
      method: 'GET',
      baseUrl,
      skipAuth: true,
    });
  },

  getProductsRest(baseUrl: string, token?: string | null) {
    return apiRequest<Product[]>('/api/v1/products', {
      method: 'GET',
      baseUrl,
      token,
    });
  },

  getProductsGraphQL(
    fields: GraphQLProductField[],
    baseUrl: string,
    token?: string | null,
    filter?: { category?: string; sellerId?: string; availableOnly?: boolean }
  ) {
    const query = buildProductsGraphQLQuery(fields, filter);
    return apiRequest<{ data?: Record<string, Product[]>; errors?: Array<{ message: string }> }>(
      '/graphql',
      {
        method: 'POST',
        body: { query },
        baseUrl,
        token,
      }
    );
  },

  createProduct(payload: ProductPayload, baseUrl: string, token?: string | null) {
    return apiRequest<Product>('/api/v1/products', {
      method: 'POST',
      body: payload,
      baseUrl,
      token,
    });
  },

  updateProduct(id: number | string, payload: ProductPayload, baseUrl: string, token?: string | null) {
    return apiRequest<Product>(`/api/v1/products/${id}`, {
      method: 'PUT',
      body: payload,
      baseUrl,
      token,
    });
  },

  deleteProduct(id: number | string, baseUrl: string, token?: string | null) {
    return apiRequest<void>(`/api/v1/products/${id}`, {
      method: 'DELETE',
      baseUrl,
      token,
    });
  },

  createOrder(payload: OrderRequest, baseUrl: string, token?: string | null) {
    return apiRequest<Order>('/api/v1/orders', {
      method: 'POST',
      body: payload,
      baseUrl,
      token,
    });
  },

  getOrders(baseUrl: string, token?: string | null) {
    return apiRequest<Order[]>('/api/v1/orders', {
      method: 'GET',
      baseUrl,
      token,
    });
  },

  cancelOrder(orderId: number | string, baseUrl: string, token?: string | null) {
    return apiRequest<Order>(`/api/v1/orders/${orderId}/cancel`, {
      method: 'POST',
      baseUrl,
      token,
    });
  },

  approveOrder(orderId: number | string, baseUrl: string, token?: string | null) {
    return apiRequest<Order>(`/api/v1/orders/${orderId}/approve`, {
      method: 'POST',
      baseUrl,
      token,
    });
  },

  getResilienceStatus(baseUrl: string, token?: string | null) {
    return apiRequest<ResilienceStatus>('/api/v1/orders/resilience/status', {
      method: 'GET',
      baseUrl,
      token,
    });
  },

  getNotifications(baseUrl: string, token?: string | null) {
    return apiRequest<NotificationItem[]>('/api/v1/notifications', {
      method: 'GET',
      baseUrl,
      token,
    });
  },

  getGatewayHealth(baseUrl: string) {
    return apiRequest<GatewayHealth>('/actuator/health', {
      method: 'GET',
      baseUrl,
      skipAuth: true,
    });
  },
};
