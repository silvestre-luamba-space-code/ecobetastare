import React, { useState } from 'react';
import {
  Calendar,
  Camera,
  CheckCircle2,
  Circle,
  Clock,
  MapPin,
  Users,
} from 'lucide-react';
import type { EventDelegate, StareBeachEvent } from '../types/portal';

interface StareBeachViewProps {
  event: StareBeachEvent | null;
  onToggleSlot: (slotId: string) => Promise<void>;
}

type DelegateFilter = 'ALL' | EventDelegate['badgeType'];

export const StareBeachView: React.FC<StareBeachViewProps> = ({ event, onToggleSlot }) => {
  const [delegateFilter, setDelegateFilter] = useState<DelegateFilter>('ALL');
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [heroError, setHeroError] = useState(false);

  if (!event) {
    return (
      <div className="bg-white border border-[#DDE5E1] rounded-[14px] p-8 text-center text-sm text-[#64706B]">
        Ainda não existe um evento Stare Beach configurado na API.
      </div>
    );
  }

  const completedProofs = event.schedule.filter((s) => s.photoProofDone).length;
  const filteredDelegates =
    delegateFilter === 'ALL'
      ? event.delegates
      : event.delegates.filter((d) => d.badgeType === delegateFilter);

  const handleToggle = async (slotId: string) => {
    setTogglingId(slotId);
    try {
      await onToggleSlot(slotId);
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Event Hero Overview */}
      <div className="bg-white border border-[#DDE5E1] rounded-[14px] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 relative min-h-[220px] bg-[#10271E]">
          {!heroError ? (
            <img
              src="/src/assets/images/stare_beach_luanda_hero_1796132574001.jpg"
              alt="Operação de reciclagem na Ilha de Luanda"
              referrerPolicy="no-referrer"
              onError={() => setHeroError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-white/70 text-sm p-6">
              {event.location}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-mono font-semibold text-[#16613F]">
              {event.edition} · {event.partnerMinistry}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-[#17211D] tracking-tight">
              {event.title}
            </h2>
            <p className="mt-1 text-sm text-[#64706B]">{event.subtitle}</p>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[#F7F9F8] border border-[#DDE5E1]">
                <div className="flex items-center gap-1.5 text-[#64706B]">
                  <Calendar className="w-3.5 h-3.5 text-[#16613F]" />
                  <span>Data</span>
                </div>
                <p className="mt-1 font-semibold text-[#17211D]">{event.date}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#F7F9F8] border border-[#DDE5E1]">
                <div className="flex items-center gap-1.5 text-[#64706B]">
                  <Clock className="w-3.5 h-3.5 text-[#16613F]" />
                  <span>Duração</span>
                </div>
                <p className="mt-1 font-mono font-semibold text-[#17211D] tabular-nums">
                  {event.duration}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#F7F9F8] border border-[#DDE5E1]">
                <div className="flex items-center gap-1.5 text-[#64706B]">
                  <MapPin className="w-3.5 h-3.5 text-[#16613F]" />
                  <span>Local</span>
                </div>
                <p className="mt-1 font-semibold text-[#17211D] truncate" title={event.location}>
                  {event.location}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#DDE5E1] flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[#64706B]">
              Patrocinador oficial: <strong className="text-[#17211D]">{event.sponsor}</strong>
            </span>
            <span className="font-mono font-semibold text-[#16613F] tabular-nums">
              Prova de conceito: {completedProofs}/{event.schedule.length} momentos registados
            </span>
          </div>
        </div>
      </div>

      {/* Cronograma de Atividades */}
      <div className="bg-white border border-[#DDE5E1] rounded-[14px] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDE5E1] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#17211D]">
              Cronograma de atividades
            </h3>
            <p className="text-xs text-[#64706B]">{event.note}</p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[#16613F] tabular-nums shrink-0">
            <Camera className="w-4 h-4" />
            <span>
              {completedProofs}/{event.schedule.length} registos
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#DDE5E1] bg-[#F7F9F8] text-xs font-semibold text-[#64706B]">
                <th className="py-3 px-4 whitespace-nowrap">Horário</th>
                <th className="py-3 px-4">Atividade</th>
                <th className="py-3 px-4">Descrição operacional</th>
                <th className="py-3 px-4 whitespace-nowrap">Responsável</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Prova (Foto/Vídeo)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE5E1] text-sm">
              {event.schedule.map((slot) => (
                <tr key={slot.id} className="hover:bg-[#F7F9F8]/70 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-[#17211D] whitespace-nowrap tabular-nums">
                    {slot.time}
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#17211D] whitespace-nowrap">
                    {slot.activity}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#64706B] max-w-md">
                    {slot.description}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#17211D] whitespace-nowrap">
                    {slot.responsible}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      disabled={togglingId === slot.id}
                      onClick={() => handleToggle(slot.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        slot.photoProofDone
                          ? 'bg-[#DDF2E7] text-[#16613F] hover:bg-[#CBEBD9]'
                          : 'bg-[#F7F9F8] border border-[#CBD7D1] text-[#64706B] hover:text-[#17211D]'
                      }`}
                    >
                      {slot.photoProofDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Circle className="w-3.5 h-3.5" />
                      )}
                      <span>{slot.photoProofDone ? 'Registado' : 'Marcar prova'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Credenciais & Delegados Stare Beach */}
      <div className="bg-white border border-[#DDE5E1] rounded-[14px] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#16613F]" />
            <div>
              <h3 className="text-base font-bold text-[#17211D]">
                Credenciais e delegados acreditados
              </h3>
              <p className="text-xs text-[#64706B]">
                Passes oficiais {event.edition} · ECO BETA
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3F6F4] rounded-lg">
            {(
              [
                ['ALL', 'Todos'],
                ['STARE BEACH MANAGER', 'Managers'],
                ['STARE BEACH TEAM', 'Team'],
                ['STARE BEACH AGENT', 'Agents'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDelegateFilter(key)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  delegateFilter === key
                    ? 'bg-white text-[#17211D] shadow-sm'
                    : 'text-[#64706B] hover:text-[#17211D]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredDelegates.map((del) => (
            <div
              key={del.id}
              className="rounded-xl border border-[#DDE5E1] overflow-hidden bg-white flex flex-col"
            >
              <div className="bg-[#7A0000] px-4 py-2 text-white text-xs font-bold tracking-wider uppercase">
                DELEGATE
              </div>
              <div className="px-4 py-3 bg-[#F7F9F8] text-xs text-[#64706B] flex items-center justify-between">
                <span>{event.edition}</span>
                <span className="font-mono text-[10px]">ECO BETA</span>
              </div>
              <div className="p-4 bg-[#008C55] text-white flex-1 flex flex-col justify-between gap-2">
                <div>
                  <p className="font-bold text-sm leading-snug">{del.name}</p>
                  <p className="text-xs text-white/85 mt-0.5">{del.roleDetail}</p>
                </div>
                <div className="pt-2 border-t border-white/20 text-[11px] font-mono font-semibold tracking-wide">
                  {del.badgeType}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
