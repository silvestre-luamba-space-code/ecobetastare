import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  Package,
  RefreshCw,
  Save,
  Settings,
  ShoppingBag,
  X,
} from 'lucide-react';
import { fetchMarketplaceProofBlobUrl } from '../api';
import type {
  ManualPaymentOrder,
  MarketProduct,
  MarketplaceBankSettings,
} from '../types';
import { formatKz, formatPoints } from '../utils/format';

export type MarketSubTab = 'payments' | 'products' | 'settings';

interface MarketViewProps {
  token: string;
  subTab: MarketSubTab;
  onChangeSubTab: (subTab: MarketSubTab) => void;
  payments: ManualPaymentOrder[];
  products: MarketProduct[];
  settings: MarketplaceBankSettings | null;
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onLogout: () => void;
  onSaveSettings: (
    settings: MarketplaceBankSettings,
  ) => Promise<MarketplaceBankSettings | null>;
  onUpdateProduct: (product: MarketProduct) => Promise<MarketProduct | null>;
  onCreateProduct: (product: MarketProduct) => Promise<MarketProduct | null>;
  onReviewPayment: (
    paymentId: string,
    decision: 'approve' | 'reject',
    reason?: string,
  ) => Promise<ManualPaymentOrder | null>;
}

type PaymentFilter = ManualPaymentOrder['status'];

const EMPTY_SETTINGS: MarketplaceBankSettings = {
  bankName: '',
  beneficiary: '',
  iban: '',
  deliveryFeeKz: 0,
  pickupLocation: '',
};

function createEmptyProduct(): MarketProduct {
  return {
    id: '',
    name: '',
    description: '',
    category: '',
    vendor: '',
    imageUrl: null,
    status: 'Ativo',
    stock: 0,
    pricePoints: 0,
    normalPriceKz: 0,
    rating: 0,
    prepTime: '',
    deliveryFeeKz: 0,
    ingredients: [],
    allergens: [],
    unitCostKz: 0,
    plannedDailyProduction: 0,
    producedToday: null,
    discountRule: {
      enabled: false,
      pointsRequired: 0,
      discountKz: 0,
    },
  };
}

