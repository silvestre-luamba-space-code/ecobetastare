import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api';
import type { AgentProfile, AuthView } from '../types';

interface AuthFlowProps {
  onAuthenticated: (token: string, agent: AgentProfile) => void;
}

export const AuthFlow: React.FC<AuthFlowProps> = ({ onAuthenticated }) => {
  const [view, setView] = useState<AuthView>('landing');

  // Login state
  const [loginPhone, setLoginPhone] = useState('');
  const [loginCode, setLoginCode] = useState('');

  // Register state
  const [regNif, setRegNif] = useState('');
  const [showNif, setShowNif] = useState(false);
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regZone, setRegZone] = useState('Stare Beach · Ilha de Luanda');

  // Post-register welcome state
  const [pendingSession, setPendingSession] = useState<{
    token: string;
    agent: AgentProfile;
    generatedCode: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [logoImgFailed, setLogoImgFailed] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(loginPhone, loginCode);
      onAuthenticated(res.token, res.agent);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao iniciar sessão.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.register({
        name: regName,
        nif: regNif,
        phone: regPhone,
        zone: regZone,
      });
      setPendingSession({
        token: res.token,
        agent: res.agent,
        generatedCode: res.generatedAccessCode,
      });
      setView('welcome');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao concluir cadastro.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!pendingSession) return;
    try {
      await navigator.clipboard.writeText(pendingSession.generatedCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] lg:grid lg:grid-cols-12">
      {/* Left Desktop Showcase Panel */}
      <aside className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative bg-[#121223] text-white flex-col justify-between p-10 xl:p-14 overflow-hidden">
        <div className="relative z-10 flex items-center gap-3">
          {!logoImgFailed ? (
            <img
              src="/src/assets/images/ecobeta_brand_emblem_1796129430869.jpg"
              alt="Emblema ECO BETA"
              referrerPolicy="no-referrer"
              onError={() => setLogoImgFailed(true)}
              className="w-11 h-11 rounded-xl object-cover bg-white p-0.5"
            />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-[#0097B2] flex items-center justify-center font-display font-bold text-lg">
              EB
            </div>
          )}
          <div>
            <p className="font-display font-bold text-base tracking-tight text-white">
              ECO BETA
            </p>
            <p className="text-xs text-slate-300">
              Stare Beach · Stare School Luanda 2026
            </p>
          </div>
        </div>

        <div className="relative z-10 my-8 max-w-xl">
          <p className="text-xs font-medium text-[#00BF63] mb-3">
            14 a 18 de Dezembro de 2026 · Luanda, Angola
          </p>
          <h1 className="font-display text-4xl xl:text-5xl font-bold tracking-tight text-white leading-[1.12] [text-wrap:balance]">
            Portal do Agente de Coleta e Validação
          </h1>
          <p className="mt-4 text-base text-slate-300 leading-relaxed max-w-lg">
            Valide entregas de resíduos nas praias e escolas de Luanda, atribua
            pontos instantâneos via QR Code e acompanhe a venda de sacolas e
            passes Stare School Agent.
          </p>

          <div className="mt-8 rounded-2xl overflow-hidden border border-white/10 bg-[#181C2E]">
            {!heroImgFailed ? (
              <img
                src="/src/assets/images/stare_beach_hero_1796129432559.jpg"
                alt="Estação costeira de reciclagem ECO BETA na orla de Luanda"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-56 xl:h-64 object-cover"
              />
            ) : (
              <div className="w-full h-56 flex items-center justify-center bg-gradient-to-br from-[#0097B2]/30 to-[#00BF63]/20 text-slate-200 text-sm">
                Estação Costeira ECO BETA · Marginal de Luanda
              </div>
            )}
            <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300 border-t border-white/10">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#0097B2]" />
                Praias de Luanda &amp; Mutu Ya Kevela
              </span>
              <span className="tabular-nums text-slate-400">
                Horário operacional · 12:30 – 16:00
              </span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 border-t border-white/10 pt-5">
          <span>ECO BETA COMÉRCIO E SERVIÇOS, LDA</span>
          <span>Transformando resíduos em oportunidades</span>
        </div>
      </aside>

      {/* Right Interactive Auth Surface */}
      <main className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-4 sm:p-8 lg:p-10 min-h-screen">
        <div className="w-full max-w-md">
          {/* Mobile Brand Header */}
          <div className="lg:hidden flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              {!logoImgFailed ? (
                <img
                  src="/src/assets/images/ecobeta_brand_emblem_1796129430869.jpg"
                  alt="Emblema ECO BETA"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoImgFailed(true)}
                  className="w-10 h-10 rounded-xl object-cover bg-white border border-slate-200 p-0.5"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-[#0097B2] text-white flex items-center justify-center font-display font-bold">
                  EB
                </div>
              )}
              <div>
                <p className="font-display font-bold text-base text-[#181C2E]">
                  Portal do Agente
                </p>
                <p className="text-xs text-[#646982]">
                  Stare Beach · ECO BETA
                </p>
              </div>
            </div>
          </div>

          {view === 'landing' && (
            <div className="bg-white rounded-3xl border border-[#E5EAF1] overflow-hidden shadow-sm">
              <div className="bg-[#121223] px-6 pt-8 pb-7 text-white relative">
                <p className="text-xs font-medium text-[#00BF63] mb-2">
                  Stare Beach &amp; Stare School 2026
                </p>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Portal do Agente
                </h2>
                <p className="mt-1.5 text-sm text-slate-300">
                  Valide depósitos com QR Code, registe vendas de sacolas e ganhe
                  renda extra em Luanda.
                </p>
              </div>

              <div className="p-6 space-y-4">
                <div className="flex items-center justify-center py-3">
                  {!logoImgFailed ? (
                    <img
                      src="/src/assets/images/ecobeta_brand_emblem_1796129430869.jpg"
                      alt="Logomarca ECO BETA"
                      referrerPolicy="no-referrer"
                      onError={() => setLogoImgFailed(true)}
                      className="w-28 h-28 rounded-2xl object-contain"
                    />
                  ) : (
                    <div className="w-28 h-28 rounded-2xl bg-[#0097B2]/10 flex items-center justify-center font-display font-bold text-3xl text-[#0097B2]">
                      ECO β
                    </div>
                  )}
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#FF3326]/10 border border-[#FF3326]/20 px-4 py-3 text-xs font-medium text-[#B42318]"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setView('login');
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-[#00BF63] hover:bg-[#00A857] text-white font-display font-bold text-sm tracking-wide transition-colors cursor-pointer"
                >
                  Entrar no Portal
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setView('register');
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] hover:bg-[#E4EDF6] text-[#181C2E] font-display font-bold text-sm transition-colors cursor-pointer"
                >
                  Candidatar-me a Agente
                </button>

              </div>
            </div>
          )}

          {view === 'login' && (
            <div className="bg-white rounded-3xl border border-[#E5EAF1] overflow-hidden shadow-sm">
              <div className="bg-[#121223] px-6 pt-6 pb-7 text-white">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setView('landing');
                  }}
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white text-[#181C2E] hover:bg-slate-100 transition-colors cursor-pointer mb-4"
                  aria-label="Voltar"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="font-display text-2xl font-bold">
                  Entrar como Agente
                </h2>
                <p className="mt-1 text-sm text-slate-300">
                  Por favor, entre na sua conta existente ECO BETA.
                </p>
              </div>

              <form onSubmit={handleLoginSubmit} className="p-6 space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#FF3326]/10 border border-[#FF3326]/20 px-4 py-3 text-xs font-medium text-[#B42318]"
                  >
                    {error}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-phone"
                    className="block text-xs font-semibold text-[#32343E] mb-1.5"
                  >
                    Telefone
                  </label>
                  <input
                    id="login-phone"
                    type="tel"
                    required
                    value={loginPhone}
                    onChange={(e) => setLoginPhone(e.target.value)}
                    placeholder="+244 9XX XXX XXX"
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#F0F5FA] text-sm text-[#181C2E] placeholder:text-[#A0A5BA] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-code"
                    className="block text-xs font-semibold text-[#32343E] mb-1.5"
                  >
                    Código de acesso
                  </label>
                  <input
                    id="login-code"
                    type="password"
                    inputMode="numeric"
                    required
                    value={loginCode}
                    onChange={(e) => setLoginCode(e.target.value)}
                    placeholder="Código recebido no registo"
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#F0F5FA] text-sm font-mono tabular-nums text-[#181C2E] placeholder:text-[#A0A5BA] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] rounded-xl bg-[#267773] hover:bg-[#1F635F] text-white font-display font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Verificando...
                    </>
                  ) : (
                    'Entrar'
                  )}
                </button>

                <div className="pt-2 text-center text-sm text-[#646982]">
                  Não tem uma conta ECO BETA?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setView('register');
                    }}
                    className="font-bold text-[#0097B2] hover:underline cursor-pointer"
                  >
                    Cadastrar-me
                  </button>
                </div>

              </form>
            </div>
          )}

          {view === 'register' && (
            <div className="bg-white rounded-3xl border border-[#E5EAF1] overflow-hidden shadow-sm">
              <div className="bg-[#121223] px-6 pt-6 pb-7 text-white">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setView('landing');
                  }}
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white text-[#181C2E] hover:bg-slate-100 transition-colors cursor-pointer mb-4"
                  aria-label="Voltar"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="font-display text-2xl font-bold">
                  Cadastrar-me como Agente
                </h2>
                <p className="mt-1 text-sm text-slate-300">
                  Só falta você! Cadastre-se e comece a validar na Stare Beach.
                </p>
              </div>

              <form onSubmit={handleRegisterSubmit} className="p-6 space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#FF3326]/10 border border-[#FF3326]/20 px-4 py-3 text-xs font-medium text-[#B42318]"
                  >
                    {error}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="reg-nif"
                    className="block text-xs font-semibold text-[#32343E] mb-1.5"
                  >
                    NIF ou Bilhete de Identidade
                  </label>
                  <div className="relative">
                    <input
                      id="reg-nif"
                      type={showNif ? 'text' : 'password'}
                      required
                      value={regNif}
                      onChange={(e) => setRegNif(e.target.value)}
                      placeholder="004819204LA041"
                      className="w-full min-h-[48px] pl-4 pr-12 rounded-xl bg-[#F0F5FA] text-sm font-mono text-[#181C2E] placeholder:text-[#A0A5BA] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNif((prev) => !prev)}
                      aria-label={showNif ? 'Ocultar NIF' : 'Mostrar NIF'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#646982] hover:text-[#181C2E] cursor-pointer"
                    >
                      {showNif ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-name"
                    className="block text-xs font-semibold text-[#32343E] mb-1.5"
                  >
                    Nome completo
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Ex: Sandra Miguel Domingos"
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#F0F5FA] text-sm text-[#181C2E] placeholder:text-[#A0A5BA] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-phone"
                    className="block text-xs font-semibold text-[#32343E] mb-1.5"
                  >
                    Telefone
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+244 9XX XXX XXX"
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#F0F5FA] text-sm text-[#181C2E] placeholder:text-[#A0A5BA] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-zone"
                    className="block text-xs font-semibold text-[#32343E] mb-1.5"
                  >
                    Ponto de Atuação
                  </label>
                  <select
                    id="reg-zone"
                    value={regZone}
                    onChange={(e) => setRegZone(e.target.value)}
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#F0F5FA] text-sm text-[#181C2E] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                  >
                    <option value="Stare Beach · Ilha de Luanda">
                      Stare Beach · Ilha de Luanda
                    </option>
                    <option value="Instituto Mutu Ya Kevela · Maianga">
                      Instituto Mutu Ya Kevela · Maianga
                    </option>
                    <option value="Marginal de Luanda · Setor B">
                      Marginal de Luanda · Setor B
                    </option>
                    <option value="Praia da Samba · Luanda">
                      Praia da Samba · Luanda
                    </option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] rounded-xl bg-[#267773] hover:bg-[#1F635F] text-white font-display font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Gerando acesso...
                    </>
                  ) : (
                    'Salvar e Gerar Código'
                  )}
                </button>

                <div className="pt-2 text-center text-sm text-[#646982]">
                  Já possui conta?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setView('login');
                    }}
                    className="font-bold text-[#0097B2] hover:underline cursor-pointer"
                  >
                    Entrar
                  </button>
                </div>
              </form>
            </div>
          )}

          {view === 'welcome' && pendingSession && (
            <div className="bg-white rounded-3xl border border-[#E5EAF1] p-8 text-center shadow-sm space-y-6">
              <div className="w-20 h-20 rounded-full bg-[#00C3D0]/15 mx-auto flex items-center justify-center">
                <div className="w-14 h-14 rounded-full bg-[#00C3D0] text-white flex items-center justify-center">
                  <ShieldCheck className="w-8 h-8" />
                </div>
              </div>

              <div>
                <h2 className="font-display text-2xl font-bold text-[#181C2E]">
                  Bem-vindo à ECO BETA!
                </h2>
                <p className="mt-2 text-sm text-[#646982]">
                  Cadastro confirmado para{' '}
                  <span className="font-semibold text-[#181C2E]">
                    {pendingSession.agent.name}
                  </span>
                  . Guarde o seu código de acesso pessoal abaixo:
                </p>
              </div>

              <div className="rounded-2xl bg-[#F6F8FB] border border-[#E5EAF1] p-4 flex items-center justify-between gap-3">
                <div className="text-left">
                  <span className="block text-xs text-[#646982]">
                    Seu código de acesso
                  </span>
                  <span className="font-mono text-2xl font-bold tracking-widest text-[#FF3326] tabular-nums">
                    {pendingSession.generatedCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="min-h-[44px] px-4 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#0097B2] text-xs font-semibold text-[#181C2E] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-4 h-4 text-[#00BF63]" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-[#0097B2]" />
                      Copiar
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  onAuthenticated(pendingSession.token, pendingSession.agent)
                }
                className="w-full min-h-[48px] rounded-xl bg-[#267773] hover:bg-[#1F635F] text-white font-display font-bold text-sm transition-colors cursor-pointer"
              >
                Ok, Abrir Painel
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
