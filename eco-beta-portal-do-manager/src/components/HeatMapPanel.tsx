import React, { useState } from 'react';
import { Layers, MapPin, Trash2, Truck, Check } from 'lucide-react';
import type { EcopontoNode } from '../types/portal';

interface HeatMapPanelProps {
  ecopoints: EcopontoNode[];
  onDispatch: (ecopontoId: string) => Promise<void>;
  expanded?: boolean;
}

type MapLayer = 'fill' | 'temperature' | 'connectivity';

export const HeatMapPanel: React.FC<HeatMapPanelProps> = ({
  ecopoints,
  onDispatch,
  expanded = false,
}) => {
  const [layer, setLayer] = useState<MapLayer>('fill');
  const [zoom, setZoom] = useState(1);
  const [selectedId, setSelectedId] = useState<string>(ecopoints[0]?.id || '');
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);

  const selected = ecopoints.find((e) => e.id === selectedId) || ecopoints[0];

  const cycleLayer = () => {
    setLayer((prev) =>
      prev === 'fill' ? 'temperature' : prev === 'temperature' ? 'connectivity' : 'fill'
    );
  };

  const layerLabel =
    layer === 'fill'
      ? 'Preenchimento'
      : layer === 'temperature'
      ? 'Temperatura'
      : 'Conectividade';

  const getPinColor = (node: EcopontoNode) => {
    if (layer === 'connectivity') {
      return node.connectivity === 'online' ? '#23845A' : '#C45146';
    }
    if (layer === 'temperature') {
      if (node.temperatureC >= 35) return '#C45146';
      if (node.temperatureC >= 26) return '#D99124';
      return '#23845A';
    }
    if (node.fillPct >= 85) return '#C45146';
    if (node.fillPct >= 65) return '#D99124';
    return '#23845A';
  };

  const handleDispatchClick = async (id: string) => {
    setDispatchingId(id);
    try {
      await onDispatch(id);
    } finally {
      setDispatchingId(null);
    }
  };

  return (
    <div className="bg-white border border-[#DDE5E1] rounded-[14px] overflow-hidden flex flex-col h-full">
      <div className="px-4 py-3.5 flex items-center justify-between gap-3 border-b border-[#DDE5E1]">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-[#17211D] truncate">
            Mapa operacional de ecopontos
          </h3>
          <p className="text-xs text-[#64706B] truncate">
            Distribuição relativa dos ecopontos sincronizados da API
          </p>
        </div>
        <button
          type="button"
          onClick={cycleLayer}
          className="h-8 px-2.5 rounded-md border border-[#CBD7D1] bg-white hover:bg-[#F7F9F8] text-xs font-semibold text-[#17211D] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          title="Alternar camada do mapa"
        >
          <Layers className="w-3.5 h-3.5 text-[#64706B]" />
          <span>{layerLabel}</span>
        </button>
      </div>

      {/* Cartographic Viewport */}
      <div
        className={`relative bg-[#E8EEE9] overflow-hidden flex-1 ${
          expanded ? 'min-h-[440px]' : 'min-h-[290px]'
        }`}
      >
        <div
          className="absolute inset-0 transition-transform duration-200 origin-center"
          style={{
            transform: `scale(${zoom})`,
            backgroundImage:
              'linear-gradient(rgba(122, 138, 130, 0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(122, 138, 130, 0.12) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        >
          {/* Thermal / Utilization Heat Blobs */}
          {ecopoints.map((node) => {
            const color = getPinColor(node);
            const size =
              node.fillPct >= 85 ? 64 : node.fillPct >= 65 ? 50 : 38;
            return (
              <div
                key={`heat-${node.id}`}
                aria-hidden="true"
                className="absolute rounded-full pointer-events-none blur-[10px] opacity-45"
                style={{
                  width: `${size}px`,
                  height: `${size}px`,
                  left: `${node.mapX}%`,
                  top: `${node.mapY}%`,
                  transform: 'translate(-50%, -50%)',
                  backgroundColor: color,
                }}
              />
            );
          })}

          {ecopoints.length === 0 && (
            <p className="absolute inset-0 flex items-center justify-center text-xs text-[#64706B]">
              Sem ecopontos registados na API.
            </p>
          )}

          {/* Interactive Ecoponto Pins */}
          {ecopoints.map((node) => {
            const isSelected = selected?.id === node.id;
            const pinColor = getPinColor(node);
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setSelectedId(node.id)}
                aria-label={`Selecionar ${node.code} em ${node.location}`}
                className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center border-2 border-white shadow-md transition-transform cursor-pointer ${
                  isSelected ? 'w-8 h-8 z-20 scale-110' : 'w-6 h-6 z-10 hover:scale-110'
                }`}
                style={{
                  left: `${node.mapX}%`,
                  top: `${node.mapY}%`,
                  backgroundColor: pinColor,
                }}
              >
                {isSelected ? (
                  <Trash2 className="w-3.5 h-3.5 text-white" />
                ) : (
                  <MapPin className="w-3 h-3 text-white" />
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Ecoponto Detail Card */}
        {selected && (
          <div className="absolute right-3 top-3 z-30 w-[235px] bg-[#10271E] text-white rounded-lg p-3 shadow-lg border border-white/10">
            <p className="text-[10px] font-mono font-bold text-[#9CCB64] truncate">
              {selected.code}
            </p>
            <p className="text-xs font-semibold text-white mt-0.5 truncate">
              {selected.location}
            </p>
            <p className="text-[11px] text-[#BFD0C7] mt-0.5 tabular-nums">
              {selected.fillPct}% cheio · {selected.temperatureC.toFixed(1)} °C ·{' '}
              {selected.connectivity === 'online' ? 'online' : 'offline'}
            </p>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="text-[10px] text-[#8FA89C]">{selected.zone}</span>
              <button
                type="button"
                disabled={selected.pickupScheduled || dispatchingId === selected.id}
                onClick={() => handleDispatchClick(selected.id)}
                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
                  selected.pickupScheduled
                    ? 'bg-[#19372B] text-[#9CCB64] cursor-default'
                    : 'bg-[#059C6A] hover:bg-[#04855A] text-white cursor-pointer'
                }`}
              >
                {selected.pickupScheduled ? (
                  <>
                    <Check className="w-3 h-3" />
                    Agendada
                  </>
                ) : (
                  <>
                    <Truck className="w-3 h-3" />
                    {dispatchingId === selected.id ? 'A enviar...' : 'Recolher'}
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Zoom Controls */}
        <div className="absolute left-3 bottom-3 z-30 bg-white rounded-md shadow-sm border border-[#DDE5E1] flex flex-col overflow-hidden">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
            aria-label="Aumentar zoom"
            className="w-8 h-7 flex items-center justify-center text-base font-medium text-[#17211D] hover:bg-[#F7F9F8] cursor-pointer"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
            aria-label="Diminuir zoom"
            className="w-8 h-7 flex items-center justify-center text-base font-medium text-[#17211D] border-t border-[#DDE5E1] hover:bg-[#F7F9F8] cursor-pointer"
          >
            −
          </button>
        </div>
      </div>

      {/* Thermal Scale Footer */}
      <div className="px-4 py-3 flex items-center justify-between border-t border-[#DDE5E1] text-xs">
        <div className="flex items-center gap-2 text-[#64706B]">
          <span>Baixa utilização</span>
          <div className="flex items-center rounded overflow-hidden">
            <span className="w-7 h-1.5 bg-[#9CCB64]" />
            <span className="w-7 h-1.5 bg-[#D99124]" />
            <span className="w-7 h-1.5 bg-[#C45146]" />
          </div>
          <span>Alta utilização</span>
        </div>
        <span className="font-mono text-[11px] text-[#64706B] tabular-nums">
          {ecopoints.length} ecopontos
        </span>
      </div>
    </div>
  );
};
