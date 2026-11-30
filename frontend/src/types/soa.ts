export type UserRole = 'ADMIN' | 'SELLER' | 'CLIENT';

export type ActiveTab =
  | 'store'
  | 'seller-studio'
  | 'orders'
  | 'notifications'
  | 'saga'
  | 'observability'
  | 'security';

export interface AuthSession {
  token: string;
  tokenType: string;
  username: string;
  fullName?: string;
  email?: string;
  shopName?: string;
  role: string;
  expiresInMs: number;
  issuedAt: number;
}

export interface RegisterPayload {
  username: string;
  fullName: string;
  email: string;
  password: string;
  role: 'ROLE_CLIENT' | 'ROLE_SELLER';
  shopName?: string;
}

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: {
    sub?: string;
    role?: string;
    iat?: number;
    exp?: number;
    [key: string]: unknown;
  };
  signature: string;
}

export interface Product {
  id: number | string;
  name?: string;
  price?: number;
  stock?: number;
  sellerId?: string;
  category?: string;
}

export interface ProductPayload {
  name: string;
  price: number;
  stock: number;
  sellerId: string;
  category: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type GraphQLProductField = 'id' | 'name' | 'price' | 'stock' | 'sellerId' | 'category';

export interface OrderRequest {
  customerId: string;
  productId: string;
  quantity: number;
  totalAmount: number;
  paymentMethod?: string;
}

export interface Order {
  id: number;
  customerId: string;
  productId: string;
  quantity: number;
  totalAmount: number;
  status: string;
  createdAt: string;
}

export interface SagaErrorResponse {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
  orderId?: number;
  orderStatus?: string;
  stockCompensated?: boolean;
  compensationDetails?: string;
  paymentFaultCode?: string;
  path?: string;
  errors?: Record<string, string>;
}

export interface NotificationItem {
  id: string;
  orderId: string;
  customerId: string;
  type: string;
  message: string;
  productId: string;
  quantity: number;
  totalAmount: number;
  eventOccurredAt: string;
  createdAt: string;
}

export interface ResilienceStatus {
  circuitBreaker: {
    name: string;
    state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' | 'DISABLED' | 'FORCED_OPEN' | string;
    failureRate: number;
    bufferedCalls: number;
    failedCalls: number;
    successfulCalls: number;
    notPermittedCalls: number;
  };
  retry: {
    name: string;
    successfulCallsWithoutRetry: number;
    successfulCallsWithRetry: number;
    failedCallsWithoutRetry: number;
    failedCallsWithRetry: number;
  };
}

export interface GatewayHealth {
  status: string;
  components?: Record<string, { status: string; details?: Record<string, unknown> }>;
}

export interface ApiCallResult<T = unknown> {
  ok: boolean;
  status: number;
  statusText: string;
  data: T | null;
  errorBody: SagaErrorResponse | Record<string, unknown> | null;
  rawText: string;
  bytes: number;
  elapsedMs: number;
  method: string;
  url: string;
}

export interface ToastItem {
  id: string;
  tone: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}
