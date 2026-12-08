import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  XCircle,
  FileText,
  ShieldCheck,
  Award,
  Package,
  Lock,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatBytes, formatDateTime, formatKz, formatPoints } from '../lib/format.ts';
import { ProofPreviewModal } from './ProofPreviewModal.tsx';
import type { BankSettings, Order, Product, UserProfile } from '../types.ts';

interface AdminConsoleViewProps {
  user: UserProfile | null;
  token: string | null;
  products: Product[];
  onAdminAuthenticated: (token: string, user: UserProfile) => void;
  onOrderReviewed: (order: Order) => void;
  onProductUpdated: (product: Product) => void;
}

export function AdminConsoleView({
  user,
  token,
  products,
  onAdminAuthenticated,
  onOrderReviewed,
  onProductUpdated,
}: AdminConsoleViewProps) {
  const [adminStatus, setAdminStatus] = useState<'loading' | 'unconfigured' | 'configured'>('loading');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<'validations' | 'operations' | 'settings'>('validations');
  const [filter, setFilter] = useState<'review' | 'all' | 'approved' | 'rejected'>('review');
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [rejectingOrderId, setRejectingOrderId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [previewProof, setPreviewProof] = useState<{ proofId: string; fileName: string } | null>(null);

  const [creditUserId, setCreditUserId] = useState('');
  const [creditAmount, setCreditAmount] = useState('');
  const [creditReason, setCreditReason] = useState('');
  const [bankSettings, setBankSettings] = useState<BankSettings>({
    bankName: 'Banco BAI',
    beneficiary: '',
    iban: '',
    deliveryFeeKz: 50,
    pickupLocation: 'A combinar após a encomenda',
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const isAdmin = user?.role === 'admin' && Boolean(token);

  useEffect(() => {
    api
      .getAdminStatus()
      .then((res) => {
        setAdminStatus(res.configured ? 'configured' : 'unconfigured');
      })
      .catch((err) => {
        setAdminStatus('unconfigured');
        setAuthError(err instanceof Error ? err.message : 'Não foi possível verificar a configuração administrativa.');
      });
  }, []);

  useEffect(() => {
    if (!isAdmin || !token) return;
    let active = true;
    let initialLoad = true;
    setLoadingData(true);

    const refreshAdminData = async () => {
      try {
        const [ordersRes, usersRes, settingsRes] = await Promise.all([
          api.getAdminOrders(token),
          api.getAdminUsers(token),
          api.getAdminSettings(token),
        ]);
        if (!active) return;
        setOrders(ordersRes.orders);
        setUsers(usersRes.users);
        if (settingsRes.settings) setBankSettings(settingsRes.settings);
      } catch (err) {
        if (!active) return;
        setActionError(err instanceof Error ? err.message : 'Erro ao carregar dados administrativos.');
      } finally {
        if (active && initialLoad) {
          initialLoad = false;
          setLoadingData(false);
        }
      }
    };

    void refreshAdminData();
    const intervalId = window.setInterval(() => {
      void refreshAdminData();
    }, 30000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [isAdmin, token]);

  async function handleAdminAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await api.loginAdmin(passcode);
      setPasscode('');
      onAdminAuthenticated(res.token, res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Não foi possível validar a senha.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleReview(orderId: string, decision: 'approve' | 'reject') {
    if (!token) return;
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await api.reviewAdminOrder(
        token,
        orderId,
        decision,
        decision === 'reject' ? rejectReason : undefined,
      );
      setOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)));
      onOrderReviewed(res.order);
      setRejectingOrderId(null);
      setActionMessage(
        decision === 'approve'
          ? `Pedido #${res.order.orderCode} aprovado e confirmado.`
          : `Pedido #${res.order.orderCode} devolvido para reenvio de comprovativo.`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao processar validação.');
    }
  }

  async function handleCreditPoints(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await api.creditPoints(token, {
        userId: creditUserId,
        amount: Number(creditAmount),
        reason: creditReason,
      });
      setUsers((prev) => prev.map((u) => (u.id === res.user.id ? res.user : u)));
      setActionMessage(
        `Creditados ${formatPoints(res.transaction.amount)} para ${res.user.name}.`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao creditar pontos.');
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setActionError(null);
    setActionMessage(null);
    setSavingSettings(true);
    try {
      const result = await api.updateAdminSettings(token, bankSettings);
      setBankSettings(result.settings);
      setActionMessage('Dados bancários e informações de levantamento atualizados.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao guardar as definições da loja.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleStockDelta(product: Product, delta: number) {
    if (!token) return;
    const nextStock = Math.max(0, product.stock + delta);
    try {
      const res = await api.updateProductStock(token, product.id, nextStock);
      onProductUpdated(res.product);
      setActionMessage(`Stock de "${res.product.name}" atualizado para ${res.product.stock} unidades.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao atualizar stock.');
    }
  }

  if (!isAdmin) {
    return (
      <section className="max-w-lg mx-auto px-4 sm:px-6 py-14">
        <div className="bg-[#F0F5FA] rounded-3xl p-8 border border-slate-200">
          <div className="w-12 h-12 rounded-2xl bg-[#181C2E] text-white flex items-center justify-center mb-5">
            <Lock className="w-5 h-5" />
          </div>
          <div className="text-xs font-display font-bold uppercase tracking-wider text-[#0097B2]">
            Secretaria-geral Administrativa · ECO BETA
          </div>
          <h1 className="mt-1 text-2xl font-display font-bold text-[#181C2E]">
            {adminStatus === 'unconfigured'
              ? 'Consola Administrativa Indisponível'
              : 'Entrar na Consola de Validação'}
          </h1>
          <p className="mt-2 text-sm text-[#687086] leading-relaxed">
            {adminStatus === 'unconfigured'
              ? 'A administração ainda não está configurada.'
              : 'Introduza a senha administrativa da ECO BETA para validar comprovativos de transferência e gerir pontos.'}
          </p>

          {authError && (
            <div className="mt-4 p-3 rounded-xl bg-[#FFF0EE] text-[#B63D36] text-xs font-medium">
              {authError}
            </div>
          )}

          {adminStatus === 'configured' && (
          <form onSubmit={handleAdminAuthSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-passcode" className="block text-xs font-semibold uppercase tracking-wide text-[#32343E] mb-1.5">
                Senha administrativa
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                minLength={6}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm text-[#181C2E]"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3.5 px-6 rounded-xl bg-[#181C2E] hover:bg-slate-800 text-white font-display font-bold text-sm transition-colors cursor-pointer"
            >
              {authLoading
                ? 'A verificar...'
                : 'Entrar como Administradora'}
            </button>
          </form>
          )}
        </div>
      </section>
    );
  }

  const filteredOrders = orders.filter((o) => {
    if (filter === 'all') return true;
    if (filter === 'approved') {
      return o.paymentStatus === 'approved' || o.paymentMethod === 'points';
    }
    return o.paymentStatus === filter;
  });

  const pendingCount = orders.filter((o) => o.paymentStatus === 'review').length;

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-display font-bold uppercase tracking-wider text-[#0097B2]">
            {user.name} · {user.schoolOrStation}
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-display font-bold text-[#181C2E]">
            Consola Administrativa ECO BETA
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F0F5FA] rounded-xl">
          <button
            type="button"
            onClick={() => setTab('validations')}
            className={`px-4 py-2 text-xs font-display font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'validations'
                ? 'bg-white text-[#181C2E] shadow-sm'
                : 'text-[#687086] hover:text-[#181C2E]'
            }`}
          >
            Validações ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('operations')}
            className={`px-4 py-2 text-xs font-display font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'operations'
                ? 'bg-white text-[#181C2E] shadow-sm'
                : 'text-[#687086] hover:text-[#181C2E]'
            }`}
          >
            Pontos e Stock
          </button>
          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`px-4 py-2 text-xs font-display font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'settings'
                ? 'bg-white text-[#181C2E] shadow-sm'
                : 'text-[#687086] hover:text-[#181C2E]'
            }`}
          >
            Dados da loja
          </button>
        </div>
      </div>

      {actionMessage && (
        <div className="p-4 rounded-2xl bg-[#E8F9EF] text-[#08783F] text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}
      {actionError && (
        <div className="p-4 rounded-2xl bg-[#FFF0EE] text-[#B63D36] text-sm font-medium">
          {actionError}
        </div>
      )}

      {tab === 'validations' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['review', 'Em análise'],
                ['approved', 'Confirmados'],
                ['rejected', 'Recusados'],
                ['all', 'Todos os pedidos'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filter === key
                    ? 'bg-[#181C2E] text-white'
                    : 'bg-[#F0F5FA] text-[#687086] hover:text-[#181C2E]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loadingData ? (
            <div className="py-12 text-center text-sm text-[#687086]">
              A carregar pedidos...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-10 rounded-3xl bg-[#F6F8FA] text-center text-sm text-[#687086]">
              Sem pedidos nesta categoria no momento.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="p-6 rounded-3xl bg-white border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                >
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-mono font-bold text-[#0097B2]">
                        #{order.orderCode}
                      </span>
                      <span className="text-[#687086]">·</span>
                      <span className="font-semibold text-[#181C2E]">
                        {order.customerName}
                      </span>
                      <span className="text-[#687086]">·</span>
                      <span className="font-mono text-[#687086]">{order.customerPhone}</span>
                      <span className="text-[#687086]">·</span>
                      <span className="text-[#687086]">{formatDateTime(order.createdAt)}</span>
                    </div>

                    <div className="text-base font-display font-bold text-[#181C2E]">
                      {order.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}
                    </div>

                    <div className="text-sm text-[#687086] flex flex-wrap items-center gap-4 tabular-nums">
                      <span>
                        Total:{' '}
                        <strong className="font-mono text-[#181C2E]">
                          {order.paymentMethod === 'points'
                            ? formatPoints(order.totals.points)
                            : formatKz(order.totals.moneyTotalKz)}
                        </strong>
                      </span>
                      <span>
                        Método: {order.paymentMethod === 'points' ? 'Pontos Eco Beta' : 'Transferência BAI'}
                      </span>
                      {order.proof && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewProof({
                              proofId: order.proof!.proofId,
                              fileName: order.proof!.fileName,
                            })
                          }
                          className="inline-flex items-center gap-1.5 font-bold text-[#0097B2] hover:underline cursor-pointer"
                        >
                          <FileText className="w-4 h-4" />
                          {order.proof.fileName} ({formatBytes(order.proof.sizeBytes)})
                        </button>
                      )}
                    </div>

                    {order.paymentStatus === 'rejected' && order.paymentRejectionReason && (
                      <p className="text-xs text-[#B63D36] bg-[#FFF0EE] px-3 py-2 rounded-lg">
                        Motivo da recusa: {order.paymentRejectionReason}
                      </p>
                    )}
                  </div>

                  {/* Admin Actions */}
                  {order.paymentStatus === 'review' ? (
                    <div className="shrink-0 space-y-3 lg:w-80">
                      {rejectingOrderId === order.id ? (
                        <div className="p-4 rounded-2xl bg-[#FFF0EE] space-y-3">
                          <label className="block text-xs font-bold text-[#B63D36]">
                            Motivo da recusa para o cliente
                          </label>
                          <textarea
                            rows={3}
                            placeholder="Indique o motivo da recusa"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            className="w-full p-2.5 rounded-xl bg-white text-xs text-[#181C2E] border border-rose-200"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleReview(order.id, 'reject')}
                              className="flex-1 py-2 px-3 rounded-lg bg-[#B63D36] hover:bg-red-800 text-white text-xs font-bold cursor-pointer"
                            >
                              Confirmar recusa
                            </button>
                            <button
                              type="button"
                              onClick={() => setRejectingOrderId(null)}
                              className="py-2 px-3 rounded-lg bg-white text-xs font-semibold text-[#687086] cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleReview(order.id, 'approve')}
                            className="flex-1 py-2.5 px-4 rounded-xl bg-[#00BF63] hover:bg-[#00a857] text-white text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <ShieldCheck className="w-4 h-4" />
                            Aprovar Pagamento
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingOrderId(order.id);
                              setRejectReason('');
                            }}
                            className="py-2.5 px-4 rounded-xl bg-[#FFF0EE] hover:bg-rose-100 text-[#B63D36] text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <XCircle className="w-4 h-4" />
                            Recusar
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="shrink-0 text-xs font-bold">
                      {order.paymentStatus === 'approved' || order.paymentMethod === 'points' ? (
                        <span className="text-[#08783F]">✓ Confirmado</span>
                      ) : order.paymentStatus === 'rejected' ? (
                        <span className="text-[#B63D36]">! Recusado</span>
                      ) : (
                        <span className="text-[#687086]">Aguarda comprovativo</span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === 'operations' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Credit Points Form */}
          <div className="lg:col-span-5 bg-[#F0F5FA] rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Award className="w-5 h-5 text-[#08783F]" />
              <h2 className="text-lg font-display font-bold text-[#181C2E]">
                Creditar Pontos de Reciclagem
              </h2>
            </div>
            <p className="text-xs text-[#687086]">
              Registe a operação de reciclagem para creditar pontos na conta de um participante ou agente.
            </p>
            <form onSubmit={handleCreditPoints} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#32343E] mb-1">
                  Participante / Agente
                </label>
                <select
                  value={creditUserId}
                  required
                  onChange={(e) => setCreditUserId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#181C2E]"
                >
                  {users
                    .filter((u) => u.role !== 'admin')
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({formatPoints(u.pointsBalance)})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#32343E] mb-1">
                  Pontos a creditar
                </label>
                <input
                  type="number"
                  min={50}
                  max={100000}
                  required
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-mono text-[#181C2E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#32343E] mb-1">
                  Descrição da coleta
                </label>
                <input
                  type="text"
                  required
                  value={creditReason}
                  placeholder="Descrição da operação"
                  onChange={(e) => setCreditReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#181C2E]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 px-4 rounded-xl bg-[#00BF63] hover:bg-[#00a857] text-white font-display font-bold text-sm transition-colors cursor-pointer"
              >
                Creditar pontos
              </button>
            </form>
          </div>

          {/* Product Stock Control */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Package className="w-5 h-5 text-[#0097B2]" />
              <h2 className="text-lg font-display font-bold text-[#181C2E]">
                Gestão de Stock do Catálogo
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {products.map((p) => (
                <div key={p.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-display font-bold text-[#181C2E] truncate">
                      {p.name}
                    </div>
                    <div className="text-xs text-[#687086] tabular-nums">
                      {p.category} · {formatPoints(p.pricePoints)} · {formatKz(p.priceMoneyKz)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStockDelta(p, -5)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#F0F5FA] hover:bg-slate-200 text-xs font-mono font-bold text-[#181C2E] cursor-pointer"
                    >
                      −5
                    </button>
                    <span className="w-12 text-center font-mono text-sm font-bold text-[#181C2E] tabular-nums">
                      {p.stock} un
                    </span>
                    <button
                      type="button"
                      onClick={() => handleStockDelta(p, 5)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#F0F5FA] hover:bg-slate-200 text-xs font-mono font-bold text-[#181C2E] cursor-pointer"
                    >
                      +5
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSaveSettings} className="max-w-3xl bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="text-lg font-display font-bold text-[#181C2E]">
              Pagamento e levantamento
            </h2>
            <p className="mt-1 text-sm text-[#687086]">
              Estes dados serão apresentados aos clientes no checkout. O IBAN é guardado nas definições da API, não no código do portal.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="store-bank-name" className="block text-xs font-semibold text-[#32343E] mb-1">
                Banco
              </label>
              <input
                id="store-bank-name"
                required
                maxLength={120}
                value={bankSettings.bankName}
                onChange={(e) => setBankSettings((current) => ({ ...current, bankName: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#181C2E]"
              />
            </div>
            <div>
              <label htmlFor="store-beneficiary" className="block text-xs font-semibold text-[#32343E] mb-1">
                Titular da conta
              </label>
              <input
                id="store-beneficiary"
                required
                maxLength={160}
                autoComplete="off"
                value={bankSettings.beneficiary}
                onChange={(e) => setBankSettings((current) => ({ ...current, beneficiary: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#181C2E]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="store-iban" className="block text-xs font-semibold text-[#32343E] mb-1">
                IBAN
              </label>
              <input
                id="store-iban"
                required
                maxLength={80}
                autoComplete="off"
                value={bankSettings.iban}
                onChange={(e) => setBankSettings((current) => ({ ...current, iban: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-mono text-[#181C2E]"
              />
            </div>
            <div>
              <label htmlFor="store-delivery-fee" className="block text-xs font-semibold text-[#32343E] mb-1">
                Taxa de entrega (Kz)
              </label>
              <input
                id="store-delivery-fee"
                type="number"
                min={0}
                step="any"
                required
                value={bankSettings.deliveryFeeKz}
                onChange={(e) => setBankSettings((current) => ({ ...current, deliveryFeeKz: Number(e.target.value) }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#181C2E]"
              />
            </div>
            <div>
              <label htmlFor="store-pickup-location" className="block text-xs font-semibold text-[#32343E] mb-1">
                Local de levantamento
              </label>
              <input
                id="store-pickup-location"
                required
                maxLength={300}
                value={bankSettings.pickupLocation}
                onChange={(e) => setBankSettings((current) => ({ ...current, pickupLocation: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#181C2E]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="w-full sm:w-auto py-3 px-5 rounded-xl bg-[#181C2E] hover:bg-slate-800 disabled:opacity-60 text-white font-display font-bold text-sm transition-colors cursor-pointer"
          >
            {savingSettings ? 'A guardar...' : 'Guardar dados da loja'}
          </button>
        </form>
      )}

      {previewProof && token && (
        <ProofPreviewModal
          token={token}
          proofId={previewProof.proofId}
          fileName={previewProof.fileName}
          onClose={() => setPreviewProof(null)}
        />
      )}
    </section>
  );
}
