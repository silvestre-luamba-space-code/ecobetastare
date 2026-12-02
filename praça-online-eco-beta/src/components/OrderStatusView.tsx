import { useState, type ChangeEvent } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  Upload,
  FileText,
  ChevronRight,
  Copy,
  Check,
  MapPin,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatBytes, formatDateTime, formatKz, formatPoints } from '../lib/format.ts';
import { ProofPreviewModal } from './ProofPreviewModal.tsx';
import type { BankSettings, Order } from '../types.ts';

interface OrderStatusViewProps {
  orders: Order[];
  selectedOrderId: string | null;
  onSelectOrder: (orderId: string) => void;
  token: string | null;
  settings: BankSettings;
  onOrderUpdated: (order: Order) => void;
  onBackToCatalog: () => void;
  onRequestAuth: () => void;
}

function getStatusLabel(order: Order): { label: string; colorClass: string } {
  if (order.paymentMethod === 'points' || order.paymentStatus === 'approved') {
    return { label: '✓ Compra confirmada', colorClass: 'text-[#08783F]' };
  }
  if (order.paymentStatus === 'review') {
    return { label: '◷ Em análise', colorClass: 'text-[#8A6100]' };
  }
  if (order.paymentStatus === 'rejected') {
    return { label: '! Comprovativo recusado', colorClass: 'text-[#B63D36]' };
  }
  return { label: 'Aguarda comprovativo', colorClass: 'text-[#0097B2]' };
}

