import React from 'react';
import {
  ArrowRight,
  Award,
  CalendarDays,
  CreditCard,
  Recycle,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  ActiveTab,
  EcoAgent,
  EcoUser,
  EventOverview,
  ManualPaymentOrder,
  RecyclingTransaction,
} from '../types';
import { formatNumber, formatPoints } from '../utils/format';

interface DashboardViewProps {
  users: EcoUser[];
  agents: EcoAgent[];
  transactions: RecyclingTransaction[];
  payments: ManualPaymentOrder[];
  featuredEvent: EventOverview | null;
  onNavigate: (tab: ActiveTab, subTab?: string) => void;
  onSelectUser: (userId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  users,
  agents,
  transactions,
  payments,
  featuredEvent,
  onNavigate,
  onSelectUser,
}) => {
  const totalUsersCount = users.length;
  const activeAgentsCount = agents.filter((agent) => agent.status === 'Ativo').length;
  const totalRecyclingsCount = transactions.length;
  const totalPointsIssued = transactions.reduce(
    (sum, trx) => sum + (trx.status === 'Aprovada' ? trx.points : 0),
    0
  );

  const pendingPayments = payments.filter((p) => p.status === 'Pendente');
  const pendingPaymentsKz = pendingPayments.reduce(
    (sum, p) => sum + p.amountKz,
    0
  );

  const kpiCards = [
    {
      label: 'Utilizadores',
      value: formatNumber(totalUsersCount),
      meta: `${users.filter((u) => u.status === 'Ativo').length} ativos`,
      icon: Users,
      tint: 'bg-[#0097B2]/10 text-[#0097B2]',
      action: () => onNavigate('users'),
    },
    {
      label: 'Agentes',
      value: formatNumber(activeAgentsCount),
      meta: `${agents.length} credenciados na rede`,
      icon: ShieldCheck,
      tint: 'bg-[#00BF63]/10 text-[#00BF63]',
      action: () => onNavigate('agents'),
    },
    {
      label: 'Reciclagens',
      value: formatNumber(totalRecyclingsCount),
      meta: `${transactions.filter((trx) => trx.status === 'Aprovada').length} aprovadas`,
      icon: Recycle,
      tint: 'bg-[#FFC22C]/15 text-[#B88200]',
      action: () => onNavigate('reports'),
    },
    {
      label: 'Pontos',
      value:
        totalPointsIssued >= 1_000_000
          ? `${(totalPointsIssued / 1_000_000).toFixed(2).replace('.', ',')}M`
          : formatNumber(totalPointsIssued),
      meta: `${formatNumber(totalPointsIssued)} PTS emitidos`,
      icon: Award,
      tint: 'bg-[#181C2E]/8 text-[#181C2E]',
      action: () => onNavigate('reports', 'metrics'),
    },
  ];

  const getStatusTextStyle = (status: RecyclingTransaction['status']) => {
    if (status === 'Aprovada') return 'text-[#00BF63]';
    if (status === 'Pendente') return 'text-[#D49600]';
    return 'text-[#E53935]';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0097B2]">
            Painel Executivo · Eco Beta Angola
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#181C2E]">
            Visão Geral da Operação
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('market', 'payments')}
            className="inline-flex items-center gap-2 rounded-xl border border-[#ECF0F4] bg-white px-4 py-2.5 text-xs font-bold text-[#181C2E] transition-colors hover:border-[#0097B2] hover:text-[#0097B2]"
          >
            <CreditCard className="h-4 w-4 text-[#0097B2]" />
            <span>
              {pendingPayments.length} Pagamentos Market ({formatNumber(pendingPaymentsKz)} Kz)
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reports', 'schedule')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0097B2] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#007E96]"
          >
            <CalendarDays className="h-4 w-4" />
            <span>{featuredEvent?.title || 'Eventos e Cronograma'}</span>
          </button>
        </div>
      </div>

      <section aria-label="Indicadores principais" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.action}
              className="group flex flex-col justify-between rounded-2xl border border-[#ECF0F4] bg-white p-5 text-left transition-all hover:border-[#0097B2]/50 hover:shadow-[0_10px_28px_-14px_rgba(24,28,46,0.18)]"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-[#676767]">
                  {card.label}
                </span>
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.tint}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-4">
                <p className="font-mono-tabular text-3xl font-bold tracking-tight text-[#181C2E]">
                  {card.value}
                </p>
                <p className="mt-1.5 text-xs text-[#676767]">{card.meta}</p>
              </div>
            </button>
          );
        })}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#ECF0F4] bg-white lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#ECF0F4] px-6 py-4">
            <div>
              <h2 className="text-base font-bold text-[#181C2E]">
                Atividade Recente
              </h2>
              <p className="text-xs text-[#676767]">
                Registos de reciclagem e solicitações de validação
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports', 'transactions')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0097B2] transition-colors hover:text-[#007E96]"
            >
              <span>Ver todas</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {transactions.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-[#676767]">
              Ainda não existem depósitos registados na base de dados.
            </p>
          ) : (
            <div className="divide-y divide-[#ECF0F4]">
              {transactions.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  onClick={() => item.userId && onSelectUser(item.userId)}
                  className="flex cursor-pointer flex-col gap-2 px-6 py-4 transition-colors hover:bg-[#F9FBFD] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-bold text-[#181C2E]">
                        {item.userName}
                      </span>
                      <span className="text-xs text-[#A0A5BA]">·</span>
                      <span className="text-xs text-[#676767]">
                        {item.agentName}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#676767]">
                      {item.summaryText} · {item.timeAgo}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <span
                      className={`font-mono-tabular text-xs font-bold ${
                        item.points > 0 ? 'text-[#0097B2]' : 'text-[#A0A5BA]'
                      }`}
                    >
                      {item.points > 0 ? `+${formatPoints(item.points)}` : '0 PTS'}
                    </span>
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider ${getStatusTextStyle(
                        item.status
                      )}`}
                    >
                      {item.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="flex flex-col justify-between rounded-2xl border border-[#ECF0F4] bg-white p-6 lg:col-span-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0097B2]">
              Evento / Programa Ativo
            </p>
            <h2 className="mt-1.5 text-lg font-bold text-[#181C2E]">
              {featuredEvent?.title || 'Sem evento ativo'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#676767]">
              {featuredEvent?.location || 'Nenhum evento configurado na API'}
            </p>

            <div className="mt-5 space-y-3 border-t border-[#ECF0F4] pt-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#676767]">Período oficial</span>
                <span className="font-mono-tabular font-bold text-[#181C2E]">
                  {featuredEvent?.date || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#676767]">Horário diário</span>
                <span className="font-mono-tabular font-bold text-[#181C2E]">
                  {featuredEvent?.duration || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#676767]">Agentes credenciados</span>
                <span className="font-bold text-[#181C2E]">
                  {agents.length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#676767]">Agentes ativos</span>
                <span className="font-bold text-[#181C2E]">
                  {activeAgentsCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#676767]">Reciclagens aprovadas</span>
                <span className="font-bold text-[#0097B2]">
                  {transactions.filter((trx) => trx.status === 'Aprovada').length}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-2 border-t border-[#ECF0F4] pt-4">
            <button
              type="button"
              onClick={() => onNavigate('reports', 'schedule')}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#181C2E] px-4 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#252B44]"
            >
              <span>Ver Cronograma do Evento</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('market', 'products')}
              className="flex w-full items-center justify-center rounded-xl border border-[#ECF0F4] px-4 py-2.5 text-xs font-bold text-[#181C2E] transition-colors hover:border-[#0097B2] hover:text-[#0097B2]"
            >
              Gerir Praça Online e Produtos
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
