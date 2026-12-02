import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChevronRight,
  Cloud,
  Download,
  Eye,
  FileBarChart,
  Gauge,
  LayoutDashboard,
  LineChart,
  LogOut,
  Map as MapIcon,
  Menu,
  Plug,
  RadioTower,
  Recycle,
  Route,
  Settings,
  Sprout,
  Thermometer,
  ThermometerSun,
  Trash2,
  Truck,
  Users,
  Weight,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import type {
  DashboardPayload,
  ManagerSettings,
  PortalUser,
  StareBeachEvent,
  WasteReportResponse,
} from '../types/portal';
import { HeatMapPanel } from './HeatMapPanel';
import { HistoricalChart } from './HistoricalChart';
import {
  AlertsView,
  EcopontosView,
  IntegrationsView,
  ReportsView,
  RoutesView,
  SettingsView,
  TeamView,
} from './OperationsViews';
import { StareBeachView } from './StareBeachView';

type TabId =
  | 'overview'
  | 'ecopontos'
  | 'heatmap'
  | 'routes'
  | 'alerts'
  | 'history'
  | 'reports'
  | 'starebeach'
  | 'team'
  | 'integrations'
  | 'settings';

interface ManagerPortalProps {
  user: PortalUser;
  onLogout: () => Promise<void>;
}

