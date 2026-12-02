import { useState } from 'react';
import { Package } from 'lucide-react';

interface ProductVisualProps {
  image: string | null | undefined;
  name: string;
  category?: string;
  className?: string;
}

export function ProductVisual({
  image,
  name,
  category = 'ECO BETA',
  className = '',
}: ProductVisualProps) {
  const [failed, setFailed] = useState(false);

  if (image && !failed) {
    return (
      <img
        src={image}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center bg-[#F0F5FA] text-[#181C2E] p-6 select-none ${className}`}
      aria-label={name}
    >
      <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mb-3 text-[#0097B2]">
        <Package className="w-8 h-8" strokeWidth={1.75} />
      </div>
      <span className="text-[11px] font-medium uppercase tracking-wider text-[#687086]">
        {category}
      </span>
      <span className="mt-1 text-sm font-display font-semibold text-center text-[#181C2E] line-clamp-2">
        {name}
      </span>
    </div>
  );
}
