import React, { useEffect, useState } from 'react';
import { Bell, Check, Coins, Recycle, ShieldCheck } from 'lucide-react';
import { SystemSettings } from '../types';

interface SettingsViewProps {
  settings: SystemSettings;
  onSaveSettings: (nextSettings: SystemSettings) => Promise<boolean>;
  onNotify: (message: string) => void;
}

interface ToggleSwitchProps {
  checked: boolean;
  onChange: () => void;
  label: string;
}

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  label,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onChange}
    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
      checked ? 'bg-[#0097B2]' : 'bg-[#D8DFE8]'
    }`}
  >
    <span
      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
        checked ? 'translate-x-6' : 'translate-x-1'
      }`}
    />
  </button>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  onNotify,
}) => {
  const [draft, setDraft] = useState<SystemSettings>(settings);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = await onSaveSettings(draft);
    if (!saved) return;
    setSavedBanner(true);
    onNotify('Definições do sistema Eco beta NET guardadas.');
    setTimeout(() => setSavedBanner(false), 3000);
  };

  const materialOptions: Array<{
    key: keyof SystemSettings['acceptedMaterials'];
    label: string;
    detail: string;
  }> = [
    { key: 'plastico', label: 'Plástico (PET / PEAD)', detail: 'Garrafas, embalagens e tampas' },
    { key: 'vidro', label: 'Vidro', detail: 'Garrafas e frascos inteiros' },
    { key: 'metal', label: 'Metal / Latas', detail: 'Alumínio e sucata leve' },
    { key: 'papel', label: 'Papel / Cartão', detail: 'Papelão seco e arquivos' },
    { key: 'organico', label: 'Orgânico', detail: 'Compostagem controlada' },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0097B2]">
            Administração Geral
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#181C2E]">
            Definições do Sistema
          </h1>
        </div>

        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0097B2] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#007E96]"
        >
          <Check className="h-4 w-4" />
          <span>Guardar Alterações</span>
        </button>
      </div>

      {savedBanner && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#00BF63]/30 bg-[#00BF63]/10 px-4 py-3 text-xs font-bold text-[#008C48]">
          <Check className="h-4 w-4" />
          <span>Parâmetros operacionais atualizados com sucesso.</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Configuração de Pontos */}
        <section className="rounded-2xl border border-[#ECF0F4] bg-white p-6">
          <div className="flex items-center gap-3 border-b border-[#ECF0F4] pb-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0097B2]/10 text-[#0097B2]">
              <Coins className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#181C2E]">
                Configuração de Pontos
              </h2>
              <p className="text-xs text-[#676767]">
                Taxa de conversão aplicada às coletas validadas
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                Taxa de conversão base (PTS / g)
              </label>
              <div className="mt-2 flex items-center gap-3">
                <input
                  type="number"
                  step="0.05"
                  min="0.05"
                  max="10"
                  value={draft.pointsPerGram}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      pointsPerGram: Math.max(0.05, Number(e.target.value) || 0.5),
                    }))
                  }
                  className="w-36 rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-4 py-2.5 font-mono-tabular text-base font-bold text-[#181C2E] outline-none focus:border-[#0097B2]"
                />
                <span className="text-xs text-[#676767]">
                  1.000g ={' '}
                  <strong className="font-mono-tabular text-[#0097B2]">
                    {Math.round(draft.pointsPerGram * 1000)} PTS
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Segurança */}
        <section className="rounded-2xl border border-[#ECF0F4] bg-white p-6">
          <div className="flex items-center gap-3 border-b border-[#ECF0F4] pb-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#181C2E]/8 text-[#181C2E]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#181C2E]">Segurança</h2>
              <p className="text-xs text-[#676767]">
                Controlo de acesso administrativo e verificação OTP
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#181C2E]">
                Autenticação de Dois Fatores (2FA)
              </p>
              <p className="mt-0.5 text-xs text-[#676767]">
                Exigir código SMS de 6 dígitos em novos acessos administrativos
              </p>
            </div>
            <ToggleSwitch
              checked={draft.twoFactorAuth}
              label="Ativar autenticação de dois fatores"
              onChange={() =>
                setDraft((prev) => ({
                  ...prev,
                  twoFactorAuth: !prev.twoFactorAuth,
                }))
              }
            />
          </div>
        </section>

        {/* Canais de Notificação */}
        <section className="rounded-2xl border border-[#ECF0F4] bg-white p-6">
          <div className="flex items-center gap-3 border-b border-[#ECF0F4] pb-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFC22C]/15 text-[#B88200]">
              <Bell className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#181C2E]">
                Canais de Notificação
              </h2>
              <p className="text-xs text-[#676767]">
                Alertas operacionais para equipa e agentes
              </p>
            </div>
          </div>

          <div className="mt-5 divide-y divide-[#ECF0F4]">
            <div className="flex items-center justify-between py-3 first:pt-0">
              <div>
                <p className="text-sm font-semibold text-[#181C2E]">
                  E-mail de Validação
                </p>
                <p className="text-xs text-[#676767]">
                  Enviar resumo diário de reciclagem e aprovações Market
                </p>
              </div>
              <ToggleSwitch
                checked={draft.channels.validationEmail}
                label="E-mail de Validação"
                onChange={() =>
                  setDraft((prev) => ({
                    ...prev,
                    channels: {
                      ...prev.channels,
                      validationEmail: !prev.channels.validationEmail,
                    },
                  }))
                }
              />
            </div>

            <div className="flex items-center justify-between py-3">
              <div>
                <p className="text-sm font-semibold text-[#181C2E]">
                  Notificações Push (Tempo Real)
                </p>
                <p className="text-xs text-[#676767]">
                  Alertar imediatamente novos comprovativos de pagamento
                </p>
              </div>
              <ToggleSwitch
                checked={draft.channels.realtimePush}
                label="Notificações Push"
                onChange={() =>
                  setDraft((prev) => ({
                    ...prev,
                    channels: {
                      ...prev.channels,
                      realtimePush: !prev.channels.realtimePush,
                    },
                  }))
                }
              />
            </div>

            <div className="flex items-center justify-between py-3 last:pb-0">
              <div>
                <p className="text-sm font-semibold text-[#181C2E]">
                  Alertas SMS para Agentes
                </p>
                <p className="text-xs text-[#676767]">
                  Disparar SMS de recolha agendada na zona do agente
                </p>
              </div>
              <ToggleSwitch
                checked={draft.channels.agentSmsAlerts}
                label="Alertas SMS para Agentes"
                onChange={() =>
                  setDraft((prev) => ({
                    ...prev,
                    channels: {
                      ...prev.channels,
                      agentSmsAlerts: !prev.channels.agentSmsAlerts,
                    },
                  }))
                }
              />
            </div>
          </div>
        </section>

        {/* Materiais Aceites */}
        <section className="rounded-2xl border border-[#ECF0F4] bg-white p-6">
          <div className="flex items-center gap-3 border-b border-[#ECF0F4] pb-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00BF63]/10 text-[#00BF63]">
              <Recycle className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#181C2E]">
                Materiais Aceites
              </h2>
              <p className="text-xs text-[#676767]">
                Categorias habilitadas para coleta e pontuação
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {materialOptions.map((item) => {
              const checked = draft.acceptedMaterials[item.key];
              return (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-[#ECF0F4] px-4 py-3 transition-colors hover:bg-[#F9FBFD]"
                >
                  <div>
                    <p className="text-sm font-bold text-[#181C2E]">
                      {item.label}
                    </p>
                    <p className="text-xs text-[#676767]">{item.detail}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setDraft((prev) => ({
                        ...prev,
                        acceptedMaterials: {
                          ...prev.acceptedMaterials,
                          [item.key]: !prev.acceptedMaterials[item.key],
                        },
                      }))
                    }
                    className="h-4 w-4 accent-[#0097B2]"
                  />
                </label>
              );
            })}
          </div>
        </section>
      </div>
    </form>
  );
};
