import { Clock, Loader2, QrCode, Recycle, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, formatDatePt, formatKz, formatPoints } from '../lib/api';
import type { Deposit, EcoEvent, PlatformSettings, User } from '../types/portal';
import { QrDisplay } from './QrDisplay';

interface RecyclePanelProps {
  user: User;
  token: string;
  events: EcoEvent[];
  settings: PlatformSettings;
  deposits: Deposit[];
  onRefreshData: () => Promise<void>;
  onOpenMarketplace: () => void;
}

export function RecyclePanel({
  user,
  token,
  events,
  settings,
  deposits,
  onRefreshData,
  onOpenMarketplace,
}: RecyclePanelProps) {
  const [material, setMaterial] = useState<string>('');
  const [weightGrams, setWeightGrams] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [activeQrDeposit, setActiveQrDeposit] = useState<{
    deposit: Deposit;
    validationCode: string;
  } | null>(null);

  useEffect(() => {
    if (!material && settings.acceptedMaterials.length > 0) {
      setMaterial(settings.acceptedMaterials[0]);
    }
  }, [material, settings.acceptedMaterials]);

  useEffect(() => {
    if (!selectedEventId && events.length > 0) {
      setSelectedEventId(events[0]._id);
    }
  }, [events, selectedEventId]);

  useEffect(() => {
    if (!activeQrDeposit) return;
    const refreshedDeposit = deposits.find(
      (deposit) => deposit._id === activeQrDeposit.deposit._id
    );
    if (refreshedDeposit && refreshedDeposit.status !== 'pending') {
      setActiveQrDeposit(null);
    }
  }, [activeQrDeposit, deposits]);

  const selectedEvent = events.find((e) => e._id === selectedEventId);
  const ratePerKg = settings.pointsPerKg[material] ?? 0;
  const parsedWeight = Number(weightGrams) || 0;
  const estimatedPts =
    parsedWeight > 0
      ? Math.round(
          (parsedWeight / 1000) * ratePerKg * (selectedEvent?.multiplier ?? 1)
        )
      : 0;

  const handleCreateDeposit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ deposit: Deposit; validationCode: string }>(
        '/api/participants/me/deposits',
        {
          method: 'POST',
          token,
          body: {
            material,
            estimatedWeightGrams: Number(weightGrams),
            description,
            eventId: selectedEventId || undefined,
          },
        }
      );
      setActiveQrDeposit({
        deposit: res.deposit,
        validationCode: res.validationCode,
      });
      setDescription('');
      await onRefreshData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao registar depósito.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const pendingDeposits = deposits.filter((d) => d.status === 'pending');

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-slate-200 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-sm text-[#646982]">Saldo disponível para troca ou saque</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono-tabular text-3xl sm:text-4xl font-bold text-[#059C6A]">
                {formatPoints(user.pointsBalance)}
              </span>
              <span className="text-base font-semibold text-[#181C2E]">pts</span>
            </div>
            <p className="mt-1.5 text-xs text-[#646982] flex items-center gap-2">
              <span className="font-mono-tabular">
                Equivalente: {formatKz(user.pointsBalance * 0.5)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {user.totalRecycledKg.toFixed(2)} kg reciclados
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#EBB329]">{user.tier}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (pendingDeposits[0]) {
                  setActiveQrDeposit({
                    deposit: pendingDeposits[0],
                    validationCode: pendingDeposits[0].codePreview,
                  });
                }
              }}
              disabled={pendingDeposits.length === 0}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F4F7F9] px-4 py-2.5 text-sm font-semibold text-[#181C2E] hover:bg-slate-200/70 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <QrCode className="h-4 w-4 text-[#0097B2]" />
              <span>
                QR Pendentes ({pendingDeposits.length})
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenMarketplace}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#181C2E] hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 text-[#059C6A]" />
              <span>Praça Online</span>
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-display text-lg font-bold text-[#181C2E]">
                Solicitar Reciclagem
              </h2>
              <p className="text-xs text-[#646982] mt-0.5">
                Selecione o tipo de resíduo, informe o peso estimado e gere o seu QR Code.
              </p>
            </div>
            <Recycle className="h-5 w-5 text-[#0097B2] shrink-0" />
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {settings.acceptedMaterials.length === 0 && (
            <p
              role="status"
              className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
            >
              Não há materiais disponíveis neste momento. Tente novamente mais
              tarde ou contacte a ECO BETA.
            </p>
          )}

          <form onSubmit={handleCreateDeposit} className="mt-5 space-y-5">
            <div>
              <label
                htmlFor="deposit-material"
                className="block text-xs font-semibold uppercase tracking-wide text-[#32343E] mb-2"
              >
                Material
              </label>
              <select
                id="deposit-material"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm font-medium text-[#181C2E] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none"
              >
                {settings.acceptedMaterials.map((mat) => (
                  <option key={mat} value={mat}>
                    {settings.materialLabels[mat] ?? mat} ({settings.pointsPerKg[mat] ?? 0} pts/kg)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="deposit-weight"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#32343E]"
                >
                  Peso Estimado (gramas)
                </label>
                <span className="text-xs font-mono-tabular text-[#646982]">
                  {(parsedWeight / 1000).toFixed(2)} kg
                </span>
              </div>
              <input
                id="deposit-weight"
                type="number"
                min={1}
                max={100000}
                required
                value={weightGrams}
                onChange={(e) => setWeightGrams(e.target.value)}
                placeholder="Ex.: 1500"
                className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm font-mono-tabular text-[#181C2E] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none"
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                {[500, 1500, 3000, 5000, 12000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setWeightGrams(String(preset))}
                    className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-mono-tabular font-medium transition-colors cursor-pointer ${
                      Number(weightGrams) === preset
                        ? 'bg-[#0097B2] text-white'
                        : 'bg-[#F0F5FA] text-[#32343E] hover:bg-slate-200'
                    }`}
                  >
                    {preset >= 1000 ? `${preset / 1000} kg` : `${preset} g`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="deposit-event"
                className="block text-xs font-semibold uppercase tracking-wide text-[#32343E] mb-2"
              >
                Evento / Campanha (Opcional)
              </label>
              <select
                id="deposit-event"
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm text-[#181C2E] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none"
              >
                <option value="">Entrega Regular em Ecoponto (1,0×)</option>
                {events.map((ev) => (
                  <option key={ev._id} value={ev._id}>
                    {ev.title} ({ev.multiplier.toFixed(1)}× pontos)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="deposit-desc"
                className="block text-xs font-semibold uppercase tracking-wide text-[#32343E] mb-2"
              >
                Descrição do Lote (Opcional)
              </label>
              <input
                id="deposit-desc"
                type="text"
                maxLength={160}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex.: 2 sacolas de garrafas 1,5L prensadas"
                className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm text-[#181C2E] placeholder:text-[#98A8B8] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[#F4F7F9] px-4 py-3 text-sm">
              <span className="text-[#646982]">Estimativa ao validar:</span>
              <span className="font-mono-tabular font-bold text-[#059C6A]">
                +{formatPoints(estimatedPts)} pts
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting || settings.acceptedMaterials.length === 0}
              className="w-full min-h-[48px] rounded-xl bg-[#00BF63] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#059C6A] disabled:opacity-60 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Solicitar e Gerar Código QR</span>
            </button>
          </form>
        </section>

        <section className="lg:col-span-5 space-y-6">
          {activeQrDeposit ? (
            <div className="rounded-2xl bg-gradient-to-b from-[#FFEB34]/25 via-white to-[#0097B2]/10 border border-[#0097B2]/30 p-6 text-center">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#0097B2]">
                  Validação Pendente · 24h
                </span>
                <button
                  type="button"
                  onClick={() => setActiveQrDeposit(null)}
                  aria-label="Fechar código QR"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-full bg-white text-[#646982] hover:text-[#181C2E] border border-slate-200 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <h3 className="font-display text-2xl font-extrabold text-[#121223]">
                Seu Código QR!
              </h3>
              <p className="mt-1 text-xs text-[#646982] mb-5">
                Apresente este código ao Agente de Validação no ecoponto para creditar os
                seus pontos.
              </p>

              <QrDisplay value={activeQrDeposit.validationCode} size={172} />

              <div className="mt-5 pt-4 border-t border-slate-200 text-left space-y-2 text-xs text-[#646982]">
                <div className="flex justify-between">
                  <span>Material:</span>
                  <span className="font-semibold text-[#181C2E]">
                    {settings.materialLabels[activeQrDeposit.deposit.material] ??
                      activeQrDeposit.deposit.material}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Peso estimado:</span>
                  <span className="font-mono-tabular font-semibold text-[#181C2E]">
                    {(activeQrDeposit.deposit.estimatedWeightGrams / 1000).toFixed(2)} kg
                  </span>
                </div>
              </div>

              <p className="mt-5 rounded-xl bg-white/80 px-4 py-3 text-xs leading-relaxed text-[#646982]">
                A validação e o crédito dos pontos são efetuados pelo Agente no
                ecoponto. O estado será atualizado automaticamente.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-slate-200 p-6">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-[#0097B2]/10 text-[#0097B2] flex items-center justify-center shrink-0">
                  <QrCode className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#181C2E]">
                    Como funciona a validação QR
                  </h3>
                  <p className="text-xs text-[#646982]">
                    Processo em 3 passos no ecoponto
                  </p>
                </div>
              </div>
              <ol className="mt-4 space-y-3 text-sm text-[#32343E]">
                <li className="flex gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-[#0097B2] pt-0.5">
                    01.
                  </span>
                  <span>
                    Registe o material e o peso estimado para gerar um código único válido
                    por 24 horas.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-[#0097B2] pt-0.5">
                    02.
                  </span>
                  <span>
                    Entregue as sacolas ao Agente de Coleta ou valide diretamente no
                    ecoponto.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-[#0097B2] pt-0.5">
                    03.
                  </span>
                  <span>
                    Receba os pontos imediatamente na sua Carteira Digital para saques ou
                    compras na Praça Online.
                  </span>
                </li>
              </ol>
            </div>
          )}

          <div className="rounded-2xl bg-white border border-slate-200 p-6">
            <h3 className="font-display text-base font-bold text-[#181C2E]">
              Meus Depósitos Recentes
            </h3>
            {deposits.length === 0 ? (
              <p className="mt-4 text-sm text-[#646982]">
                Ainda não registou depósitos de reciclagem. Preencha o formulário para
                começar.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {deposits.slice(0, 6).map((dep) => {
                  const statusLabel =
                    dep.status === 'validated'
                      ? 'Validado'
                      : dep.status === 'expired'
                        ? 'Expirado'
                        : dep.status === 'rejected'
                          ? 'Rejeitado'
                          : 'Pendente';
                  const statusColor =
                    dep.status === 'validated'
                      ? 'text-[#059C6A]'
                      : dep.status === 'expired' || dep.status === 'rejected'
                        ? 'text-red-600'
                        : 'text-[#0097B2]';

                  return (
                    <div
                      key={dep._id}
                      className="py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#181C2E] truncate">
                          {settings.materialLabels[dep.material]?.split('—')[0]?.trim() ??
                            dep.material}
                        </p>
                        <p className="mt-0.5 text-xs text-[#646982] flex items-center gap-1.5 font-mono-tabular">
                          <span>{(dep.estimatedWeightGrams / 1000).toFixed(2)} kg</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDatePt(dep.createdAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-sans font-semibold ${statusColor}`}>
                            {statusLabel}
                          </span>
                        </p>
                      </div>

                      {dep.status === 'pending' ? (
                        <button
                          type="button"
                          onClick={() =>
                            setActiveQrDeposit({
                              deposit: dep,
                              validationCode: dep.codePreview,
                            })
                          }
                          className="min-h-[40px] shrink-0 rounded-lg border border-[#0097B2]/30 bg-[#0097B2]/5 px-3 py-1.5 text-xs font-semibold text-[#0097B2] hover:bg-[#0097B2]/10 cursor-pointer"
                        >
                          Abrir QR
                        </button>
                      ) : dep.status === 'validated' ? (
                        <span className="shrink-0 font-mono-tabular text-sm font-bold text-[#059C6A]">
                          +{formatPoints(dep.pointsAwarded)} pts
                        </span>
                      ) : dep.status === 'expired' ? (
                        <span className="shrink-0 inline-flex items-center gap-1 text-xs text-slate-400">
                          <Clock className="h-3.5 w-3.5" />
                          <span>24h</span>
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs text-red-600">
                          {dep.rejectionReason ?? 'Rejeitado'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

    </div>
  );
}
