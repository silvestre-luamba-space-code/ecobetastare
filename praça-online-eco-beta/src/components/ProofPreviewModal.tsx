import { useEffect, useState } from 'react';
import { X, FileText, Download } from 'lucide-react';
import { api } from '../lib/api.ts';

interface ProofPreviewModalProps {
  token: string;
  proofId: string;
  fileName: string;
  onClose: () => void;
}

export function ProofPreviewModal({
  token,
  proofId,
  fileName,
  onClose,
}: ProofPreviewModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    api
      .fetchProofBlobUrl(token, proofId)
      .then(({ url, mimeType: mt }) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
        setMimeType(mt);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Erro ao carregar ficheiro.');
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [token, proofId]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="proof-modal-title"
    >
      <div className="w-full max-w-2xl bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-2xl flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-3 min-w-0">
            <FileText className="w-5 h-5 text-[#0097B2] shrink-0" />
            <h3 id="proof-modal-title" className="text-base font-display font-bold text-[#181C2E] truncate">
              {fileName}
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {blobUrl && (
              <a
                href={blobUrl}
                download={fileName}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0097B2] bg-[#F0F5FA] rounded-lg hover:bg-slate-200/70 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Descarregar
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-[#687086] hover:text-[#181C2E] hover:bg-slate-100 transition-colors"
              aria-label="Fechar pré-visualização"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[#F6F8FA] p-6 flex items-center justify-center min-h-[360px]">
          {error && (
            <div className="text-center text-sm text-[#B63D36] bg-[#FFF0EE] px-4 py-3 rounded-xl">
              {error}
            </div>
          )}
          {!error && !blobUrl && (
            <div className="text-sm text-[#687086]">A carregar comprovativo...</div>
          )}
          {blobUrl && mimeType.startsWith('image/') && (
            <img
              src={blobUrl}
              alt={fileName}
              className="max-w-full max-h-[65vh] rounded-xl object-contain border border-slate-200 bg-white"
            />
          )}
          {blobUrl && mimeType === 'application/pdf' && (
            <iframe
              src={blobUrl}
              title={fileName}
              className="w-full h-[65vh] rounded-xl border border-slate-200 bg-white"
            />
          )}
        </div>
      </div>
    </div>
  );
}
