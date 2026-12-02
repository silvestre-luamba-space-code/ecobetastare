import {
  BadgeCheck,
  CheckCircle2,
  HelpCircle,
  Loader2,
  LogOut,
  MapPin,
  Plus,
  ShoppingBag,
  Trash2,
  UserCheck,
  UserCog,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { apiRequest, formatKz, formatPoints } from '../lib/api';
import type {
  AgentApplication,
  PointsTransaction,
  RewardItem,
  User,
} from '../types/portal';

interface ProfileMarketViewProps {
  user: User;
  token: string;
  rewards: RewardItem[];
  agentApplication: AgentApplication | null;
  initialSection?: 'profile' | 'market' | 'agent' | 'addresses';
  onUserUpdated: (user: User) => void;
  onRefreshData: () => Promise<void>;
  onLogout: () => void;
}

export function ProfileMarketView({
  user,
  token,
  rewards,
  agentApplication,
  initialSection = 'profile',
  onUserUpdated,
  onRefreshData,
  onLogout,
}: ProfileMarketViewProps) {
  const [section, setSection] = useState<'profile' | 'market' | 'agent' | 'addresses'>(
    initialSection
  );

  // Edit profile state
  const [editName, setEditName] = useState(user.name);
  const [editEmail, setEditEmail] = useState(user.email ?? '');
  const [editNif, setEditNif] = useState(user.nif ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');
  const [profileError, setProfileError] = useState('');

  // Address form state
  const [addrLabel, setAddrLabel] = useState<'Casa' | 'Serviço' | 'Outro'>('Casa');
  const [neighborhood, setNeighborhood] = useState('');
  const [street, setStreet] = useState('');
  const [houseNumber, setHouseNumber] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressError, setAddressError] = useState('');

  // Agent application state
  const [motivation, setMotivation] = useState('');
  const [availability, setAvailability] = useState('');
  const [submittingAgent, setSubmittingAgent] = useState(false);
  const [agentError, setAgentError] = useState('');

  // Praça Online redeem state
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [redeemNotice, setRedeemNotice] = useState('');
  const [redeemError, setRedeemError] = useState('');

  // FAQ accordion
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileNotice('');
    setProfileError('');
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ user: User }>('/api/participants/me', {
        method: 'PATCH',
        token,
        body: {
          name: editName,
          email: editEmail,
          nif: editNif,
        },
      });
      onUserUpdated(res.user);
      setProfileNotice('Perfil atualizado com sucesso.');
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Erro ao atualizar perfil.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: FormEvent) => {
    e.preventDefault();
    setAddressError('');
    setSavingAddress(true);
    try {
      const res = await apiRequest<{ user: User }>(
        '/api/participants/me/addresses',
        {
          method: 'POST',
          token,
          body: {
            label: addrLabel,
            neighborhood,
            street,
            houseNumber,
          },
        }
      );
      onUserUpdated(res.user);
      setNeighborhood('');
      setStreet('');
      setHouseNumber('');
    } catch (err) {
      setAddressError(
        err instanceof Error ? err.message : 'Erro ao guardar o endereço.'
      );
    } finally {
      setSavingAddress(false);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    setAddressError('');
    try {
      const res = await apiRequest<{ user: User }>(
        `/api/participants/me/addresses/${id}`,
        {
          method: 'DELETE',
          token,
        }
      );
      onUserUpdated(res.user);
    } catch (err) {
      setAddressError(
        err instanceof Error ? err.message : 'Erro ao remover o endereço.'
      );
    }
  };

  const handleApplyAgent = async (e: FormEvent) => {
    e.preventDefault();
    setAgentError('');
    setSubmittingAgent(true);
    try {
      await apiRequest('/api/participants/me/agent-applications', {
        method: 'POST',
        token,
        body: { motivation, availability },
      });
      await onRefreshData();
    } catch (err) {
      setAgentError(
        err instanceof Error ? err.message : 'Erro ao enviar candidatura.'
      );
    } finally {
      setSubmittingAgent(false);
    }
  };

  const handleRedeem = async (reward: RewardItem) => {
    setRedeemNotice('');
    setRedeemError('');
    setRedeemingId(reward._id);
    try {
      const res = await apiRequest<{
        transaction: PointsTransaction;
        user: User;
      }>('/api/participants/me/redeem', {
        method: 'POST',
        token,
        body: { rewardId: reward._id },
      });
      onUserUpdated(res.user);
      setRedeemNotice(
        `Resgate confirmado! Voucher ${res.transaction.atmCode ?? res.transaction.referenceCode} disponível na sua Carteira Digital.`
      );
      await onRefreshData();
    } catch (err) {
      setRedeemError(
        err instanceof Error ? err.message : 'Erro ao resgatar recompensa.'
      );
    } finally {
      setRedeemingId(null);
    }
  };

  const faqs = [
    {
      q: 'Quanto tempo dura a validade do código QR?',
      a: 'Cada código de depósito gerado no portal tem validade de 24 horas para validação por um Agente ou ecoponto oficial.',
    },
    {
      q: 'Como funciona o levantamento sem cartão (ATM)?',
      a: 'Na aba Carteira, converta a partir de 500 pontos (1 ponto = 0,50 Kz) para gerar um código numérico e PIN para levantamento em qualquer ATM.',
    },
    {
      q: 'O que ganha um Agente de Validação ECO BETA?',
      a: 'Os Agentes de Validação apoiam os pontos de recolha na validação de resíduos e no atendimento aos participantes, segundo as orientações da ECO BETA.',
    },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-slate-200 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src="/src/assets/images/participant_avatar_luanda_1796133345269.jpg"
              alt={user.name}
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-2xl object-cover border border-slate-200 shrink-0"
            />
            <div>
              <h2 className="font-display text-xl font-bold text-[#181C2E]">
                {user.name}
              </h2>
              <p className="text-xs text-[#646982] mt-0.5 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[#EBB329]">{user.tier}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{user.phone}</span>
                {user.nif && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">NIF {user.nif}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer self-start sm:self-auto"
          >
            <LogOut className="h-4 w-4" />
            <span>Sair da Conta</span>
          </button>
        </div>

        <div className="mt-6 flex items-center gap-1 p-1 bg-[#F0F5FA] rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setSection('profile')}
            className={`min-h-[40px] px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              section === 'profile'
                ? 'bg-white text-[#181C2E] shadow-sm'
                : 'text-[#646982] hover:text-[#181C2E]'
            }`}
          >
            Info Pessoal
          </button>
          <button
            type="button"
            onClick={() => setSection('addresses')}
            className={`min-h-[40px] px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              section === 'addresses'
                ? 'bg-white text-[#181C2E] shadow-sm'
                : 'text-[#646982] hover:text-[#181C2E]'
            }`}
          >
            Endereços
          </button>
          <button
            type="button"
            onClick={() => setSection('market')}
            className={`min-h-[40px] px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              section === 'market'
                ? 'bg-white text-[#059C6A] shadow-sm'
                : 'text-[#646982] hover:text-[#181C2E]'
            }`}
          >
            Praça Online
          </button>
          <button
            type="button"
            onClick={() => setSection('agent')}
            className={`min-h-[40px] px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              section === 'agent'
                ? 'bg-white text-[#0097B2] shadow-sm'
                : 'text-[#646982] hover:text-[#181C2E]'
            }`}
          >
            Agente de Validação
          </button>
        </div>
      </section>

      {section === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="font-display text-lg font-bold text-[#181C2E]">
                Editar Perfil
              </h3>
              <UserCog className="h-5 w-5 text-[#0097B2]" />
            </div>

            {profileNotice && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                {profileNotice}
              </div>
            )}
            {profileError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {profileError}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="edit-name"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#32343E] mb-1.5"
                >
                  Nome Completo
                </label>
                <input
                  id="edit-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm text-[#181C2E] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="edit-email"
                    className="block text-xs font-semibold uppercase tracking-wide text-[#32343E] mb-1.5"
                  >
                    E-mail
                  </label>
                  <input
                    id="edit-email"
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="participante@ecobeta.ao"
                    className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm text-[#181C2E] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-nif"
                    className="block text-xs font-semibold uppercase tracking-wide text-[#32343E] mb-1.5"
                  >
                    NIF / B.I.
                  </label>
                  <input
                    id="edit-nif"
                    type="text"
                    value={editNif}
                    onChange={(e) => setEditNif(e.target.value)}
                    placeholder="007125243LA045"
                    className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm font-mono-tabular text-[#181C2E] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="min-h-[48px] rounded-xl bg-[#00BF63] px-6 py-3 text-sm font-semibold text-white hover:bg-[#059C6A] disabled:opacity-60 transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Salvar Alterações</span>
              </button>
            </form>
          </section>

          <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="font-display text-lg font-bold text-[#181C2E]">
                FAQs & Segurança
              </h3>
              <HelpCircle className="h-5 w-5 text-[#0097B2]" />
            </div>

            <div className="mt-4 divide-y divide-slate-100">
              {faqs.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="py-3">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full min-h-[40px] text-left text-sm font-semibold text-[#181C2E] flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <span className="text-[#0097B2] font-mono-tabular">
                        {isOpen ? '−' : '+'}
                      </span>
                    </button>
                    {isOpen && (
                      <p className="mt-2 text-xs leading-relaxed text-[#646982]">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {section === 'addresses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-6 rounded-2xl bg-white border border-slate-200 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="font-display text-lg font-bold text-[#181C2E]">
                Adicionar Localização
              </h3>
              <MapPin className="h-5 w-5 text-[#0097B2]" />
            </div>

            <form onSubmit={handleAddAddress} className="mt-5 space-y-4">
              {addressError && (
                <p role="alert" className="text-sm text-red-600">
                  {addressError}
                </p>
              )}
              <div>
                <label
                  htmlFor="addr-neighborhood"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#32343E] mb-1.5"
                >
                  Endereço / Bairro
                </label>
                <input
                  id="addr-neighborhood"
                  type="text"
                  required
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="Digite o bairro"
                  className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm text-[#181C2E] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="addr-street"
                    className="block text-xs font-semibold uppercase tracking-wide text-[#32343E] mb-1.5"
                  >
                    Rua
                  </label>
                  <input
                    id="addr-street"
                    type="text"
                    required
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="Digite a rua"
                    className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm text-[#181C2E] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="addr-house"
                    className="block text-xs font-semibold uppercase tracking-wide text-[#32343E] mb-1.5"
                  >
                    Casa Nº
                  </label>
                  <input
                    id="addr-house"
                    type="text"
                    required
                    value={houseNumber}
                    onChange={(e) => setHouseNumber(e.target.value)}
                    placeholder="Digite o número"
                    className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm font-mono-tabular text-[#181C2E] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <p className="block text-xs font-semibold uppercase tracking-wide text-[#32343E] mb-2">
                  Guardar Como:
                </p>
                <div className="flex gap-2.5">
                  {(['Casa', 'Serviço', 'Outro'] as const).map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setAddrLabel(lbl)}
                      className={`min-h-[44px] px-5 py-2 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                        addrLabel === lbl
                          ? 'bg-[#0097B2] text-white'
                          : 'bg-[#F0F5FA] text-[#32343E] hover:bg-slate-200'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={savingAddress}
                className="w-full min-h-[48px] rounded-xl bg-[#00BF63] px-6 py-3 text-sm font-semibold text-white hover:bg-[#059C6A] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {savingAddress ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>Salvar Localização</span>
              </button>
            </form>
          </section>

          <section className="lg:col-span-6 rounded-2xl bg-white border border-slate-200 p-6">
            <h3 className="font-display text-lg font-bold text-[#181C2E] pb-4 border-b border-slate-100">
              Endereços Guardados
            </h3>
            {user.addresses.length === 0 ? (
              <p className="py-6 text-sm text-[#646982]">
                Nenhum endereço guardado ainda.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {user.addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="py-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#181C2E]">
                        {addr.label} · {addr.neighborhood}
                      </p>
                      <p className="text-xs text-[#646982] mt-0.5">
                        Rua {addr.street}, Casa nº {addr.houseNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(addr.id)}
                      aria-label="Remover endereço"
                      className="h-10 w-10 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {section === 'market' && (
        <section className="space-y-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#181C2E]">
                Praça Online — Catálogo Digital
              </h3>
              <p className="text-xs text-[#646982] mt-0.5">
                Troque os seus pontos acumulados por produtos sustentáveis e serviços em
                Luanda.
              </p>
            </div>
            <div className="font-mono-tabular text-sm font-bold text-[#059C6A]">
              Saldo: {formatPoints(user.pointsBalance)} PTS
            </div>
          </div>

          {redeemNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              {redeemNotice}
            </div>
          )}
          {redeemError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {redeemError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {rewards.map((reward) => {
              const canAfford = user.pointsBalance >= reward.pointsCost;
              return (
                <div
                  key={reward._id}
                  className="rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col"
                >
                  {reward.imageUrl ? (
                    <div className="h-44 w-full bg-[#F4F7F9] overflow-hidden">
                      <img
                        src={reward.imageUrl}
                        alt={reward.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="h-28 w-full bg-[#F0F5FA] flex items-center justify-center text-[#0097B2]">
                      <ShoppingBag className="h-8 w-8" />
                    </div>
                  )}

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#0097B2] font-medium">
                        {reward.category} · {reward.stock} disponíveis
                      </p>
                      <h4 className="mt-1 font-display text-base font-bold text-[#181C2E]">
                        {reward.title}
                      </h4>
                      <p className="mt-1.5 text-xs text-[#646982] leading-relaxed">
                        {reward.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                      <div>
                        <p className="font-mono-tabular text-base font-bold text-[#059C6A]">
                          {formatPoints(reward.pointsCost)} pts
                        </p>
                        <p className="font-mono-tabular text-[11px] text-[#646982]">
                          Valor ref.: {formatKz(reward.kwanzaEquivalent)}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford || reward.stock <= 0 || redeemingId === reward._id}
                        onClick={() => handleRedeem(reward)}
                        className="min-h-[44px] rounded-xl bg-[#00BF63] px-4 py-2 text-xs font-semibold text-white hover:bg-[#059C6A] disabled:bg-slate-200 disabled:text-slate-500 transition-colors cursor-pointer"
                      >
                        {redeemingId === reward._id
                          ? 'A processar...'
                          : canAfford
                            ? 'Trocar Pontos'
                            : 'Saldo Insuficiente'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {section === 'agent' && (
        <section className="rounded-2xl bg-white border border-slate-200 p-6 max-w-2xl">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h3 className="font-display text-lg font-bold text-[#181C2E]">
                Candidatar-me a Agente de Validação
              </h3>
              <p className="text-xs text-[#646982] mt-0.5">
                Ganhe renda extra na distribuição, venda de sacolas e validação QR nos
                pontos de recolha ECO BETA.
              </p>
            </div>
            <UserCheck className="h-5 w-5 text-[#0097B2] shrink-0" />
          </div>

          {agentApplication ? (
            <div className="mt-6 rounded-2xl bg-[#F4F7F9] p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-[#059C6A]">
                <BadgeCheck className="h-6 w-6" />
                <span className="font-display text-base font-bold text-[#181C2E]">
                  Candidatura Submetida · Estado:{' '}
                  {agentApplication.status === 'approved'
                    ? 'Aprovada'
                    : agentApplication.status === 'rejected'
                      ? 'Recusada'
                      : 'Em Análise'}
                </span>
              </div>
              <p className="text-sm text-[#32343E]">
                <strong>Disponibilidade:</strong> {agentApplication.availability}
              </p>
              <p className="text-sm text-[#646982] leading-relaxed">
                <strong>Motivação enviada:</strong> {agentApplication.motivation}
              </p>
              <div className="pt-2 flex items-center gap-2 text-xs text-[#646982]">
                <CheckCircle2 className="h-4 w-4 text-[#059C6A]" />
                <span>
                  A equipa ECO BETA entra em contacto pelo telefone {user.phone}.
                </span>
              </div>
            </div>
          ) : (
            <form onSubmit={handleApplyAgent} className="mt-5 space-y-4">
              {agentError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {agentError}
                </div>
              )}

              <div>
                <label
                  htmlFor="agent-avail"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#32343E] mb-1.5"
                >
                  Disponibilidade Horária
                </label>
                <input
                  id="agent-avail"
                  type="text"
                  required
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                  placeholder="Indique dias, horários e zona"
                  className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm text-[#181C2E] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="agent-motivation"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#32343E] mb-1.5"
                >
                  Porque quer ser Agente ECO BETA?
                </label>
                <textarea
                  id="agent-motivation"
                  rows={4}
                  required
                  minLength={10}
                  maxLength={1000}
                  value={motivation}
                  onChange={(e) => setMotivation(e.target.value)}
                  placeholder="Conte-nos a sua experiência com organização comunitária, reciclagem escolar ou vendas..."
                  className="w-full rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm text-[#181C2E] placeholder:text-[#98A8B8] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submittingAgent}
                className="min-h-[48px] rounded-xl bg-[#267773] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1e5f5b] disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
              >
                {submittingAgent && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Enviar Candidatura a Agente</span>
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
