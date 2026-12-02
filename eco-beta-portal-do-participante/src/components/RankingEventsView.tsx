import { Award, Calendar, Clock, MapPin, Trophy } from 'lucide-react';
import { useState } from 'react';
import { formatDatePt, formatPoints } from '../lib/api';
import type {
  CommunityHistoryEntry,
  EcoEvent,
  LeaderboardEntry,
  User,
} from '../types/portal';

interface RankingEventsViewProps {
  user: User;
  leaderboard: LeaderboardEntry[];
  recentHistory: CommunityHistoryEntry[];
  events: EcoEvent[];
}

export function RankingEventsView({
  user,
  leaderboard,
  recentHistory,
  events,
}: RankingEventsViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<'top' | 'history' | 'program'>(
    'top'
  );

  const tierProgress =
    user.tier === 'ECO OURO'
      ? 100
      : user.tier === 'ECO PRATA'
        ? Math.min(99, Math.max(15, Math.round((user.totalRecycledKg / 50) * 100)))
        : Math.min(99, Math.max(10, Math.round((user.totalRecycledKg / 15) * 100)));

  const featuredEvent = events[0];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-slate-200 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-2xl bg-[#EBB329]/15 text-[#EBB329] flex items-center justify-center shrink-0">
              <Trophy className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-bold text-[#181C2E]">
                  {user.tier}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-mono-tabular text-sm font-semibold text-[#0097B2]">
                  Meu Nível: {tierProgress}%
                </span>
              </div>
              <p className="text-xs text-[#646982] mt-0.5">
                {user.tier === 'ECO OURO'
                  ? 'Nível máximo alcançado na comunidade ECO BETA.'
                  : user.tier === 'ECO PRATA'
                    ? 'Faltam apenas alguns quilos até 50 kg para alcançar ECO OURO.'
                    : 'Recicle 15 kg acumulados para subir para ECO PRATA.'}
              </p>
            </div>
          </div>

          <div className="w-full sm:w-56">
            <div className="h-2.5 w-full rounded-full bg-[#F0F5FA] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#00BF63] transition-all duration-300"
                style={{ width: `${tierProgress}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-1 p-1 bg-[#F0F5FA] rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveSubTab('top')}
            className={`min-h-[40px] px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeSubTab === 'top'
                ? 'bg-white text-[#0097B2] shadow-sm'
                : 'text-[#646982] hover:text-[#181C2E]'
            }`}
          >
            Top de Lista
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('history')}
            className={`min-h-[40px] px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeSubTab === 'history'
                ? 'bg-white text-[#0097B2] shadow-sm'
                : 'text-[#646982] hover:text-[#181C2E]'
            }`}
          >
            Histórico
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('program')}
            className={`min-h-[40px] px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeSubTab === 'program'
                ? 'bg-white text-[#0097B2] shadow-sm'
                : 'text-[#646982] hover:text-[#181C2E]'
            }`}
          >
            Eventos ECO BETA
          </button>
        </div>
      </section>

      {activeSubTab === 'top' && (
        <section className="rounded-2xl bg-white border border-slate-200 p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <h2 className="font-display text-lg font-bold text-[#181C2E]">
              Classificação de Participantes
            </h2>
            <span className="text-xs text-[#646982]">
              {leaderboard.length} participantes ativos
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {leaderboard.map((entry, idx) => {
              const isMe = entry._id === user._id;
              return (
                <div
                  key={entry._id}
                  className={`py-4 flex items-center justify-between gap-4 ${
                    isMe ? 'bg-[#0097B2]/5 -mx-4 px-4 rounded-xl' : ''
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`h-11 w-11 rounded-xl flex items-center justify-center font-mono-tabular text-sm font-bold shrink-0 ${
                        idx === 0
                          ? 'bg-[#EBB329]/20 text-[#b48108]'
                          : idx === 1
                            ? 'bg-slate-200 text-slate-700'
                            : idx === 2
                              ? 'bg-amber-700/15 text-amber-800'
                              : 'bg-[#F0F5FA] text-[#646982]'
                      }`}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-[#181C2E] truncate">
                          {entry.name}
                          {isMe ? ' (Você)' : ''}
                        </p>
                      </div>
                      <p className="mt-0.5 text-xs text-[#646982] flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[#32343E]">
                          {entry.tier}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {entry.totalRecycledKg.toFixed(1)} KG reciclados
                        </span>
                        {entry.referenceCode && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular underline">
                              {entry.referenceCode}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono-tabular text-sm font-bold text-[#0097B2]">
                      {formatPoints(entry.pointsBalance)}{' '}
                      <span className="text-[#181C2E]">PTS</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#646982] hidden sm:block">
                      {entry.lastActivity}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {activeSubTab === 'history' && (
        <section className="rounded-2xl bg-white border border-slate-200 p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <h2 className="font-display text-lg font-bold text-[#181C2E]">
              Registos Validados Recentemente
            </h2>
            <Award className="h-5 w-5 text-[#059C6A]" />
          </div>

          {recentHistory.length === 0 ? (
            <p className="py-8 text-sm text-[#646982] text-center">
              Quando validar depósitos QR no portal, as entregas da comunidade aparecerão
              aqui em tempo real.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentHistory.map((item) => (
                <div
                  key={item._id}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#181C2E] truncate">
                      {item.participantName}
                    </p>
                    <p className="text-xs text-[#646982] flex items-center gap-1.5 mt-0.5">
                      <span>{item.material}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{item.weightKg} kg</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {formatDatePt(item.validatedAt)}
                      </span>
                    </p>
                  </div>
                  <span className="font-mono-tabular text-sm font-bold text-[#059C6A] shrink-0">
                    +{formatPoints(item.pointsAwarded)} PTS
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeSubTab === 'program' && featuredEvent && (
        <section className="rounded-2xl bg-white border border-slate-200 p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#0097B2]">
                {featuredEvent.status === 'active' ? 'Evento ativo' : 'Próximo evento'}
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-[#181C2E]">
                {featuredEvent.title}
              </h2>
              <p className="mt-1 text-sm text-[#646982]">
                {featuredEvent.subtitle}
              </p>

              <div className="mt-4 space-y-2 text-sm text-[#32343E]">
                <div className="flex items-center gap-2.5">
                  <Calendar className="h-4 w-4 text-[#0097B2] shrink-0" />
                  <span>{featuredEvent.dates}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 text-[#0097B2] shrink-0" />
                  <span className="font-mono-tabular">{featuredEvent.hours}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 text-[#059C6A] shrink-0" />
                  <span>{featuredEvent.location}</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl overflow-hidden bg-[#121223] min-h-[180px]">
              <img
                src="/src/assets/images/ecobeta_hero_luanda_1796133343373.jpg"
                alt="Atividade de reciclagem ECO BETA"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <h3 className="font-display text-base font-bold text-[#181C2E] mb-4">
              Cronograma do Evento
            </h3>
            <div className="divide-y divide-slate-100">
              {featuredEvent.schedule.map((slot) => (
                <div
                  key={slot.time}
                  className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4"
                >
                  <div className="sm:col-span-3 font-mono-tabular text-xs font-bold text-[#0097B2]">
                    {slot.time}
                  </div>
                  <div className="sm:col-span-4 text-sm font-semibold text-[#181C2E]">
                    {slot.activity}
                  </div>
                  <div className="sm:col-span-5 text-xs text-[#646982] leading-relaxed">
                    {slot.description}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeSubTab === 'program' && !featuredEvent && (
        <section className="rounded-2xl bg-white border border-slate-200 p-6">
          <p className="text-sm text-[#646982]">
            Não há eventos disponíveis neste momento.
          </p>
        </section>
      )}
    </div>
  );
}
