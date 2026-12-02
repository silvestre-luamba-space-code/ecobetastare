import axios from 'axios';
import type {
  DashboardPayload,
  DepositRecord,
  EcopontoNode,
  EventScheduleItem,
  ManagerSettings,
  OperationalAlert,
  PortalUser,
  StareBeachEvent,
  WasteReportResponse,
} from '../types/portal';

const TOKEN_STORAGE_KEY = 'eco_beta_manager_token';

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string, remember: boolean): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  if (remember) localStorage.setItem(TOKEN_STORAGE_KEY, token);
  else sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

function apiError(error: unknown): Error {
  if (axios.isAxiosError(error)) {
    const data: unknown = error.response?.data;
    if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
      return new Error(data.error);
    }
    if (error.response) return new Error(`Erro de ligação (${error.response.status}).`);
    return new Error(error.message || 'Não foi possível ligar à API ECO BETA.');
  }
  return error instanceof Error ? error : new Error('Ocorreu um erro inesperado.');
}

async function request<T>(operation: Promise<{ data: T }>): Promise<T> {
  try {
    const response = await operation;
    return response.data;
  } catch (error) {
    throw apiError(error);
  }
}

export const api = {
  login(phone: string, accessCode: string) {
    return request(http.post<{ user: PortalUser; token: string }>('/manager/auth/login', { phone, accessCode }));
  },

  logout() {
    return request(http.post<void>('/manager/auth/logout'));
  },

  me() {
    return request(http.get<{ user: PortalUser }>('/manager/auth/me'));
  },

  getDashboard(range: string, sede: string) {
    return request(http.get<DashboardPayload>('/manager/dashboard', { params: { range, sede } }));
  },

  acknowledgeAlert(alertId: string) {
    return request(http.post<{ alert: OperationalAlert }>(
      `/manager/alerts/${encodeURIComponent(alertId)}/acknowledge`,
    ));
  },

  dispatchEcoponto(ecopontoId: string) {
    return request(http.post<{ ecoponto: EcopontoNode; message: string }>(
      `/manager/ecopoints/${encodeURIComponent(ecopontoId)}/dispatch`,
    ));
  },

  validateDeposit(depositId: string) {
    return request(http.post<{ deposit: DepositRecord }>('/manager/deposits/validate', { depositId }));
  },

  getEvents() {
    return request(http.get<{ events: StareBeachEvent[] }>('/manager/events'));
  },

  toggleScheduleSlot(slotId: string) {
    return request(http.post<{ slot: EventScheduleItem }>(
      `/manager/events/schedule/${encodeURIComponent(slotId)}/toggle`,
    ));
  },

  getTeam() {
    return request(http.get<{ users: PortalUser[] }>('/manager/team'));
  },

  addTeamMember(payload: {
    name: string;
    role: PortalUser['role'];
    roleLabel: string;
    phone: string;
    nif: string;
    institution: string;
  }) {
    return request(http.post<{ user: PortalUser; accessCode: string }>('/manager/team', payload));
  },

  toggleMemberStatus(userId: string) {
    return request(http.patch<{ user: PortalUser }>(
      `/manager/team/${encodeURIComponent(userId)}/status`,
    ));
  },

  getSettings() {
    return request(http.get<{ settings: ManagerSettings }>('/manager/settings'));
  },

  saveSettings(settings: ManagerSettings) {
    return request(http.put<{ settings: ManagerSettings }>('/manager/settings', settings));
  },

  getWasteReport(from?: string, to?: string) {
    return request(http.get<WasteReportResponse>('/manager/reports/waste', {
      params: { from, to },
    }));
  },

  async downloadWasteCsv(from?: string, to?: string) {
    try {
      const { data } = await http.get<Blob>('/manager/reports/waste.csv', {
        params: { from, to },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'eco-beta-waste-report.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      throw apiError(error);
    }
  },
};
