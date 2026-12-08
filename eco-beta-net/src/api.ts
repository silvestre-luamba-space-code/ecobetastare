import axios from 'axios';
import type {
  AdminIdentity,
  AgentApplicationItem,
  EcoAgent,
  EcoUser,
  EventOverview,
  ManualPaymentOrder,
  MarketProduct,
  MarketplaceBankSettings,
  NotificationItem,
  RecyclingTransaction,
  SystemSettings,
} from './types';

/**
 * Chave usada apenas para guardar o token do utilizador no localStorage/sessionStorage.
 * NÃO deve conter nenhum segredo real (token de API, password, etc.).
 */
const TOKEN_STORAGE_KEY = 'eco_beta_net_token';

/**
 * URL base da API.
 * - Em desenvolvimento local, o fallback aponta para o Worker em produção.
 * - Em produção no Cloudflare Pages, define a variável de ambiente `VITE_API_URL`
 *   (ex.: https://ecobeta.silvestreluamba8.workers.dev) em Settings → Environment variables.
 */
const configuredApiUrl = (
  import.meta.env.VITE_API_URL || 'https://ecobeta.silvestreluamba8.workers.dev'
)
  .trim()
  .replace(/^(['"])(.*)\1$/, '$2')
  .trim()
  .replace(/\/+$/, '');
const API_BASE_URL = configuredApiUrl.replace(/\/api$/i, '');

const client = axios.create({ baseURL: `${API_BASE_URL}/api` });

client.interceptors.request.use((config) => {
  const token = getStoredNetToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function getStoredNetToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredNetToken(token: string, remember: boolean): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  if (remember) localStorage.setItem(TOKEN_STORAGE_KEY, token);
  else sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearStoredNetToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

interface MarketplaceApiProduct {
  id: string;
  name: string;
  description: string;
  category: string;
  vendor: string;
  stock: number;
  pricePoints: number;
  priceMoneyKz: number;
  normalPriceKz: number;
  rating: number;
  prepTime: string;
  deliveryFeeKz: number;
  ingredients: string[];
  allergens: string[];
  unitCostKz: number;
  plannedDailyProduction: number;
  producedToday: number | null;
  discountRule: {
    enabled: boolean;
    pointsRequired: number;
    discountKz: number;
  };
  image: string | null;
  active: boolean;
}

interface MarketplaceApiOrder {
  id: string;
  orderCode: string;
  customerName: string;
  items: Array<{ name: string; quantity: number }>;
  totals: {
    points: number;
    moneyTotalKz: number | null;
  };
  paymentMethod: 'manual' | 'points';
  paymentStatus: 'pending' | 'review' | 'approved' | 'rejected' | 'not_required';
  deliveryType: 'pickup' | 'delivery';
  proof?: {
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    proofId: string;
  };
  paymentRejectionReason?: string;
  createdAt: string;
}

function requireArray<T>(value: T[] | undefined, resource: string): T[] {
  if (!Array.isArray(value)) {
    throw new Error(`A API ECO BETA devolveu uma lista inválida de ${resource}.`);
  }
  return value;
}

function mapMarketplaceProduct(product: MarketplaceApiProduct): MarketProduct {
  return {
    id: product.id,
    name: product.name,
    description: product.description ?? '',
    category: product.category ?? '',
    vendor: product.vendor ?? '',
    imageUrl: product.image,
    status: product.active ? 'Ativo' : 'Inativo',
    stock: Number(product.stock),
    pricePoints: Number(product.pricePoints),
    normalPriceKz: Number(product.normalPriceKz ?? product.priceMoneyKz),
    rating: Number(product.rating ?? 0),
    prepTime: product.prepTime ?? '',
    deliveryFeeKz: Number(product.deliveryFeeKz ?? 0),
    ingredients: product.ingredients ?? [],
    allergens: product.allergens ?? [],
    unitCostKz: Number(product.unitCostKz ?? 0),
    plannedDailyProduction: Number(product.plannedDailyProduction ?? 0),
    producedToday: product.producedToday === null ? null : Number(product.producedToday),
    discountRule: {
      enabled: product.discountRule?.enabled ?? false,
      pointsRequired: Number(product.discountRule?.pointsRequired ?? 0),
      discountKz: Number(product.discountRule?.discountKz ?? 0),
    },
  };
}

function mapMarketplaceOrder(order: MarketplaceApiOrder): ManualPaymentOrder {
  const status =
    order.paymentStatus === 'approved'
      ? 'Aprovado'
      : order.paymentStatus === 'rejected'
        ? 'Recusado'
        : order.paymentStatus === 'review'
          ? 'Pendente'
          : 'Aguarda Comprovativo';
  return {
    id: order.id,
    orderCode: order.orderCode,
    customerName: order.customerName,
    itemsSummary: requireArray(order.items, 'itens do pedido')
      .map((item) => `${item.quantity} × ${item.name}`)
      .join(', '),
    amountKz: Number(order.totals.moneyTotalKz ?? 0),
    pointsReserved: Number(order.totals.points ?? 0),
    timeAgo: new Date(order.createdAt).toLocaleString('pt-PT'),
    attachmentName: order.proof?.fileName ?? '',
    attachmentType: order.proof?.mimeType ?? '',
    attachmentSize: order.proof
      ? `${Math.max(1, Math.ceil(order.proof.sizeBytes / 1024))} KB`
      : '',
    proofId: order.proof?.proofId ?? null,
    deliveryType: order.deliveryType,
    status,
    rejectionReason: order.paymentRejectionReason,
  };
}

export async function loginNetAdmin(
  phone: string,
  accessCode: string,
): Promise<{ user: AdminIdentity; token: string }> {
  const response = await client.post<{ user: AdminIdentity; token: string }>(
    '/manager/auth/login',
    { phone, accessCode },
  );
  return response.data;
}

export async function getNetMe(): Promise<AdminIdentity> {
  const response = await client.get<{ user: AdminIdentity }>('/manager/auth/me');
  return response.data.user;
}

export async function logoutNetAdmin(): Promise<void> {
  await client.post('/manager/auth/logout');
}

export async function listNetParticipants(): Promise<EcoUser[]> {
  const response = await client.get<{ users: EcoUser[] }>('/manager/participants');
  return requireArray(response.data?.users, 'participantes');
}

export async function createNetParticipant(payload: {
  name: string;
  phone: string;
  email?: string;
  nif?: string;
}): Promise<{ user: EcoUser; accessCode: string }> {
  const response = await client.post<{ user: EcoUser; accessCode: string }>(
    '/manager/participants',
    payload,
  );
  return response.data;
}

export async function updateNetParticipant(
  id: string,
  payload: Partial<EcoUser>,
): Promise<EcoUser> {
  const response = await client.patch<{ user: EcoUser }>(
    `/manager/participants/${encodeURIComponent(id)}`,
    payload,
  );
  return response.data.user;
}

export async function listNetAgents(): Promise<EcoAgent[]> {
  const response = await client.get<{ agents: EcoAgent[] }>('/manager/agents');
  return requireArray(response.data?.agents, 'agentes');
}

export async function createNetAgent(payload: {
  name: string;
  location: string;
  province: string;
  phone: string;
  badgeRole: EcoAgent['badgeRole'];
  nif?: string;
}): Promise<{ agent: EcoAgent; accessCode: string }> {
  const response = await client.post<{ agent: EcoAgent; accessCode: string }>(
    '/manager/agents',
    payload,
  );
  return response.data;
}

export async function toggleNetAgentStatus(agentId: string): Promise<EcoAgent> {
  const response = await client.patch<{ agent: EcoAgent }>(
    `/manager/agents/${encodeURIComponent(agentId)}/status`,
  );
  return response.data.agent;
}

export async function listNetAgentApplications(): Promise<AgentApplicationItem[]> {
  const response = await client.get<{ applications: AgentApplicationItem[] }>(
    '/manager/agent-applications',
  );
  return requireArray(response.data?.applications, 'candidaturas');
}

export async function reviewNetAgentApplication(
  applicationId: string,
  decision: 'approve' | 'reject',
  reason?: string,
): Promise<{ accessCode?: string }> {
  const response = await client.post<{ accessCode?: string }>(
    `/manager/agent-applications/${encodeURIComponent(applicationId)}/review`,
    { decision, reason },
  );
  return response.data;
}

export async function listNetTransactions(): Promise<RecyclingTransaction[]> {
  const response = await client.get<{ transactions: RecyclingTransaction[] }>(
    '/manager/transactions',
  );
  return requireArray(response.data?.transactions, 'transações');
}

export async function approveNetDeposit(depositId: string): Promise<void> {
  await client.post('/manager/deposits/validate', { depositId });
}

export async function rejectNetDeposit(depositId: string, reason?: string): Promise<void> {
  await client.post(`/manager/deposits/${encodeURIComponent(depositId)}/reject`, {
    reason,
  });
}

export async function getNetPlatformSettings(): Promise<SystemSettings> {
  const response = await client.get<{ settings: SystemSettings }>('/manager/platform-settings');
  return response.data.settings;
}

export async function saveNetPlatformSettings(settings: SystemSettings): Promise<SystemSettings> {
  const response = await client.put<{ settings: SystemSettings }>(
    '/manager/platform-settings',
    settings,
  );
  return response.data.settings;
}

export async function listNetEvents(): Promise<EventOverview[]> {
  const response = await client.get<{ events: EventOverview[] }>('/manager/events');
  const events = requireArray(response.data?.events, 'eventos');
  if (!events.every((event) => Array.isArray(event.schedule))) {
    throw new Error('A API ECO BETA devolveu um cronograma de eventos inválido.');
  }
  return events;
}

export async function listNetNotifications(): Promise<NotificationItem[]> {
  const response = await client.get<{ notifications: NotificationItem[] }>(
    '/manager/notifications',
  );
  return requireArray(response.data?.notifications, 'notificações');
}

export async function markNetNotificationRead(id: string): Promise<void> {
  await client.patch(`/manager/notifications/${encodeURIComponent(id)}/read`);
}

export async function markAllNetNotificationsRead(): Promise<void> {
  await client.post('/manager/notifications/read-all');
}

export async function getMarketplaceAdminStatus(): Promise<{ configured: boolean }> {
  const response = await client.get<{ configured: boolean }>('/marketplace/admin-status');
  return response.data;
}

export async function loginMarketplaceAdmin(
  passcode: string,
): Promise<{ token: string; name: string }> {
  const response = await client.post<{
    token: string;
    user: { name: string };
  }>('/marketplace/admin/login', { passcode });
  return { token: response.data.token, name: response.data.user.name };
}

export async function listMarketplaceAdminProducts(token: string): Promise<MarketProduct[]> {
  const response = await client.get<{ products: MarketplaceApiProduct[] }>(
    '/marketplace/admin/catalog',
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return requireArray(response.data?.products, 'produtos do marketplace')
    .map(mapMarketplaceProduct);
}

export async function createMarketplaceProduct(
  token: string,
  product: MarketProduct,
): Promise<MarketProduct> {
  const response = await client.post<{ product: MarketplaceApiProduct }>(
    '/marketplace/admin/catalog',
    product,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return mapMarketplaceProduct(response.data.product);
}

export async function updateMarketplaceProduct(
  token: string,
  product: MarketProduct,
): Promise<MarketProduct> {
  const response = await client.patch<{ product: MarketplaceApiProduct }>(
    `/marketplace/admin/catalog/${encodeURIComponent(product.id)}`,
    product,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return mapMarketplaceProduct(response.data.product);
}

export async function listMarketplaceAdminOrders(token: string): Promise<ManualPaymentOrder[]> {
  const response = await client.get<{ orders: MarketplaceApiOrder[] }>(
    '/marketplace/admin/orders',
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return requireArray(response.data?.orders, 'pedidos do marketplace')
    .filter((order) => order.paymentMethod === 'manual')
    .map(mapMarketplaceOrder);
}

export async function reviewMarketplaceOrder(
  token: string,
  orderId: string,
  decision: 'approve' | 'reject',
  reason?: string,
): Promise<ManualPaymentOrder> {
  const response = await client.post<{ order: MarketplaceApiOrder }>(
    `/marketplace/admin/orders/${encodeURIComponent(orderId)}/review`,
    { decision, reason },
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return mapMarketplaceOrder(response.data.order);
}

export async function getMarketplaceAdminSettings(
  token: string,
): Promise<MarketplaceBankSettings | null> {
  const response = await client.get<{ settings: MarketplaceBankSettings | null }>(
    '/marketplace/admin/settings',
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return response.data.settings;
}

export async function saveMarketplaceAdminSettings(
  token: string,
  settings: MarketplaceBankSettings,
): Promise<MarketplaceBankSettings> {
  const response = await client.put<{ settings: MarketplaceBankSettings }>(
    '/marketplace/admin/settings',
    settings,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return response.data.settings;
}

export async function fetchMarketplaceProofBlobUrl(
  token: string,
  proofId: string,
): Promise<{ url: string; mimeType: string }> {
  const response = await client.get<Blob>(
    `/marketplace/proofs/${encodeURIComponent(proofId)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      responseType: 'blob',
    },
  );
  const contentType = response.headers['content-type'];
  return {
    url: URL.createObjectURL(response.data),
    mimeType: typeof contentType === 'string' ? contentType : 'application/octet-stream',
  };
}

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ error?: string }>(error)) {
    return error.response?.data?.error ?? error.message;
  }
  return error instanceof Error ? error.message : 'Unexpected API error.';
}