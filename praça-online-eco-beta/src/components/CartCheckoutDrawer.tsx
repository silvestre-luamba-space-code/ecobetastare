import { useState, type ChangeEvent } from 'react';
import {
  X,
  Minus,
  Plus,
  Trash2,
  Copy,
  Check,
  Upload,
  FileText,
  AlertCircle,
  MapPin,
  ChevronRight,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatBytes, formatKz, formatPoints } from '../lib/format.ts';
import { ProductVisual } from './ProductVisual.tsx';
import type {
  BankSettings,
  DeliveryType,
  Order,
  PaymentMethod,
  Product,
  UserProfile,
} from '../types.ts';

export interface CartEntry {
  product: Product;
  quantity: number;
}

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartEntry[];
  onUpdateQty: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  user: UserProfile | null;
  token: string | null;
  settings: BankSettings;
  onRequestAuth: () => void;
  onOrderCreated: (order: Order, updatedPointsBalance?: number) => void;
  onOrderUpdated: (order: Order) => void;
  onViewOrderStatus: (order: Order) => void;
}

export function CartCheckoutDrawer({
  open,
  onClose,
  cart,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  user,
  token,
  settings,
  onRequestAuth,
  onOrderCreated,
  onOrderUpdated,
  onViewOrderStatus,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<'review' | 'transfer'>('review');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('manual');
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('delivery');
  const [editingAddress, setEditingAddress] = useState(false);
  const [street, setStreet] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [province, setProvince] = useState('');
  const [reference, setReference] = useState('');

  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [selectedFile, setSelectedFile] = useState<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    dataBase64: string;
  } | null>(null);
  const [copiedIban, setCopiedIban] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const subtotalKz = cart.reduce((acc, item) => acc + item.product.priceMoneyKz * item.quantity, 0);
  const totalPoints = cart.reduce((acc, item) => acc + item.product.pricePoints * item.quantity, 0);
  const deliveryFeeKz = paymentMethod === 'manual' && deliveryType === 'delivery' ? settings.deliveryFeeKz : 0;
  const totalKz = subtotalKz + deliveryFeeKz;
  const hasEnoughPoints = user ? user.pointsBalance >= totalPoints : false;

  function handleSelectPayment(method: PaymentMethod) {
    setPaymentMethod(method);
    if (method === 'points') {
      setDeliveryType('pickup');
    }
    setError(null);
  }

  async function handleProceedCheckout() {
    setError(null);
    if (!token || !user) {
      onRequestAuth();
      return;
    }
    if (cart.length === 0) return;

    if (paymentMethod === 'points' && user.pointsBalance < totalPoints) {
      setError('Saldo de pontos insuficiente. Escolha Transferência bancária ou ajuste o carrinho.');
      return;
    }
    if (
      paymentMethod === 'manual' &&
      deliveryType === 'delivery' &&
      (!street.trim() || !municipality.trim() || !province.trim())
    ) {
      setEditingAddress(true);
      setError('Preencha a rua, o município e a província para receber a encomenda.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createOrder(token, {
        items: cart.map((c) => ({ productId: c.product.id, quantity: c.quantity })),
        paymentMethod,
        deliveryType: paymentMethod === 'points' ? 'pickup' : deliveryType,
        ...(paymentMethod === 'manual' && deliveryType === 'delivery'
          ? { address: { street, municipality, province, reference } }
          : {}),
      });

      onOrderCreated(res.order, res.updatedPointsBalance);
      onClearCart();

      if (res.order.paymentMethod === 'points') {
        setStep('review');
        setCreatedOrder(null);
        onClose();
        onViewOrderStatus(res.order);
      } else {
        setCreatedOrder(res.order);
        setSelectedFile(null);
        setStep('transfer');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar pedido.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyIban() {
    navigator.clipboard?.writeText(settings.iban).catch(() => {});
    setCopiedIban(true);
    setTimeout(() => setCopiedIban(false), 2000);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
      setError('Formato não suportado. Carregue PDF, JPG ou PNG.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('O ficheiro excede o limite de 10 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setSelectedFile({
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        dataBase64: base64,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function handleSendProof() {
    if (!token || !createdOrder || !selectedFile) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.uploadOrderProof(token, createdOrder.id, {
        fileName: selectedFile.fileName,
        mimeType: selectedFile.mimeType,
        dataBase64: selectedFile.dataBase64,
      });
      onOrderUpdated(res.order);
      setStep('review');
      setCreatedOrder(null);
      setSelectedFile(null);
      onClose();
      onViewOrderStatus(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar comprovativo.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCloseDrawer() {
    setError(null);
    if (step === 'transfer') {
      setStep('review');
      setCreatedOrder(null);
      setSelectedFile(null);
    }
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg bg-white h-full flex flex-col shadow-2xl overflow-hidden">
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <div className="text-[11px] font-display font-bold uppercase tracking-wider text-[#0097B2]">
              {step === 'review' ? '01 Revisão / 02 Pagamento' : '02 Pagamento / 03 Validação'}
            </div>
            <h2 className="mt-0.5 text-xl font-display font-bold text-[#181C2E]">
              {step === 'review'
                ? 'Rever compra'
                : selectedFile
                  ? 'Comprovativo pronto'
                  : 'Faça a transferência'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCloseDrawer}
            className="p-2 rounded-lg text-[#687086] hover:text-[#181C2E] hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Fechar sacola"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-[#FFF0EE] text-[#B63D36] text-xs font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {step === 'review' && (
            <>
              {cart.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="text-base font-display font-semibold text-[#181C2E]">
                    A sua sacola está vazia
                  </p>
                  <p className="mt-1.5 text-sm text-[#687086]">
                    Adicione produtos da Praça Online para continuar para o pagamento.
                  </p>
                </div>
              ) : (
                <>
                  {/* Cart Items */}
                  <div className="space-y-3">
                    {cart.map(({ product, quantity }) => (
                      <div
                        key={product.id}
                        className="p-4 rounded-2xl bg-[#F0F5FA] flex items-center gap-4"
                      >
                        <div className="w-20 h-16 rounded-xl overflow-hidden bg-white shrink-0">
                          <ProductVisual image={product.image} name={product.name} category={product.category} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-display font-bold text-[#181C2E] truncate">
                            {product.name}
                          </h3>
                          <p className="text-xs text-[#687086] tabular-nums mt-0.5">
                            {quantity} × {formatKz(product.priceMoneyKz)} · {formatPoints(product.pricePoints * quantity)}
                          </p>
                          <div className="mt-2.5 flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(product.id, quantity - 1)}
                              className="w-7 h-7 rounded-full bg-white text-[#181C2E] flex items-center justify-center hover:bg-slate-200 transition-colors cursor-pointer"
                              aria-label={`Diminuir ${product.name}`}
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-sm font-mono font-bold tabular-nums w-5 text-center">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(product.id, Math.min(product.stock, quantity + 1))}
                              className="w-7 h-7 rounded-full bg-white text-[#181C2E] flex items-center justify-center hover:bg-slate-200 transition-colors cursor-pointer"
                              aria-label={`Aumentar ${product.name}`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(product.id)}
                              className="ml-auto p-1.5 text-[#687086] hover:text-[#B63D36] transition-colors cursor-pointer"
                              aria-label={`Remover ${product.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Payment Method Selection */}
                  <div className="space-y-2.5 pt-2">
                    <h3 className="text-sm font-display font-bold text-[#181C2E]">
                      Método de pagamento
                    </h3>
                    <div className="grid grid-cols-1 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleSelectPayment('manual')}
                        className={`p-4 rounded-2xl text-left transition-colors cursor-pointer border ${
                          paymentMethod === 'manual'
                            ? 'bg-[#F0F5FA] border-[#0097B2]'
                            : 'bg-white border-slate-200 hover:bg-[#F6F8FA]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-display font-bold text-[#181C2E]">
                            ◉ Transferência bancária (Kz)
                          </span>
                          <span className="text-xs font-mono font-semibold text-[#0097B2] tabular-nums">
                            {formatKz(subtotalKz)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#687086]">
                          Pagamento manual com envio de comprovativo para validação.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectPayment('points')}
                        className={`p-4 rounded-2xl text-left transition-colors cursor-pointer border ${
                          paymentMethod === 'points'
                            ? 'bg-[#E8F9EF] border-[#08783F]'
                            : 'bg-white border-slate-200 hover:bg-[#F6F8FA]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-display font-bold text-[#181C2E]">
                            ◉ Pontos Eco Beta
                          </span>
                          <span className="text-xs font-mono font-semibold text-[#08783F] tabular-nums">
                            {formatPoints(totalPoints)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#687086]">
                          {user
                            ? `Saldo disponível: ${formatPoints(user.pointsBalance)}. Levantamento presencial obrigatório.`
                            : 'Entre na sua conta para usar pontos. Levantamento presencial obrigatório.'}
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Delivery Section */}
                  <div className="space-y-2.5 pt-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-display font-bold text-[#181C2E]">
                        Entrega
                      </h3>
                      {paymentMethod === 'manual' && (
                        <div className="flex items-center gap-1 p-1 bg-[#F0F5FA] rounded-lg">
                          <button
                            type="button"
                            onClick={() => setDeliveryType('delivery')}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                              deliveryType === 'delivery'
                                ? 'bg-white text-[#181C2E] shadow-sm'
                                : 'text-[#687086]'
                            }`}
                          >
                            Domicílio
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeliveryType('pickup')}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                              deliveryType === 'pickup'
                                ? 'bg-white text-[#181C2E] shadow-sm'
                                : 'text-[#687086]'
                            }`}
                          >
                            Levantamento
                          </button>
                        </div>
                      )}
                    </div>

                    {paymentMethod === 'points' || deliveryType === 'pickup' ? (
                      <div className="p-4 rounded-2xl bg-[#F0F5FA] text-sm text-[#181C2E]">
                        <div className="flex items-start gap-2.5">
                          <MapPin className="w-4 h-4 text-[#0097B2] mt-0.5 shrink-0" />
                          <div>
                            <div className="font-semibold">Levantamento presencial · Grátis</div>
                            <div className="text-xs text-[#687086] mt-0.5">
                              {settings.pickupLocation || 'Local de levantamento não configurado'}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-2xl bg-[#F0F5FA] space-y-3">
                        <div className="flex items-center justify-between">
                          {street.trim() && municipality.trim() && province.trim() ? (
                            <div className="text-sm text-[#181C2E]">
                              <span className="font-semibold">{province} · {municipality}</span>
                              <p className="text-xs text-[#687086] mt-0.5">{street}</p>
                              {reference.trim() && (
                                <p className="text-xs text-[#687086] mt-0.5">{reference}</p>
                              )}
                            </div>
                          ) : (
                            <div className="text-sm text-[#687086]">
                              Morada de entrega não adicionada.
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => setEditingAddress((v) => !v)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#0097B2] hover:underline cursor-pointer shrink-0"
                          >
                            {editingAddress ? 'Concluir' : 'Adicionar morada'}
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {editingAddress && (
                          <div className="pt-3 border-t border-slate-200/80 space-y-2.5">
                            <input
                              type="text"
                              value={street}
                              onChange={(e) => setStreet(e.target.value)}
                              placeholder="Rua e número"
                              className="w-full px-3 py-2 rounded-lg bg-white text-xs text-[#181C2E] border border-slate-200"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={municipality}
                                onChange={(e) => setMunicipality(e.target.value)}
                                placeholder="Município / Bairro"
                                className="w-full px-3 py-2 rounded-lg bg-white text-xs text-[#181C2E] border border-slate-200"
                              />
                              <input
                                type="text"
                                value={province}
                                onChange={(e) => setProvince(e.target.value)}
                                placeholder="Província"
                                className="w-full px-3 py-2 rounded-lg bg-white text-xs text-[#181C2E] border border-slate-200"
                              />
                            </div>
                            <input
                              type="text"
                              value={reference}
                              onChange={(e) => setReference(e.target.value)}
                              placeholder="Ponto de referência"
                              className="w-full px-3 py-2 rounded-lg bg-white text-xs text-[#181C2E] border border-slate-200"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Totals */}
                  <div className="pt-3 border-t border-slate-200 space-y-2 text-sm">
                    {paymentMethod === 'manual' ? (
                      <>
                        <div className="flex justify-between text-[#687086]">
                          <span>Subtotal</span>
                          <span className="text-[#181C2E] tabular-nums">{formatKz(subtotalKz)}</span>
                        </div>
                        <div className="flex justify-between text-[#687086]">
                          <span>Entrega</span>
                          <span className="text-[#181C2E] tabular-nums">
                            {deliveryFeeKz === 0 ? 'Grátis' : formatKz(deliveryFeeKz)}
                          </span>
                        </div>
                        <div className="flex justify-between font-bold text-[#181C2E] pt-1">
                          <span>Total</span>
                          <span className="font-mono tabular-nums">{formatKz(totalKz)}</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex justify-between text-[#687086]">
                          <span>Levantamento</span>
                          <span className="text-[#08783F] font-medium">Grátis</span>
                        </div>
                        <div className="flex justify-between font-bold text-[#181C2E]">
                          <span>Total em Pontos</span>
                          <span className="font-mono text-[#08783F] tabular-nums">{formatPoints(totalPoints)}</span>
                        </div>
                      </>
                    )}
                  </div>
                </>
              )}
            </>
          )}

          {step === 'transfer' && createdOrder && (
            <>
              <div className="text-xs text-[#687086]">
                Pedido <span className="font-mono font-bold text-[#181C2E]">#{createdOrder.orderCode}</span> · Transferência manual
              </div>

              {/* Bank Card */}
              <div className="p-5 rounded-2xl bg-[#F0F5FA] space-y-3 text-sm">
                <div className="font-display font-bold text-base text-[#181C2E]">
                  Dados para transferência
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#687086]">Banco</span>
                  <span className="text-[#181C2E] font-medium text-right">{settings.bankName}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#687086]">Beneficiário</span>
                  <span className="text-[#181C2E] font-medium text-right">{settings.beneficiary}</span>
                </div>
                <div className="pt-2 border-t border-slate-200/80">
                  <div className="text-xs text-[#687086]">IBAN</div>
                  <div className="mt-0.5 font-mono font-bold text-[#181C2E] tracking-wide break-all">
                    {settings.iban}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyIban}
                    className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#0097B2] hover:underline cursor-pointer"
                  >
                    {copiedIban ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> IBAN copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copiar IBAN
                      </>
                    )}
                  </button>
                </div>
                <div className="flex justify-between gap-4 pt-2 border-t border-slate-200/80">
                  <span className="text-[#687086]">Referência</span>
                  <span className="font-mono font-semibold text-[#181C2E]">{createdOrder.orderCode}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="font-bold text-[#687086]">Total a transferir</span>
                  <span className="font-mono font-bold text-[#181C2E] tabular-nums">
                    {formatKz(createdOrder.totals.moneyTotalKz)}
                  </span>
                </div>
              </div>

              <p className="text-xs text-[#687086] leading-relaxed">
                Transfira o valor exato e indique a referência do pedido. Depois, envie o comprovativo abaixo.
              </p>

              {/* Upload Zone */}
              {!selectedFile ? (
                <label className="block p-5 rounded-2xl border border-dashed border-[#0097B2] bg-white hover:bg-[#F6F8FA] transition-colors cursor-pointer">
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                  <div className="flex items-center gap-3 text-[#0097B2] font-display font-bold text-sm">
                    <Upload className="w-5 h-5" />
                    Carregar comprovativo
                  </div>
                  <p className="mt-1 text-xs text-[#687086]">
                    PDF, JPG ou PNG · Máximo 10 MB
                  </p>
                </label>
              ) : (
                <div className="p-4 rounded-2xl bg-[#F0F5FA] border border-slate-200 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-display font-bold text-[#181C2E]">
                    <FileText className="w-4 h-4 text-[#08783F]" />
                    <span className="truncate">✓ {selectedFile.fileName}</span>
                  </div>
                  <p className="text-xs text-[#687086] tabular-nums">
                    {selectedFile.mimeType === 'application/pdf' ? 'PDF' : 'Imagem'} ·{' '}
                    {formatBytes(selectedFile.sizeBytes)} · Pronto para enviar
                  </p>
                  <div className="flex items-center gap-4 pt-1 text-xs font-bold text-[#0097B2]">
                    <label className="cursor-pointer hover:underline">
                      <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png"
                        onChange={handleFileChange}
                        className="sr-only"
                      />
                      Substituir ficheiro
                    </label>
                    <button
                      type="button"
                      onClick={() => setSelectedFile(null)}
                      className="text-[#B63D36] hover:underline cursor-pointer"
                    >
                      Remover
                    </button>
                  </div>
                </div>
              )}

              {selectedFile && (
                <div className="p-3.5 rounded-2xl bg-[#FFF6DE] text-[#8A6100] space-y-1">
                  <div className="text-xs font-bold">O envio não confirma o pagamento.</div>
                  <div className="text-xs">
                    A compra será confirmada após validação do administrador.
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Drawer Footer CTA */}
        <div className="px-6 py-5 border-t border-slate-200 bg-white shrink-0 space-y-2">
          {step === 'review' && cart.length > 0 && (
            <>
              <button
                type="button"
                disabled={submitting || (paymentMethod === 'points' && user !== null && !hasEnoughPoints)}
                onClick={handleProceedCheckout}
                className="w-full py-3.5 px-6 rounded-xl bg-[#00BF63] hover:bg-[#00a857] disabled:bg-slate-200 disabled:text-slate-500 text-white font-display font-bold text-sm transition-colors cursor-pointer"
              >
                {!user
                  ? 'Entrar para finalizar compra'
                  : submitting
                    ? 'A processar pedido...'
                    : paymentMethod === 'points'
                      ? `Confirmar com ${formatPoints(totalPoints)}`
                      : 'Continuar para pagamento'}
              </button>
              {paymentMethod === 'points' && user && !hasEnoughPoints && (
                <p className="text-xs text-[#B63D36] text-center">
                  Saldo insuficiente ({formatPoints(user.pointsBalance)} disponíveis).
                </p>
              )}
            </>
          )}

          {step === 'transfer' && (
            <>
              <button
                type="button"
                disabled={!selectedFile || submitting}
                onClick={handleSendProof}
                className={`w-full py-3.5 px-6 rounded-xl font-display font-bold text-sm transition-colors cursor-pointer ${
                  selectedFile
                    ? 'bg-[#00BF63] hover:bg-[#00a857] text-white'
                    : 'bg-[#E5EAF0] text-[#687086] cursor-not-allowed'
                }`}
              >
                {submitting ? 'A enviar comprovativo...' : 'Enviar para validação'}
              </button>
              {!selectedFile && (
                <p className="text-xs text-[#687086] text-center">
                  Adicione um ficheiro para continuar.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
