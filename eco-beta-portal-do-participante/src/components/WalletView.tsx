import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { apiRequest, formatDatePt, formatKz, formatPoints } from '../lib/api';
import type { PointsTransaction, User } from '../types/portal';

interface WalletViewProps {
  user: User;
  token: string;
  transactions: PointsTransaction[];
  onRefreshData: () => Promise<void>;
  onUserUpdated: (user: User) => void;
}

export function WalletView({
  user,
  token,
  transactions,
  onRefreshData,
  onUserUpdated,
}: WalletViewProps) {
  const [walletTab, setWalletTab] = useState<'history' | 'withdraw'>('history');
  const [withdrawPoints, setWithdrawPoints] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedTx, setSelectedTx] = useState<PointsTransaction | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const handleWithdraw = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        transaction: PointsTransaction;
        user: User;
      }>('/api/participants/me/withdrawals', {
        method: 'POST',
        token,
        body: { points: Number(withdrawPoints) },
      });
      onUserUpdated(res.user);
      setSelectedTx(res.transaction);
      setWalletTab('history');
      await onRefreshData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível solicitar o saque.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleDownloadReceipt = (tx: PointsTransaction) => {
    const content = [
      'ECO BETA COMÉRCIO E SERVIÇOS, LDA',
      'COMPROVATIVO DE TRANSAÇÃO — PORTAL DO PARTICIPANTE',
      '--------------------------------------------------',
      `Participante: ${user.name}`,
      `Telefone: ${user.phone}`,
      `Referência: ${tx.referenceCode}`,
      `Operação: ${tx.title}`,
      `Pontos: ${formatPoints(tx.points)} PTS`,
      `Equivalente: ${formatKz(tx.kwanzaValue)}`,
      tx.atmCode ? `Código de Levantamento / Voucher: ${tx.atmCode}` : '',
      tx.atmPin ? `PIN ATM: ${tx.atmPin}` : '',
      `Estado: ${tx.status === 'active' ? 'ACTIVO' : tx.status === 'used' ? 'UTILIZADO' : 'EXPIRADO'}`,
      `Data: ${formatDatePt(tx.createdAt)}`,
      '--------------------------------------------------',
      'Policy_Eco_Pay · Call Center: +244 946 380 778',
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `comprovativo-${tx.referenceCode.replace(/[^a-zA-Z0-9]/g, '')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const filteredTx =
    walletTab === 'withdraw'
      ? transactions.filter((t) => t.type === 'withdrawal')
      : transactions;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-slate-200 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-sm text-[#646982]">Carteira Digital · Policy Eco Pay</p>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="font-mono-tabular text-3xl font-bold text-[#059C6A]">
                {formatPoints(user.pointsBalance)} PTS
              </span>
              <span className="font-mono-tabular text-sm font-medium text-[#646982]">
                ({formatKz(user.pointsBalance * 0.5)})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F0F5FA] rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setWalletTab('history')}
              className={`min-h-[40px] px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                walletTab === 'history'
                  ? 'bg-white text-[#181C2E] shadow-sm'
                  : 'text-[#646982] hover:text-[#181C2E]'
              }`}
            >
              Meu Histórico
            </button>
            <button
              type="button"
              onClick={() => setWalletTab('withdraw')}
              className={`min-h-[40px] px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                walletTab === 'withdraw'
                  ? 'bg-white text-[#0097B2] shadow-sm'
                  : 'text-[#646982] hover:text-[#181C2E]'
              }`}
            >
              Saque ATM
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-display text-lg font-bold text-[#181C2E]">
                Levantamento Sem Cartão
              </h2>
              <p className="text-xs text-[#646982] mt-0.5">
                Converta pontos em código ATM (mínimo 500 pts = 250,00 Kzs).
              </p>
            </div>
            <Wallet className="h-5 w-5 text-[#0097B2]" />
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleWithdraw} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="withdraw-points"
                className="block text-xs font-semibold uppercase tracking-wide text-[#32343E] mb-2"
              >
                Pontos a Converter
              </label>
              <input
                id="withdraw-points"
                type="number"
                min={500}
                step={100}
                value={withdrawPoints}
                onChange={(e) => setWithdrawPoints(e.target.value)}
                className="w-full min-h-[48px] rounded-xl bg-[#F0F5FA] px-4 py-3 text-sm font-mono-tabular text-[#181C2E] border border-transparent focus:border-[#0097B2] focus:bg-white focus:outline-none"
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                {[500, 1000, 2500, 5000, 10000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setWithdrawPoints(String(amt))}
                    className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-mono-tabular font-medium transition-colors cursor-pointer ${
                      Number(withdrawPoints) === amt
                        ? 'bg-[#0097B2] text-white'
                        : 'bg-[#F0F5FA] text-[#32343E] hover:bg-slate-200'
                    }`}
                  >
                    {amt.toLocaleString('pt-PT')} pts
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-[#F4F7F9] px-4 py-3 flex items-center justify-between text-sm">
              <span className="text-[#646982]">Valor do Levantamento:</span>
              <span className="font-mono-tabular font-bold text-[#181C2E]">
                {formatKz((Number(withdrawPoints) || 0) * 0.5)}
              </span>
            </div>

            <button
              type="submit"
              disabled={loading || user.pointsBalance < 500}
              className="w-full min-h-[48px] rounded-xl bg-[#00BF63] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#059C6A] disabled:opacity-50 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Gerar Código ATM</span>
            </button>
          </form>

          <p className="mt-4 text-xs text-[#646982] leading-relaxed">
            Suporte Policy_Eco_Pay: Call Center +244 946 380 778 · USSD *656*77900*12#
          </p>
        </section>

        <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-display text-lg font-bold text-[#181C2E]">
                {walletTab === 'withdraw'
                  ? 'Levantamentos Gerados'
                  : 'Detalhes de Pontos & Movimentos'}
              </h2>
              <p className="text-xs text-[#646982] mt-0.5">
                Clique em qualquer movimento para visualizar detalhes ou baixar o
                comprovativo.
              </p>
            </div>
          </div>

          {filteredTx.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[#646982]">
                Sem transações registadas nesta secção ainda.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredTx.map((tx) => {
                const isCredit = tx.type === 'credit';
                return (
                  <div key={tx._id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${
                          isCredit
                            ? 'bg-[#059C6A]/10 text-[#059C6A]'
                            : 'bg-[#0097B2]/10 text-[#0097B2]'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="h-5 w-5" />
                        ) : (
                          <ArrowUpRight className="h-5 w-5" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#181C2E] truncate">
                          {tx.title}{' '}
                          <span className={isCredit ? 'text-[#059C6A]' : 'text-[#0097B2]'}>
                            {isCredit ? '+' : '−'}
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-[#646982] font-mono-tabular flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-[#0097B2]">
                            {formatPoints(tx.points)} PTS
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatKz(tx.kwanzaValue)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDatePt(tx.createdAt)}</span>
                          {tx.weightKg > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{tx.weightKg} KG</span>
                            </>
                          )}
                        </p>
                        <p className="mt-1 text-xs font-mono-tabular text-[#6B6E82] underline">
                          {tx.referenceCode}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedTx(tx)}
                        className="min-h-[40px] rounded-lg border border-[#A03BB1]/40 px-3.5 py-2 text-xs font-bold text-[#A03BB1] hover:bg-[#A03BB1]/5 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Ver Detalhes
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadReceipt(tx)}
                        aria-label="Baixar comprovativo"
                        className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#32343E] hover:bg-slate-50 cursor-pointer"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {selectedTx && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#FFEB34] via-[#4EC2A0] to-[#0097B2] p-7 text-center text-white shadow-xl relative">
            <button
              type="button"
              onClick={() => setSelectedTx(null)}
              aria-label="Fechar detalhes"
              className="absolute right-4 top-4 h-10 w-10 rounded-full bg-white/25 text-white flex items-center justify-center hover:bg-white/35 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white/20">
              {selectedTx.status === 'expired' ? (
                <XCircle className="h-8 w-8 text-white" />
              ) : (
                <CheckCircle2 className="h-8 w-8 text-white" />
              )}
            </div>

            <h3 className="font-display text-3xl font-extrabold uppercase">
              {selectedTx.status === 'expired' ? 'Expirado!' : 'Activo!'}
            </h3>

            <p className="mt-3 font-mono-tabular text-2xl font-bold tracking-wide">
              {selectedTx.atmCode ?? selectedTx.referenceCode}
            </p>

            <p className="mt-2 text-sm text-white/95 leading-relaxed">
              {selectedTx.status === 'expired'
                ? 'Esta transação já foi utilizada ou passou o tempo de validade.'
                : selectedTx.atmCode && selectedTx.atmPin
                  ? `Use o código para fazer Levantamento sem cartão em qualquer ATM. PIN: ${selectedTx.atmPin}`
                  : `${selectedTx.title} · ${formatPoints(selectedTx.points)} PTS (${formatKz(selectedTx.kwanzaValue)})`}
            </p>

            <p className="mt-3 text-xs text-white/85">
              Policy_Eco_Pay · Ligue: *656*77900*12#
            </p>

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={() =>
                  handleCopyCode(selectedTx.atmCode ?? selectedTx.referenceCode)
                }
                className="w-full min-h-[44px] rounded-xl border-2 border-white bg-white/10 px-4 py-2.5 text-sm font-bold uppercase text-white hover:bg-white/20 flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>Copiar Código</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleDownloadReceipt(selectedTx)}
                className="w-full min-h-[44px] rounded-xl border-2 border-white bg-white/10 px-4 py-2.5 text-xs font-bold uppercase text-white hover:bg-white/20 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>Baixar Comprovativo</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
