import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  MapPin,
  Phone,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { AgentApplicationItem, AgentStatus, EcoAgent } from '../types';
import { formatNumber } from '../utils/format';

interface AgentsViewProps {
  agents: EcoAgent[];
  applications: AgentApplicationItem[];
  onCreateAgent: (payload: {
    name: string;
    location: string;
    province: string;
    phone: string;
    badgeRole: EcoAgent['badgeRole'];
    nif?: string;
  }) => Promise<{ agent: EcoAgent; accessCode: string } | null>;
  onToggleAgentStatus: (agentId: string) => Promise<void>;
  onReviewApplication: (
    applicationId: string,
    decision: 'approve' | 'reject',
    reason?: string,
  ) => Promise<{ accessCode?: string } | null>;
  onNotify: (message: string) => void;
}

export const AgentsView: React.FC<AgentsViewProps> = ({
  agents,
  applications,
  onCreateAgent,
  onToggleAgentStatus,
  onReviewApplication,
  onNotify,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | AgentStatus>('Todos');
  const [showAddModal, setShowAddModal] = useState(false);
  const [passAgent, setPassAgent] = useState<EcoAgent | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [newName, setNewName] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newProvince, setNewProvince] = useState('Luanda');
  const [newPhone, setNewPhone] = useState('+244 9');
  const [newNif, setNewNif] = useState('');
  const [newBadgeRole, setNewBadgeRole] =
    useState<EcoAgent['badgeRole']>('AGENTE REGIONAL');
  const [createdCredential, setCreatedCredential] = useState<{
    name: string;
    phone: string;
    accessCode: string;
  } | null>(null);

  const filteredAgents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return agents.filter((agent) => {
      const matchesStatus =
        statusFilter === 'Todos' || agent.status === statusFilter;
      const matchesQuery =
        !q ||
        agent.name.toLowerCase().includes(q) ||
        agent.location.toLowerCase().includes(q) ||
        agent.province.toLowerCase().includes(q) ||
        agent.phone.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [agents, searchTerm, statusFilter]);

  const pendingApplications = applications.filter((a) => a.status === 'pending');
  const activeCount = agents.filter((a) => a.status === 'Ativo').length;
  const totalValidations = agents.reduce((sum, a) => sum + a.validations, 0);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newLocation.trim()) return;
    setSubmitting(true);
    try {
      const result = await onCreateAgent({
        name: newName.trim(),
        location: newLocation.trim(),
        province: newProvince,
        phone: newPhone.trim(),
        badgeRole: newBadgeRole,
        nif: newNif.trim() || undefined,
      });
      if (!result) return;
      setCreatedCredential({
        name: result.agent.name,
        phone: result.agent.phone,
        accessCode: result.accessCode,
      });
      setNewName('');
      setNewLocation('');
      setNewPhone('+244 9');
      setNewNif('');
      setShowAddModal(false);
      onNotify(`${result.agent.name} credenciado na API ECO BETA.`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplication = async (
    application: AgentApplicationItem,
    decision: 'approve' | 'reject',
  ) => {
    const res = await onReviewApplication(
      application.id,
      decision,
      decision === 'reject' ? 'Candidatura não aprovada pela administração.' : undefined,
    );
    if (!res) return;
    if (decision === 'approve' && res.accessCode) {
      setCreatedCredential({
        name: application.applicantName,
        phone: application.applicantPhone,
        accessCode: res.accessCode,
      });
      onNotify(`Candidatura de ${application.applicantName} aprovada.`);
    } else if (decision === 'reject') {
      onNotify(`Candidatura de ${application.applicantName} recusada.`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0097B2]">
            Rede de Validação e Campo
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#181C2E]">
            Agentes Credenciados
          </h1>
          <p className="mt-1 text-xs text-[#676767]">
            {activeCount} ativos de {agents.length} registados ·{' '}
            <span className="font-mono-tabular font-bold text-[#181C2E]">
              {formatNumber(totalValidations)}
            </span>{' '}
            validações registadas
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0097B2] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#007E96]"
        >
          <UserPlus className="h-4 w-4" />
          <span>Adicionar Novo Agente</span>
        </button>
      </div>

      {createdCredential && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#00BF63]/30 bg-[#00BF63]/10 px-5 py-4 text-sm text-[#08783F]">
          <div>
            <p className="font-bold">
              Credencial gerada para {createdCredential.name} ({createdCredential.phone})
            </p>
            <p className="mt-0.5 text-xs">
              Código de acesso único para o Portal do Agente:{' '}
              <strong className="font-mono-tabular text-sm">{createdCredential.accessCode}</strong>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(createdCredential.accessCode);
                onNotify('Código copiado para a área de transferência.');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#181C2E] border border-[#ECF0F4]"
            >
              <Copy className="h-3.5 w-3.5" />
              Copiar código
            </button>
            <button
              type="button"
              onClick={() => setCreatedCredential(null)}
              aria-label="Fechar aviso"
              className="p-1.5 text-[#08783F]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {pendingApplications.length > 0 && (
        <section className="rounded-2xl border border-[#0097B2]/30 bg-white p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#181C2E]">
            Candidaturas a Agente Pendentes ({pendingApplications.length})
          </h2>
          <div className="divide-y divide-[#ECF0F4]">
            {pendingApplications.map((app) => (
              <div
                key={app.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#181C2E]">
                    {app.applicantName}{' '}
                    <span className="font-mono-tabular text-xs font-normal text-[#676767]">
                      · {app.applicantPhone}
                    </span>
                  </p>
                  <p className="text-xs text-[#676767] mt-0.5">
                    Disponibilidade: {app.availability || 'Não informada'} · {app.motivation}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleApplication(app, 'approve')}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#00BF63] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#00A253]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Aprovar
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleApplication(app, 'reject')}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#FFF0EE] px-3.5 py-2 text-xs font-bold text-[#B63D36] hover:bg-rose-100"
                  >
                    <X className="h-3.5 w-3.5" />
                    Recusar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A0A5BA]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Pesquisar agente, província ou telefone..."
            className="w-full rounded-xl border border-[#ECF0F4] bg-white py-2.5 pl-10 pr-4 text-sm text-[#181C2E] outline-none transition-colors focus:border-[#0097B2]"
          />
        </div>

        <div className="inline-flex rounded-xl border border-[#ECF0F4] bg-white p-1">
          {(['Todos', 'Ativo', 'Inativo'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
                statusFilter === status
                  ? 'bg-[#181C2E] text-white'
                  : 'text-[#676767] hover:text-[#181C2E]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {filteredAgents.length === 0 ? (
        <div className="rounded-2xl border border-[#ECF0F4] bg-white px-6 py-12 text-center text-sm text-[#676767]">
          Nenhum agente encontrado na base de dados.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredAgents.map((agent) => (
            <article
              key={agent.id}
              className="flex flex-col justify-between rounded-2xl border border-[#ECF0F4] bg-white p-5 transition-colors hover:border-[#0097B2]/40"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0097B2]/10 text-[#0097B2]">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#0097B2]">
                      {agent.badgeRole}
                    </p>
                    <h2 className="mt-0.5 text-base font-bold text-[#181C2E]">
                      {agent.name}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#676767]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[#A0A5BA]" />
                        {agent.location || agent.province}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular">
                        <Phone className="h-3.5 w-3.5 text-[#A0A5BA]" />
                        {agent.phone}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <p className="font-mono-tabular text-sm font-bold text-[#0097B2]">
                    {formatNumber(agent.validations)} validações
                  </p>
                  <p
                    className={`mt-1 text-[11px] font-bold uppercase tracking-wider ${
                      agent.status === 'Ativo'
                        ? 'text-[#00BF63]'
                        : 'text-[#A0A5BA]'
                    }`}
                  >
                    {agent.status}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#ECF0F4] pt-4">
                <span className="font-mono-tabular text-xs font-medium text-[#676767]">
                  ID: {agent.id.slice(0, 14)}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPassAgent(agent)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#ECF0F4] px-3 py-1.5 text-xs font-bold text-[#181C2E] transition-colors hover:border-[#0097B2] hover:text-[#0097B2]"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>Ver Credencial</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void onToggleAgentStatus(agent.id).then(() => {
                        onNotify(
                          `${agent.name} alterado para ${
                            agent.status === 'Ativo' ? 'Inativo' : 'Ativo'
                          }.`,
                        );
                      });
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                      agent.status === 'Ativo'
                        ? 'bg-[#F0F5FA] text-[#676767] hover:bg-[#E2EAF2] hover:text-[#181C2E]'
                        : 'bg-[#00BF63] text-white hover:bg-[#00A253]'
                    }`}
                  >
                    {agent.status === 'Ativo' ? 'Desativar' : 'Ativar'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#181C2E]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#ECF0F4] pb-3.5">
              <h3 className="text-base font-bold text-[#181C2E]">
                Credenciar Novo Agente
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F0F5FA] text-[#181C2E] hover:bg-[#E2EAF2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                  Nome do Agente
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nome completo"
                  className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                    Província
                  </label>
                  <select
                    value={newProvince}
                    onChange={(e) => setNewProvince(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                  >
                    <option value="Luanda">Luanda</option>
                    <option value="Benguela">Benguela</option>
                    <option value="Huíla">Huíla</option>
                    <option value="Huambo">Huambo</option>
                    <option value="Cabinda">Cabinda</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                    Categoria
                  </label>
                  <select
                    value={newBadgeRole}
                    onChange={(e) =>
                      setNewBadgeRole(e.target.value as EcoAgent['badgeRole'])
                    }
                    className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                  >
                    <option value="AGENTE REGIONAL">Agente Regional</option>
                    <option value="STARE SCHOOL AGENT">Stare School Agent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                  Zona / Município
                </label>
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="Ex: Luanda - Ilha de Luanda"
                  className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                    Contacto Telefónico
                  </label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+244 923 000 000"
                    className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3.5 py-2.5 font-mono-tabular text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                    required
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                    NIF / BI (opcional)
                  </label>
                  <input
                    type="text"
                    value={newNif}
                    onChange={(e) => setNewNif(e.target.value)}
                    placeholder="NIF ou B.I."
                    className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3.5 py-2.5 font-mono-tabular text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-[#ECF0F4] px-4 py-2.5 text-xs font-bold text-[#676767] hover:text-[#181C2E]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0097B2] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#007E96] disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  <span>{submitting ? 'A credenciar...' : 'Credenciar'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {passAgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#181C2E]/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="bg-[#181C2E] px-6 py-5 text-white">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0097B2]">
                  {passAgent.badgeRole}
                </p>
                <button
                  type="button"
                  onClick={() => setPassAgent(null)}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <h3 className="mt-2 text-lg font-bold">{passAgent.name}</h3>
              <p className="text-xs text-white/70">{passAgent.location}</p>
            </div>

            <div className="flex flex-col items-center p-6 text-center space-y-2">
              <p className="font-mono-tabular text-sm font-bold tracking-wider text-[#181C2E]">
                {passAgent.phone}
              </p>
              <p className="text-xs text-[#676767]">
                ID: <span className="font-mono-tabular">{passAgent.id}</span>
              </p>
              <p className="text-xs text-[#676767]">
                Eco Beta NET · Credencial de Agente em Campo
              </p>
              <p className="pt-2 font-mono-tabular text-xs font-bold text-[#0097B2]">
                {formatNumber(passAgent.validations)} validações concluídas
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
