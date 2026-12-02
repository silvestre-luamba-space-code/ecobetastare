import { useState } from 'react';
import { ArrowLeft, Clock, Minus, Plus, Star, Truck, AlertTriangle, Check } from 'lucide-react';
import { ProductVisual } from './ProductVisual.tsx';
import { formatKz, formatPointsDecimal } from '../lib/format.ts';
import type { BankSettings, Product } from '../types.ts';

interface ProductDetailViewProps {
  product: Product;
  settings: BankSettings;
  onBack: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export function ProductDetailView({
  product,
  settings,
  onBack,
  onAddToCart,
}: ProductDetailViewProps) {
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const maxQty = Math.max(1, Math.min(product.stock, 50));
  const totalPoints = product.pricePoints * quantity;
  const totalKz = product.priceMoneyKz * quantity;

  function handleAdd() {
    onAddToCart(product, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#181C2E] hover:text-[#0097B2] transition-colors mb-6 cursor-pointer"
      >
        <span className="w-9 h-9 rounded-full bg-[#ECF0F4] flex items-center justify-center">
          <ArrowLeft className="w-4 h-4" />
        </span>
        Detalhes do Produto e Carrinho
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left: Product Gallery & Composition */}
        <div className="lg:col-span-7 space-y-6">
          <div className="aspect-[4/3] rounded-3xl overflow-hidden bg-[#F6F8FA] border border-slate-200/80">
            <ProductVisual
              image={product.image}
              name={product.name}
              category={product.category}
            />
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-[#181C2E] pt-1">
            <div className="inline-flex items-center gap-1.5 font-bold tabular-nums">
              <Star className="w-4 h-4 text-[#0097B2] fill-[#0097B2]" />
              {product.rating.toFixed(1)}
            </div>
            <div className="inline-flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#0097B2]" />
              <span className="tabular-nums">
                {product.deliveryFeeKz === 0 ? 'Levantamento grátis' : `${formatKz(product.deliveryFeeKz)} entrega`}
              </span>
            </div>
            <div className="inline-flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#0097B2]" />
              <span>{product.prepTime}</span>
            </div>
          </div>

          {(product.ingredients.length > 0 || product.allergens.length > 0) && (
            <div className="pt-4 border-t border-slate-200">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#32343E] mb-4">
                Contém & Composição
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {product.ingredients.map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-2.5 text-sm text-[#687086]"
                  >
                    <span className="w-7 h-7 rounded-full bg-[#FFEBE4] text-[#FB6D3A] flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                    <span className="truncate">{item}</span>
                  </div>
                ))}
                {product.allergens.map((allergen) => (
                  <div
                    key={allergen}
                    className="flex items-center gap-2.5 text-sm text-[#8A6100]"
                  >
                    <span className="w-7 h-7 rounded-full bg-[#FFF6DE] text-[#8A6100] flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-3.5 h-3.5" />
                    </span>
                    <span className="truncate">{allergen}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5 bg-[#F0F5FA] rounded-3xl p-6 sm:p-8 lg:sticky lg:top-8">
          <div className="text-xs text-[#687086] flex items-center gap-2">
            <span>{product.category}</span>
            <span aria-hidden="true">·</span>
            <span>{product.vendor}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{product.stock} em stock</span>
          </div>

          <h1 className="mt-2 text-2xl sm:text-3xl font-display font-bold text-[#181C2E] text-balance">
            {product.name}
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-[#687086]">
            {product.description}
          </p>

          <div className="mt-6 pt-6 border-t border-slate-200/80 space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-xs uppercase tracking-wide text-[#687086]">
                Total em Pontos
              </span>
              <span className="text-2xl font-display font-bold text-[#181C2E] tabular-nums">
                {formatPointsDecimal(totalPoints)}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-xs uppercase tracking-wide text-[#687086]">
                Ou por Transferência
              </span>
              <span className="text-base font-mono font-semibold text-[#0097B2] tabular-nums">
                {formatKz(totalKz)}
              </span>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between bg-white rounded-2xl px-4 py-3 border border-slate-200/70">
            <span className="text-sm font-medium text-[#181C2E]">Quantidade</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                className="w-9 h-9 rounded-full bg-[#F0F5FA] hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center text-[#181C2E] transition-colors cursor-pointer"
                aria-label="Diminuir quantidade"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-6 text-center font-mono font-bold text-base text-[#181C2E] tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                disabled={quantity >= maxQty}
                className="w-9 h-9 rounded-full bg-[#F0F5FA] hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center text-[#181C2E] transition-colors cursor-pointer"
                aria-label="Aumentar quantidade"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={product.stock < 1}
            onClick={handleAdd}
            className={`mt-6 w-full py-4 px-6 rounded-xl font-display font-bold text-sm uppercase tracking-wide text-white transition-colors cursor-pointer ${
              addedFeedback
                ? 'bg-[#08783F]'
                : 'bg-[#00BF63] hover:bg-[#00a857] disabled:bg-slate-300 disabled:cursor-not-allowed'
            }`}
          >
            {product.stock < 1
              ? 'Produto Esgotado'
              : addedFeedback
                ? 'Adicionado ao carrinho ✓'
                : 'Adicionar ao carrinho'}
          </button>

          <p className="mt-4 text-xs text-[#687086] leading-relaxed">
            Pagamentos com pontos ECO BETA estão disponíveis para levantamento presencial
            {settings.pickupLocation ? ` em ${settings.pickupLocation}` : ' no local a confirmar'}.
            {settings.deliveryFeeKz > 0
              ? ` A entrega ao domicílio tem uma taxa de ${formatKz(settings.deliveryFeeKz)}.`
              : ''}
          </p>
        </div>
      </div>
    </section>
  );
}
