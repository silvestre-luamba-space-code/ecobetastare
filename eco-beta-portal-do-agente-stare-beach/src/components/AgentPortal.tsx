import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Plus,
  QrCode,
  Recycle,
  Search,
  ShoppingBag,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import type {
  AgentProfile,
  AgentSummary,
  BagSale,
  DepositRequest,
  PortalTab,
  ScheduleItem,
  ValidationStep,
} from '../types';
import { QrMatrixSvg } from './QrMatrixSvg';
import { ValidationFlowModal } from './ValidationFlowModal';

interface AgentPortalProps {
  agent: AgentProfile;
  onLogout: () => void;
}

export const AgentPortal: React.FC<AgentPortalProps> = ({ agent, onLogout }) => {
  const [activeTab, setActiveTab] = useState<PortalTab>('dashboard');
  const [summary, setSummary] = useState<AgentSummary>({
    validations: 0,
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
    validatedWasteKg: 0,
    totalPointsAwarded: 0,
    bagsSold: 0,
    commissionAoa: 0,
    pointsPerGram: 0.35,
  });
  const [requests, setRequests] = useState<DepositRequest[]>([]);
  const [bagSales, setBagSales] = useState<BagSale[]>([]);
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Dashboard filters
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending' | 'validated' | 'rejected'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Validation modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalRequest, setModalRequest] = useState<DepositRequest | null>(null);
  const [modalStep, setModalStep] = useState<ValidationStep>('details');

  // New walk-up deposit modal
  const [newRequestOpen, setNewRequestOpen] = useState(false);
  const [newParticipant, setNewParticipant] = useState('');
  const [newParticipantType, setNewParticipantType] = useState(
    'Participante Stare Beach'
  );
  const [newMaterial, setNewMaterial] = useState('Plástico - Garrafas 1,5L');
  const [newWeight, setNewWeight] = useState('15000');
  const [submittingRequest, setSubmittingRequest] = useState(false);

  // Direct scanner tab lookup
  const [directQrCode, setDirectQrCode] = useState('');
  const [directLookupError, setDirectLookupError] = useState('');
  const [directLookupLoading, setDirectLookupLoading] = useState(false);

  // Bag sales form
  const [bagItemType, setBagItemType] = useState<'resma' | 'sacola' | 'passe'>(
    'resma'
  );
  const [bagQty, setBagQty] = useState('1');
  const [bagBuyer, setBagBuyer] = useState('');
  const [bagSubmitting, setBagSubmitting] = useState(false);

  // Schedule editing note
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');

  const [logoImgFailed, setLogoImgFailed] = useState(false);

  const loadPortalData = useCallback(async () => {
    setError('');
    try {
      const [sumRes, reqRes, bagRes, schRes] = await Promise.all([
        api.getSummary(),
        api.getRequests(statusFilter, searchQuery),
        api.getBagSales(),
        api.getSchedule(),
      ]);
      setSummary(sumRes);
      setRequests(reqRes.requests);
      setBagSales(bagRes.sales);
      setSchedule(schRes.items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao carregar dados do portal.'
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    loadPortalData();
  }, [loadPortalData]);

  const openRequestDetails = (req: DepositRequest) => {
    setModalRequest(req);
    setModalStep('details');
    setModalOpen(true);
  };

  const handleValidationCompleted = (updatedSummary: AgentSummary) => {
    setSummary(updatedSummary);
    loadPortalData();
  };

  const handleCreateWalkupRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingRequest(true);
    setError('');
    try {
      const res = await api.createRequest({
        participantName: newParticipant,
        participantType: newParticipantType,
        material: newMaterial,
        estimatedWeightGrams: Number(newWeight),
        location: agent.zone,
      });
      setNewRequestOpen(false);
      setNewParticipant('');
      await loadPortalData();
      setModalRequest(res.request);
      setModalStep('details');
      setModalOpen(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao registar entrega.'
      );
    } finally {
      setSubmittingRequest(false);
    }
  };

  const handleDirectLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setDirectLookupError('');
    setDirectLookupLoading(true);
    try {
      const res = await api.lookupCode(directQrCode);
      const found: DepositRequest = {
        id: res.deposit.id,
        userId: '',
        participantName: res.deposit.participantName,
        participantType: res.deposit.participantType,
        material: res.deposit.material,
        description: res.deposit.description,
        estimatedWeightGrams: res.deposit.estimatedWeightGrams,
        status: 'pending',
        displayCode: res.deposit.displayCode,
        location: res.deposit.location,
        proofImage: res.deposit.proofImage,
        submittedLabel: res.deposit.submittedLabel,
        createdAt: res.deposit.createdAt,
        expiresAt: '',
      };
      setModalRequest(found);
      setModalStep('confirm');
      setModalOpen(true);
    } catch (err) {
      setDirectLookupError(
        err instanceof Error ? err.message : 'Código não encontrado.'
      );
    } finally {
      setDirectLookupLoading(false);
    }
  };

  const handleLogBagSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setBagSubmitting(true);
    setError('');
    try {
      const res = await api.createBagSale({
        itemType: bagItemType,
        quantity: Number(bagQty),
        buyerName: bagBuyer,
        location: agent.zone,
      });
      setBagSales((prev) => [res.sale, ...prev]);
      setSummary(res.summary);
      setBagBuyer('');
      setBagQty('1');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registar venda.');
    } finally {
      setBagSubmitting(false);
    }
  };

  const handleToggleSchedule = async (item: ScheduleItem) => {
    try {
      const res = await api.updateScheduleItem(item.id, {
        completed: !item.completed,
      });
      setSchedule((prev) =>
        prev.map((s) => (s.id === item.id ? res.item : s))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao atualizar cronograma.'
      );
    }
  };

  const handleSaveScheduleNote = async (itemId: string) => {
    try {
      const res = await api.updateScheduleItem(itemId, {
        proofNote: editingNoteText,
      });
      setSchedule((prev) =>
        prev.map((s) => (s.id === itemId ? res.item : s))
      );
      setEditingNoteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar nota.');
    }
  };

  const handleLogout = async () => {
    setError('');
    try {
      await api.logout();
      onLogout();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao terminar sessão.',
      );
    }
  };

  const pendingCodes = requests.filter((r) => r.status === 'pending');

  const navItems: {
    id: PortalTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: 'Painel', icon: LayoutDashboard },
    { id: 'scanner', label: 'Validar QR', icon: QrCode },
    { id: 'bags', label: 'Sacolas', icon: ShoppingBag },
    { id: 'schedule', label: 'Agenda', icon: CalendarCheck },
  ];

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 xl:w-72 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#E5EAF1] justify-between p-5">
        <div className="space-y-7">
          <div className="flex items-center gap-3 px-1">
            {!logoImgFailed ? (
              <img
                src="/src/assets/images/ecobeta_brand_emblem_1796129430869.jpg"
                alt="ECO BETA"
                referrerPolicy="no-referrer"
                onError={() => setLogoImgFailed(true)}
                className="w-10 h-10 rounded-xl object-cover border border-[#ECF0F4]"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[#0097B2] text-white flex items-center justify-center font-display font-bold">
                EB
              </div>
            )}
            <div className="min-w-0">
              <p className="font-display font-bold text-base text-[#181C2E] truncate">
                ECO BETA
              </p>
              <p className="text-xs text-[#646982] truncate">
                Stare Beach Luanda
              </p>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Navegação do agente">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#0097B2]/10 text-[#0097B2]'
                      : 'text-[#646982] hover:bg-[#F6F8FB] hover:text-[#181C2E]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#ECF0F4] pt-4 space-y-3">
          <div className="px-1">
            <p className="font-display font-bold text-sm text-[#181C2E] truncate">
              {agent.name}
            </p>
            <p className="text-xs text-[#646982] truncate">{agent.zone}</p>
            <p className="text-[11px] font-mono text-[#0097B2] mt-0.5">
              {agent.badgeTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E5EAF1] hover:border-[#FF3326]/40 hover:text-[#FF3326] text-xs font-semibold text-[#646982] flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Terminar Sessão
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 lg:pl-64 xl:pl-72 flex flex-col min-h-screen pb-20 lg:pb-8">
        {/* Top Bar (3-zone clean contract) */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E5EAF1] px-4 sm:px-6 lg:px-8 h-14 lg:h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display font-bold text-base lg:text-lg text-[#181C2E] whitespace-nowrap truncate">
              {activeTab === 'dashboard' && 'Painel do Agente'}
              {activeTab === 'scanner' && 'Validação QR Code'}
              {activeTab === 'bags' && 'Sacolas e Passes'}
              {activeTab === 'schedule' && 'Cronograma Stare Beach'}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-6 text-xs text-[#646982] whitespace-nowrap">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#0097B2]" />
              {agent.zone}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNewRequestOpen(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#00BF63] hover:bg-[#00A857] text-white text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Entrega</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Terminar sessão"
              className="lg:hidden w-10 h-10 rounded-xl bg-[#F0F5FA] text-[#181C2E] flex items-center justify-center cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {error && (
            <div
              role="alert"
              className="rounded-2xl bg-[#FF3326]/10 border border-[#FF3326]/20 px-4 py-3 text-xs font-medium text-[#B42318]"
            >
              {error}
            </div>
          )}

          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <>
              {/* Metrics Grid */}
              <section aria-label="Resumo de Atividades">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div className="bg-white rounded-2xl border border-[#E5EAF1] p-4">
                    <p className="font-mono text-xl font-bold text-[#0097B2] tabular-nums">
                      {summary.validations}
                    </p>
                    <p className="text-xs font-medium text-[#646982] mt-1">
                      Validações
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E5EAF1] p-4">
                    <p className="font-mono text-xl font-bold text-[#B8870A] tabular-nums">
                      {summary.pendingCount}
                    </p>
                    <p className="text-xs font-medium text-[#646982] mt-1">
                      Pendentes
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E5EAF1] p-4">
                    <p className="font-mono text-xl font-bold text-[#00BF63] tabular-nums">
                      {summary.approvedCount}
                    </p>
                    <p className="text-xs font-medium text-[#646982] mt-1">
                      Aprovadas
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E5EAF1] p-4">
                    <p className="font-mono text-xl font-bold text-[#181C2E] tabular-nums">
                      {summary.validatedWasteKg.toFixed(1)} Kg
                    </p>
                    <p className="text-xs font-medium text-[#646982] mt-1">
                      Resíduos
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E5EAF1] p-4">
                    <p className="font-mono text-xl font-bold text-[#181C2E] tabular-nums">
                      {summary.totalPointsAwarded.toLocaleString('pt-PT')}
                    </p>
                    <p className="text-xs font-medium text-[#646982] mt-1">
                      Pontos Dados
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E5EAF1] p-4">
                    <p className="font-mono text-xl font-bold text-[#267773] tabular-nums">
                      {summary.commissionAoa.toLocaleString('pt-PT')} Kz
                    </p>
                    <p className="text-xs font-medium text-[#646982] mt-1">
                      Renda Sacolas
                    </p>
                  </div>
                </div>
              </section>

              {/* Filter & Search Bar */}
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div
                    className="inline-flex items-center gap-1 p-1 bg-white border border-[#E5EAF1] rounded-xl overflow-x-auto"
                    role="tablist"
                    aria-label="Filtrar solicitações"
                  >
                    {(
                      [
                        { id: 'all', label: 'Todas' },
                        { id: 'pending', label: 'Pendentes' },
                        { id: 'validated', label: 'Aprovadas' },
                        { id: 'rejected', label: 'Rejeitadas' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={statusFilter === tab.id}
                        onClick={() => setStatusFilter(tab.id)}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          statusFilter === tab.id
                            ? 'bg-[#181C2E] text-white'
                            : 'text-[#646982] hover:text-[#181C2E]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-[#A0A5BA] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar por nome, código ou material"
                      className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white border border-[#E5EAF1] text-xs text-[#181C2E] placeholder:text-[#A0A5BA] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                    />
                  </div>
                </div>

                {/* Requests List */}
                {loading ? (
                  <div className="bg-white rounded-2xl border border-[#E5EAF1] p-8 flex items-center justify-center gap-2 text-xs text-[#646982]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#0097B2]" />
                    <span>Carregando solicitações...</span>
                  </div>
                ) : requests.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-[#E5EAF1] p-8 text-center space-y-3">
                    <p className="font-display font-bold text-sm text-[#181C2E]">
                      Nenhuma solicitação encontrada
                    </p>
                    <p className="text-xs text-[#646982]">
                      Ajuste o filtro ou registe uma nova entrega presencial na praia.
                    </p>
                    <button
                      type="button"
                      onClick={() => setNewRequestOpen(true)}
                      className="min-h-[44px] px-4 rounded-xl bg-[#0097B2] text-white text-xs font-bold cursor-pointer"
                    >
                      Registar Nova Entrega
                    </button>
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border border-[#E5EAF1] divide-y divide-[#ECF0F4]">
                    {requests.map((req) => (
                      <button
                        key={req.id}
                        type="button"
                        onClick={() => openRequestDetails(req)}
                        className="w-full text-left px-4 sm:px-5 py-4 hover:bg-[#F6F8FB] transition-colors flex items-center gap-3.5 cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-full bg-[#0097B2]/10 text-[#0097B2] flex items-center justify-center shrink-0">
                          <Recycle className="w-5 h-5" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="font-display font-bold text-sm text-[#181C2E] truncate">
                            {req.participantName}
                          </p>
                          <p className="text-xs text-[#646982] truncate mt-0.5">
                            {req.material} ·{' '}
                            <span className="font-mono tabular-nums font-medium text-[#181C2E]">
                              {(req.weightGrams || req.estimatedWeightGrams).toLocaleString(
                                'pt-PT'
                              )}
                              g
                            </span>
                          </p>
                          <p className="text-[11px] text-[#8E95A9] mt-0.5 font-mono tabular-nums">
                            {req.submittedLabel} · {req.displayCode} · {req.location}
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          {req.status === 'pending' && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B8870A]">
                              <Clock className="w-3.5 h-3.5" />
                              Pendente
                            </span>
                          )}
                          {req.status === 'validated' && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#00BF63]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Aprovado
                            </span>
                          )}
                          {req.status === 'rejected' && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#FF3326]">
                              <XCircle className="w-3.5 h-3.5" />
                              Rejeitado
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* TAB 2: DIRECT QR SCANNER */}
          {activeTab === 'scanner' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E5EAF1] p-6 space-y-5">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#181C2E]">
                    Leitura e Validação Rápida por QR Code
                  </h2>
                  <p className="text-xs text-[#646982] mt-1">
                    Insira o código exibido na aplicação do participante para
                    confirmar a pesagem e creditar pontos imediatamente.
                  </p>
                </div>

                <div className="w-60 h-60 mx-auto rounded-3xl bg-[#181C2E] relative overflow-hidden flex items-center justify-center p-6">
                  <div className="absolute top-4 left-4 w-8 h-8 border-t-4 border-l-4 border-[#0097B2] rounded-tl-xl" />
                  <div className="absolute top-4 right-4 w-8 h-8 border-t-4 border-r-4 border-[#0097B2] rounded-tr-xl" />
                  <div className="absolute bottom-4 left-4 w-8 h-8 border-b-4 border-l-4 border-[#0097B2] rounded-bl-xl" />
                  <div className="absolute bottom-4 right-4 w-8 h-8 border-b-4 border-r-4 border-[#0097B2] rounded-br-xl" />
                  <div className="p-2.5 rounded-xl bg-white">
                    <QrMatrixSvg
                      value={directQrCode}
                      size={116}
                    />
                  </div>
                  <div className="absolute left-5 right-5 h-0.5 bg-[#00BF63] shadow-[0_0_10px_#00BF63] animate-scan-beam" />
                </div>

                {directLookupError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#FF3326]/10 border border-[#FF3326]/20 px-4 py-3 text-xs font-medium text-[#B42318]"
                  >
                    {directLookupError}
                  </div>
                )}

                <form onSubmit={handleDirectLookup} className="space-y-3">
                  <label
                    htmlFor="direct-qr-input"
                    className="block text-xs font-semibold text-[#181C2E]"
                  >
                    Código de Validação do Utilizador
                  </label>
                  <input
                    id="direct-qr-input"
                    type="text"
                    required
                    value={directQrCode}
                    onChange={(e) =>
                      setDirectQrCode(e.target.value.toUpperCase())
                    }
                    placeholder="Introduza o código do QR"
                    className="w-full min-h-[50px] px-4 rounded-xl bg-[#F0F5FA] font-mono text-base font-bold text-[#181C2E] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                  />
                  <button
                    type="submit"
                    disabled={directLookupLoading}
                    className="w-full min-h-[48px] rounded-xl bg-[#00BF63] hover:bg-[#00A857] text-white font-display font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {directLookupLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Consultando...
                      </>
                    ) : (
                      'Consultar e Pesar Depósito'
                    )}
                  </button>
                </form>
              </div>

              <div className="lg:col-span-5 bg-white rounded-3xl border border-[#E5EAF1] p-6 space-y-4">
                <h3 className="font-display font-bold text-sm text-[#181C2E]">
                  Códigos Pendentes na Fila ({pendingCodes.length})
                </h3>
                {pendingCodes.length === 0 ? (
                  <p className="text-xs text-[#646982]">
                    Todos os pedidos pendentes já foram processados.
                  </p>
                ) : (
                  <div className="divide-y divide-[#ECF0F4]">
                    {pendingCodes.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setDirectQrCode(item.displayCode)}
                        className="w-full py-3 text-left flex items-center justify-between gap-3 hover:bg-[#F6F8FB] px-2 rounded-lg transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#181C2E] truncate">
                            {item.participantName}
                          </p>
                          <p className="text-[11px] text-[#646982] truncate">
                            {item.material} ·{' '}
                            {item.estimatedWeightGrams.toLocaleString('pt-PT')}g
                          </p>
                        </div>
                        <span className="font-mono text-xs font-bold text-[#0097B2] shrink-0">
                          {item.displayCode}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: BAGS & COMMISSION */}
          {activeTab === 'bags' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 bg-white rounded-3xl border border-[#E5EAF1] p-6 space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#181C2E]">
                    Venda de Sacolas e Passes
                  </h2>
                  <p className="text-xs text-[#646982] mt-1">
                    Registe resmas de sacolas e passes Stare School Agent para
                    acompanhar a sua renda extra em campo.
                  </p>
                </div>

                <form onSubmit={handleLogBagSale} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="bag-type"
                      className="block text-xs font-semibold text-[#32343E] mb-1.5"
                    >
                      Item
                    </label>
                    <select
                      id="bag-type"
                      value={bagItemType}
                      onChange={(e) =>
                        setBagItemType(
                          e.target.value as 'resma' | 'sacola' | 'passe'
                        )
                      }
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F0F5FA] text-xs font-semibold text-[#181C2E] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                    >
                      <option value="resma">
                        Resma de Sacolas (25 un.) · 2.500 Kz
                      </option>
                      <option value="sacola">
                        Sacola Individual Reutilizável · 200 Kz
                      </option>
                      <option value="passe">
                        Passe Stare School Agent · 1.000 Kz
                      </option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="bag-qty"
                      className="block text-xs font-semibold text-[#32343E] mb-1.5"
                    >
                      Quantidade
                    </label>
                    <input
                      id="bag-qty"
                      type="number"
                      min={1}
                      max={200}
                      required
                      value={bagQty}
                      onChange={(e) => setBagQty(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F0F5FA] font-mono text-sm font-bold tabular-nums text-[#181C2E] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bag-buyer"
                      className="block text-xs font-semibold text-[#32343E] mb-1.5"
                    >
                      Participante / Equipa
                    </label>
                    <input
                      id="bag-buyer"
                      type="text"
                      required
                      value={bagBuyer}
                      onChange={(e) => setBagBuyer(e.target.value)}
                      placeholder="Ex: Equipa Mutu Ya Kevela"
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F0F5FA] text-xs text-[#181C2E] placeholder:text-[#A0A5BA] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={bagSubmitting}
                    className="w-full min-h-[48px] rounded-xl bg-[#267773] hover:bg-[#1F635F] text-white font-display font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {bagSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      'Registar Venda'
                    )}
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E5EAF1] p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="font-display font-bold text-base text-[#181C2E]">
                    Registo de Distribuição
                  </h3>
                  <span className="font-mono text-sm font-bold text-[#00BF63] tabular-nums">
                    Comissão: {summary.commissionAoa.toLocaleString('pt-PT')} Kz
                  </span>
                </div>

                <div className="divide-y divide-[#ECF0F4]">
                  {bagSales.map((sale) => (
                    <div
                      key={sale.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#181C2E] truncate">
                          {sale.itemLabel} × {sale.quantity}
                        </p>
                        <p className="text-xs text-[#646982] truncate">
                          {sale.buyerName} · {sale.location}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-sm font-bold text-[#181C2E] tabular-nums">
                          {sale.totalAoa.toLocaleString('pt-PT')} Kz
                        </p>
                        <p className="font-mono text-[11px] font-semibold text-[#00BF63] tabular-nums">
                          +{sale.commissionAoa.toLocaleString('pt-PT')} Kz comissão
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SCHEDULE & DELEGATE PASS */}
          {activeTab === 'schedule' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 bg-white rounded-3xl border border-[#E5EAF1] p-6 space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#181C2E]">
                    Cronograma Oficial · Stare School Luanda 2026
                  </h2>
                  <p className="text-xs text-[#646982] mt-1">
                    14 a 18 de Dezembro de 2026 · Instituto do Magistério Mutu
                    Ya Kevela / Maianga - Luanda
                  </p>
                </div>

                <div className="divide-y divide-[#ECF0F4]">
                  {schedule.map((item) => (
                    <div key={item.id} className="py-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => handleToggleSchedule(item)}
                          className="flex items-start gap-3 text-left flex-1 cursor-pointer group"
                        >
                          <span
                            className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              item.completed
                                ? 'bg-[#00BF63] border-[#00BF63] text-white'
                                : 'border-[#CBD5E1] bg-white group-hover:border-[#0097B2]'
                            }`}
                          >
                            {item.completed && (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-mono font-bold text-[#0097B2] tabular-nums">
                              {item.timeRange}
                            </p>
                            <p
                              className={`text-sm font-bold mt-0.5 ${
                                item.completed
                                  ? 'text-[#646982] line-through'
                                  : 'text-[#181C2E]'
                              }`}
                            >
                              {item.activity}
                            </p>
                            <p className="text-xs text-[#646982] mt-0.5">
                              {item.description}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(item.id);
                            setEditingNoteText(item.proofNote || '');
                          }}
                          className="text-xs font-semibold text-[#0097B2] hover:underline shrink-0 min-h-[36px] px-2 cursor-pointer"
                        >
                          {item.proofNote ? 'Editar registo' : 'Registar prova'}
                        </button>
                      </div>

                      {item.proofNote && editingNoteId !== item.id && (
                        <p className="ml-8 text-xs text-[#267773] bg-[#F0F5FA] rounded-lg px-3 py-1.5">
                          Prova de conceito: {item.proofNote}
                        </p>
                      )}

                      {editingNoteId === item.id && (
                        <div className="ml-8 flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={editingNoteText}
                            onChange={(e) => setEditingNoteText(e.target.value)}
                            placeholder="Observação da foto ou vídeo do momento"
                            className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#F0F5FA] text-xs text-[#181C2E] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleSaveScheduleNote(item.id)}
                              className="min-h-[40px] px-3.5 rounded-lg bg-[#00BF63] text-white text-xs font-bold cursor-pointer"
                            >
                              Guardar
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingNoteId(null)}
                              className="min-h-[40px] px-3 rounded-lg bg-[#ECF0F4] text-xs font-semibold text-[#181C2E] cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Official Stare School Delegate Card */}
              <div className="lg:col-span-4 bg-white rounded-3xl border border-[#E5EAF1] overflow-hidden">
                <div className="bg-[#7A0909] text-white px-6 py-4 text-center">
                  <p className="font-display font-bold tracking-widest text-xl">
                    DELEGATE
                  </p>
                </div>
                <div className="p-6 space-y-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#646982]">
                        CREDENCIAL OFICIAL
                      </p>
                      <p className="font-display font-bold text-sm text-[#181C2E] mt-1">
                        STARE SCHOOL LUANDA 2026
                      </p>
                      <p className="text-xs text-[#646982] mt-1">
                        NIF: {agent.nif}
                      </p>
                    </div>
                    <QrMatrixSvg
                      value={`DELEGATE:${agent.id}:${agent.phone}`}
                      size={88}
                      className="shrink-0 border border-[#E5EAF1] rounded-lg"
                    />
                  </div>

                  {/* Brand tricolor accent strip */}
                  <div className="h-1.5 w-full rounded-full overflow-hidden flex">
                    <div className="flex-1 bg-[#CBD5E1]" />
                    <div className="flex-1 bg-[#267773]" />
                    <div className="flex-1 bg-[#D9A404]" />
                    <div className="flex-1 bg-[#7A0909]" />
                  </div>

                  <div className="rounded-2xl bg-[#00994D] text-white p-5 space-y-1.5">
                    <p className="font-display font-bold text-base">
                      {agent.name}
                    </p>
                    <p className="text-xs font-semibold text-white/90">
                      ECO BETA
                    </p>
                    <p className="text-xs font-bold tracking-wide text-white/95">
                      {agent.badgeTitle}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (4 thumb-friendly tabs, compact <= 15% height) */}
      <nav
        aria-label="Navegação inferior móvel"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5EAF1] grid grid-cols-4 h-16"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
                isActive ? 'text-[#0097B2]' : 'text-[#646982]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Validation Flow Modal */}
      <ValidationFlowModal
        isOpen={modalOpen}
        initialRequest={modalRequest}
        initialStep={modalStep}
        pointsPerGram={summary.pointsPerGram}
        onClose={() => setModalOpen(false)}
        onCompleted={handleValidationCompleted}
      />

      {/* New Walk-Up Request Modal */}
      {newRequestOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#121223]/55 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-request-title"
        >
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-[#E5EAF1] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3
                id="new-request-title"
                className="font-display text-lg font-bold text-[#181C2E]"
              >
                Registar Entrega em Campo
              </h3>
              <button
                type="button"
                onClick={() => setNewRequestOpen(false)}
                aria-label="Fechar"
                className="w-10 h-10 rounded-full bg-[#F0F5FA] flex items-center justify-center text-[#181C2E] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateWalkupRequest} className="space-y-3.5">
              <div>
                <label
                  htmlFor="walkup-name"
                  className="block text-xs font-semibold text-[#32343E] mb-1.5"
                >
                  Nome do Participante
                </label>
                <input
                  id="walkup-name"
                  type="text"
                  required
                  value={newParticipant}
                  onChange={(e) => setNewParticipant(e.target.value)}
                  placeholder="Ex: João Baptista"
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F0F5FA] text-sm text-[#181C2E] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                />
              </div>

              <div>
                <label
                  htmlFor="walkup-type"
                  className="block text-xs font-semibold text-[#32343E] mb-1.5"
                >
                  Perfil
                </label>
                <select
                  id="walkup-type"
                  value={newParticipantType}
                  onChange={(e) => setNewParticipantType(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F0F5FA] text-xs font-semibold text-[#181C2E] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                >
                  <option value="Participante Stare Beach">
                    Participante Stare Beach
                  </option>
                  <option value="Estudante Mutu Ya Kevela">
                    Estudante Mutu Ya Kevela
                  </option>
                  <option value="Coletor Independente">
                    Coletor Independente
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="walkup-material"
                  className="block text-xs font-semibold text-[#32343E] mb-1.5"
                >
                  Material Reciclado
                </label>
                <select
                  id="walkup-material"
                  value={newMaterial}
                  onChange={(e) => setNewMaterial(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F0F5FA] text-xs font-semibold text-[#181C2E] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                >
                  <option value="Plástico - Garrafas 1,5L">
                    Plástico - Garrafas 1,5L
                  </option>
                  <option value="Vidro - Garrafas e Potes">
                    Vidro - Garrafas e Potes
                  </option>
                  <option value="Papelão / Cartão">Papelão / Cartão</option>
                  <option value="Metais - Latas de Alumínio">
                    Metais - Latas de Alumínio
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="walkup-weight"
                  className="block text-xs font-semibold text-[#32343E] mb-1.5"
                >
                  Peso Estimado (gramas)
                </label>
                <input
                  id="walkup-weight"
                  type="number"
                  min={1}
                  max={100000}
                  required
                  value={newWeight}
                  onChange={(e) => setNewWeight(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F0F5FA] font-mono text-sm font-bold tabular-nums text-[#181C2E] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                />
              </div>

              <button
                type="submit"
                disabled={submittingRequest}
                className="w-full min-h-[48px] rounded-xl bg-[#00BF63] hover:bg-[#00A857] text-white font-display font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submittingRequest ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  'Criar Pedido e Validar'
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
