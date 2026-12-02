import { useEffect, useState, type FormEvent } from 'react';
import { LockKeyhole } from 'lucide-react';
import { getApiErrorMessage, getMarketplaceAdminStatus, loginMarketplaceAdmin } from '../api';

interface MarketplaceAdminGateProps {
  onAuthenticated: (token: string, name: string) => void;
}

export function MarketplaceAdminGate({ onAuthenticated }: MarketplaceAdminGateProps) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getMarketplaceAdminStatus()
      .then((result) => setConfigured(result.configured))
      .catch((requestError: unknown) => {
        setError(getApiErrorMessage(requestError));
      });
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const session = await loginMarketplaceAdmin(passcode);
      setPasscode('');
      onAuthenticated(session.token, session.name);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto max-w-lg rounded-2xl border border-[#ECF0F4] bg-white p-8 shadow-sm">
      <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#181C2E] text-white">
        <LockKeyhole className="h-5 w-5" />
      </div>
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0097B2]">
        ECO BETA Net · Praça Online
      </p>
      <h1 className="mt-1 text-2xl font-bold text-[#181C2E]">
        {configured === false
          ? 'Gestão do marketplace indisponível'
          : configured === null
            ? 'Não foi possível verificar o acesso'
            : 'Acesso administrativo'}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-[#676767]">
        {configured === false
          ? 'Configure MARKETPLACE_ADMIN_PASSCODE no ambiente seguro da API e reinicie o serviço.'
          : configured === null
            ? 'Verifique se a API está disponível e tente novamente.'
            : 'Introduza o código administrativo para gerir produtos, pagamentos e dados de levantamento.'}
      </p>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-[#FFF0EE] px-4 py-3 text-sm text-[#B63D36]">
          {error}
        </p>
      )}

      {configured && (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block text-xs font-semibold uppercase tracking-wide text-[#32343E]">
            Código administrativo
            <input
              type="password"
              autoComplete="current-password"
              required
              minLength={16}
              value={passcode}
              onChange={(event) => setPasscode(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-sm normal-case tracking-normal text-[#181C2E]"
            />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#181C2E] px-5 py-3.5 text-sm font-bold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
          >
            {loading ? 'A validar...' : 'Entrar na gestão do marketplace'}
          </button>
        </form>
      )}
    </section>
  );
}
