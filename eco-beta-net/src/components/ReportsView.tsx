import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  Download,
  MapPin,
  Phone,
  Users,
  X,
} from 'lucide-react';
import {
  EcoAgent,
  EventOverview,
  RecyclingTransaction,
  TransactionStatus,
} from '../types';
import { formatGrams, formatNumber, formatPoints } from '../utils/format';

export type ReportsSubTab = 'metrics' | 'transactions' | 'schedule';

interface ReportsViewProps {
  subTab: ReportsSubTab;
  onChangeSubTab: (subTab: ReportsSubTab) => void;
  transactions: RecyclingTransaction[];
  agents: EcoAgent[];
  featuredEvent: EventOverview | null;
  onApproveTransaction: (trxId: string) => Promise<void>;
  onRejectTransaction: (trxId: string) => Promise<void>;
  onNotify: (message: string) => void;
}

function parseTransactionDate(value: string): number {
  const dateParts = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dateParts) {
    const [, day, month, year] = dateParts;
    return new Date(Number(year), Number(month) - 1, Number(day)).getTime();
  }
  return Date.parse(value);
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  subTab,
  onChangeSubTab,
  transactions,
  agents,
  featuredEvent,
  onApproveTransaction,
  onRejectTransaction,
  onNotify,
}) => {
  const [period, setPeriod] = useState<'7d' | '30d' | 'all'>('30d');
  const [trxFilter, setTrxFilter] = useState<'Todas' | 'Pendentes' | 'Aprovadas' | 'Rejeitadas'>('Todas');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const periodTransactions = useMemo(() => {
    if (period === 'all') return transactions;
    const cutoff = Date.now() - (period === '7d' ? 7 : 30) * 24 * 60 * 60 * 1000;
    return transactions.filter((transaction) => {
      const timestamp = transaction.createdAt
        ? Date.parse(transaction.createdAt)
        : parseTransactionDate(transaction.date);
      return Number.isFinite(timestamp) && timestamp >= cutoff;
    });
  }, [period, transactions]);

  const approvedPeriodTransactions = useMemo(
    () =>
      periodTransactions.filter(
        (transaction) => transaction.status === 'Aprovada',
      ),
    [periodTransactions],
  );
  const totalRecyclings = periodTransactions.length;
  const totalWeightKg = Math.round(
    approvedPeriodTransactions.reduce(
      (sum, transaction) => sum + transaction.weightGrams,
      0,
    ) / 1000,
  );
  const totalPoints = approvedPeriodTransactions.reduce(
    (sum, transaction) => sum + transaction.points,
    0,
  );

  const materialDistribution = useMemo(() => {
    const colors: Record<RecyclingTransaction['material'], string> = {
      Plástico: '#0097B2',
      Vidro: '#181C2E',
      Metal: '#FFC22C',
      Papelão: '#A0A5BA',
      Latas: '#00BF63',
      Orgânico: '#9B6A3C',
    };
    const byMaterial = new Map<RecyclingTransaction['material'], number>();
    for (const transaction of approvedPeriodTransactions) {
      byMaterial.set(
        transaction.material,
        (byMaterial.get(transaction.material) ?? 0) + transaction.weightGrams,
      );
    }
    const totalGrams = Array.from(byMaterial.values()).reduce(
      (sum, grams) => sum + grams,
      0,
    );
    return Array.from(byMaterial, ([name, grams]) => ({
      name,
      grams,
      percentage: totalGrams ? Math.round((grams / totalGrams) * 100) : 0,
      color: colors[name],
    }));
  }, [approvedPeriodTransactions]);

  const trxStatusMap: Record<'Pendentes' | 'Aprovadas' | 'Rejeitadas', TransactionStatus> = {
    Pendentes: 'Pendente',
    Aprovadas: 'Aprovada',
    Rejeitadas: 'Rejeitada',
  };

  const filteredTransactions = useMemo(() => {
    if (trxFilter === 'Todas') return transactions;
    const target = trxStatusMap[trxFilter];
    return transactions.filter((t) => t.status === target);
  }, [transactions, trxFilter]);

  const handleExportCsv = () => {
    const header = ['ID', 'Utilizador', 'Material', 'Peso (g)', 'Pontos', 'Data', 'Agente', 'Estado'];
    const rows = periodTransactions.map((t) => [
      t.id,
      t.userName,
      t.material,
      String(t.weightGrams),
      String(t.points),
      t.date,
      t.agentName,
      t.status,
    ]);
    const csvContent =
      [header, ...rows]
        .map((row) =>
          row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')
        )
        .join('\n');

    const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `eco_beta_relatorio_${period}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Relatório CSV exportado com sucesso.');
  };

  const schedule = featuredEvent?.schedule ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0097B2]">
            Relatórios e Operações
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#181C2E]">
            Métricas, Transações e Eventos
          </h1>
        </div>

        <div className="inline-flex flex-wrap rounded-xl border border-[#ECF0F4] bg-white p-1">
          {[
            { id: 'metrics' as ReportsSubTab, label: 'Métricas e Materiais' },
            { id: 'transactions' as ReportsSubTab, label: 'Histórico de Transações' },
            { id: 'schedule' as ReportsSubTab, label: 'Evento e Cronograma' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeSubTab(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                subTab === tab.id
                  ? 'bg-[#181C2E] text-white'
                  : 'text-[#676767] hover:text-[#181C2E]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'metrics' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-[#ECF0F4] bg-white p-1">
              {[
                { id: '7d' as const, label: 'Últimos 7 dias' },
                { id: '30d' as const, label: 'Últimos 30 dias' },
                { id: 'all' as const, label: 'Todo o período' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriod(opt.id)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    period === opt.id
                      ? 'bg-[#0097B2] text-white'
                      : 'text-[#676767] hover:text-[#181C2E]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 rounded-xl bg-[#181C2E] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#272D4A]"
            >
              <Download className="h-4 w-4" />
              <span>Exportar CSV</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#ECF0F4] bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#676767]">
                Total de Reciclagens
              </p>
              <p className="mt-2 font-mono-tabular text-3xl font-bold text-[#181C2E]">
                {formatNumber(totalRecyclings)}
              </p>
              <p className="mt-1 text-xs text-[#00BF63]">
                Registos da API no período selecionado
              </p>
            </div>
            <div className="rounded-2xl border border-[#ECF0F4] bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#676767]">
                Peso Total Recolhido
              </p>
              <p className="mt-2 font-mono-tabular text-3xl font-bold text-[#0097B2]">
                {formatNumber(totalWeightKg)} kg
              </p>
              <p className="mt-1 text-xs text-[#676767]">
                Triagem validada por agentes em campo
              </p>
            </div>
            <div className="rounded-2xl border border-[#ECF0F4] bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#676767]">
                Pontos Distribuídos
              </p>
              <p className="mt-2 font-mono-tabular text-3xl font-bold text-[#181C2E]">
                {formatPoints(totalPoints)}
              </p>
              <p className="mt-1 text-xs text-[#676767]">
                Conversão direta para Market e recompensas
              </p>
            </div>
          </div>

          <section className="rounded-2xl border border-[#ECF0F4] bg-white p-6">
            <div className="border-b border-[#ECF0F4] pb-4">
              <h2 className="text-base font-bold text-[#181C2E]">
                Distribuição por Material
              </h2>
              <p className="text-xs text-[#676767]">
                Volume proporcional recolhido nas estações Eco Beta
              </p>
            </div>

            <div className="mt-5 space-y-5">
              {materialDistribution.length === 0 ? (
                <p className="text-sm text-[#676767]">
                  Não existem reciclagens aprovadas neste período.
                </p>
              ) : materialDistribution.map((mat) => (
                <div key={mat.name} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-[#181C2E]">{mat.name}</span>
                    <div className="flex items-center gap-3 font-mono-tabular text-xs">
                      <span className="text-[#676767]">
                        {formatGrams(mat.grams)}
                      </span>
                      <span className="font-bold text-[#181C2E]">
                        {mat.percentage}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F0F5FA]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${mat.percentage}%`,
                        backgroundColor: mat.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {subTab === 'transactions' && (
        <div className="space-y-5">
          <div className="inline-flex rounded-xl border border-[#ECF0F4] bg-white p-1">
            {(['Todas', 'Pendentes', 'Aprovadas', 'Rejeitadas'] as const).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setTrxFilter(tab)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    trxFilter === tab
                      ? 'bg-[#181C2E] text-white'
                      : 'text-[#676767] hover:text-[#181C2E]'
                  }`}
                >
                  {tab}
                </button>
              )
            )}
          </div>

          <section className="overflow-hidden rounded-2xl border border-[#ECF0F4] bg-white">
            {filteredTransactions.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-[#676767]">
                Nenhuma transação encontrada para &ldquo;{trxFilter}&rdquo;.
              </div>
            ) : (
              <div className="divide-y divide-[#ECF0F4]">
                {filteredTransactions.map((trx) => (
                  <div
                    key={trx.id}
                    className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#181C2E]">
                          {trx.userName}
                        </span>
                        <span className="text-xs text-[#A0A5BA]">·</span>
                        <span className="text-xs font-semibold text-[#0097B2]">
                          {trx.material}
                        </span>
                        <span className="text-xs text-[#A0A5BA]">·</span>
                        <span className="font-mono-tabular text-xs text-[#676767]">
                          {trx.date}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#676767]">
                        {trx.summaryText} · {trx.agentName} ({trx.timeAgo})
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="text-right">
                        <p className="font-mono-tabular text-sm font-bold text-[#181C2E]">
                          {trx.points > 0 ? `+${formatPoints(trx.points)}` : '0 PTS'}
                        </p>
                        <p
                          className={`text-[11px] font-bold uppercase tracking-wider ${
                            trx.status === 'Aprovada'
                              ? 'text-[#00BF63]'
                              : trx.status === 'Pendente'
                              ? 'text-[#D49600]'
                              : 'text-[#E53935]'
                          }`}
                        >
                          {trx.status}
                        </p>
                      </div>

                      {trx.status === 'Pendente' && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={processingId === trx.id}
                            onClick={() => {
                              setProcessingId(trx.id);
                              void onApproveTransaction(trx.id)
                                .then(() => onNotify(`Depósito de ${trx.userName} validado.`))
                                .finally(() => setProcessingId(null));
                            }}
                            aria-label="Aprovar transação"
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#00BF63] text-white hover:bg-[#00A253] disabled:opacity-50"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={processingId === trx.id}
                            onClick={() => {
                              setProcessingId(trx.id);
                              void onRejectTransaction(trx.id)
                                .then(() => onNotify(`Depósito de ${trx.userName} rejeitado.`))
                                .finally(() => setProcessingId(null));
                            }}
                            aria-label="Rejeitar transação"
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E53935] text-white hover:bg-[#C62828] disabled:opacity-50"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {subTab === 'schedule' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-[#ECF0F4] bg-white p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0097B2]">
                  {featuredEvent?.subtitle || 'Programa ECO BETA'}
                </p>
                <h2 className="mt-1 text-xl font-bold text-[#181C2E]">
                  {featuredEvent?.title || 'Sem evento ativo na API'}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#676767]">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#0097B2]" />
                    {featuredEvent?.location || 'Localização não configurada'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular font-bold text-[#181C2E]">
                    <CalendarDays className="h-3.5 w-3.5 text-[#0097B2]" />
                    {featuredEvent
                      ? [featuredEvent.date, featuredEvent.duration].filter(Boolean).join(' · ')
                      : 'Datas não configuradas'}
                  </span>
                </div>
              </div>

              <div className="text-left md:text-right">
                <p className="text-xs text-[#676767]">Equipa em Campo</p>
                <p className="font-mono-tabular text-lg font-bold text-[#181C2E]">
                  {agents.length} agentes registados
                </p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="overflow-hidden rounded-2xl border border-[#ECF0F4] bg-white lg:col-span-8">
              <div className="border-b border-[#ECF0F4] px-6 py-4">
                <h3 className="text-base font-bold text-[#181C2E]">
                  Cronograma de Atividades
                </h3>
                <p className="text-xs text-[#676767]">
                  Sequência operacional do evento sincronizada com a base de dados
                </p>
              </div>

              <div className="divide-y divide-[#ECF0F4]">
                {schedule.length === 0 ? (
                  <p className="px-6 py-8 text-sm text-[#676767]">
                    Não existem atividades de cronograma na API.
                  </p>
                ) : schedule.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex flex-col gap-1.5 px-6 py-4 sm:flex-row sm:items-start sm:gap-6"
                  >
                    <span className="font-mono-tabular w-32 shrink-0 text-xs font-bold text-[#0097B2]">
                      {slot.time}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#181C2E]">
                        {slot.activity}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#676767]">
                        {slot.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <aside className="space-y-4 lg:col-span-4">
              <section className="rounded-2xl border border-[#ECF0F4] bg-white p-6">
                <div className="flex items-center gap-2 border-b border-[#ECF0F4] pb-3.5">
                  <Users className="h-4 w-4 text-[#0097B2]" />
                  <h3 className="text-sm font-bold text-[#181C2E]">
                    Agentes Credenciados
                  </h3>
                </div>

                <div className="mt-4 divide-y divide-[#ECF0F4]">
                  {agents.length === 0 ? (
                    <p className="py-4 text-xs text-[#676767]">
                      Não existem agentes na API.
                    </p>
                  ) : agents.map((member) => (
                    <div key={member.id} className="py-3.5 first:pt-0 last:pb-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#0097B2]">
                        {member.badgeRole}
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-[#181C2E]">
                        {member.name}
                      </p>
                      <p className="mt-0.5 text-xs text-[#676767]">
                        {member.location} · {member.province}
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1 font-mono-tabular text-xs font-medium text-[#181C2E]">
                        <Phone className="h-3 w-3 text-[#A0A5BA]" />
                        {member.phone}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
};
