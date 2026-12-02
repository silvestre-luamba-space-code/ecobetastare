import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  QrCode,
  Scale,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import type { AgentSummary, DepositRequest, ValidationStep } from '../types';
import { QrMatrixSvg } from './QrMatrixSvg';

interface ValidationFlowModalProps {
  isOpen: boolean;
  initialRequest: DepositRequest | null;
  initialStep: ValidationStep;
  pointsPerGram: number;
  onClose: () => void;
  onCompleted: (updatedSummary: AgentSummary) => void;
}

export const ValidationFlowModal: React.FC<ValidationFlowModalProps> = ({
  isOpen,
  initialRequest,
  initialStep,
  pointsPerGram,
  onClose,
  onCompleted,
}) => {
  const [step, setStep] = useState<ValidationStep>(initialStep);
  const [activeDeposit, setActiveDeposit] = useState<DepositRequest | null>(
    initialRequest
  );
  const [codeInput, setCodeInput] = useState(
    initialRequest?.displayCode || ''
  );
  const [weightInput, setWeightInput] = useState(
    initialRequest ? String(initialRequest.estimatedWeightGrams) : ''
  );
  const [noteInput, setNoteInput] = useState('');
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectReason, setRejectReason] = useState(
    'Resíduos misturados com material não reciclável.'
  );
  const [awardedResult, setAwardedResult] = useState<{
    participantName: string;
    pointsEarned: number;
    weightGrams: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [proofFailed, setProofFailed] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setStep(initialStep);
    setActiveDeposit(initialRequest);
    setCodeInput(initialRequest?.displayCode || '');
    setWeightInput(
      initialRequest ? String(initialRequest.estimatedWeightGrams) : ''
    );
    setNoteInput('');
    setRejectMode(false);
    setError('');
    setAwardedResult(null);
    setProofFailed(false);
  }, [isOpen, initialRequest, initialStep]);

  if (!isOpen) return null;

  const numericWeight = Number(weightInput);
  const computedPoints =
    Number.isFinite(numericWeight) && numericWeight > 0
      ? Math.floor(numericWeight * pointsPerGram)
      : 0;

  const handleLookupCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.lookupCode(codeInput);
      const found: DepositRequest = {
        id: res.deposit.id,
        userId: '',
        participantName: res.deposit.participantName,
        participantType: res.deposit.participantType,
        material: res.deposit.material,
        description: res.deposit.description,
        estimatedWeightGrams: res.deposit.estimatedWeightGrams,
        status: 'pending',
        displayCode: res.deposit.displayCode,
        location: res.deposit.location,
        proofImage: res.deposit.proofImage,
        submittedLabel: res.deposit.submittedLabel,
        createdAt: res.deposit.createdAt,
        expiresAt: '',
      };
      setActiveDeposit(found);
      setWeightInput(String(found.estimatedWeightGrams));
      setStep('confirm');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Código QR inválido ou já validado.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    if (!activeDeposit) return;
    setError('');
    setLoading(true);
    try {
      const res = await api.rejectDeposit(activeDeposit.id, rejectReason);
      onCompleted(res.summary);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao rejeitar solicitação.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFinalizeValidation = async () => {
    if (!activeDeposit) return;
    setError('');
    setLoading(true);
    try {
      const res = await api.validateDeposit({
        validationCode: codeInput || activeDeposit.displayCode,
        weightGrams: numericWeight,
        note: noteInput,
      });
      setAwardedResult({
        participantName: res.deposit.participantName,
        pointsEarned: res.deposit.pointsEarned,
        weightGrams: res.deposit.weightGrams,
      });
      onCompleted(res.summary);
      setStep('success');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao finalizar validação.'
      );
    } finally {
      setLoading(false);
    }
  };

  const stepTitle: Record<ValidationStep, string> = {
    details: 'Detalhes do Pedido',
    scan: 'Validar Código QR',
    confirm: 'Resumo de Validação',
    credit: 'Crédito de Benefício',
    success: 'Validação Concluída',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#121223]/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="validation-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-[#F6F8FB] rounded-t-3xl sm:rounded-3xl border border-[#E5EAF1] shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="bg-white px-5 py-4 border-b border-[#ECF0F4] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {step !== 'details' && step !== 'success' && (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  if (step === 'scan' && activeDeposit) setStep('details');
                  else if (step === 'confirm') setStep('scan');
                  else if (step === 'credit') setStep('confirm');
                }}
                aria-label="Voltar ao passo anterior"
                className="w-10 h-10 rounded-full bg-[#ECF0F4] hover:bg-[#DCE4EE] flex items-center justify-center text-[#181C2E] transition-colors shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#0097B2] tracking-wide">
                ECO BETA · STARE BEACH
              </p>
              <h3
                id="validation-modal-title"
                className="font-display text-base font-bold text-[#181C2E] truncate"
              >
                {stepTitle[step]}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="w-10 h-10 rounded-full bg-[#F0F5FA] hover:bg-[#E2E8F0] flex items-center justify-center text-[#181C2E] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl bg-[#FF3326]/10 border border-[#FF3326]/20 px-4 py-3 flex items-start gap-2.5 text-xs font-medium text-[#B42318]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: DETAILS */}
          {step === 'details' && activeDeposit && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-[#ECF0F4] p-4 flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-full bg-[#0097B2]/12 text-[#0097B2] font-display font-bold text-base flex items-center justify-center shrink-0">
                  {activeDeposit.participantName
                    .split(' ')
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join('')}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display font-bold text-sm text-[#181C2E] truncate">
                    {activeDeposit.participantName}
                  </p>
                  <p className="text-xs text-[#646982] flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span>{activeDeposit.participantType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#0097B2]" />
                      {activeDeposit.location}
                    </span>
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#ECF0F4] p-4 space-y-3">
                <p className="font-display font-bold text-sm text-[#181C2E]">
                  Especificações do Resíduo
                </p>
                <div className="h-px bg-[#ECF0F4]" />
                <dl className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-[#646982]">Material</dt>
                    <dd className="font-semibold text-[#181C2E] text-right">
                      {activeDeposit.material}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-[#646982]">Peso Informado</dt>
                    <dd className="font-mono font-bold text-[#181C2E] tabular-nums">
                      {activeDeposit.estimatedWeightGrams.toLocaleString('pt-PT')} g
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-[#646982]">Data Envio</dt>
                    <dd className="font-mono text-[#181C2E] tabular-nums">
                      {activeDeposit.submittedLabel}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-[#646982]">Código QR</dt>
                    <dd className="font-mono font-bold text-[#0097B2] tabular-nums">
                      {activeDeposit.displayCode}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="bg-white rounded-2xl border border-[#ECF0F4] p-3">
                {activeDeposit.proofImage && !proofFailed ? (
                  <img
                    src={activeDeposit.proofImage}
                    alt={`Comprovação fotográfica de ${activeDeposit.material}`}
                    referrerPolicy="no-referrer"
                    onError={() => setProofFailed(true)}
                    className="w-full h-44 object-cover rounded-xl"
                  />
                ) : (
                  <div className="w-full h-36 rounded-xl bg-[#F0F5FA] flex flex-col items-center justify-center text-center p-4">
                    <QrCode className="w-8 h-8 text-[#A0A5BA] mb-2" />
                    <p className="text-xs font-medium text-[#646982]">
                      {activeDeposit.description}
                    </p>
                  </div>
                )}
              </div>

              {activeDeposit.status === 'pending' ? (
                !rejectMode ? (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setRejectMode(true)}
                      className="min-h-[48px] rounded-xl bg-white border border-[#FF3326] text-[#FF3326] hover:bg-[#FF3326]/5 font-display font-bold text-sm transition-colors cursor-pointer"
                    >
                      Rejeitar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCodeInput(activeDeposit.displayCode);
                        setStep('scan');
                      }}
                      className="min-h-[48px] rounded-xl bg-[#00BF63] hover:bg-[#00A857] text-white font-display font-bold text-sm transition-colors cursor-pointer"
                    >
                      Aprovar
                    </button>
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border border-[#FF3326]/30 p-4 space-y-3">
                    <label
                      htmlFor="reject-reason"
                      className="block text-xs font-bold text-[#181C2E]"
                    >
                      Motivo da rejeição
                    </label>
                    <textarea
                      id="reject-reason"
                      rows={2}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      className="w-full rounded-xl bg-[#F0F5FA] p-3 text-xs text-[#181C2E] focus:outline-none focus:ring-2 focus:ring-[#FF3326]"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setRejectMode(false)}
                        className="min-h-[44px] rounded-xl bg-[#F0F5FA] text-xs font-bold text-[#181C2E] cursor-pointer"
                      >
                        Voltar
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleReject}
                        className="min-h-[44px] rounded-xl bg-[#FF3326] hover:bg-[#E0281C] text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {loading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          'Confirmar Rejeição'
                        )}
                      </button>
                    </div>
                  </div>
                )
              ) : (
                <div className="bg-white rounded-2xl border border-[#ECF0F4] p-4 flex items-start gap-3">
                  {activeDeposit.status === 'validated' ? (
                    <>
                      <CheckCircle2 className="w-5 h-5 text-[#00BF63] shrink-0 mt-0.5" />
                      <div className="text-xs space-y-1">
                        <p className="font-bold text-[#181C2E]">
                          Pedido Aprovado ·{' '}
                          <span className="font-mono text-[#00BF63] tabular-nums">
                            +{(activeDeposit.pointsEarned || 0).toLocaleString('pt-PT')} PTS
                          </span>
                        </p>
                        <p className="text-[#646982]">
                          Peso validado:{' '}
                          <span className="font-mono tabular-nums font-semibold text-[#181C2E]">
                            {(activeDeposit.weightGrams || 0).toLocaleString('pt-PT')} g
                          </span>
                        </p>
                        {activeDeposit.validationNote && (
                          <p className="text-[#646982]">
                            Nota: {activeDeposit.validationNote}
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-5 h-5 text-[#FF3326] shrink-0 mt-0.5" />
                      <div className="text-xs space-y-1">
                        <p className="font-bold text-[#181C2E]">
                          Pedido Rejeitado
                        </p>
                        <p className="text-[#646982]">
                          {activeDeposit.rejectionReason ||
                            'Rejeitado na inspeção.'}
                        </p>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* STEP 2: SCANNER / CODE LOOKUP */}
          {step === 'scan' && (
            <form onSubmit={handleLookupCode} className="space-y-5">
              <div className="text-center">
                <h4 className="font-display text-lg font-bold text-[#181C2E]">
                  Validar Código QR
                </h4>
                <p className="text-xs text-[#646982] mt-1">
                  Insira ou confirme o código do utilizador para autenticar o depósito.
                </p>
              </div>

              <div className="w-56 h-56 mx-auto rounded-3xl bg-[#181C2E] relative overflow-hidden flex items-center justify-center p-6">
                <div className="absolute top-4 left-4 w-8 h-8 border-t-4 border-l-4 border-[#0097B2] rounded-tl-xl" />
                <div className="absolute top-4 right-4 w-8 h-8 border-t-4 border-r-4 border-[#0097B2] rounded-tr-xl" />
                <div className="absolute bottom-4 left-4 w-8 h-8 border-b-4 border-l-4 border-[#0097B2] rounded-bl-xl" />
                <div className="absolute bottom-4 right-4 w-8 h-8 border-b-4 border-r-4 border-[#0097B2] rounded-br-xl" />

                <div className="p-2.5 rounded-xl bg-white/95">
                  <QrMatrixSvg
                    value={codeInput}
                    size={112}
                  />
                </div>
                <div className="absolute left-5 right-5 h-0.5 bg-[#00BF63] shadow-[0_0_10px_#00BF63] animate-scan-beam" />
              </div>

              <div>
                <label
                  htmlFor="qr-code-input"
                  className="block text-xs font-medium text-[#646982] mb-1.5"
                >
                  Digite o código recebido se preferir:
                </label>
                <div className="relative">
                  <input
                    id="qr-code-input"
                    type="text"
                    required
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    placeholder="Introduza o código do QR"
                    className="w-full min-h-[52px] pl-4 pr-11 rounded-xl bg-white border border-[#E2E8F0] font-mono text-base font-bold text-[#181C2E] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                  />
                  {codeInput.trim().length >= 8 && (
                    <Check className="w-5 h-5 text-[#00BF63] absolute right-3.5 top-1/2 -translate-y-1/2" />
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || codeInput.trim().length < 8}
                className="w-full min-h-[48px] rounded-xl bg-[#00BF63] hover:bg-[#00A857] text-white font-display font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Consultando código...
                  </>
                ) : (
                  'Validar Código'
                )}
              </button>
            </form>
          )}

          {/* STEP 3: CONFIRM WEIGHT & SUMMARY */}
          {step === 'confirm' && activeDeposit && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-[#ECF0F4] p-5 space-y-4">
                <div>
                  <span className="text-xs text-[#646982]">Utilizador</span>
                  <p className="font-display font-bold text-base text-[#181C2E] mt-0.5">
                    {activeDeposit.participantName}
                  </p>
                </div>
                <div className="h-px bg-[#ECF0F4]" />
                <div>
                  <span className="text-xs text-[#646982]">
                    Material Reciclado
                  </span>
                  <p className="font-display font-bold text-base text-[#181C2E] mt-0.5">
                    {activeDeposit.material}
                  </p>
                </div>
                <div className="h-px bg-[#ECF0F4]" />
                <div>
                  <label
                    htmlFor="validated-weight"
                    className="flex items-center justify-between text-xs text-[#646982] mb-1.5"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#181C2E]">
                      <Scale className="w-3.5 h-3.5 text-[#0097B2]" />
                      Peso Validado na Balança (gramas)
                    </span>
                    <span className="font-mono tabular-nums">
                      {(Number.isFinite(numericWeight) && numericWeight > 0
                        ? numericWeight / 1000
                        : 0
                      ).toFixed(2)}{' '}
                      Kg
                    </span>
                  </label>
                  <input
                    id="validated-weight"
                    type="number"
                    min={1}
                    max={100000}
                    step={1}
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#F0F5FA] font-mono text-base font-bold tabular-nums text-[#181C2E] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                  />
                </div>
                <div className="h-px bg-[#ECF0F4]" />
                <div>
                  <label
                    htmlFor="validation-note"
                    className="block text-xs text-[#646982] mb-1.5"
                  >
                    Nota de validação (opcional)
                  </label>
                  <input
                    id="validation-note"
                    type="text"
                    maxLength={240}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Ex: Garrafas prensadas e limpas"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F0F5FA] text-xs text-[#181C2E] placeholder:text-[#A0A5BA] focus:outline-none focus:ring-2 focus:ring-[#0097B2]"
                  />
                </div>
                <div className="h-px bg-[#ECF0F4]" />
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs text-[#646982]">
                    Pontos a Atribuir
                  </span>
                  <span className="font-mono text-xl font-bold text-[#00BF63] tabular-nums">
                    {computedPoints.toLocaleString('pt-PT')} PTS
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={computedPoints <= 0}
                onClick={() => {
                  setError('');
                  setStep('credit');
                }}
                className="w-full min-h-[48px] rounded-xl bg-[#00BF63] hover:bg-[#00A857] text-white font-display font-bold text-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                Confirmar
              </button>

              <button
                type="button"
                onClick={() => setStep('details')}
                className="w-full min-h-[44px] rounded-xl text-[#FF3326] hover:bg-[#FF3326]/5 font-display font-bold text-sm transition-colors cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}

          {/* STEP 4: CREDIT BENEFIT */}
          {step === 'credit' && activeDeposit && (
            <div className="space-y-5">
              <div className="bg-[#181C2E] rounded-2xl p-6 text-center text-white space-y-3">
                <div className="w-16 h-16 rounded-full bg-[#0097B2]/20 mx-auto flex items-center justify-center">
                  <Award className="w-8 h-8 text-[#0097B2]" />
                </div>
                <p className="text-sm text-slate-300">Pronto para atribuição</p>
                <p className="font-mono text-3xl font-bold text-[#00BF63] tabular-nums">
                  {computedPoints.toLocaleString('pt-PT')} PTS
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-[#ECF0F4] p-4 space-y-2.5">
                <p className="font-display font-bold text-sm text-[#181C2E]">
                  Destinatário
                </p>
                <div className="h-px bg-[#ECF0F4]" />
                <p className="font-display font-bold text-base text-[#0097B2]">
                  {activeDeposit.participantName}
                </p>
                <p className="text-xs text-[#646982]">
                  Conta de destino vinculada via QR Code{' '}
                  <span className="font-mono font-semibold text-[#181C2E]">
                    {codeInput || activeDeposit.displayCode}
                  </span>{' '}
                  validado com sucesso.
                </p>
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleFinalizeValidation}
                  className="w-full min-h-[48px] rounded-xl bg-[#00BF63] hover:bg-[#00A857] text-white font-display font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creditando pontos...
                    </>
                  ) : (
                    'Finalizar Validação'
                  )}
                </button>
                <p className="text-center text-xs text-[#646982]">
                  Esta ação creditará instantaneamente os pontos na carteira do utilizador.
                </p>
              </div>
            </div>
          )}

          {/* STEP 5: SUCCESS */}
          {step === 'success' && awardedResult && (
            <div className="bg-white rounded-3xl border border-[#ECF0F4] p-5 space-y-5 text-center">
              <div className="h-36 rounded-2xl bg-gradient-to-br from-[#0097B2] to-[#00BF63] flex items-center justify-center text-white">
                <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center">
                  <Check className="w-9 h-9 text-white" />
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-display text-2xl font-bold text-[#181C2E]">
                  Validação Concluída!
                </h4>
                <p className="font-mono text-xl font-bold text-[#00BF63] tabular-nums">
                  + {awardedResult.pointsEarned.toLocaleString('pt-PT')} PTS
                </p>
                <p className="text-xs text-[#646982]">
                  Utilizador beneficiado:{' '}
                  <span className="font-bold text-[#181C2E]">
                    {awardedResult.participantName}
                  </span>{' '}
                  ·{' '}
                  <span className="font-mono tabular-nums">
                    {awardedResult.weightGrams.toLocaleString('pt-PT')} g
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[48px] rounded-xl bg-[#0097B2] hover:bg-[#007F96] text-white font-display font-bold text-sm transition-colors cursor-pointer"
              >
                Fechar e Atualizar Painel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
