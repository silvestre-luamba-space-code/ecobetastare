import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { getApiErrorMessage, loginNetAdmin } from '../api';
import { ASSETS } from '../constants/assets';
import type { AdminIdentity } from '../types';

interface AuthPortalModalProps {
  onAuthenticated: (user: AdminIdentity, token: string, remember: boolean) => void;
}

export const AuthPortalModal: React.FC<AuthPortalModalProps> = ({
  onAuthenticated,
}) => {
  const [phone, setPhone] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await loginNetAdmin(phone, accessCode);
      onAuthenticated(result.user, result.token, remember);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#121223] flex items-center justify-center p-4">
      <div className="w-full max-w-[420px] rounded-3xl overflow-hidden shadow-2xl bg-white border border-[#ECF0F4]">
        <div className="bg-[#121223] text-white px-7 pt-8 pb-7">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <img
                src={ASSETS.emblem}
                alt="Eco beta NET"
                referrerPolicy="no-referrer"
                className="h-11 w-11 rounded-xl bg-white object-cover p-0.5"
              />
              <div>
                <p className="font-brand text-lg tracking-tight text-white">
                  Eco beta <span className="text-[#00C3D0]">NET</span>
                </p>
                <p className="text-[11px] uppercase tracking-[0.14em] text-white/70">
                  Portal Administrativo
                </p>
              </div>
            </div>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#0097B2]/20 text-[#00C3D0]">
              <ShieldCheck className="h-5 w-5" />
            </span>
          </div>

          <h1 className="text-2xl font-bold">Entrar no Backoffice</h1>
          <p className="text-sm text-white/75 mt-1">
            Acesso reservado a contas de Administrador ou Gestor ECO BETA.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white text-[#181C2E] px-7 py-7 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#E53935]/30 bg-[#FFF0EE] px-4 py-3 text-xs font-medium text-[#B42318]"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="net-phone" className="block text-xs font-semibold text-[#32343E] mb-1.5">
              Telefone
            </label>
            <input
              id="net-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+244 9XX XXX XXX"
              className="w-full h-12 px-4 rounded-xl bg-[#F0F5FA] text-sm font-mono-tabular text-[#181C2E] placeholder:text-[#A0A5BA] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
            />
          </div>

          <div>
            <label htmlFor="net-code" className="block text-xs font-semibold text-[#32343E] mb-1.5">
              Código de acesso (6 a 12 dígitos)
            </label>
            <div className="relative">
              <input
                id="net-code"
                type={showCode ? 'text' : 'password'}
                inputMode="numeric"
                required
                minLength={6}
                maxLength={12}
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value.replace(/\D/g, '').slice(0, 12))}
                placeholder="••••••"
                className="w-full h-12 pl-4 pr-11 rounded-xl bg-[#F0F5FA] text-sm font-mono-tabular tracking-widest text-[#181C2E] placeholder:text-[#A0A5BA] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
              />
              <button
                type="button"
                onClick={() => setShowCode((v) => !v)}
                aria-label={showCode ? 'Ocultar código' : 'Mostrar código'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A0A5BA] hover:text-[#181C2E] p-1"
              >
                {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#687086] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="w-4 h-4 rounded border-[#E3EBF2] accent-[#267773]"
            />
            <span>Manter sessão iniciada neste navegador</span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-xl bg-[#267773] hover:bg-[#1e605d] disabled:opacity-60 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>A autenticar...</span>
              </>
            ) : (
              <>
                <KeyRound className="w-4 h-4" />
                <span>Entrar no Eco beta NET</span>
              </>
            )}
          </button>

          <p className="text-[11px] text-center text-[#687086] pt-2 border-t border-[#ECF0F4]">
            Provisione contas administrativas com <code className="font-mono">npm run provision:manager</code> na API.
          </p>
        </form>
      </div>
    </div>
  );
};