export const ManagerPortal: React.FC<ManagerPortalProps> = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [range, setRange] = useState('30d');

  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [stareBeachEvent, setStareBeachEvent] = useState<StareBeachEvent | null>(null);
  const [teamMembers, setTeamMembers] = useState<PortalUser[]>([]);
  const [wasteReport, setWasteReport] = useState<WasteReportResponse | null>(null);
  const [settings, setSettings] = useState<ManagerSettings>({
    fillAlertThreshold: 85,
    tempAlertThreshold: 40,
  });
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const showToast = useCallback((msg: string, duration = 3500) => {
    setToast(msg);
    setTimeout(() => setToast(null), duration);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [dashRes, evtRes, teamRes, repRes, settingsRes] = await Promise.all([
        api.getDashboard(range, 'REDE'),
        api.getEvents(),
        api.getTeam(),
        api.getWasteReport(fromDate || undefined, toDate || undefined),
        api.getSettings(),
      ]);
      setDashboard(dashRes);
      setStareBeachEvent(evtRes.events[0] || null);
      setTeamMembers(teamRes.users);
      setWasteReport(repRes);
      setSettings(settingsRes.settings);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar dados do portal.');
    } finally {
      setLoading(false);
    }
  }, [range, fromDate, toDate, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) void loadData();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [loadData]);

  const handleLogout = async () => {
    try {
      await onLogout();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Não foi possível terminar a sessão.');
    }
  };

  const handleDispatchEcoponto = async (id: string) => {
    const res = await api.dispatchEcoponto(id);
    showToast(res.message);
    await loadData();
  };

  const handleAcknowledgeAlert = async (id: string) => {
    await api.acknowledgeAlert(id);
    await loadData();
  };

  const handleValidateDeposit = async (payload: {
    depositId: string;
  }) => {
    await api.validateDeposit(payload.depositId);
    showToast('Depósito validado e pontos emitidos com sucesso.');
    await loadData();
  };

  const handleToggleScheduleSlot = async (slotId: string) => {
    await api.toggleScheduleSlot(slotId);
    await loadData();
  };

  const handleAddMember = async (payload: {
    name: string;
    role: PortalUser['role'];
    roleLabel: string;
    phone: string;
    nif: string;
    institution: string;
  }) => {
    const res = await api.addTeamMember(payload);
    showToast(`Membro adicionado. Código de acesso temporário: ${res.accessCode}`, 15000);
    await loadData();
  };

  const handleToggleMemberStatus = async (userId: string) => {
    await api.toggleMemberStatus(userId);
    await loadData();
  };

  const handleSaveSettings = async (nextSettings: ManagerSettings) => {
    const res = await api.saveSettings(nextSettings);
    setSettings(res.settings);
    showToast('Limiares de telemetria guardados.');
    await loadData();
  };

  const handleDownloadCsv = async () => {
    try {
      await api.downloadWasteCsv(fromDate || undefined, toDate || undefined);
      showToast('Relatório CSV descarregado (eco-beta-waste-report.csv).');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Falha na exportação.');
    }
  };

  const unacknowledgedAlerts = (dashboard?.alerts || []).filter((a) => !a.acknowledged);
  const recommendedRoute = dashboard?.routes[0];
  const annualTargetProgress = dashboard && dashboard.metrics.recyclingTarget > 0
    ? Math.min(
        100,
        Math.round(
          (dashboard.metrics.recyclingRate / dashboard.metrics.recyclingTarget) * 100,
        ),
      )
    : null;

  const tabTitles: Record<TabId, { title: string; subtitle: string }> = {
    overview: {
      title: 'Visão geral',
      subtitle: `${dashboard?.sede || 'Rede ECO BETA'} · Angola`,
    },
    ecopontos: {
      title: 'Ecopontos',
      subtitle: 'Telemetria, níveis de enchimento e validação de depósitos',
    },
    heatmap: {
      title: 'Mapa e calor',
      subtitle: 'Distribuição espacial e densidade de descarte em Luanda',
    },
    routes: {
      title: 'Rotas de recolha',
      subtitle: 'Planeamento dinâmico e otimização de viaturas',
    },
    alerts: {
      title: 'Alertas',
      subtitle: `${unacknowledgedAlerts.length} ocorrências ativas na rede`,
    },
    history: {
      title: 'Dados históricos',
      subtitle: 'Evolução semanal por fluxo de material reciclável',
    },
    reports: {
      title: 'Relatórios de impacto',
      subtitle: 'Consolidação por material, metas de circularidade e exportação CSV',
    },
    starebeach: {
      title: 'Stare Beach',
      subtitle: stareBeachEvent
        ? `${stareBeachEvent.date} · ${stareBeachEvent.location}`
        : 'Cronograma e equipa obtidos da API ECO BETA',
    },
    team: {
      title: 'Utilizadores e permissões',
      subtitle: 'Equipa gestora, agentes de coleta e parceiros recicladores',
    },
    integrations: {
      title: 'Integrações municipais',
      subtitle: 'Sincronização com SIGA, ERP, GIS, MINAMB e P4ALL',
    },
    settings: {
      title: 'Definições',
      subtitle: 'Perfil de gestor e limiares de telemetria',
    },
  };

  const navGroups: {
    label: string;
    items: { id: TabId; label: string; icon: React.ReactNode; badge?: number }[];
  }[] = [
    {
      label: 'Operação',
      items: [
        { id: 'overview', label: 'Visão geral', icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'ecopontos', label: 'Ecopontos', icon: <Trash2 className="w-4 h-4" /> },
        { id: 'heatmap', label: 'Mapa e calor', icon: <MapIcon className="w-4 h-4" /> },
        { id: 'routes', label: 'Rotas de recolha', icon: <Route className="w-4 h-4" /> },
        {
          id: 'alerts',
          label: 'Alertas',
          icon: <Bell className="w-4 h-4" />,
          badge: unacknowledgedAlerts.length,
        },
      ],
    },
    {
      label: 'Análise',
      items: [
        { id: 'history', label: 'Dados históricos', icon: <LineChart className="w-4 h-4" /> },
        { id: 'reports', label: 'Relatórios de impacto', icon: <FileBarChart className="w-4 h-4" /> },
        { id: 'starebeach', label: 'Stare Beach', icon: <Sprout className="w-4 h-4" /> },
      ],
    },
    {
      label: 'Administração',
      items: [
        { id: 'team', label: 'Utilizadores e permissões', icon: <Users className="w-4 h-4" /> },
        { id: 'integrations', label: 'Integrações municipais', icon: <Plug className="w-4 h-4" /> },
        { id: 'settings', label: 'Definições', icon: <Settings className="w-4 h-4" /> },
      ],
    },
  ];

  const selectTab = (tab: TabId) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between px-4 py-5 bg-[#059C6A] text-white">
      <div className="space-y-5">
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-1">
          {!logoError ? (
            <img
              src="/src/assets/images/eco_beta_logo_1796132571246.jpg"
              alt="Logo ECO BETA"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="w-10 h-10 rounded-xl bg-white p-0.5 object-cover shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-[#0C2119] flex items-center justify-center shrink-0">
              <Recycle className="w-5 h-5 text-[#9CCB64]" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-lg font-bold tracking-tight leading-none text-white">
              eco beta
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-white/90 mt-1">
              Gestão inteligente
            </p>
          </div>
        </div>

        <div className="w-full p-2.5 rounded-[10px] bg-[#0C2119] flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#DDF2E7] text-[#16613F] font-extrabold text-[11px] flex items-center justify-center shrink-0">
              REDE
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">Rede ECO BETA</p>
              <p className="text-[10px] text-[#8FA89C] truncate">Dados operacionais da API</p>
            </div>
        </div>

        {/* Navigation Groups */}
        <nav className="space-y-4" aria-label="Menu principal">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-white/80">
                {group.label}
              </p>
              {group.items.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full h-10 px-3 rounded-[10px] flex items-center gap-3 text-[13px] transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#10271E] text-white font-semibold border border-[#3D6655]'
                        : 'text-white/95 hover:bg-[#04855A] font-medium'
                    }`}
                  >
                    <span className={active ? 'text-[#9CCB64]' : 'text-white/85'}>
                      {item.icon}
                    </span>
                    <span className="flex-1 text-left truncate">{item.label}</span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#D99124] text-[#10271E] font-mono text-[10px] font-bold tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Sidebar Footer: Status + Manager Account */}
      <div className="space-y-3 pt-4">
        <div className="p-3 rounded-[10px] bg-[#0C2119] space-y-2">
          <div className="flex items-center gap-2 text-xs text-white">
            <span className="w-2 h-2 rounded-full bg-[#9CCB64] shrink-0" />
            <span>Sistemas operacionais</span>
          </div>
          <p className="text-[10px] font-mono text-[#8FA89C] tabular-nums">
            Última atualização {dashboard?.telemetry.lastSync || '—'}
          </p>
        </div>

        <div className="pt-3 border-t border-white/25 flex items-center gap-2.5 px-1">
          {user.avatarUrl && !avatarError ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="w-8 h-8 rounded-full object-cover bg-[#0C2119] shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#0C2119] text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {user.initials}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-white truncate">{user.name}</p>
            <p className="text-[10px] text-white/85 truncate">{user.roleLabel}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            aria-label="Terminar sessão"
            title="Terminar sessão"
            className="p-1.5 rounded-lg hover:bg-[#0C2119]/40 text-white cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F3F6F4] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-[264px] max-w-[85vw] h-full overflow-y-auto">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Fechar menu"
              className="absolute right-3 top-3 z-20 p-1.5 rounded-lg bg-[#0C2119] text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Page Header */}
        <header className="px-4 sm:px-7 py-5 bg-[#F3F6F4] border-b border-[#DDE5E1]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir navegação"
              className="lg:hidden mt-0.5 p-2 rounded-lg bg-white border border-[#CBD7D1] text-[#17211D] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-[#17211D] tracking-tight">
                  {tabTitles[activeTab].title}
                </h1>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#16613F]">
                  Atualiza a cada 30 s
                </span>
              </div>
              <p className="text-xs text-[#64706B] mt-0.5">
                {tabTitles[activeTab].subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="relative flex items-center bg-white border border-[#CBD7D1] rounded-[10px] px-3 h-9">
              <CalendarDays className="w-3.5 h-3.5 text-[#64706B] mr-2 shrink-0" />
              <select
                value={range}
                onChange={(e) => setRange(e.target.value)}
                aria-label="Período temporal"
                className="text-xs font-semibold text-[#17211D] bg-transparent focus:outline-none cursor-pointer pr-1"
              >
                <option value="7d">Últimos 7 dias</option>
                <option value="30d">Últimos 30 dias</option>
                <option value="90d">Últimos 90 dias</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="h-9 px-3.5 rounded-[10px] bg-[#10271E] hover:bg-[#19372B] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar dados</span>
            </button>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-7 max-w-[1400px] w-full mx-auto space-y-5">
          {loading && !dashboard ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-32 rounded-[14px] bg-white border border-[#DDE5E1] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {/* OVERVIEW TAB */}
              {activeTab === 'overview' && dashboard && (
                <div className="space-y-5">
                  {/* Monitorização em tempo real */}
                  <section className="bg-white border border-[#DDE5E1] rounded-[14px] p-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
                    <div className="md:col-span-3 p-2 flex flex-col justify-center">
                      <h2 className="text-sm font-bold text-[#17211D]">
                        Monitorização em tempo real
                      </h2>
                      <p className="text-xs text-[#64706B] mt-1 leading-relaxed">
                        {dashboard.metrics.activeEcopoints} sensores a comunicar na rede de ecopontos.
                      </p>
                    </div>

                    <div className="md:col-span-3 p-3 rounded-[10px] bg-[#F7F9F8] flex items-center gap-3">
                      <div className="w-9 h-9 rounded-md bg-[#FFF0D6] text-[#D99124] flex items-center justify-center shrink-0">
                        <Gauge className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] text-[#64706B]">Preenchimento médio</p>
                        <div className="flex items-baseline justify-between gap-2 mt-0.5">
                          <span className="text-lg font-mono font-bold text-[#17211D] tabular-nums">
                            {dashboard.telemetry.avgFillPct}%
                          </span>
                          <span className="text-[11px] font-semibold text-[#B57214] whitespace-nowrap">
                            {dashboard.telemetry.fillDeltaToday}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="md:col-span-3 p-3 rounded-[10px] bg-[#F7F9F8] flex items-center gap-3">
                      <div className="w-9 h-9 rounded-md bg-[#DDF2E7] text-[#23845A] flex items-center justify-center shrink-0">
                        <Thermometer className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] text-[#64706B]">Temperatura média</p>
                        <div className="flex items-baseline justify-between gap-2 mt-0.5">
                          <span className="text-lg font-mono font-bold text-[#17211D] tabular-nums">
                            {dashboard.telemetry.avgTempC.toFixed(1).replace('.', ',')} °C
                          </span>
                          <span className="text-[11px] font-semibold text-[#23845A]">
                            {dashboard.telemetry.tempStatus}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="md:col-span-3 p-3 rounded-[10px] bg-[#F7F9F8] flex items-center gap-3">
                      <div className="w-9 h-9 rounded-md bg-[#E2F0F4] text-[#3A7D9A] flex items-center justify-center shrink-0">
                        <Wifi className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] text-[#64706B]">Conectividade</p>
                        <div className="flex items-baseline justify-between gap-2 mt-0.5">
                          <span className="text-lg font-mono font-bold text-[#17211D] tabular-nums">
                            {dashboard.telemetry.connectivityPct.toFixed(1).replace('.', ',')}%
                          </span>
                          <span className="text-[11px] font-semibold text-[#3A7D9A] tabular-nums">
                            {dashboard.telemetry.sensorsOnline} online
                          </span>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* 4 KPI Cards */}
                  <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white border border-[#DDE5E1] rounded-[14px] p-4 flex flex-col justify-between gap-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#64706B]">
                        <span>Resíduos recolhidos</span>
                        <Weight className="w-4 h-4 text-[#8A9690]" />
                      </div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[28px] font-mono font-bold text-[#17211D] tabular-nums leading-none">
                          {dashboard.metrics.validatedWasteKg.toLocaleString('pt-PT')}
                        </span>
                        <span className="text-xs font-semibold text-[#64706B]">kg</span>
                      </div>
                      <p className="text-[11px] text-[#64706B] tabular-nums">
                        {dashboard.metrics.validatedDeposits.toLocaleString('pt-PT')} depósitos validados
                      </p>
                    </div>

                    <div className="bg-white border border-[#DDE5E1] rounded-[14px] p-4 flex flex-col justify-between gap-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#64706B]">
                        <span>Taxa de reciclagem</span>
                        <Recycle className="w-4 h-4 text-[#8A9690]" />
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-[28px] font-mono font-bold text-[#17211D] tabular-nums leading-none">
                          {dashboard.metrics.recyclingRate.toFixed(1).replace('.', ',')}
                        </span>
                        <span className="text-xs font-semibold text-[#64706B]">%</span>
                      </div>
                      <p className="text-[11px] text-[#64706B] tabular-nums">
                        {dashboard.metrics.recyclingTarget > 0
                          ? `Meta anual: ${dashboard.metrics.recyclingTarget}%`
                          : 'Meta anual não configurada'}
                      </p>
                    </div>

                    <div className="bg-white border border-[#DDE5E1] rounded-[14px] p-4 flex flex-col justify-between gap-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#64706B]">
                        <span>CO₂ evitado</span>
                        <Cloud className="w-4 h-4 text-[#8A9690]" />
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-[28px] font-mono font-bold text-[#17211D] tabular-nums leading-none">
                          {dashboard.metrics.co2AvoidedTonnes.toFixed(1).replace('.', ',')}
                        </span>
                        <span className="text-xs font-semibold text-[#64706B]">t</span>
                      </div>
                      <p className="text-[11px] text-[#64706B] tabular-nums">
                        {dashboard.metrics.treesEquivalent > 0
                          ? `Equivalente a ${dashboard.metrics.treesEquivalent.toLocaleString('pt-PT')} árvores`
                          : 'Estimativa de impacto não configurada'}
                      </p>
                    </div>

                    <div className="bg-white border border-[#DDE5E1] rounded-[14px] p-4 flex flex-col justify-between gap-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#64706B]">
                        <span>Ecopontos ativos</span>
                        <RadioTower className="w-4 h-4 text-[#8A9690]" />
                      </div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[28px] font-mono font-bold text-[#17211D] tabular-nums leading-none">
                          {dashboard.metrics.activeEcopoints}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64706B] tabular-nums">
                        {dashboard.metrics.activeEcopoints} online de {dashboard.metrics.totalEcopoints} registados ·{' '}
                        {dashboard.metrics.activeAgents} agentes ativos
                      </p>
                    </div>
                  </section>

                  {/* Análise e Cartografia */}
                  <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                    <div className="xl:col-span-7">
                      <HistoricalChart
                        data={dashboard.weeklyHistory}
                        lastSync={dashboard.telemetry.lastSync}
                      />
                    </div>
                    <div className="xl:col-span-5">
                      <HeatMapPanel
                        ecopoints={dashboard.ecopoints}
                        onDispatch={handleDispatchEcoponto}
                      />
                    </div>
                  </section>

                  {/* Operações e Impacto */}
                  <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                    {/* Otimização de rotas */}
                    <div className="lg:col-span-4 bg-white border border-[#DDE5E1] rounded-[14px] p-4 sm:p-5 flex flex-col justify-between gap-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-[#17211D]">
                            Otimização de rotas
                          </h3>
                          <p className="text-xs text-[#64706B]">
                            Plano dinâmico para a próxima saída
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('routes')}
                          className="text-xs font-semibold text-[#16613F] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          Abrir planeador
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="relative h-28 rounded-[10px] bg-[#E8EEE9] border border-[#DDE5E1] overflow-hidden p-3 flex flex-col justify-center">
                        {recommendedRoute ? (
                          <>
                            <p className="text-xs font-semibold text-[#17211D]">
                              {recommendedRoute.code}
                            </p>
                            <p className="mt-1 text-[11px] text-[#64706B] truncate">
                              {recommendedRoute.stops[0]?.location || 'Origem não indicada'}
                              {' → '}
                              {recommendedRoute.stops[recommendedRoute.stops.length - 1]?.location
                                || 'Destino não indicado'}
                            </p>
                          </>
                        ) : (
                          <p className="text-xs text-[#64706B]">
                            Nenhuma rota configurada na API.
                          </p>
                        )}
                        <div className="absolute right-3 bottom-3 bg-white px-2.5 py-1 rounded-md shadow-sm text-[11px] font-semibold text-[#16613F] tabular-nums">
                          {recommendedRoute
                            ? `−${recommendedRoute.timeSavedMin} min previstos`
                            : 'Sem rota recomendada'}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="p-2.5 rounded-md bg-[#F7F9F8]">
                          <p className="text-[10px] text-[#64706B]">Rota recomendada</p>
                          <p className="font-mono text-sm font-bold text-[#17211D] mt-0.5">
                            {dashboard.routes[0]?.code || 'Sem rotas'}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-md bg-[#F7F9F8]">
                          <p className="text-[10px] text-[#64706B]">Paragens</p>
                          <p className="font-mono text-sm font-bold text-[#17211D] mt-0.5 tabular-nums">
                            {recommendedRoute?.stopsCount ?? '—'} · {recommendedRoute?.distanceKm ?? '—'} km
                          </p>
                        </div>
                        <div className="p-2.5 rounded-md bg-[#DDF2E7]">
                          <p className="text-[10px] text-[#16613F]">Poupança</p>
                          <p className="font-mono text-sm font-bold text-[#16613F] mt-0.5 tabular-nums">
                            {recommendedRoute
                              ? `${recommendedRoute.fuelSavedL.toFixed(1).replace('.', ',')} L`
                              : '—'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-1 border-t border-[#DDE5E1]">
                        <span className="flex items-center gap-2 text-[#64706B]">
                          <Truck className="w-4 h-4 text-[#64706B]" />
                          {recommendedRoute?.vehicle || 'Sem viatura atribuída'}
                        </span>
                        <span className="font-mono font-bold text-[#17211D] tabular-nums">
                          {recommendedRoute?.departureTime || '—'}
                        </span>
                      </div>
                    </div>

                    {/* Relatórios de impacto */}
                    <div className="lg:col-span-4 bg-white border border-[#DDE5E1] rounded-[14px] p-4 sm:p-5 flex flex-col justify-between gap-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-[#17211D]">
                            Relatórios de impacto
                          </h3>
                          <p className="text-xs text-[#64706B]">
                            Documentação ambiental consolidada
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('reports')}
                          className="text-xs font-semibold text-[#16613F] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          Ver todos
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="divide-y divide-[#DDE5E1]">
                        {dashboard.documents.map((doc) => (
                          <div key={doc.id} className="py-2.5 flex items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-9 rounded-md bg-[#DDF2E7] text-[#16613F] font-mono text-[9px] font-bold flex items-center justify-center shrink-0">
                                {doc.type}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#17211D] truncate">
                                  {doc.title}
                                </p>
                                <p className="text-[11px] text-[#64706B] truncate">
                                  {doc.subtitle}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setActiveTab('reports')}
                                aria-label={`Visualizar ${doc.title}`}
                                className="w-7 h-7 rounded-md border border-[#CBD7D1] hover:bg-[#F7F9F8] flex items-center justify-center text-[#64706B] cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={handleDownloadCsv}
                                aria-label={`Descarregar ${doc.title}`}
                                className="w-7 h-7 rounded-md border border-[#CBD7D1] hover:bg-[#F7F9F8] flex items-center justify-center text-[#64706B] cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="p-2.5 rounded-md bg-[#DDF2E7] flex items-center justify-between text-xs text-[#16613F]">
                        <span className="flex items-center gap-2 font-medium">
                          <Sprout className="w-4 h-4" />
                          {annualTargetProgress === null
                            ? 'Meta anual não configurada'
                            : 'Progresso da meta anual'}
                        </span>
                        <span className="font-mono font-bold tabular-nums">
                          {annualTargetProgress === null ? '—' : `${annualTargetProgress}%`}
                        </span>
                      </div>
                    </div>

                    {/* Alertas automáticos & Integrações */}
                    <div className="lg:col-span-4 bg-white border border-[#DDE5E1] rounded-[14px] p-4 sm:p-5 flex flex-col justify-between gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-[#17211D]">
                            Alertas automáticos
                          </h3>
                          <p className="text-xs text-[#64706B]">
                            {unacknowledgedAlerts.length} ativos ·{' '}
                            {unacknowledgedAlerts.filter((a) => a.severity === 'high').length} de prioridade alta
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('alerts')}
                          className="px-2.5 py-0.5 rounded-full bg-[#FBE5E2] text-[#C45146] font-mono text-xs font-bold tabular-nums cursor-pointer"
                        >
                          {unacknowledgedAlerts.length}
                        </button>
                      </div>

                      <div className="divide-y divide-[#DDE5E1]">
                        {dashboard.alerts.slice(0, 3).map((alert) => (
                          <button
                            key={alert.id}
                            type="button"
                            onClick={() => setActiveTab('alerts')}
                            className="w-full py-2.5 flex items-center gap-2.5 text-left hover:bg-[#F7F9F8] rounded-md px-1 transition-colors cursor-pointer"
                          >
                            <div
                              className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
                                alert.severity === 'high'
                                  ? 'bg-[#FBE5E2] text-[#C45146]'
                                  : alert.severity === 'medium'
                                  ? 'bg-[#FFF0D6] text-[#D99124]'
                                  : 'bg-[#E2F0F4] text-[#3A7D9A]'
                              }`}
                            >
                              {alert.category === 'temperature' ? (
                                <ThermometerSun className="w-4 h-4" />
                              ) : alert.category === 'connectivity' ? (
                                <WifiOff className="w-4 h-4" />
                              ) : (
                                <AlertCircle className="w-4 h-4" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-[#17211D] truncate">
                                {alert.title}
                              </p>
                              <p className="text-[11px] text-[#64706B] truncate">
                                {alert.location} · {alert.timeAgo}
                              </p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[#8A9690] shrink-0" />
                          </button>
                        ))}
                      </div>

                      <div className="pt-3 border-t border-[#DDE5E1] space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#64706B]">
                            Integrações municipais
                          </span>
                          <span className="text-[#23845A] font-medium">
                            {dashboard.integrations.length} sincronizadas
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {dashboard.integrations.slice(0, 3).map((intg) => (
                            <button
                              key={intg.id}
                              type="button"
                              onClick={() => setActiveTab('integrations')}
                              className="h-8 rounded-md bg-[#F7F9F8] border border-[#DDE5E1] hover:border-[#059C6A] font-mono text-[11px] font-bold text-[#64706B] hover:text-[#17211D] cursor-pointer transition-colors"
                            >
                              {intg.code}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => setActiveTab('integrations')}
                            className="h-8 rounded-md bg-[#F7F9F8] border border-[#DDE5E1] hover:border-[#059C6A] font-mono text-[11px] font-bold text-[#64706B] hover:text-[#17211D] cursor-pointer transition-colors"
                          >
                            +{Math.max(0, dashboard.integrations.length - 3)}
                          </button>
                        </div>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {/* ECOPONTOS TAB */}
              {activeTab === 'ecopontos' && dashboard && (
                <EcopontosView
                  ecopoints={dashboard.ecopoints}
                  deposits={dashboard.deposits}
                  onDispatch={handleDispatchEcoponto}
                  onValidateDeposit={handleValidateDeposit}
                />
              )}

              {/* HEATMAP TAB */}
              {activeTab === 'heatmap' && dashboard && (
                <HeatMapPanel
                  ecopoints={dashboard.ecopoints}
                  onDispatch={handleDispatchEcoponto}
                  expanded
                />
              )}

              {/* ROUTES TAB */}
              {activeTab === 'routes' && dashboard && (
                <RoutesView routes={dashboard.routes} />
              )}

              {/* ALERTS TAB */}
              {activeTab === 'alerts' && dashboard && (
                <AlertsView
                  alerts={dashboard.alerts}
                  onAcknowledge={handleAcknowledgeAlert}
                />
              )}

              {/* HISTORICAL DATA TAB */}
              {activeTab === 'history' && dashboard && (
                <HistoricalChart
                  data={dashboard.weeklyHistory}
                  lastSync={dashboard.telemetry.lastSync}
                />
              )}

              {/* REPORTS TAB */}
              {activeTab === 'reports' && dashboard && (
                <ReportsView
                  report={wasteReport}
                  documents={dashboard.documents}
                  fromDate={fromDate}
                  toDate={toDate}
                  onFilterChange={(f, t) => {
                    setFromDate(f);
                    setToDate(t);
                  }}
                  onDownloadCsv={handleDownloadCsv}
                />
              )}

              {/* EVENT TAB */}
              {activeTab === 'starebeach' && (
                <StareBeachView
                  event={stareBeachEvent}
                  onToggleSlot={handleToggleScheduleSlot}
                />
              )}

              {/* TEAM & PERMISSIONS TAB */}
              {activeTab === 'team' && (
                <TeamView
                  members={teamMembers}
                  onToggleStatus={handleToggleMemberStatus}
                  onAddMember={handleAddMember}
                />
              )}

              {/* INTEGRATIONS TAB */}
              {activeTab === 'integrations' && dashboard && (
                <IntegrationsView
                  integrations={dashboard.integrations}
                />
              )}

              {/* SETTINGS TAB */}
              {activeTab === 'settings' && (
                <SettingsView
                  user={user}
                  settings={settings}
                  onLogout={() => void handleLogout()}
                  onSave={handleSaveSettings}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Transient Feedback Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-[#10271E] text-white px-4 py-3 rounded-xl shadow-lg border border-[#315043] text-xs font-medium max-w-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
};
