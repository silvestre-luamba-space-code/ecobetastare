import { useState, type FormEvent } from 'react';
import { ArrowRight, LockKeyhole, Smartphone, X } from 'lucide-react';
import { api } from '../lib/api.ts';
import type { UserProfile } from '../types.ts';

interface AuthModalProps {
  onSuccess: (token: string, user: UserProfile) => void;
  onClose: () => void;
}

export function AuthModal({ onSuccess, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result =
        mode === 'register'
          ? await api.registerParticipant(name, phone, accessCode)
          : await api.loginParticipant(phone, accessCode);
      onSuccess(result.token, result.user);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Não foi possível autenticar a conta.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-heading"
    >
      <div className="w-full max-w-md rounded-3xl overflow-hidden bg-[#121223] shadow-2xl border border-slate-800 relative">
        <div
          className="absolute -left-20 -top-24 w-44 h-44 rounded-full border-[36px] border-[#1E1E2E] pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -right-14 -top-16 w-48 h-64 rounded-2xl border-2 border-[#1E1E2E] pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative px-7 pt-7 pb-6 text-white flex items-start justify-between">
          <div>
            <h2 id="auth-modal-heading" className="text-2xl font-display font-bold">
              {mode === 'login' ? 'Entrar' : 'Cadastrar-me'}
            </h2>
            <p className="mt-1.5 text-sm text-white/80">
              {mode === 'login'
                ? 'Entre com os dados da sua conta ECO BETA.'
                : 'Crie a sua conta ECO BETA para encomendar e usar pontos.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Fechar janela de entrada"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative bg-white rounded-t-3xl px-7 py-7">
          {error && (
            <div role="alert" className="mb-4 px-4 py-3 rounded-xl bg-[#FFF0EE] text-[#B63D36] text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium uppercase tracking-wide text-[#32343E] mb-1.5">
                  Nome completo
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  className="w-full px-4 py-3.5 rounded-xl bg-[#F0F5FA] text-sm text-[#181C2E] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-phone" className="block text-xs font-medium uppercase tracking-wide text-[#32343E] mb-1.5">
                Telefone
              </label>
              <div className="relative">
                <Smartphone className="w-4 h-4 text-[#A0A5BA] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  autoComplete="tel"
                  placeholder="+244 9XX XXX XXX"
                  className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-[#F0F5FA] text-sm font-mono text-[#181C2E] placeholder:text-[#A0A5BA] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-code" className="block text-xs font-medium uppercase tracking-wide text-[#32343E] mb-1.5">
                Código de acesso (6 a 12 dígitos)
              </label>
              <div className="relative">
                <LockKeyhole className="w-4 h-4 text-[#A0A5BA] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-code"
                  type="password"
                  inputMode="numeric"
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  minLength={6}
                  maxLength={12}
                  pattern="[0-9]{6,12}"
                  required
                  value={accessCode}
                  onChange={(event) => setAccessCode(event.target.value.replace(/\D/g, ''))}
                  className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-[#F0F5FA] text-base font-mono tracking-[0.3em] text-[#181C2E] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-5 rounded-xl bg-[#267773] hover:bg-[#1e605d] disabled:opacity-60 text-white font-display font-bold text-sm uppercase tracking-wide transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              {loading
                ? 'A processar...'
                : mode === 'login'
                  ? 'Entrar na minha conta'
                  : 'Criar conta'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-5 text-center text-sm text-[#646982]">
            {mode === 'login' ? 'Não tem uma conta ECO? ' : 'Já tem conta ECO BETA? '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError(null);
              }}
              className="font-display font-bold text-[#0097B2] uppercase text-xs tracking-wide hover:underline cursor-pointer"
            >
              {mode === 'login' ? 'Cadastrar-me' : 'Entrar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
