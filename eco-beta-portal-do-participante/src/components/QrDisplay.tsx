import { Check, Copy, QrCode } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

interface QrDisplayProps {
  value: string;
  size?: number;
}

export function QrDisplay({ value, size = 180 }: QrDisplayProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      color: {
        dark: '#121223',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="rounded-2xl bg-white p-3 border border-slate-200 shadow-sm">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`Código QR ${value}`}
            width={size}
            height={size}
            referrerPolicy="no-referrer"
            className="block rounded-lg"
          />
        ) : (
          <div
            style={{ width: size, height: size }}
            className="flex flex-col items-center justify-center rounded-lg bg-slate-50 text-slate-500"
          >
            <QrCode className="h-10 w-10 mb-2 text-[#0097B2]" />
            <span className="text-xs font-mono-tabular px-2 text-center break-all">
              {value}
            </span>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#181C2E] hover:bg-slate-50 active:scale-[0.98] transition-all cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="h-4 w-4 text-[#059C6A]" />
            <span>Código copiado</span>
          </>
        ) : (
          <>
            <Copy className="h-4 w-4 text-[#0097B2]" />
            <span className="font-mono-tabular">{value}</span>
          </>
        )}
      </button>
    </div>
  );
}
