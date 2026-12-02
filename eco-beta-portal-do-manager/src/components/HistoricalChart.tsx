import React, { useState } from 'react';
import { Info } from 'lucide-react';
import type { WeeklyVolumePoint } from '../types/portal';

interface HistoricalChartProps {
  data: WeeklyVolumePoint[];
  lastSync: string;
}

export const HistoricalChart: React.FC<HistoricalChartProps> = ({ data, lastSync }) => {
  const [hoveredWeek, setHoveredWeek] = useState<string | null>(null);

  const maxTotal = Math.max(...data.map((d) => d.total), 1);
  const latest = data.find((week) => week.week === hoveredWeek) || data[data.length - 1];

  return (
    <div className="bg-white border border-[#DDE5E1] rounded-[14px] p-4 sm:p-5 flex flex-col justify-between h-full">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#17211D]">
            Recolha e dados históricos
          </h3>
          <p className="text-xs text-[#64706B]">
            Volume semanal por fluxo · toneladas
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[#64706B]">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[#16613F]" />
            Papel e cartão
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[#3A7D9A]" />
            Vidro
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[#9CCB64]" />
            Embalagens
          </span>
        </div>
      </div>

      {/* Dynamic Selected Week Summary */}
      <div className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <span className="text-2xl font-mono font-bold text-[#17211D] tabular-nums">
          {latest ? `${latest.total.toFixed(1).replace('.', ',')} t` : '—'}
        </span>
        <span className="text-xs font-semibold text-[#23845A]">
          {latest ? `Semana de ${latest.week}` : 'Sem histórico disponível'}
        </span>
        {latest && (
          <span className="text-xs text-[#64706B] tabular-nums">
            Papel {latest.papelCartao.toFixed(1)}t · Vidro {latest.vidro.toFixed(1)}t · Embalagens{' '}
            {latest.embalagens.toFixed(1)}t
          </span>
        )}
      </div>

      {/* Stacked Columns */}
      <div className="mt-4 pt-4 pb-2 border-y border-[#DDE5E1] h-[230px] flex items-end gap-1.5 sm:gap-2.5">
        {data.length === 0 ? (
          <p className="w-full self-center text-center text-xs text-[#64706B]">
            Sem histórico de depósitos na API.
          </p>
        ) : data.map((item) => {
          const isSelected = latest?.week === item.week;
          const totalHeightPct = item.total > 0
            ? Math.round((item.total / maxTotal) * 100)
            : 0;
          const papelPct = item.total > 0
            ? Math.round((item.papelCartao / item.total) * 100)
            : 0;
          const vidroPct = item.total > 0
            ? Math.round((item.vidro / item.total) * 100)
            : 0;
          const embPct = item.total > 0 ? 100 - papelPct - vidroPct : 0;

          return (
            <button
              key={item.week}
              type="button"
              onMouseEnter={() => setHoveredWeek(item.week)}
              onFocus={() => setHoveredWeek(item.week)}
              onClick={() => setHoveredWeek(item.week)}
              className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer focus:outline-none"
              aria-label={`${item.week}: ${item.total.toFixed(1)} toneladas`}
            >
              <div
                className={`w-full max-w-[26px] rounded-t flex flex-col overflow-hidden transition-opacity ${
                  isSelected ? 'ring-2 ring-[#10271E] ring-offset-1' : 'opacity-90 group-hover:opacity-100'
                }`}
                style={{ height: `${totalHeightPct}%` }}
              >
                <div style={{ height: `${papelPct}%` }} className="w-full bg-[#16613F]" />
                <div style={{ height: `${vidroPct}%` }} className="w-full bg-[#3A7D9A]" />
                <div style={{ height: `${embPct}%` }} className="w-full bg-[#9CCB64]" />
              </div>
              <span
                className={`text-[10px] font-mono tabular-nums whitespace-nowrap ${
                  isSelected ? 'text-[#17211D] font-bold' : 'text-[#8A9690]'
                }`}
              >
                {item.week}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center gap-2 text-xs text-[#64706B]">
        <Info className="w-3.5 h-3.5 text-[#8A9690] shrink-0" />
        <span>
          Dados consolidados de pesagem e telemetria · última sincronização {lastSync}
        </span>
      </div>
    </div>
  );
};
