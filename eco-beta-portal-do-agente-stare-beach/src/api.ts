import axios, { type AxiosRequestConfig } from 'axios';
import type {
  AgentProfile,
  AgentSummary,
  BagSale,
  DepositRequest,
  ScheduleItem,
} from './types';

interface ApiError {
  error?: string;
}

/**
 * Chave usada apenas para guardar o token do utilizador no localStorage/sessionStorage.
 * NÃO deve conter nenhum segredo real (token de API, password, etc.).
 */
const TOKEN_STORAGE_KEY = 'eco_beta_agent_token';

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
  .replace(/\/$/, '');

const client = axios.create({
  baseURL: `${API_BASE_URL}/api`,
});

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

export function setAuthToken(token: string, remember: boolean): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  if (remember) localStorage.setItem(TOKEN_STORAGE_KEY, token);
  else sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearStoredNetToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

async function request<T>(
  path: string,
  options: AxiosRequestConfig = {},
): Promise<T> {
  try {
    const response = await client.request<T>({ url: path, ...options });
    return response.data;
  } catch (error) {
    if (axios.isAxiosError<ApiError>(error)) {
      throw new Error(
        error.response?.data?.error ?? 'Não foi possível concluir a operação.',
      );
    }
    throw error;
  }
}

export const api = {
  login(phone: string, accessCode: string) {
    return request<{ token: string; agent: AgentProfile }>('/auth/login', {
      method: 'POST',
      data: { phone, accessCode },
    });
  },
  register(payload: { name: string; nif: string; phone: string; zone?: string }) {
    return request<{
      token: string;
      agent: AgentProfile;
      generatedAccessCode: string;
    }>('/auth/register', {
      method: 'POST',
      data: payload,
    });
  },
  logout() {
    return request<void>('/auth/logout', { method: 'POST' });
  },
  getSummary() {
    return request<AgentSummary>('/agent/me/summary');
  },
  getRequests(status: string = 'all', q: string = '') {
    return request<{ requests: DepositRequest[] }>('/agent/requests', {
      params: { status, q },
    });
  },
  createRequest(payload: {
    participantName: string;
    participantType: string;
    material: string;
    estimatedWeightGrams: number;
    location?: string;
  }) {
    return request<{ request: DepositRequest }>('/agent/requests', {
      method: 'POST',
      data: payload,
    });
  },
  lookupCode(validationCode: string) {
    return request<{
      deposit: {
        id: string;
        participantName: string;
        participantType: string;
        material: string;
        description: string;
        estimatedWeightGrams: number;
        estimatedPoints: number;
        displayCode: string;
        location: string;
        proofImage?: string;
        submittedLabel: string;
        createdAt: string;
      };
    }>('/agent/validations/lookup', {
      method: 'POST',
      data: { validationCode },
    });
  },
  validateDeposit(payload: {
    validationCode: string;
    weightGrams: number;
    note?: string;
  }) {
    return request<{
      deposit: {
        id: string;
        participantName: string;
        material: string;
        weightGrams: number;
        pointsEarned: number;
        validatedAt: string;
      };
      summary: AgentSummary;
    }>('/agent/validations', {
      method: 'POST',
      data: payload,
    });
  },
  rejectDeposit(depositId: string, reason: string) {
    return request<{
      deposit: { id: string; status: string; rejectionReason: string };
      summary: AgentSummary;
    }>('/agent/rejections', {
      method: 'POST',
      data: { depositId, reason },
    });
  },
  getBagSales() {
    return request<{ sales: BagSale[] }>('/agent/bags');
  },
  createBagSale(payload: {
    itemType: 'resma' | 'sacola' | 'passe';
    quantity: number;
    buyerName: string;
    location?: string;
  }) {
    return request<{ sale: BagSale; summary: AgentSummary }>('/agent/bags', {
      method: 'POST',
      data: payload,
    });
  },
  getSchedule() {
    return request<{ items: ScheduleItem[] }>('/agent/schedule');
  },
  updateScheduleItem(
    id: string,
    payload: { completed?: boolean; proofNote?: string },
  ) {
    return request<{ item: ScheduleItem }>(
      `/agent/schedule/${encodeURIComponent(id)}`,
      { method: 'PATCH', data: payload },
    );
  },
};