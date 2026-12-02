import { Calendar, MapPin, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { formatDateTime, formatPointsDecimal } from '../lib/format.ts';
import type { EcoEvent, PointsTransaction, UserProfile } from '../types.ts';

interface EventsPointsViewProps {
  user: UserProfile | null;
  transactions: PointsTransaction[];
  events: EcoEvent[];
  loading: boolean;
  onRequestAuth: () => void;
  onGoToCatalog: () => void;
}

export function EventsPointsView({
  user,
  transactions,
  events,
  loading,
  onRequestAuth,
  onGoToCatalog,
}: EventsPointsViewProps) {
  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 bg-[#121223] text-white rounded-3xl p-8 flex flex-col justify-between">
          {events.length > 0 ? (
            <>
              <div>
                <div className="text-xs font-display font-bold uppercase tracking-wider text-[#00C3D0]">
                  Eventos ECO BETA
                </div>
                <h1 className="mt-2 text-2xl sm:text-3xl font-display font-bold text-balance">
                  {events[0].title}
                </h1>
                {events[0].subtitle && (
                  <p className="mt-3 text-sm text-white/80 leading-relaxed max-w-xl">
                    {events[0].subtitle}
                  </p>
                )}
              </div>

              <div className="mt-8 pt-6 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-white/85">
                {(events[0].dates || events[0].hours) && (
                  <div className="flex items-start gap-2.5">
                    <Calendar className="w-4 h-4 text-[#00C3D0] shrink-0 mt-0.5" />
                    <div>
                      {events[0].dates && <div className="font-bold text-white">{events[0].dates}</div>}
                      {events[0].hours && <div>{events[0].hours}</div>}
                    </div>
                  </div>
                )}
                {events[0].location && (
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-[#00C3D0] shrink-0 mt-0.5" />
                    <div className="font-bold text-white">{events[0].location}</div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="my-auto">
              <div className="text-xs font-display font-bold uppercase tracking-wider text-[#00C3D0]">
                Eventos ECO BETA
              </div>
              <h1 className="mt-2 text-2xl sm:text-3xl font-display font-bold">
                {loading ? 'A carregar eventos...' : 'Sem eventos publicados'}
              </h1>
              {!loading && (
                <p className="mt-3 text-sm text-white/80">
                  Consulte esta página mais tarde para ver os próximos eventos.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#F0F5FA] rounded-3xl p-8 flex flex-col justify-between">
          {user ? (
            <>
              <div>
                <div className="text-xs font-display font-bold uppercase tracking-wider text-[#0097B2]">
                  Carteira de Pontos ECO BETA
                </div>
                <div className="mt-2 text-lg font-display font-bold text-[#181C2E]">
                  {user.name}
                </div>
                {user.schoolOrStation && (
                  <div className="text-xs text-[#687086]">{user.schoolOrStation}</div>
                )}
                <div className="mt-6">
                  <div className="text-xs text-[#687086]">Saldo disponível</div>
                  <div className="mt-1 text-3xl font-display font-bold text-[#08783F] tabular-nums">
                    {formatPointsDecimal(user.pointsBalance)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onGoToCatalog}
                className="mt-8 w-full py-3.5 px-5 rounded-xl bg-[#00BF63] hover:bg-[#00a857] text-white font-display font-bold text-sm transition-colors cursor-pointer"
              >
                Usar pontos no catálogo
              </button>
            </>
          ) : (
            <>
              <div>
                <div className="text-xs font-display font-bold uppercase tracking-wider text-[#0097B2]">
                  Carteira de Pontos ECO BETA
                </div>
                <h2 className="mt-2 text-xl font-display font-bold text-[#181C2E]">
                  Consulte o seu saldo
                </h2>
                <p className="mt-2 text-sm text-[#687086] leading-relaxed">
                  Inicie sessão para ver o histórico de pontos e acompanhar os seus resgates.
                </p>
              </div>
              <button
                type="button"
                onClick={onRequestAuth}
                className="mt-8 w-full py-3.5 px-5 rounded-xl bg-[#267773] hover:bg-[#1e605d] text-white font-display font-bold text-sm transition-colors cursor-pointer"
              >
                Entrar para ver pontos
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 space-y-4">
          <h2 className="text-xl font-display font-bold text-[#181C2E]">
            Histórico de Pontos
          </h2>
          {!user ? (
            <div className="p-6 rounded-2xl bg-[#F6F8FA] text-sm text-[#687086]">
              Inicie sessão para visualizar os movimentos da sua conta.
            </div>
          ) : transactions.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#F6F8FA] text-sm text-[#687086]">
              Ainda não existem movimentos registados.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-white overflow-hidden">
              {transactions.map((tx) => (
                <div key={tx.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        tx.type === 'credit'
                          ? 'bg-[#E8F9EF] text-[#08783F]'
                          : 'bg-[#FFF0EE] text-[#B63D36]'
                      }`}
                    >
                      {tx.type === 'credit' ? (
                        <ArrowUpRight className="w-4 h-4" />
                      ) : (
                        <ArrowDownRight className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#181C2E]">{tx.reason}</div>
                      <div className="text-xs text-[#687086] mt-0.5">
                        {formatDateTime(tx.createdAt)}
                        {tx.referenceCode ? ` · Ref. ${tx.referenceCode}` : ''}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                      tx.type === 'credit' ? 'text-[#08783F]' : 'text-[#B63D36]'
                    }`}
                  >
                    {tx.balanceChange > 0
                      ? `+${tx.balanceChange.toLocaleString('pt-PT')}`
                      : tx.balanceChange.toLocaleString('pt-PT')}{' '}
                    pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 space-y-4">
          <h2 className="text-xl font-display font-bold text-[#181C2E]">
            Eventos e cronogramas
          </h2>
          {loading && events.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#F6F8FA] text-sm text-[#687086]">
              A carregar eventos...
            </div>
          ) : events.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#F6F8FA] text-sm text-[#687086]">
              Não existem eventos disponíveis neste momento.
            </div>
          ) : (
            <div className="space-y-4">
              {events.map((event) => (
                <article
                  key={event._id}
                  className="border border-slate-200 rounded-2xl bg-white overflow-hidden"
                >
                  <div className="p-4 border-b border-slate-200">
                    <h3 className="text-sm font-display font-bold text-[#181C2E]">
                      {event.title}
                    </h3>
                    {event.subtitle && (
                      <p className="text-xs text-[#687086] mt-1">{event.subtitle}</p>
                    )}
                  </div>
                  {event.schedule.length === 0 ? (
                    <p className="p-4 text-xs text-[#687086]">
                      O cronograma deste evento ainda não foi publicado.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {event.schedule.map((item, index) => (
                        <div
                          key={`${event._id}-${item.time}-${index}`}
                          className="p-4 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4"
                        >
                          <span className="font-mono text-xs font-bold text-[#0097B2] tabular-nums shrink-0 sm:w-28 pt-0.5">
                            {item.time}
                          </span>
                          <div>
                            <div className="text-sm font-display font-bold text-[#181C2E]">
                              {item.activity}
                            </div>
                            <p className="text-xs text-[#687086] mt-0.5 leading-relaxed">
                              {item.description}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
