import axios from 'axios';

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

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const apiClient = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  headers: { 'Content-Type': 'application/json' },
});

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {},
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