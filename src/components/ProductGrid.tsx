import { MessageCircle } from 'lucide-react';
import { getDictionary } from '../i18n';
import type { Language, Product, ProductSize } from '../types/catalog';
import { buildWhatsAppOrderUrl } from '../utils/format';
import { ArabesquePattern, PointedArchMotif } from './ArabesqueMotifs';
import { ProductCard } from './ProductCard';

interface ProductGridProps {
  lang: Language;
  products: Product[];
  loading: boolean;
  hasAnyProducts: boolean;
  whatsappNumber: string;
  onOpenDetail: (product: Product) => void;
  onQuickAdd: (product: Product, size: ProductSize) => void;
  onResetFilters?: () => void;
}

export function ProductGrid({
  lang,
  products,
  loading,
  hasAnyProducts,
  whatsappNumber,
  onOpenDetail,
  onQuickAdd,
  onResetFilters,
}: ProductGridProps) {
  const t = getDictionary(lang);

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="relative overflow-hidden rounded-[20px] border border-[rgba(18,13,10,0.09)] bg-white"
          >
            <div className="relative aspect-square w-full animate-pulse bg-[#F4EFE6]" />
            <div className="p-4 sm:p-5">
              <div className="h-3 w-1/3 animate-pulse rounded bg-[#F4EFE6]" />
              <div className="mt-2 h-4 w-3/4 animate-pulse rounded bg-[#F4EFE6]" />
              <div className="mt-2 h-3 w-full animate-pulse rounded bg-[#F4EFE6]" />
              <div className="mt-4 h-11 w-full animate-pulse rounded-[12px] bg-[#F4EFE6]" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    if (!hasAnyProducts) {
      const whatsappUrl = buildWhatsAppOrderUrl(
        whatsappNumber,
        lang === 'ar'
          ? 'السلام عليكم، أود الاستفسار عن عطوراتكم المتوفرة.'
          : 'Bonjour, je souhaite connaître les parfums disponibles.',
      );

      return (
        <div className="relative overflow-hidden rounded-[24px] border border-[#C9A44C]/30 bg-white px-6 py-14 text-center soft-shadow">
          <ArabesquePattern opacity={0.05} />
          <div
            aria-hidden="true"
            className="pointer-events-none mx-auto mb-4 flex justify-center opacity-50"
          >
            <PointedArchMotif className="h-20 w-36" />
          </div>
          <h3 className="relative font-display text-2xl sm:text-3xl font-semibold text-[#120D0A]">
            {t.collection.emptyCatalogTitle}
          </h3>
          <p className="relative mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#6B615A]">
            {t.collection.emptyCatalogBody}
          </p>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-glow-gold relative mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] bg-[#C9A44C] px-6 py-2.5 text-sm font-semibold text-[#120D0A] active:scale-[0.98]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>{t.collection.emptyCatalogCta}</span>
          </a>
        </div>
      );
    }

    return (
      <div className="relative overflow-hidden rounded-[20px] border border-[rgba(18,13,10,0.10)] bg-white px-6 py-12 text-center">
        <ArabesquePattern opacity={0.05} />
        <div
          aria-hidden="true"
          className="pointer-events-none mx-auto mb-3 flex justify-center opacity-40"
        >
          <PointedArchMotif className="h-16 w-28" />
        </div>
        <p className="relative font-display text-xl font-medium text-[#120D0A]">
          {t.collection.noResults}
        </p>
        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="btn-glow-gold relative mt-5 inline-flex min-h-[44px] items-center justify-center rounded-[12px] bg-[#C9A44C] px-5 py-2.5 text-sm font-semibold text-[#120D0A] active:scale-[0.98]"
          >
            {t.collection.resetFilters}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          lang={lang}
          onOpenDetail={onOpenDetail}
          onQuickAdd={onQuickAdd}
        />
      ))}
    </div>
  );
}
