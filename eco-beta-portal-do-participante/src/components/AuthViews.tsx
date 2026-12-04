import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, MapPin, Recycle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { apiRequest } from '../lib/api';
import type { AuthScreen, EcoEvent, User } from '../types/portal';

interface AuthViewsProps {
  screen: AuthScreen;
  onNavigate: (screen: AuthScreen) => void;
  onAuthenticated: (user: User, token: string, nextScreen?: AuthScreen) => void;
  userName?: string;
  publicDataError?: string;
  onEnterPortal: () => void;
  events: EcoEvent[];
}

export function AuthViews({
  screen,
  onNavigate,
  onAuthenticated,
  userName,
  publicDataError,
  onEnterPortal,
  events,
}: AuthViewsProps) {
  const [phone, setPhone] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [nif, setNif] = useState('');
  const featuredEvent =
    events.find((event) => event.status === 'active') ??
    events.find((event) => event.status === 'upcoming');
  const [showCode, setShowCode] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const publicDataErrorBanner = publicDataError ? (
    <div
      role="alert"
      className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
    >
      {publicDataError}
    </div>
  ) : null;

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ user: User; token: string }>(
        '/api/participants/login',
        {
          method: 'POST',
          body: { phone, accessCode },
        }
      );
      onAuthenticated(res.user, res.token, 'welcome');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao iniciar sessão.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ user: User; token: string }>(
        '/api/participants/register',
        {
          method: 'POST',
          body: {
            name,
            phone,
            accessCode,
            email: email.trim() || undefined,
            nif: nif.trim() || undefined,
          },
        }
      );
      onAuthenticated(res.user, res.token, 'welcome');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar conta.');
    } finally {
      setLoading(false);
    }
  };

  if (screen === 'welcome') {
    return (
      <div className="min-h-screen bg-[#F4F7F9] flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md rounded-3xl bg-white p-8 sm:p-10 shadow-sm border border-slate-200 text-center">
          {publicDataErrorBanner}
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#0097B2]/10 text-[#0097B2]">
            <CheckCircle2 className="h-11 w-11 text-[#059C6A]" />
          </div>
          <h1 className="text-2xl font-bold text-[#181C2E] text-balance">
            Bem-vindo à ECO BETA{userName ? `, ${userName.split(' ')[0]}` : ''}!
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#646982]">
            A sua conta de participante está ativa. Registe resíduos recicláveis, gere
            códigos QR para validação em Luanda e troque pontos por levantamentos ou prémios.
          </p>
          <button
            type="button"
            onClick={onEnterPortal}
            className="mt-8 w-full min-h-[48px] rounded-xl bg-[#267773] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1e5f5b] active:scale-[0.98] transition-all cursor-pointer"
          >
            Entrar no meu painel
          </button>
        </div>
      </div>
    );
  }

  if (screen === 'landing') {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <header className="w-full border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
            <div className="flex items-center gap-3 shrink-0">
              <img
                src="/src/assets/images/ecobeta_logo_mark_1796133342750.jpg"
                alt="ECO BETA"
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-lg object-contain border border-slate-100"
              />
              <span className="font-display text-lg font-bold tracking-tight text-[#121223] whitespace-nowrap shrink-0">
                ECO BETA
              </span>
            </div>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#646982]">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="hover:text-[#181C2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reciclar & Pontos
              </button>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="hover:text-[#181C2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Carteira Digital
              </button>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="hover:text-[#181C2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Eventos
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="hover:text-[#181C2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ser Agente
              </button>
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="min-h-[44px] rounded-xl bg-[#00BF63] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#059C6A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Entrar
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-6xl px-6 py-10 lg:py-16">
          {publicDataErrorBanner}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-[#0097B2]">
                {featuredEvent
                  ? [featuredEvent.dates, featuredEvent.hours]
                      .filter(Boolean)
                      .join(' · ')
                  : 'Programa de reciclagem ECO BETA'}
              </p>
              <h1 className="mt-3 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[#121223] leading-[1.12] text-balance">
                Portal do Participante ECO BETA
              </h1>
              <p className="mt-5 text-base leading-relaxed text-[#646982] max-w-xl">
                A sua melhor experiência de reciclagem em Luanda começa aqui. Registe os
                seus resíduos, gere o código QR de validação, acumule pontos e troque por
                levantamentos ATM ou produtos na Praça Online.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="min-h-[48px] rounded-xl bg-[#00BF63] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#059C6A] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
                >
                  Entrar na minha conta
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-7 py-3.5 text-sm font-semibold text-[#181C2E] hover:bg-slate-50 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
                >
                  Cadastrar-me agora
                </button>
              </div>

              <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-3 gap-6">
                <div>
                  <p className="font-mono-tabular text-xl font-bold text-[#059C6A]">
                    24h
                  </p>
                  <p className="mt-1 text-xs text-[#646982]">
                    Validade do código QR por depósito
                  </p>
                </div>
                <div>
                  <p className="font-mono-tabular text-xl font-bold text-[#0097B2]">
                    {featuredEvent
                      ? `${featuredEvent.multiplier.toLocaleString('pt-AO', {
                          maximumFractionDigits: 1,
                        })}×`
                      : '—'}
                  </p>
                  <p className="mt-1 text-xs text-[#646982]">
                    {featuredEvent?.title ?? 'Bónus em eventos ECO BETA'}
                  </p>
                </div>
                <div>
                  <p className="font-mono-tabular text-xl font-bold text-[#181C2E]">
                    0,50 Kz
                  </p>
                  <p className="mt-1 text-xs text-[#646982]">
                    Conversão directa por ponto
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full min-h-[320px] lg:min-h-[460px] rounded-3xl overflow-hidden bg-[#121223] border border-slate-200">
                <img
                  src="/src/assets/images/ecobeta_hero_luanda_1796133343373.jpg"
                  alt="Estudantes em Luanda a reciclar garrafas plásticas e latas na estação ECO BETA"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                  <div className="flex items-center gap-2 text-xs font-medium text-white/85">
                    <MapPin className="h-4 w-4 text-[#00BF63]" />
                    <span>
                      {featuredEvent?.location || 'Programa de reciclagem ECO BETA'}
                    </span>
                  </div>
                  <p className="mt-1.5 font-display text-lg font-bold">
                    Transforme resíduos sólidos em oportunidades reais para a juventude
                  </p>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const isRegister = screen === 'register';

  return (
    <div className="min-h-screen bg-[#121223] flex flex-col lg:grid lg:grid-cols-12">
      <div className="lg:col-span-5 relative px-6 pt-8 pb-10 lg:p-12 flex flex-col justify-between text-white">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setError('');
              onNavigate(isRegister ? 'login' : 'landing');
            }}
            aria-label="Voltar"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#121223] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 text-sm font-medium text-white/80">
            <Recycle className="h-4 w-4 text-[#00BF63]" />
            <span>ECO BETA Luanda</span>
          </div>
        </div>

        <div className="mt-8 lg:my-auto">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            {isRegister ? 'Cadastrar-me' : 'Entrar'}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-white/80 max-w-md leading-relaxed">
            {isRegister
              ? 'Só falta você! Crie a sua conta ECO BETA e comece a transformar reciclagem em pontos.'
              : 'Por favor, entre na sua conta existente com o seu número de telefone e código de acesso.'}
          </p>
        </div>

        <div className="hidden lg:block pt-8 border-t border-white/10 text-xs text-white/60">
          ECO BETA Comércio e Serviços, Lda · Portal do Participante
        </div>
      </div>

      <div className="flex-1 lg:col-span-7 bg-white rounded-t-3xl lg:rounded-none lg:rounded-l-3xl px-6 py-8 sm:p-12 flex items-center justify-center">
        <div className="w-full max-w-md">
          {publicDataErrorBanner}
          {error && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {isRegister ? (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-xs font-semibold tracking-wide text-[#32343E] uppercase mb-1.5"
                >
                  Nome Completo
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Nguize Chiwololo"
                  className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm text-[#181C2E] placeholder:text-[#98A8B8] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-phone"
                  className="block text-xs font-semibold tracking-wide text-[#32343E] uppercase mb-1.5"
                >
                  Telefone
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+244 940 926 040"
                  className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm font-mono-tabular text-[#181C2E] placeholder:text-[#98A8B8] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-semibold tracking-wide text-[#32343E] uppercase mb-1.5"
                  >
                    E-mail (Opcional)
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nome@exemplo.ao"
                    className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm text-[#181C2E] placeholder:text-[#98A8B8] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-nif"
                    className="block text-xs font-semibold tracking-wide text-[#32343E] uppercase mb-1.5"
                  >
                    NIF / B.I. (Opcional)
                  </label>
                  <input
                    id="reg-nif"
                    type="text"
                    value={nif}
                    onChange={(e) => setNif(e.target.value)}
                    placeholder="007125243LA045"
                    className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm font-mono-tabular text-[#181C2E] placeholder:text-[#98A8B8] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-code"
                  className="block text-xs font-semibold tracking-wide text-[#32343E] uppercase mb-1.5"
                >
                  Código de Acesso (6 a 12 dígitos)
                </label>
                <div className="relative">
                  <input
                    id="reg-code"
                    type={showCode ? 'text' : 'password'}
                    inputMode="numeric"
                    required
                    pattern="\d{6,12}"
                    value={accessCode}
                    onChange={(e) => setAccessCode(e.target.value.replace(/\D/g, '').slice(0, 12))}
                    placeholder="••••••"
                    className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 pr-12 text-sm font-mono-tabular text-[#181C2E] placeholder:text-[#98A8B8] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCode((s) => !s)}
                    aria-label={showCode ? 'Ocultar código' : 'Mostrar código'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 flex items-center justify-center text-[#646982] hover:text-[#181C2E] cursor-pointer"
                  >
                    {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-[#646982]">
                  Guarde este código numérico: será utilizado sempre que entrar no portal.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 w-full min-h-[48px] rounded-xl bg-[#267773] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#1e5f5b] disabled:opacity-60 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Salvar e Criar Conta</span>
              </button>

              <p className="pt-2 text-center text-sm text-[#646982]">
                Já tem uma conta ECO?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    onNavigate('login');
                  }}
                  className="font-semibold text-[#0097B2] hover:underline cursor-pointer"
                >
                  Entrar
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label
                  htmlFor="login-phone"
                  className="block text-xs font-semibold tracking-wide text-[#32343E] uppercase mb-1.5"
                >
                  Telefone
                </label>
                <input
                  id="login-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+244 900 000 000"
                  className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm font-mono-tabular text-[#181C2E] placeholder:text-[#98A8B8] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="login-code"
                  className="block text-xs font-semibold tracking-wide text-[#32343E] uppercase mb-1.5"
                >
                  Código de Acesso
                </label>
                <div className="relative">
                  <input
                    id="login-code"
                    type={showCode ? 'text' : 'password'}
                    inputMode="numeric"
                    required
                    pattern="\d{6,12}"
                    value={accessCode}
                    onChange={(e) => setAccessCode(e.target.value.replace(/\D/g, '').slice(0, 12))}
                    placeholder="••••••"
                    className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 pr-12 text-sm font-mono-tabular text-[#181C2E] placeholder:text-[#98A8B8] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCode((s) => !s)}
                    aria-label={showCode ? 'Ocultar código' : 'Mostrar código'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 flex items-center justify-center text-[#646982] hover:text-[#181C2E] cursor-pointer"
                  >
                    {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2.5 text-sm text-[#646982] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={keepSignedIn}
                    onChange={(e) => setKeepSignedIn(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#0097B2] focus:ring-[#0097B2]"
                  />
                  <span>Manter sessão nesta janela</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] rounded-xl bg-[#267773] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#1e5f5b] disabled:opacity-60 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Entrar</span>
              </button>

              <p className="pt-2 text-center text-sm text-[#646982]">
                Não tem uma conta ECO?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    onNavigate('register');
                  }}
                  className="font-semibold text-[#0097B2] hover:underline cursor-pointer"
                >
                  Cadastrar-me
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