export const MarketView: React.FC<MarketViewProps> = ({
  token,
  subTab,
  onChangeSubTab,
  payments,
  products,
  settings,
  isLoading,
  error,
  onRefresh,
  onLogout,
  onSaveSettings,
  onUpdateProduct,
  onCreateProduct,
  onReviewPayment,
}) => {
  const [productSearch, setProductSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<MarketProduct | null>(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('Pendente');
  const [rejectReason, setRejectReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [settingsDraft, setSettingsDraft] = useState<MarketplaceBankSettings>(
    settings ?? EMPTY_SETTINGS,
  );
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [proofMimeType, setProofMimeType] = useState('');

  useEffect(() => {
    setSettingsDraft(settings ?? EMPTY_SETTINGS);
  }, [settings]);

  useEffect(() => () => {
    if (proofUrl) URL.revokeObjectURL(proofUrl);
  }, [proofUrl]);

  const filteredProducts = useMemo(() => {
    const query = productSearch.trim().toLowerCase();
    return products.filter((product) =>
      !query ||
      `${product.name} ${product.category} ${product.vendor}`.toLowerCase().includes(query),
    );
  }, [products, productSearch]);

  const selectedPayment =
    payments.find((payment) => payment.id === selectedPaymentId) ?? null;
  const filteredPayments = payments.filter((payment) => payment.status === paymentFilter);
  const pendingPayments = payments.filter(
    (payment) => payment.status === 'Pendente' && payment.proofId,
  );
  const pendingTotalKz = pendingPayments.reduce(
    (sum, payment) => sum + payment.amountKz,
    0,
  );

  async function handleSaveProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingProduct) return;
    setSaving(true);
    setActionError('');
    setActionMessage('');
    try {
      const saved = editingProduct.id
        ? await onUpdateProduct(editingProduct)
        : await onCreateProduct(editingProduct);
      if (saved) {
        setEditingProduct(null);
        setActionMessage(`Produto "${saved.name}" guardado na Praça Online.`);
      }
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'Não foi possível guardar o produto.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setActionError('');
    setActionMessage('');
    try {
      const saved = await onSaveSettings(settingsDraft);
      if (saved) setActionMessage('Definições da Praça Online guardadas.');
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'Não foi possível guardar as definições.');
    } finally {
      setSaving(false);
    }
  }

  async function handleReviewPayment(
    payment: ManualPaymentOrder,
    decision: 'approve' | 'reject',
  ) {
    setSaving(true);
    setActionError('');
    setActionMessage('');
    try {
      const reviewed = await onReviewPayment(
        payment.id,
        decision,
        decision === 'reject' ? rejectReason : undefined,
      );
      if (reviewed) {
        setSelectedPaymentId(null);
        setRejectReason('');
        setActionMessage(
          decision === 'approve'
            ? `Pagamento ${payment.orderCode} aprovado.`
            : `Pagamento ${payment.orderCode} recusado.`,
        );
      }
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'Não foi possível rever o pagamento.');
    } finally {
      setSaving(false);
    }
  }

  async function handleOpenProof(proofId: string) {
    setActionError('');
    try {
      const result = await fetchMarketplaceProofBlobUrl(token, proofId);
      setProofUrl(result.url);
      setProofMimeType(result.mimeType);
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'Não foi possível abrir o comprovativo.');
    }
  }

  const tabs: Array<{ id: MarketSubTab; label: string }> = [
    { id: 'payments', label: `Pagamentos (${pendingPayments.length})` },
    { id: 'products', label: 'Produtos e stock' },
    { id: 'settings', label: 'Definições da Praça' },
  ];

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0097B2]">
            ECO BETA Net · Marketplace partilhado
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#181C2E]">
            Gestão da Praça Online
          </h1>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-[#ECF0F4] bg-white px-4 py-2.5 text-xs font-bold text-[#181C2E] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-xl border border-[#ECF0F4] bg-white px-4 py-2.5 text-xs font-bold text-[#676767] hover:text-[#181C2E]"
          >
            Terminar sessão
          </button>
        </div>
      </header>

      <nav className="inline-flex flex-wrap gap-1 rounded-xl border border-[#ECF0F4] bg-white p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              onChangeSubTab(tab.id);
              setSelectedPaymentId(null);
              setEditingProduct(null);
            }}
            className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              subTab === tab.id ? 'bg-[#181C2E] text-white' : 'text-[#676767] hover:text-[#181C2E]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {(error || actionError || actionMessage) && (
        <div
          role={actionError || error ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-sm ${
            actionError || error
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-green-200 bg-green-50 text-green-800'
          }`}
        >
          {actionError || error || actionMessage}
        </div>
      )}

      {subTab === 'payments' && (
        <div className="space-y-5">
          {!selectedPayment ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#ECF0F4] bg-white p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#676767]">
                    Comprovativos por validar
                  </p>
                  <p className="mt-2 font-mono-tabular text-2xl font-bold text-[#181C2E]">
                    {pendingPayments.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#ECF0F4] bg-white p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#676767]">
                    Total em análise
                  </p>
                  <p className="mt-2 font-mono-tabular text-2xl font-bold text-[#0097B2]">
                    {formatKz(pendingTotalKz)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {(['Pendente', 'Aguarda Comprovativo', 'Aprovado', 'Recusado'] as const).map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setPaymentFilter(filter)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-bold ${
                      paymentFilter === filter
                        ? 'bg-[#181C2E] text-white'
                        : 'border border-[#ECF0F4] bg-white text-[#676767]'
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>
              <div className="overflow-hidden rounded-2xl border border-[#ECF0F4] bg-white">
                {isLoading ? (
                  <p className="p-8 text-center text-sm text-[#676767]">A carregar pagamentos...</p>
                ) : filteredPayments.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#676767]">
                    Não existem pedidos nesta categoria.
                  </p>
                ) : (
                  <div className="divide-y divide-[#ECF0F4]">
                    {filteredPayments.map((payment) => (
                      <button
                        key={payment.id}
                        type="button"
                        onClick={() => setSelectedPaymentId(payment.id)}
                        className="flex w-full flex-col gap-2 px-5 py-4 text-left hover:bg-[#F9FBFD] sm:flex-row sm:items-center sm:justify-between"
                      >
                        <span>
                          <strong className="font-mono-tabular text-[#0097B2]">
                            #{payment.orderCode}
                          </strong>
                          <span className="mx-2 text-[#A0A5BA]">·</span>
                          <span className="font-semibold text-[#181C2E]">{payment.customerName}</span>
                          <span className="ml-2 text-xs text-[#676767]">{payment.timeAgo}</span>
                        </span>
                        <span className="flex items-center gap-3 text-sm">
                          <span className="font-mono-tabular font-bold">{formatKz(payment.amountKz)}</span>
                          <span className="text-xs text-[#676767]">{payment.status}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <article className="rounded-2xl border border-[#ECF0F4] bg-white p-6">
              <button
                type="button"
                onClick={() => setSelectedPaymentId(null)}
                className="mb-5 text-xs font-bold text-[#0097B2]"
              >
                ← Voltar aos pagamentos
              </button>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECF0F4] pb-5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#0097B2]">
                    Pedido #{selectedPayment.orderCode}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-[#181C2E]">
                    {selectedPayment.customerName}
                  </h2>
                  <p className="mt-1 text-sm text-[#676767]">{selectedPayment.itemsSummary}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono-tabular text-xl font-bold">{formatKz(selectedPayment.amountKz)}</p>
                  <p className="text-xs text-[#676767]">
                    {selectedPayment.deliveryType === 'delivery' ? 'Entrega' : 'Levantamento'} · {selectedPayment.status}
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                <p><span className="text-[#676767]">Beneficiário:</span> {settings?.beneficiary || 'Não configurado'}</p>
                <p><span className="text-[#676767]">Conta bancária:</span> {settings?.bankName || 'Não configurado'}</p>
                <p><span className="text-[#676767]">Data do pedido:</span> {selectedPayment.timeAgo}</p>
                {selectedPayment.rejectionReason && (
                  <p className="text-red-700">
                    <span className="font-semibold">Motivo da recusa:</span> {selectedPayment.rejectionReason}
                  </p>
                )}
              </div>

              {selectedPayment.proofId ? (
                <div className="mt-6 rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#181C2E]">{selectedPayment.attachmentName}</p>
                      <p className="text-xs text-[#676767]">
                        {selectedPayment.attachmentType} · {selectedPayment.attachmentSize}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleOpenProof(selectedPayment.proofId!)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#181C2E] px-4 py-2.5 text-xs font-bold text-white"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Abrir comprovativo
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
                  O cliente ainda não enviou um comprovativo. O pedido não pode ser validado.
                </p>
              )}

              {selectedPayment.status === 'Pendente' && selectedPayment.proofId && (
                <div className="mt-6 flex flex-col gap-3 border-t border-[#ECF0F4] pt-5 sm:flex-row">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleReviewPayment(selectedPayment, 'approve')}
                    className="flex-1 rounded-xl bg-[#00BF63] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
                  >
                    Aprovar pagamento
                  </button>
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void handleReviewPayment(selectedPayment, 'reject');
                    }}
                    className="flex flex-1 gap-2"
                  >
                    <input
                      required
                      minLength={5}
                      maxLength={400}
                      value={rejectReason}
                      onChange={(event) => setRejectReason(event.target.value)}
                      placeholder="Motivo da recusa"
                      className="min-w-0 flex-1 rounded-xl border border-[#ECF0F4] px-3 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-xl bg-red-600 px-4 py-3 text-xs font-bold uppercase text-white disabled:opacity-50"
                    >
                      Recusar
                    </button>
                  </form>
                </div>
              )}
            </article>
          )}
        </div>
      )}

      {subTab === 'products' && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="search"
              value={productSearch}
              onChange={(event) => setProductSearch(event.target.value)}
              placeholder="Pesquisar produtos..."
              className="w-full rounded-xl border border-[#ECF0F4] bg-white px-4 py-3 text-sm sm:max-w-sm"
            />
            <button
              type="button"
              onClick={() => {
                setActionError('');
                setEditingProduct(createEmptyProduct());
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0097B2] px-4 py-3 text-xs font-bold text-white"
            >
              <Package className="h-4 w-4" />
              Novo produto
            </button>
          </div>

          {editingProduct && (
            <form onSubmit={handleSaveProduct} className="rounded-2xl border border-[#ECF0F4] bg-white p-5 sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#181C2E]">
                  {editingProduct.id ? 'Editar produto' : 'Adicionar produto'}
                </h2>
                <button type="button" onClick={() => setEditingProduct(null)} aria-label="Fechar formulário">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <label className="text-xs font-semibold text-[#676767]">
                  Nome
                  <input required maxLength={160} value={editingProduct.name} onChange={(event) => setEditingProduct({ ...editingProduct, name: event.target.value })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
                </label>
                <label className="text-xs font-semibold text-[#676767]">
                  Categoria
                  <input maxLength={100} value={editingProduct.category} onChange={(event) => setEditingProduct({ ...editingProduct, category: event.target.value })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
                </label>
                <label className="text-xs font-semibold text-[#676767]">
                  Vendedor
                  <input maxLength={160} value={editingProduct.vendor} onChange={(event) => setEditingProduct({ ...editingProduct, vendor: event.target.value })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
                </label>
                <label className="text-xs font-semibold text-[#676767] sm:col-span-2 lg:col-span-3">
                  Descrição
                  <textarea rows={2} maxLength={2000} value={editingProduct.description} onChange={(event) => setEditingProduct({ ...editingProduct, description: event.target.value })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
                </label>
                <label className="text-xs font-semibold text-[#676767] sm:col-span-2 lg:col-span-3">
                  URL da imagem
                  <input type="url" maxLength={2048} value={editingProduct.imageUrl ?? ''} onChange={(event) => setEditingProduct({ ...editingProduct, imageUrl: event.target.value || null })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
                </label>
                <label className="text-xs font-semibold text-[#676767]">
                  Preço em Kz
                  <input required type="number" min={0} step="0.01" value={editingProduct.normalPriceKz} onChange={(event) => setEditingProduct({ ...editingProduct, normalPriceKz: Number(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
                </label>
                <label className="text-xs font-semibold text-[#676767]">
                  Preço total em pontos
                  <input required type="number" min={0} step={1} value={editingProduct.pricePoints} onChange={(event) => setEditingProduct({ ...editingProduct, pricePoints: Number(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
                </label>
                <label className="text-xs font-semibold text-[#676767]">
                  Stock disponível
                  <input required type="number" min={0} step={1} value={editingProduct.stock} onChange={(event) => setEditingProduct({ ...editingProduct, stock: Number(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
                </label>
                <label className="text-xs font-semibold text-[#676767]">
                  Custo por unidade (Kz)
                  <input type="number" min={0} step="0.01" value={editingProduct.unitCostKz} onChange={(event) => setEditingProduct({ ...editingProduct, unitCostKz: Number(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
                </label>
                <label className="text-xs font-semibold text-[#676767]">
                  Produção planeada/dia
                  <input type="number" min={0} step={1} value={editingProduct.plannedDailyProduction} onChange={(event) => setEditingProduct({ ...editingProduct, plannedDailyProduction: Number(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
                </label>
                <label className="text-xs font-semibold text-[#676767]">
                  Produzido hoje
                  <input type="number" min={0} step={1} value={editingProduct.producedToday ?? ''} onChange={(event) => setEditingProduct({ ...editingProduct, producedToday: event.target.value === '' ? null : Number(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
                </label>
              </div>

              <fieldset className="mt-5 rounded-xl border border-[#ECF0F4] p-4">
                <legend className="px-1 text-xs font-bold text-[#181C2E]">Desconto em pontos do Net</legend>
                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#676767]">
                    <input type="checkbox" checked={editingProduct.discountRule.enabled} onChange={(event) => setEditingProduct({ ...editingProduct, discountRule: { ...editingProduct.discountRule, enabled: event.target.checked } })} />
                    Activar desconto
                  </label>
                  <label className="text-xs font-semibold text-[#676767]">
                    Pontos exigidos
                    <input type="number" min={0} step={1} value={editingProduct.discountRule.pointsRequired} onChange={(event) => setEditingProduct({ ...editingProduct, discountRule: { ...editingProduct.discountRule, pointsRequired: Number(event.target.value) } })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
                  </label>
                  <label className="text-xs font-semibold text-[#676767]">
                    Desconto (Kz)
                    <input type="number" min={0} step="0.01" value={editingProduct.discountRule.discountKz} onChange={(event) => setEditingProduct({ ...editingProduct, discountRule: { ...editingProduct.discountRule, discountKz: Number(event.target.value) } })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
                  </label>
                </div>
              </fieldset>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-sm font-semibold text-[#181C2E]">
                  <input type="checkbox" checked={editingProduct.status === 'Ativo'} onChange={(event) => setEditingProduct({ ...editingProduct, status: event.target.checked ? 'Ativo' : 'Inativo' })} />
                  Publicado na Praça Online
                </label>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#0097B2] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50">
                  <Save className="h-4 w-4" />
                  {saving ? 'A guardar...' : 'Guardar produto'}
                </button>
              </div>
            </form>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredProducts.map((product) => (
              <article key={product.id} className="rounded-2xl border border-[#ECF0F4] bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#0097B2]">
                      {product.category || 'Sem categoria'} · {product.status}
                    </p>
                    <h3 className="mt-1 font-bold text-[#181C2E]">{product.name}</h3>
                    {product.vendor && <p className="text-xs text-[#676767]">{product.vendor}</p>}
                  </div>
                  <Package className="h-5 w-5 shrink-0 text-[#0097B2]" />
                </div>
                <p className="mt-4 text-sm font-semibold text-[#181C2E]">
                  {formatKz(product.normalPriceKz)} · {formatPoints(product.pricePoints)}
                </p>
                <p className="mt-1 text-xs text-[#676767]">Stock: {product.stock}</p>
                <button
                  type="button"
                  onClick={() => {
                    setActionError('');
                    setEditingProduct(product);
                  }}
                  className="mt-4 w-full rounded-lg border border-[#ECF0F4] px-3 py-2 text-xs font-bold text-[#181C2E] hover:border-[#0097B2]"
                >
                  Editar produto
                </button>
              </article>
            ))}
            {!isLoading && filteredProducts.length === 0 && (
              <p className="rounded-2xl border border-dashed border-[#ECF0F4] p-8 text-center text-sm text-[#676767] sm:col-span-2 xl:col-span-3">
                Ainda não existem produtos no catálogo partilhado.
              </p>
            )}
          </div>
        </div>
      )}

      {subTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="max-w-3xl space-y-5 rounded-2xl border border-[#ECF0F4] bg-white p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <Settings className="h-5 w-5 text-[#0097B2]" />
            <div>
              <h2 className="font-bold text-[#181C2E]">Pagamento e levantamento</h2>
              <p className="text-xs text-[#676767]">Estas definições são usadas directamente pela Praça Online.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-[#676767]">
              Banco
              <input required maxLength={120} value={settingsDraft.bankName} onChange={(event) => setSettingsDraft({ ...settingsDraft, bankName: event.target.value })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
            </label>
            <label className="text-xs font-semibold text-[#676767]">
              Beneficiário
              <input required maxLength={160} value={settingsDraft.beneficiary} onChange={(event) => setSettingsDraft({ ...settingsDraft, beneficiary: event.target.value })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
            </label>
            <label className="text-xs font-semibold text-[#676767] sm:col-span-2">
              IBAN
              <input required maxLength={80} value={settingsDraft.iban} onChange={(event) => setSettingsDraft({ ...settingsDraft, iban: event.target.value })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
            </label>
            <label className="text-xs font-semibold text-[#676767]">
              Taxa de entrega (Kz)
              <input required type="number" min={0} step="0.01" value={settingsDraft.deliveryFeeKz} onChange={(event) => setSettingsDraft({ ...settingsDraft, deliveryFeeKz: Number(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
            </label>
            <label className="text-xs font-semibold text-[#676767]">
              Local de levantamento
              <input required maxLength={300} value={settingsDraft.pickupLocation} onChange={(event) => setSettingsDraft({ ...settingsDraft, pickupLocation: event.target.value })} className="mt-1.5 w-full rounded-lg border border-[#ECF0F4] px-3 py-2.5 text-sm text-[#181C2E]" />
            </label>
          </div>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#0097B2] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50">
            <Check className="h-4 w-4" />
            {saving ? 'A guardar...' : 'Guardar definições'}
          </button>
        </form>
      )}

      {proofUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#181C2E]/75 p-4">
          <div className="flex h-[90vh] w-full max-w-5xl flex-col rounded-2xl bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-bold text-[#181C2E]">Comprovativo de pagamento</p>
              <button
                type="button"
                onClick={() => setProofUrl(null)}
                aria-label="Fechar comprovativo"
                className="rounded-lg p-2 hover:bg-[#F0F5FA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {proofMimeType === 'application/pdf' ? (
              <iframe title="Comprovativo de pagamento" src={proofUrl} className="min-h-0 flex-1 rounded-lg border border-[#ECF0F4]" />
            ) : proofMimeType.startsWith('image/') ? (
              <img src={proofUrl} alt="Comprovativo de pagamento" className="min-h-0 flex-1 object-contain" />
            ) : (
              <p className="m-auto text-sm text-[#676767]">Formato de comprovativo não suportado para pré-visualização.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
