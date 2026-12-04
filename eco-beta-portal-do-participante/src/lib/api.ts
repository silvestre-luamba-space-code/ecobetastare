import axios from 'axios';

function resolveApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const baseUrl =
    configured || (import.meta.env.DEV ? 'http://127.0.0.1:4000' : '');

  if (!baseUrl) {
    throw new Error('Configure VITE_API_BASE_URL before building for production.');
  }

  return baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;
}

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const apiClient = axios.create({
  baseURL: resolveApiBaseUrl(),
  headers: { 'Content-Type': 'application/json' },
});

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  try {
    const response = await apiClient.request<T>({
      url: path.replace(/^\/api(?=\/|$)/, ''),
      method: options.method ?? 'GET',
      data: options.body,
      headers: options.token
        ? { Authorization: `Bearer ${options.token}` }
        : undefined,
    });
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const message =
        (error.response?.data as { error?: string } | undefined)?.error ??
        'Não foi possível concluir a operação.';
      throw new HttpError(error.response?.status ?? 0, message);
    }
    if (error instanceof Error) throw error;
    throw new HttpError(0, 'Não foi possível concluir a operação.');
  }
}

export function formatPoints(value: number): string {
  return new Intl.NumberFormat('pt-PT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatKz(value: number): string {
  return `${new Intl.NumberFormat('pt-PT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} Kzs`;
}

export function formatDatePt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
