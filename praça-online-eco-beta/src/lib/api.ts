import axios from 'axios';
import type {
  BankSettings,
  DeliveryType,
  EcoEvent,
  Order,
  OrderAddress,
  PaymentMethod,
  PointsTransaction,
  Product,
  UserProfile,
} from '../types.ts';

/**
 * URL base da API.
 * - Em desenvolvimento local, o fallback aponta para o Worker em produção.
 * - Em produção no Cloudflare Pages, define a variável de ambiente `VITE_API_URL`
 *   (ex.: https://ecobeta.silvestreluamba8.workers.dev) em Settings → Environment variables.
 */
const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'https://ecobeta.silvestreluamba8.workers.dev'
)
  .trim()
  .replace(/^(['"])(.*)\1$/, '$2')
  .replace(/\/$/, '');

function normalizeApiPath(path: string): string {
  return path.replace(/^\/api(?=\/|$)/, '');
}

function isBankSettings(value: unknown): value is BankSettings {
  if (!value || typeof value !== 'object') return false;
  const settings = value as Record<string, unknown>;
  return (
    typeof settings.bankName === 'string' &&
    typeof settings.beneficiary === 'string' &&
    typeof settings.iban === 'string' &&
    typeof settings.deliveryFeeKz === 'number' &&
    Number.isFinite(settings.deliveryFeeKz) &&
    typeof settings.pickupLocation === 'string'
  );
}

const client = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  headers: { 'Content-Type': 'application/json' },
});

async function request<T>(
  url: string,
  options: { method?: string; body?: unknown } = {},
  token?: string | null,
): Promise<T> {
  try {
    const response = await client.request<T>({
      url: normalizeApiPath(url),
      method: options.method ?? 'GET',
      data: options.body,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const message =
        (error.response?.data as { error?: string } | undefined)?.error ??
        (error.response
          ? 'Não foi possível concluir o pedido.'
          : 'Não foi possível ligar à API ECO BETA.');
      throw new Error(message);
    }
    if (error instanceof Error) throw error;
    throw new Error('Não foi possível concluir o pedido.');
  }
}

interface ParticipantAccount {
  _id: string;
  name: string;
  phone: string;
  email?: string | null;
  role: string;
  status: string;
  pointsBalance: number;
  schoolOrStation?: string | null;
}

function mapParticipant(user: ParticipantAccount): UserProfile {
  return {
    id: user._id,
    name: user.name,
    phone: user.phone,
    email: user.email ?? '',
    role: user.role === 'admin' ? 'admin' : user.role === 'agent' ? 'agent' : 'member',
    pointsBalance: Number(user.pointsBalance),
    schoolOrStation: user.schoolOrStation ?? '',
    status: user.status === 'active' ? 'active' : 'inactive',
  };
}

export const api = {
  async getSettings(): Promise<{ settings: BankSettings }> {
    const response = await request<{ settings?: unknown } | null>('/api/marketplace/settings');
    if (!response || !isBankSettings(response.settings)) {
      throw new Error('A API ECO BETA devolveu definições da loja inválidas.');
    }
    return { settings: response.settings };
  },

  logoutParticipant(token: string): Promise<void> {
    return request('/api/participants/logout', { method: 'POST' }, token);
  },

  async getProducts(params?: { category?: string; search?: string }): Promise<{
    total: number;
    products: Product[];
  }> {
    const query = new URLSearchParams();
    if (params?.category && params.category !== 'Todos') query.set('category', params.category);
    if (params?.search?.trim()) query.set('search', params.search.trim());
    const qs = query.toString();
    const response = await request<{ total?: number; products?: Product[] } | null>(
      `/api/marketplace/products${qs ? `?${qs}` : ''}`,
    );
    if (
      !response ||
      typeof response.total !== 'number' ||
      !Array.isArray(response.products) ||
      !response.products.every((product) =>
        product &&
        typeof product === 'object' &&
        Array.isArray(product.ingredients) &&
        Array.isArray(product.allergens),
      )
    ) {
      throw new Error('A API ECO BETA devolveu uma lista de produtos inválida.');
    }
    return {
      total: response.total,
      products: response.products,
    };
  },

  registerParticipant(name: string, phone: string, accessCode: string): Promise<{
    token: string;
    user: UserProfile;
  }> {
    return request<{ token: string; user: ParticipantAccount }>('/api/participants/register', {
      method: 'POST',
      body: { name, phone, accessCode },
    }).then((result) => ({ token: result.token, user: mapParticipant(result.user) }));
  },

  loginParticipant(phone: string, accessCode: string): Promise<{
    token: string;
    user: UserProfile;
  }> {
    return request<{ token: string; user: ParticipantAccount }>('/api/participants/login', {
      method: 'POST',
      body: { phone, accessCode },
    }).then((result) => ({ token: result.token, user: mapParticipant(result.user) }));
  },

  getAdminStatus(): Promise<{ configured: boolean }> {
    return request('/api/marketplace/admin-status');
  },

  loginAdmin(passcode: string): Promise<{ token: string; user: UserProfile }> {
    return request('/api/marketplace/admin/login', {
      method: 'POST',
      body: { passcode },
    });
  },

  getAdminSettings(token: string): Promise<{ settings: BankSettings | null }> {
    return request('/api/marketplace/admin/settings', {}, token);
  },

  updateAdminSettings(token: string, settings: BankSettings): Promise<{ settings: BankSettings }> {
    return request(
      '/api/marketplace/admin/settings',
      {
        method: 'PUT',
        body: settings,
      },
      token,
    );
  },

  async getEvents(): Promise<{ events: EcoEvent[] }> {
    const response = await request<{ events?: EcoEvent[] } | null>('/api/events');
    if (!response || !Array.isArray(response.events)) {
      throw new Error('A API ECO BETA devolveu uma lista de eventos inválida.');
    }
    return { events: response.events };
  },

  getMe(token: string): Promise<{ user: UserProfile; transactions: PointsTransaction[] }> {
    return request('/api/marketplace/me', {}, token);
  },

  createOrder(
    token: string,
    payload: {
      items: Array<{ productId: string; quantity: number }>;
      paymentMethod: PaymentMethod;
      deliveryType: DeliveryType;
      address?: OrderAddress;
    },
  ): Promise<{ order: Order; updatedPointsBalance: number }> {
    return request(
      '/api/marketplace/orders',
      {
        method: 'POST',
        body: payload,
      },
      token,
    );
  },

  async getOrders(token: string): Promise<{ total: number; orders: Order[] }> {
    const response = await request<{ total: number; orders?: Order[] } | null>(
      '/api/marketplace/orders',
      {},
      token,
    );
    if (!response || !Array.isArray(response.orders)) {
      throw new Error('A API ECO BETA devolveu uma lista de pedidos inválida.');
    }
    return { ...response, orders: response.orders };
  },

  uploadOrderProof(
    token: string,
    orderId: string,
    payload: { fileName: string; mimeType: string; dataBase64: string },
  ): Promise<{ order: Order }> {
    return request(
      `/api/marketplace/orders/${orderId}/proof`,
      {
        method: 'POST',
        body: payload,
      },
      token,
    );
  },

  async fetchProofBlobUrl(token: string, proofId: string): Promise<{ url: string; mimeType: string }> {
    const response = await client.get<Blob>(
      normalizeApiPath(`/api/marketplace/proofs/${proofId}`),
      {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob',
      },
    );
    const contentType = response.headers['content-type'];
    const mimeType = typeof contentType === 'string' ? contentType : 'application/octet-stream';
    const blob = response.data;
    return { url: URL.createObjectURL(blob), mimeType };
  },

  getAdminOrders(token: string): Promise<{ total: number; orders: Order[] }> {
    return request('/api/marketplace/admin/orders', {}, token);
  },

  reviewAdminOrder(
    token: string,
    orderId: string,
    decision: 'approve' | 'reject',
    reason?: string,
  ): Promise<{ order: Order }> {
    return request(
      `/api/marketplace/admin/orders/${orderId}/review`,
      {
        method: 'POST',
        body: { decision, reason },
      },
      token,
    );
  },

  getAdminUsers(token: string): Promise<{ users: UserProfile[] }> {
    return request('/api/marketplace/admin/users', {}, token);
  },

  creditPoints(
    token: string,
    payload: { userId: string; amount: number; reason: string },
  ): Promise<{ user: UserProfile; transaction: PointsTransaction }> {
    return request(
      '/api/marketplace/admin/points/credit',
      {
        method: 'POST',
        body: payload,
      },
      token,
    );
  },

  updateProductStock(token: string, productId: string, stock: number): Promise<{ product: Product }> {
    return request(
      `/api/marketplace/admin/products/${productId}`,
      {
        method: 'PATCH',
        body: { stock },
      },
      token,
    );
  },

  logoutAdmin(token: string): Promise<void> {
    return request('/api/marketplace/admin/logout', { method: 'POST' }, token);
  },
};