export function OrderStatusView({
  orders,
  selectedOrderId,
  onSelectOrder,
  token,
  settings,
  onOrderUpdated,
  onBackToCatalog,
  onRequestAuth,
}: OrderStatusViewProps) {
  const [selectedFile, setSelectedFile] = useState<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    dataBase64: string;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedIban, setCopiedIban] = useState(false);
  const [previewProof, setPreviewProof] = useState<{ proofId: string; fileName: string } | null>(null);

  if (!token) {
    return (
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="text-2xl font-display font-bold text-[#181C2E]">
          Acompanhe os seus pedidos
        </h1>
        <p className="mt-2 text-sm text-[#687086] max-w-md mx-auto">
          Entre com o seu número de telefone ECO BETA para consultar o estado dos pagamentos, enviar comprovativos e acompanhar entregas em Luanda.
        </p>
        <button
          type="button"
          onClick={onRequestAuth}
          className="mt-6 px-6 py-3 rounded-xl bg-[#267773] hover:bg-[#1e605d] text-white font-display font-bold text-sm transition-colors cursor-pointer"
        >
          Entrar na minha conta
        </button>
      </section>
    );
  }

  const activeOrder =
    orders.find((o) => o.id === selectedOrderId) || orders[0] || null;

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
      setError('Formato não suportado. Envie PDF, JPG ou PNG.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('O ficheiro excede o máximo permitido de 10 MB.');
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

  async function handleReupload() {
    if (!token || !activeOrder || !selectedFile) return;
    setError(null);
    setUploading(true);
    try {
      const res = await api.uploadOrderProof(token, activeOrder.id, {
        fileName: selectedFile.fileName,
        mimeType: selectedFile.mimeType,
        dataBase64: selectedFile.dataBase64,
      });
      onOrderUpdated(res.order);
      setSelectedFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao reenviar comprovativo.');
    } finally {
      setUploading(false);
    }
  }

  function handleCopyIban() {
    navigator.clipboard?.writeText(settings.iban).catch(() => {});
    setCopiedIban(true);
    setTimeout(() => setCopiedIban(false), 2000);
  }

  if (!activeOrder) {
    return (
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="text-2xl font-display font-bold text-[#181C2E]">
          Ainda não tem pedidos registados
        </h1>
        <p className="mt-2 text-sm text-[#687086]">
          Explore o catálogo da Praça Online e faça a sua primeira encomenda com pontos ou transferência bancária.
        </p>
        <button
          type="button"
          onClick={onBackToCatalog}
          className="mt-6 px-6 py-3 rounded-xl bg-[#00BF63] hover:bg-[#00a857] text-white font-display font-bold text-sm transition-colors cursor-pointer"
        >
          Explorar Catálogo
        </button>
      </section>
    );
  }

  const isConfirmed =
    activeOrder.paymentMethod === 'points' || activeOrder.paymentStatus === 'approved';
  const isReview = activeOrder.paymentStatus === 'review';
  const isRejected = activeOrder.paymentStatus === 'rejected';
  const isPendingUpload =
    activeOrder.paymentMethod === 'manual' && activeOrder.paymentStatus === 'pending';

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <div className="text-xs font-display font-bold uppercase tracking-wider text-[#0097B2]">
            Estado do pagamento e acompanhamento
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-display font-bold text-[#181C2E]">
            Meus Pedidos
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackToCatalog}
          className="px-4 py-2.5 rounded-xl bg-[#F0F5FA] hover:bg-slate-200/70 text-sm font-display font-bold text-[#181C2E] transition-colors cursor-pointer"
        >
          Continuar a explorar
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Order List */}
        <div className="lg:col-span-4 space-y-3">
          {orders.map((order) => {
            const statusInfo = getStatusLabel(order);
            const selected = order.id === activeOrder.id;
            return (
              <button
                key={order.id}
                type="button"
                onClick={() => {
                  onSelectOrder(order.id);
                  setSelectedFile(null);
                  setError(null);
                }}
                className={`w-full text-left p-4 rounded-2xl border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#F0F5FA] border-[#0097B2]'
                    : 'bg-white border-slate-200 hover:bg-[#F6F8FA]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-xs text-[#0097B2]">
                    PEDIDO #{order.orderCode}
                  </span>
                  <span className={`text-xs font-bold ${statusInfo.colorClass}`}>
                    {statusInfo.label}
                  </span>
                </div>
                <div className="mt-2 text-sm font-display font-bold text-[#181C2E] truncate">
                  {order.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-[#687086] tabular-nums">
                  <span>{formatDateTime(order.createdAt)}</span>
                  <span className="font-mono font-semibold text-[#181C2E]">
                    {order.paymentMethod === 'points'
                      ? formatPoints(order.totals.points)
                      : formatKz(order.totals.moneyTotalKz)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Active Order Detail matching Figma Payment States */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#0097B2]">
              PEDIDO #{activeOrder.orderCode}
            </span>
            <span className="text-xs text-[#687086]">
              Atualizado em {formatDateTime(activeOrder.updatedAt)}
            </span>
          </div>

          {/* State Banner */}
          {isReview && (
            <div className="p-6 rounded-2xl bg-[#FFF6DE] text-center space-y-2">
              <Clock className="w-10 h-10 text-[#8A6100] mx-auto" strokeWidth={1.75} />
              <h2 className="text-xl sm:text-2xl font-display font-bold text-[#181C2E]">
                Pagamento em análise
              </h2>
              <p className="text-sm text-[#687086] max-w-md mx-auto">
                Recebemos o seu comprovativo. Aguarde a validação do administrador.
              </p>
            </div>
          )}

          {isConfirmed && (
            <div className="p-6 rounded-2xl bg-[#E8F9EF] text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-[#08783F] mx-auto" strokeWidth={1.75} />
              <h2 className="text-xl sm:text-2xl font-display font-bold text-[#181C2E]">
                Compra confirmada!
              </h2>
              <p className="text-sm text-[#687086] max-w-md mx-auto">
                {activeOrder.paymentMethod === 'points'
                  ? 'Pagamento com pontos Eco Beta debitado com sucesso. O seu pedido está pronto para preparação.'
                  : 'O pagamento foi validado pelo administrador. O seu pedido pode avançar.'}
              </p>
            </div>
          )}

          {isRejected && (
            <div className="p-6 rounded-2xl bg-[#FFF0EE] text-center space-y-2">
              <AlertCircle className="w-10 h-10 text-[#B63D36] mx-auto" strokeWidth={1.75} />
              <h2 className="text-xl sm:text-2xl font-display font-bold text-[#181C2E]">
                Comprovativo recusado
              </h2>
              <p className="text-sm text-[#687086] max-w-md mx-auto">
                Não foi possível validar o pagamento. Corrija o comprovativo para continuar.
              </p>
            </div>
          )}

          {isPendingUpload && (
            <div className="p-6 rounded-2xl bg-[#F0F5FA] text-center space-y-2">
              <Upload className="w-10 h-10 text-[#0097B2] mx-auto" strokeWidth={1.75} />
              <h2 className="text-xl sm:text-2xl font-display font-bold text-[#181C2E]">
                Aguarda comprovativo de transferência
              </h2>
              <p className="text-sm text-[#687086] max-w-md mx-auto">
                Efetue a transferência com a referência #{activeOrder.orderCode} e anexe o comprovativo abaixo.
              </p>
            </div>
          )}

          {/* Order Summary Card */}
          <div className="p-5 rounded-2xl bg-[#F0F5FA] space-y-3 text-sm">
            <h3 className="font-display font-bold text-base text-[#181C2E]">
              Resumo do pedido
            </h3>
            <div className="flex justify-between gap-4">
              <span className="text-[#687086]">Produto</span>
              <span className="font-bold text-[#181C2E] text-right">
                {activeOrder.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#687086]">Total</span>
              <span className="font-mono font-bold text-[#181C2E] tabular-nums text-right">
                {activeOrder.paymentMethod === 'points'
                  ? formatPoints(activeOrder.totals.points)
                  : formatKz(activeOrder.totals.moneyTotalKz)}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#687086]">Método</span>
              <span className="font-bold text-[#181C2E] text-right">
                {activeOrder.paymentMethod === 'points' ? 'Pontos Eco Beta' : 'Transferência'}
              </span>
            </div>
            {activeOrder.proof && (
              <>
                <div className="flex justify-between gap-4">
                  <span className="text-[#687086]">Comprovativo</span>
                  <span className="font-bold text-[#181C2E] tabular-nums text-right">
                    {activeOrder.proof.mimeType === 'application/pdf' ? 'PDF' : 'Imagem'} ·{' '}
                    {formatBytes(activeOrder.proof.sizeBytes)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewProof({
                      proofId: activeOrder.proof!.proofId,
                      fileName: activeOrder.proof!.fileName,
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#0097B2] hover:underline cursor-pointer pt-1"
                >
                  Ver comprovativo <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>

          {/* State-Specific Details */}
          {isReview && (
            <div className="space-y-2.5 pt-1">
              <h3 className="font-display font-bold text-base text-[#181C2E]">
                O que acontece agora?
              </h3>
              <div className="text-sm font-bold text-[#08783F]">
                1. Comprovativo recebido
              </div>
              <div className="text-sm font-bold text-[#8A6100]">
                2. Administrador verifica a transferência
              </div>
              <div className="text-sm text-[#687086]">
                3. Compra confirmada após aprovação
              </div>
              <p className="text-xs text-[#687086] pt-1">
                Será notificado assim que houver uma decisão. Não precisa de fazer uma nova transferência.
              </p>
            </div>
          )}

          {isConfirmed && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="p-4 rounded-2xl bg-[#F6F8FA] space-y-1.5">
                <div className="text-sm font-bold text-[#08783F]">✓ Pagamento aprovado</div>
                <div className="text-sm font-bold text-[#08783F]">✓ Pedido confirmado</div>
                <p className="text-xs text-[#687086] pt-1">
                  Próximo passo: preparação do pedido.
                  {activeOrder.reviewedBy ? ` Validado por ${activeOrder.reviewedBy}.` : ''}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F6F8FA] space-y-1.5">
                <div className="text-sm font-display font-bold text-[#181C2E] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#0097B2]" />
                  Entrega
                </div>
                <p className="text-xs text-[#687086] leading-relaxed">
                  {activeOrder.deliveryType === 'delivery' && activeOrder.address
                    ? `${activeOrder.address.province} · ${activeOrder.address.municipality} — ${activeOrder.address.street}`
                    : settings.pickupLocation}
                </p>
              </div>
            </div>
          )}

          {(isRejected || isPendingUpload) && (
            <div className="space-y-4">
              {isRejected && activeOrder.paymentRejectionReason && (
                <div className="p-4 rounded-2xl bg-[#FFF0EE] space-y-1.5">
                  <div className="text-sm font-display font-bold text-[#B63D36]">
                    Motivo indicado pelo administrador
                  </div>
                  <p className="text-sm text-[#181C2E] leading-relaxed">
                    {activeOrder.paymentRejectionReason}
                  </p>
                </div>
              )}

              {isPendingUpload && (
                <div className="p-4 rounded-2xl bg-[#F0F5FA] space-y-2 text-xs">
                  <div className="font-bold text-[#181C2E]">
                    Dados BAI: {settings.beneficiary} · IBAN {settings.iban}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyIban}
                    className="inline-flex items-center gap-1 font-bold text-[#0097B2] hover:underline cursor-pointer"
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
              )}

              {error && (
                <div className="p-3 rounded-xl bg-[#FFF0EE] text-[#B63D36] text-xs font-medium">
                  {error}
                </div>
              )}

              {!selectedFile ? (
                <label className="block p-5 rounded-2xl border border-[#0097B2] bg-white hover:bg-[#F6F8FA] transition-colors cursor-pointer">
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                  <div className="flex items-center gap-2.5 text-sm font-display font-bold text-[#0097B2]">
                    <Upload className="w-4 h-4" />
                    {isRejected ? 'Carregar novo comprovativo' : 'Carregar comprovativo'}
                  </div>
                  <p className="mt-1 text-xs text-[#687086]">
                    PDF, JPG ou PNG · Máximo 10 MB
                  </p>
                </label>
              ) : (
                <div className="p-4 rounded-2xl bg-[#F0F5FA] space-y-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#181C2E]">
                    <FileText className="w-4 h-4 text-[#08783F]" />
                    <span>✓ {selectedFile.fileName}</span>
                  </div>
                  <p className="text-xs text-[#687086] tabular-nums">
                    {formatBytes(selectedFile.sizeBytes)} · Pronto para reenviar
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedFile(null)}
                    className="text-xs font-bold text-[#B63D36] hover:underline cursor-pointer"
                  >
                    Remover ficheiro
                  </button>
                </div>
              )}

              {isRejected && (
                <p className="text-xs text-[#687086]">
                  Não volte a transferir se já efetuou o pagamento. Envie apenas um novo comprovativo.
                </p>
              )}

              <button
                type="button"
                disabled={!selectedFile || uploading}
                onClick={handleReupload}
                className={`w-full py-3.5 px-6 rounded-xl font-display font-bold text-sm transition-colors cursor-pointer ${
                  selectedFile
                    ? 'bg-[#00BF63] hover:bg-[#00a857] text-white'
                    : 'bg-[#E5EAF0] text-[#687086] cursor-not-allowed'
                }`}
              >
                {uploading
                  ? 'A enviar...'
                  : isRejected
                    ? 'Reenviar para validação'
                    : 'Enviar para validação'}
              </button>
            </div>
          )}
        </div>
      </div>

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
