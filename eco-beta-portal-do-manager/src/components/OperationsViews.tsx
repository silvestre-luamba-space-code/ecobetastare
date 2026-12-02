import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Search,
  ThermometerSun,
  Truck,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  CollectionRoute,
  DepositRecord,
  EcopontoNode,
  ImpactDocument,
  MunicipalIntegration,
  ManagerSettings,
  OperationalAlert,
  PortalUser,
  WasteReportResponse,
} from '../types/portal';

/* ============================================================================
   1. ECOPONTOS & VALIDAÇÃO DE DEPÓSITOS
   ============================================================================ */
interface EcopontosViewProps {
  ecopoints: EcopontoNode[];
  deposits: DepositRecord[];
  onDispatch: (id: string) => Promise<void>;
  onValidateDeposit: (payload: { depositId: string }) => Promise<void>;
}

export const EcopontosView: React.FC<EcopontosViewProps> = ({
  ecopoints,
  deposits,
  onDispatch,
  onValidateDeposit,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'urgent' | 'warning' | 'normal'>('all');
  const [validatingId, setValidatingId] = useState<string | null>(null);

  const filtered = ecopoints.filter((e) => {
    const matchesQuery =
      e.code.toLowerCase().includes(search.toLowerCase()) ||
      e.location.toLowerCase().includes(search.toLowerCase()) ||
      e.zone.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || e.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  const handleValidateDeposit = async (depositId: string) => {
    setValidatingId(depositId);
    try {
      await onValidateDeposit({ depositId });
    } finally {
      setValidatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#DDE5E1] rounded-[14px] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#DDE5E1] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#17211D]">
              Rede de ecopontos e telemetria
            </h2>
            <p className="text-xs text-[#64706B]">
              Monitorização de preenchimento, temperatura e conectividade em Luanda
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8A9690] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pesquisar código ou zona..."
                className="h-9 pl-9 pr-3 rounded-lg border border-[#CBD7D1] text-xs text-[#17211D] focus:outline-none focus:ring-2 focus:ring-[#059C6A] w-56"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F3F6F4] rounded-lg">
              {(
                [
                  ['all', 'Todos'],
                  ['urgent', 'Urgentes'],
                  ['warning', 'Atenção'],
                  ['normal', 'Normais'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    statusFilter === key
                      ? 'bg-white text-[#17211D] shadow-sm'
                      : 'text-[#64706B] hover:text-[#17211D]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F9F8] border-b border-[#DDE5E1] text-xs font-semibold text-[#64706B]">
                <th className="py-3 px-4">Código</th>
                <th className="py-3 px-4">Localização</th>
                <th className="py-3 px-4 text-right">Preenchimento</th>
                <th className="py-3 px-4 text-right">Temperatura</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE5E1] text-sm">
              {filtered.map((node) => (
                <tr key={node.id} className="hover:bg-[#F7F9F8]/70">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-[#17211D]">
                    {node.code}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#17211D] text-xs">{node.location}</p>
                    <p className="text-[11px] text-[#64706B]">{node.zone}</p>
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs font-bold tabular-nums">
                    <span
                      className={
                        node.fillPct >= 85
                          ? 'text-[#C45146]'
                          : node.fillPct >= 65
                          ? 'text-[#B57214]'
                          : 'text-[#16613F]'
                      }
                    >
                      {node.fillPct}%
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#17211D]">
                    {node.temperatureC.toFixed(1)} °C
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <span className="text-[#17211D]">
                      {node.connectivity === 'online' ? 'Online' : 'Offline'}
                    </span>
                    <span className="text-[#8A9690]"> · {node.lastCollection}</span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      disabled={node.pickupScheduled}
                      onClick={() => onDispatch(node.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                        node.pickupScheduled
                          ? 'bg-[#DDF2E7] text-[#16613F] cursor-default'
                          : 'bg-[#10271E] hover:bg-[#19372B] text-white cursor-pointer'
                      }`}
                    >
                      {node.pickupScheduled ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Recolha agendada
                        </>
                      ) : (
                        <>
                          <Truck className="w-3.5 h-3.5" />
                          Agendar recolha
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#64706B]">
                    Nenhum ecoponto encontrado para os filtros aplicados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Validação de Depósitos de Agentes */}
      <div className="bg-white border border-[#DDE5E1] rounded-[14px] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDE5E1]">
          <h3 className="text-base font-bold text-[#17211D]">
            Depósitos recentes de agentes
          </h3>
          <p className="text-xs text-[#64706B]">
            Pesagens submetidas pela equipa em campo para validação
          </p>
        </div>
        <div className="divide-y divide-[#DDE5E1]">
          {deposits.slice(0, 6).map((dep) => (
            <div
              key={dep.id}
              className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F7F9F8]"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#17211D] truncate">
                  {dep.agentName} · {dep.material}
                </p>
                <p className="text-[11px] font-mono text-[#64706B] tabular-nums">
                  {(dep.weightGrams / 1000).toFixed(1)} kg
                  {dep.status === 'validated' && ` · ${dep.pointsEarned.toLocaleString('pt-PT')} pts`}
                  {dep.ecopontoCode && ` · ${dep.ecopontoCode}`}
                </p>
              </div>

              {dep.status === 'validated' ? (
                <span className="text-xs font-semibold text-[#16613F] flex items-center gap-1 shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Validado
                </span>
              ) : (
                <button
                  type="button"
                  disabled={validatingId === dep.id}
                  onClick={() => handleValidateDeposit(dep.id)}
                  className="px-3 py-1.5 rounded-lg bg-[#267773] hover:bg-[#1E615D] text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  {validatingId === dep.id ? 'A validar...' : 'Validar agora'}
                </button>
              )}
            </div>
          ))}
          {deposits.length === 0 && (
            <p className="px-5 py-8 text-center text-xs text-[#64706B]">
              Ainda não existem depósitos submetidos por agentes.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. ROTAS DE RECOLHA
   ============================================================================ */
export const RoutesView: React.FC<{ routes: CollectionRoute[] }> = ({ routes }) => {
  const [activeId, setActiveId] = useState(routes[0]?.id || '');
  const activeRoute = routes.find((r) => r.id === activeId) || routes[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 space-y-4">
        {routes.map((route) => {
          const isSelected = route.id === activeRoute?.id;
          return (
            <button
              key={route.id}
              type="button"
              onClick={() => setActiveId(route.id)}
              className={`w-full text-left p-5 rounded-[14px] border transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-white border-[#059C6A] ring-1 ring-[#059C6A]'
                  : 'bg-white border-[#DDE5E1] hover:border-[#059C6A]/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-[#17211D]">
                  {route.code}
                </span>
                <span className="font-mono text-xs font-semibold text-[#16613F] tabular-nums">
                  Saída {route.departureTime}
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-[#17211D]">{route.vehicle}</p>
              <p className="text-xs text-[#64706B]">Equipa: {route.team}</p>
              <div className="mt-3 pt-3 border-t border-[#DDE5E1] grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-[#64706B] block text-[11px]">Paragens</span>
                  <span className="font-mono font-bold tabular-nums">
                    {route.stopsCount} · {route.distanceKm} km
                  </span>
                </div>
                <div>
                  <span className="text-[#64706B] block text-[11px]">Poupança</span>
                  <span className="font-mono font-bold text-[#16613F] tabular-nums">
                    {route.fuelSavedL.toFixed(1)} L
                  </span>
                </div>
                <div>
                  <span className="text-[#64706B] block text-[11px]">Tempo ganho</span>
                  <span className="font-mono font-bold text-[#16613F] tabular-nums">
                    −{route.timeSavedMin} min
                  </span>
                </div>
              </div>
            </button>
          );
        })}
        {routes.length === 0 && (
          <div className="bg-white border border-[#DDE5E1] rounded-[14px] p-8 text-center text-xs text-[#64706B]">
            Ainda não existem rotas configuradas.
          </div>
        )}
      </div>

      {activeRoute && (
        <div className="lg:col-span-7 bg-white border border-[#DDE5E1] rounded-[14px] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#DDE5E1] pb-4">
            <div>
              <h3 className="text-base font-bold text-[#17211D]">
                Sequência otimizada · {activeRoute.code}
              </h3>
              <p className="text-xs text-[#64706B]">
                {activeRoute.vehicle} · {activeRoute.team}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#16613F]">
              {activeRoute.status === 'in_progress' ? 'Em curso' : 'Planeada'}
            </span>
          </div>

          <div className="space-y-3">
            {activeRoute.stops.map((stop) => (
              <div
                key={stop.order}
                className="p-3.5 rounded-xl bg-[#F7F9F8] border border-[#DDE5E1] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-full bg-[#10271E] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    {stop.order}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#17211D] truncate">
                      {stop.location}
                    </p>
                    <p className="text-[11px] font-mono text-[#64706B] truncate">
                      {stop.ecopontoCode}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-xs font-bold text-[#17211D] tabular-nums">
                    {stop.fillPct}% cheio
                  </p>
                  <p className="font-mono text-[11px] text-[#64706B] tabular-nums">
                    ~{stop.estimatedKg} kg
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   3. ALERTAS AUTOMÁTICOS
   ============================================================================ */
interface AlertsViewProps {
  alerts: OperationalAlert[];
  onAcknowledge: (id: string) => Promise<void>;
}

export const AlertsView: React.FC<AlertsViewProps> = ({ alerts, onAcknowledge }) => {
  const [filter, setFilter] = useState<'all' | 'active' | 'resolved'>('active');

  const filtered = alerts.filter((a) => {
    if (filter === 'active') return !a.acknowledged;
    if (filter === 'resolved') return a.acknowledged;
    return true;
  });

  return (
    <div className="bg-white border border-[#DDE5E1] rounded-[14px] overflow-hidden">
      <div className="p-5 border-b border-[#DDE5E1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#17211D]">Alertas operacionais</h2>
          <p className="text-xs text-[#64706B]">
            Ocorrências de preenchimento, temperatura e telemetria na rede ECO BETA
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#F3F6F4] rounded-lg">
          {(
            [
              ['active', 'Ativos'],
              ['resolved', 'Resolvidos'],
              ['all', 'Todos'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                filter === key
                  ? 'bg-white text-[#17211D] shadow-sm'
                  : 'text-[#64706B] hover:text-[#17211D]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-[#DDE5E1]">
        {filtered.map((alert) => (
          <div
            key={alert.id}
            className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F7F9F8]"
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  alert.severity === 'high'
                    ? 'bg-[#FBE5E2] text-[#C45146]'
                    : alert.severity === 'medium'
                    ? 'bg-[#FFF0D6] text-[#B57214]'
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
              <div>
                <p className="text-sm font-semibold text-[#17211D]">{alert.title}</p>
                <p className="text-xs text-[#64706B]">
                  {alert.location} · {alert.detail}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onAcknowledge(alert.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                alert.acknowledged
                  ? 'bg-[#DDF2E7] text-[#16613F]'
                  : 'border border-[#CBD7D1] bg-white hover:bg-[#F7F9F8] text-[#17211D]'
              }`}
            >
              {alert.acknowledged ? 'Resolvido (Reabrir)' : 'Marcar como resolvido'}
            </button>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="py-10 text-center text-xs text-[#64706B]">
            Sem alertas nesta vista.
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   4. RELATÓRIOS DE IMPACTO & EXPORTAÇÃO CSV (/api/manager/reports/waste)
   ============================================================================ */
interface ReportsViewProps {
  report: WasteReportResponse | null;
  documents: ImpactDocument[];
  fromDate: string;
  toDate: string;
  onFilterChange: (from: string, to: string) => void;
  onDownloadCsv: () => Promise<void>;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  report,
  documents,
  fromDate,
  toDate,
  onFilterChange,
  onDownloadCsv,
}) => {
  const [previewDoc, setPreviewDoc] = useState<ImpactDocument | null>(null);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#DDE5E1] rounded-[14px] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#17211D]">
              Relatório consolidado de resíduos por material
            </h2>
            <p className="text-xs text-[#64706B]">
              Dados oficiais via GET /api/manager/reports/waste · Exportação CSV UTF-8
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => onFilterChange(e.target.value, toDate)}
              aria-label="Data inicial"
              className="h-9 px-2.5 rounded-lg border border-[#CBD7D1] text-xs font-mono text-[#17211D]"
            />
            <span className="text-xs text-[#64706B]">até</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => onFilterChange(fromDate, e.target.value)}
              aria-label="Data final"
              className="h-9 px-2.5 rounded-lg border border-[#CBD7D1] text-xs font-mono text-[#17211D]"
            />
            <button
              type="button"
              onClick={onDownloadCsv}
              className="h-9 px-3.5 rounded-lg bg-[#10271E] hover:bg-[#19372B] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-[#DDE5E1] rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F9F8] border-b border-[#DDE5E1] text-xs font-semibold text-[#64706B]">
                <th className="py-3 px-4">Material</th>
                <th className="py-3 px-4 text-right">Depósitos validados</th>
                <th className="py-3 px-4 text-right">Peso total (kg)</th>
                <th className="py-3 px-4 text-right">Pontos emitidos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE5E1] text-sm">
              {(report?.byMaterial || []).map((row) => (
                <tr key={row.material} className="hover:bg-[#F7F9F8]">
                  <td className="py-3 px-4 font-medium text-[#17211D] text-xs">
                    {row.material}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                    {row.deposits.toLocaleString('pt-PT')}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                    {row.kilograms.toLocaleString('pt-PT', { minimumFractionDigits: 1 })} kg
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-[#16613F] font-semibold tabular-nums">
                    {row.points.toLocaleString('pt-PT')} pts
                  </td>
                </tr>
              ))}
              {report && (
                <tr className="bg-[#F7F9F8] font-bold text-xs text-[#17211D]">
                  <td className="py-3 px-4">Total consolidado</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {report.totals.deposits.toLocaleString('pt-PT')}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {report.totals.kilograms.toLocaleString('pt-PT', {
                      minimumFractionDigits: 1,
                    })}{' '}
                    kg
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[#16613F] tabular-nums">
                    {report.totals.points.toLocaleString('pt-PT')} pts
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Documentos de Impacto */}
      <div className="bg-white border border-[#DDE5E1] rounded-[14px] p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#17211D]">
            Documentação ambiental consolidada
          </h3>
          <p className="text-xs text-[#64706B]">
            Documentos e indicadores ambientais obtidos da API ECO BETA
          </p>
        </div>

        <div className="divide-y divide-[#DDE5E1]">
          {documents.map((doc) => (
            <div key={doc.id} className="py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-[#DDF2E7] text-[#16613F] flex items-center justify-center shrink-0 font-mono text-[10px] font-bold">
                  {doc.type === 'PDF' ? (
                    <FileText className="w-4 h-4" />
                  ) : (
                    <FileSpreadsheet className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#17211D] truncate">{doc.title}</p>
                  <p className="text-xs text-[#64706B] truncate">{doc.subtitle}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewDoc(doc)}
                  className="h-8 px-2.5 rounded-md border border-[#CBD7D1] hover:bg-[#F7F9F8] text-xs font-medium text-[#17211D] flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Visualizar
                </button>
                <button
                  type="button"
                  onClick={onDownloadCsv}
                  className="h-8 px-2.5 rounded-md border border-[#CBD7D1] hover:bg-[#F7F9F8] text-xs font-medium text-[#17211D] flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-[#DDE5E1] shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono font-bold text-[#16613F]">{previewDoc.type}</p>
                <h4 className="text-lg font-bold text-[#17211D]">{previewDoc.title}</h4>
                <p className="text-xs text-[#64706B]">{previewDoc.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label="Fechar pré-visualização"
                className="p-1.5 rounded-lg hover:bg-[#F3F6F4] text-[#64706B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[#17211D] leading-relaxed bg-[#F7F9F8] p-4 rounded-xl border border-[#DDE5E1]">
              {previewDoc.summary}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="h-9 px-4 rounded-lg border border-[#CBD7D1] text-xs font-semibold text-[#17211D] cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  onDownloadCsv();
                  setPreviewDoc(null);
                }}
                className="h-9 px-4 rounded-lg bg-[#10271E] text-white text-xs font-semibold cursor-pointer"
              >
                Descarregar dados CSV
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   5. UTILIZADORES E PERMISSÕES
   ============================================================================ */
interface TeamViewProps {
  members: PortalUser[];
  onToggleStatus: (id: string) => Promise<void>;
  onAddMember: (payload: {
    name: string;
    role: PortalUser['role'];
    roleLabel: string;
    phone: string;
    nif: string;
    institution: string;
  }) => Promise<void>;
}

export const TeamView: React.FC<TeamViewProps> = ({
  members,
  onToggleStatus,
  onAddMember,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState<PortalUser['role']>('agent');
  const [roleLabel, setRoleLabel] = useState('Agente de coleta');
  const [phone, setPhone] = useState('+244 9');
  const [nif, setNif] = useState('');
  const [institution, setInstitution] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onAddMember({ name, role, roleLabel, phone, nif, institution });
      setShowModal(false);
      setName('');
      setPhone('+244 9');
      setNif('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white border border-[#DDE5E1] rounded-[14px] overflow-hidden">
      <div className="p-5 border-b border-[#DDE5E1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#17211D]">
            Equipa, agentes e parceiros ECO BETA
          </h2>
          <p className="text-xs text-[#64706B]">
            Gestores, secretariado, recicladores parceiros e agentes de validação em campo
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="h-9 px-3.5 rounded-lg bg-[#059C6A] hover:bg-[#04855A] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Adicionar membro
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F7F9F8] border-b border-[#DDE5E1] text-xs font-semibold text-[#64706B]">
              <th className="py-3 px-4">Nome</th>
              <th className="py-3 px-4">Função</th>
              <th className="py-3 px-4">Telefone</th>
              <th className="py-3 px-4">NIF / BI</th>
              <th className="py-3 px-4">Estado</th>
              <th className="py-3 px-4 text-right">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DDE5E1] text-sm">
            {members.map((m) => (
              <tr key={m.id} className="hover:bg-[#F7F9F8]">
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#315043] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                      {m.initials}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#17211D]">{m.name}</p>
                      <p className="text-[11px] text-[#64706B]">{m.institution || 'ECO BETA'}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-4 text-xs text-[#17211D]">{m.roleLabel}</td>
                <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#17211D]">
                  {m.phone}
                </td>
                <td className="py-3 px-4 font-mono text-xs text-[#64706B]">{m.nif}</td>
                <td className="py-3 px-4 text-xs font-semibold">
                  <span className={m.status === 'active' ? 'text-[#16613F]' : 'text-[#8A9690]'}>
                    {m.status === 'active' ? 'Ativo' : 'Suspenso'}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => onToggleStatus(m.id)}
                    className="px-2.5 py-1 rounded-md border border-[#CBD7D1] hover:bg-[#F7F9F8] text-xs font-medium text-[#17211D] cursor-pointer"
                  >
                    {m.status === 'active' ? 'Desativar' : 'Ativar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl max-w-md w-full p-6 border border-[#DDE5E1] shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#17211D]">Novo membro ECO BETA</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg hover:bg-[#F3F6F4] text-[#64706B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#32343E] mb-1">Nome</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nome completo"
                  className="w-full h-10 px-3 rounded-lg border border-[#CBD7D1] text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#32343E] mb-1">Perfil</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as PortalUser['role'])}
                    className="w-full h-10 px-3 rounded-lg border border-[#CBD7D1] text-xs bg-white"
                  >
                    <option value="agent">Agente</option>
                    <option value="manager">Manager</option>
                    <option value="partner">Parceiro Reciclador</option>
                    <option value="staff">Staff</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#32343E] mb-1">Cargo</label>
                  <input
                    required
                    value={roleLabel}
                    onChange={(e) => setRoleLabel(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#CBD7D1] text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#32343E] mb-1">Telefone</label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#CBD7D1] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#32343E] mb-1">NIF / BI</label>
                  <input
                    required
                    value={nif}
                    onChange={(e) => setNif(e.target.value)}
                    placeholder="BI ou NIF"
                    className="w-full h-10 px-3 rounded-lg border border-[#CBD7D1] text-xs font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#32343E] mb-1">
                  Organização / Equipa
                </label>
                <input
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#CBD7D1] text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="h-9 px-4 rounded-lg border border-[#CBD7D1] text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-9 px-4 rounded-lg bg-[#059C6A] text-white text-xs font-semibold cursor-pointer"
              >
                {submitting ? 'A guardar...' : 'Guardar membro'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   6. INTEGRAÇÕES MUNICIPAIS
   ============================================================================ */
export const IntegrationsView: React.FC<{ integrations: MunicipalIntegration[] }> = ({
  integrations,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {integrations.map((item) => (
        <div
          key={item.id}
          className="bg-white border border-[#DDE5E1] rounded-[14px] p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold px-2 py-1 rounded bg-[#F3F6F4] text-[#17211D]">
                {item.code}
              </span>
              <span className={`text-xs font-semibold ${item.status === 'synced' ? 'text-[#16613F]' : 'text-[#B57214]'}`}>
                {item.status === 'synced' ? 'Sincronizado' : 'Pendente'}
              </span>
            </div>
            <h3 className="mt-3 text-sm font-bold text-[#17211D]">{item.name}</h3>
            <p className="mt-1 text-xs text-[#64706B]">{item.scope}</p>
          </div>
          <div className="pt-3 border-t border-[#DDE5E1] flex items-center justify-between text-xs">
            <span className="font-mono text-[#8A9690] tabular-nums">
              Última: {item.lastSync}
            </span>
          </div>
        </div>
      ))}
      {integrations.length === 0 && (
        <p className="col-span-full bg-white border border-[#DDE5E1] rounded-[14px] p-8 text-center text-xs text-[#64706B]">
          Ainda não existem integrações configuradas.
        </p>
      )}
    </div>
  );
};

/* ============================================================================
   7. DEFINIÇÕES DO PORTAL
   ============================================================================ */
export const SettingsView: React.FC<{
  user: PortalUser;
  settings: ManagerSettings;
  onLogout: () => void;
  onSave: (settings: ManagerSettings) => Promise<void>;
}> = ({ user, settings, onLogout, onSave }) => {
  const [fillAlertThreshold, setFillAlertThreshold] = useState(settings.fillAlertThreshold);
  const [tempAlertThreshold, setTempAlertThreshold] = useState(settings.tempAlertThreshold);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    setSaveError(null);
    try {
      await onSave({ fillAlertThreshold, tempAlertThreshold });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Não foi possível guardar as definições.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 bg-white border border-[#DDE5E1] rounded-[14px] p-5 space-y-4">
        <h3 className="text-base font-bold text-[#17211D]">Perfil autenticado</h3>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between py-2 border-b border-[#DDE5E1]">
            <span className="text-[#64706B]">Nome</span>
            <span className="font-semibold text-[#17211D]">{user.name}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-[#DDE5E1]">
            <span className="text-[#64706B]">Função</span>
            <span className="font-semibold text-[#17211D]">{user.roleLabel}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-[#DDE5E1]">
            <span className="text-[#64706B]">Telefone</span>
            <span className="font-mono text-[#17211D]">{user.phone}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-[#DDE5E1]">
            <span className="text-[#64706B]">NIF / BI</span>
            <span className="font-mono text-[#17211D]">{user.nif}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full h-10 rounded-lg border border-[#C45146]/40 text-[#C45146] hover:bg-[#FBE5E2] text-xs font-semibold cursor-pointer transition-colors"
        >
          Terminar sessão do portal
        </button>
      </div>

      <form
        onSubmit={handleSave}
        className="lg:col-span-7 bg-white border border-[#DDE5E1] rounded-[14px] p-5 space-y-4"
      >
        <div>
          <h3 className="text-base font-bold text-[#17211D]">
            Limiares automáticos de telemetria
          </h3>
          <p className="text-xs text-[#64706B]">
            Define quando o painel gera alertas prioritários para equipas de recolha
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#32343E] mb-1">
              Preenchimento crítico (%)
            </label>
            <input
              type="number"
              min={50}
              max={99}
              value={fillAlertThreshold}
              onChange={(e) => setFillAlertThreshold(Number(e.target.value))}
              className="w-full h-10 px-3 rounded-lg border border-[#CBD7D1] font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#32343E] mb-1">
              Temperatura máxima (°C)
            </label>
            <input
              type="number"
              min={25}
              max={70}
              value={tempAlertThreshold}
              onChange={(e) => setTempAlertThreshold(Number(e.target.value))}
              className="w-full h-10 px-3 rounded-lg border border-[#CBD7D1] font-mono text-sm"
            />
          </div>
        </div>

        {saveError && (
          <p role="alert" className="text-xs text-[#9E2B20]">{saveError}</p>
        )}
        {savedNotice && (
          <div className="p-3 rounded-lg bg-[#DDF2E7] text-[#16613F] text-xs font-semibold">
            Preferências operacionais guardadas.
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="h-10 px-5 rounded-lg bg-[#10271E] hover:bg-[#19372B] text-white text-xs font-semibold cursor-pointer"
        >
          {saving ? 'A guardar...' : 'Guardar definições'}
        </button>
      </form>
    </div>
  );
};
