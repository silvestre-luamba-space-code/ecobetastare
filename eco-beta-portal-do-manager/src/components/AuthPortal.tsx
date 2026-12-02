import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Recycle,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../lib/api';
import type { PortalUser } from '../types/portal';

type AuthStep = 'splash' | 'login' | 'success';

interface AuthPortalProps {
  onAuthenticated: (user: PortalUser, token: string, remember: boolean) => void;
}

export const AuthPortal: React.FC<AuthPortalProps> = ({ onAuthenticated }) => {
  const [step, setStep] = useState<AuthStep>('splash');
  const [logoError, setLogoError] = useState(false);

  // Login form state
  const [loginPhone, setLoginPhone] = useState('');
  const [loginCode, setLoginCode] = useState('');
  const [showLoginCode, setShowLoginCode] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Pending auth session (before clicking OK on success screen)
  const [pendingSession, setPendingSession] = useState<{
    user: PortalUser;
    token: string;
    remember: boolean;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(loginPhone, loginCode);
      setPendingSession({ user: res.user, token: res.token, remember: rememberMe });
      setStep('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na autenticação.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#10271E] flex flex-col lg:flex-row items-stretch">
      {/* Left Brand Context Panel (Desktop) */}
      <div className="hidden lg:flex lg:w-[48%] xl:w-[52%] flex-col justify-between p-12 text-white relative overflow-hidden bg-[#0C2119]">
        <div
          aria-hidden="true"
          className="absolute -left-24 -top-24 w-96 h-96 rounded-full border-[48px] border-white/[0.04]"
        />
        <div
          aria-hidden="true"
          className="absolute right-[-80px] bottom-[-60px] w-72 h-72 rounded-2xl border-[2px] border-[#059C6A]/30 rotate-12"
        />

        <div className="relative z-10 flex items-center gap-3">
          {!logoError ? (
            <img
              src="/src/assets/images/eco_beta_logo_1796132571246.jpg"
              alt="Emblema ECO BETA"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="w-11 h-11 rounded-xl object-cover bg-white p-0.5"
            />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-[#059C6A] flex items-center justify-center">
              <Recycle className="w-6 h-6 text-white" />
            </div>
          )}
          <div>
            <p className="font-semibold text-base tracking-tight text-white">ECO BETA</p>
            <p className="text-xs text-[#8FA89C]">Gestão Inteligente · Luanda, Angola</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <div className="overflow-hidden rounded-2xl border border-white/10 aspect-video bg-[#19372B]">
            <img
              src="/src/assets/images/stare_beach_luanda_hero_1796132574001.jpg"
              alt="Equipa Stare Beach Luanda na Ilha de Luanda"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-mono text-[#9CCB64] tracking-wide">
              GESTÃO OPERACIONAL · ANGOLA
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
              Portal do Manager para operação de ecopontos e logística reversa.
            </h1>
            <p className="text-sm leading-relaxed text-[#C2D0C9]">
              Monitorize os dados da rede ECO BETA, valide depósitos de agentes e acompanhe as operações através de informação sincronizada com a API.
            </p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-4 text-xs text-[#8FA89C] border-t border-white/10 pt-5">
          <span>ECO BETA Comércio e Serviços, LDA</span>
          <span aria-hidden="true">·</span>
          <span>MINAMB</span>
          <span aria-hidden="true">·</span>
          <span>{new Date().getFullYear()}</span>
        </div>
      </div>

      {/* Right Interactive Auth Mobile-Frame Panel */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 bg-[#F3F6F4]">
        <div className="w-full max-w-[400px] min-h-[680px] bg-[#121223] rounded-[24px] overflow-hidden shadow-xl border border-[#DDE5E1] flex flex-col relative">
          {/* STEP 1: SPLASH / LANDING */}
          {step === 'splash' && (
            <div className="flex-1 bg-white flex flex-col justify-between p-7">
              <div className="flex items-start justify-between pt-2">
                <div>
                  <h2 className="text-[28px] font-bold leading-tight text-[#0097B2] tracking-tight">
                    Portal do
                    <br />
                    Manager
                  </h2>
                  <p className="mt-2 text-xs text-[#64706B]">
                    Gestão operacional ECO BETA
                  </p>
                </div>
                <div className="w-16 h-9 rounded-tr-2xl rounded-bl-2xl bg-[#DDF2E7] flex items-center justify-center text-[#16613F]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
              </div>

              <div className="my-auto flex flex-col items-center py-6">
                <div className="w-48 h-48 rounded-3xl bg-[#F7F9F8] border border-[#DDE5E1] flex items-center justify-center p-4">
                  {!logoError ? (
                    <img
                      src="/src/assets/images/eco_beta_logo_1796132571246.jpg"
                      alt="Logomarca ECO BETA"
                      referrerPolicy="no-referrer"
                      onError={() => setLogoError(true)}
                      className="w-full h-full object-contain rounded-2xl"
                    />
                  ) : (
                    <Recycle className="w-20 h-20 text-[#059C6A]" />
                  )}
                </div>
                <p className="mt-5 text-center text-sm text-[#64706B] max-w-[260px]">
                  Gestão operacional de resíduos sólidos, agentes de validação e relatórios municipais.
                </p>
              </div>

              <div className="space-y-3 pb-2">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep('login');
                  }}
                  className="w-full h-12 rounded-xl bg-[#009E52] hover:bg-[#008645] text-white font-semibold text-sm uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
                >
                  Login
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: LOGIN ("Entrar MANAGER") */}
          {step === 'login' && (
            <div className="flex-1 flex flex-col bg-[#121223] relative">
              {/* Geometric Header Rings */}
              <div
                aria-hidden="true"
                className="absolute -left-16 -top-16 w-40 h-40 rounded-full border-[24px] border-[#1E1E2E] pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute right-[-48px] -top-8 w-36 h-64 rounded-2xl border-2 border-[#1E1E2E] pointer-events-none"
              />

              <div className="relative z-10 px-6 pt-6 pb-7">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep('splash');
                  }}
                  aria-label="Voltar"
                  className="w-10 h-10 rounded-full bg-white text-[#121223] flex items-center justify-center hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <div className="mt-5 text-center">
                  <h2 className="text-[26px] font-bold text-white tracking-tight">
                    Entrar MANAGER
                  </h2>
                  <p className="mt-1 text-sm text-white/80">
                    Por favor, entre na sua conta existente.
                  </p>
                </div>
              </div>

              <div className="flex-1 bg-white rounded-t-[24px] px-6 pt-7 pb-6 flex flex-col justify-between">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="login-phone"
                      className="block text-xs font-medium uppercase tracking-wide text-[#32343E] mb-1.5"
                    >
                      Telefone
                    </label>
                    <input
                      id="login-phone"
                      type="tel"
                      required
                      value={loginPhone}
                      onChange={(e) => setLoginPhone(e.target.value)}
                      placeholder="+244 900 000 000"
                      className="w-full h-12 px-4 rounded-[10px] bg-[#F0F5FA] text-sm text-[#17211D] placeholder:text-[#A0A5BA] focus:outline-none focus:ring-2 focus:ring-[#267773] font-mono tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-code"
                      className="block text-xs font-medium uppercase tracking-wide text-[#32343E] mb-1.5"
                    >
                      Código de acesso
                    </label>
                    <div className="relative">
                      <input
                        id="login-code"
                        type={showLoginCode ? 'text' : 'password'}
                        required
                        value={loginCode}
                        onChange={(e) => setLoginCode(e.target.value)}
                        placeholder="••••••"
                        className="w-full h-12 pl-4 pr-11 rounded-[10px] bg-[#F0F5FA] text-sm text-[#17211D] placeholder:text-[#A0A5BA] focus:outline-none focus:ring-2 focus:ring-[#267773] font-mono tracking-widest"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginCode((v) => !v)}
                        aria-label="Mostrar ou ocultar código"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7E8A97] hover:text-[#17211D] p-1 cursor-pointer"
                      >
                        {showLoginCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[#64706B]">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded border-[#CBD7D1] accent-[#267773]"
                      />
                      <span>Não me desconectar</span>
                    </label>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="p-3 rounded-lg bg-[#FBE5E2] text-[#9E2B20] text-xs font-medium"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-xl bg-[#267773] hover:bg-[#1E615D] text-white font-semibold text-sm uppercase tracking-wide transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    Entrar
                  </button>
                </form>

                <div className="pt-5 border-t border-[#E6ECE9] text-center text-xs text-[#646982]">
                  Acesso exclusivo a contas Manager ou Administrador pré-cadastradas.
                  Se precisar de acesso, contacte o administrador ECO BETA.
                  </div>
              </div>
            </div>
          )}

          {/* Successful login */}
          {step === 'success' && (
            <div className="flex-1 bg-white flex flex-col items-center justify-center p-8 text-center">
              <div className="relative w-32 h-32 flex items-center justify-center mb-6">
                <span className="absolute top-2 right-3 w-3 h-3 rounded-sm bg-[#34C759]" />
                <span className="absolute top-6 left-2 w-2.5 h-2.5 rounded-full bg-[#00C8B3]" />
                <span className="absolute bottom-4 right-1 w-3 h-3 rounded-sm bg-[#FFCC00] rotate-12" />
                <span className="absolute bottom-6 left-4 w-2 h-2 rounded-full bg-[#FB6D3A]/60" />

                <div className="w-24 h-24 rounded-full bg-[#00A8B5] flex items-center justify-center shadow-md">
                  <Check className="w-12 h-12 text-white stroke-[3]" />
                </div>
              </div>

              <h2 className="text-xl font-semibold text-[#17211D]">
                Bem vindo a ECO BETA!
              </h2>
              <p className="mt-2 text-sm text-[#64706B]">
                {pendingSession?.user.name} · {pendingSession?.user.roleLabel}
              </p>

              <button
                type="button"
                onClick={() => {
                  if (pendingSession) {
                    onAuthenticated(
                      pendingSession.user,
                      pendingSession.token,
                      pendingSession.remember
                    );
                  }
                }}
                className="mt-8 w-full h-11 rounded-[10px] bg-[#267773] hover:bg-[#1E615D] text-white font-semibold text-sm uppercase tracking-wider transition-colors cursor-pointer"
              >
                OK
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
