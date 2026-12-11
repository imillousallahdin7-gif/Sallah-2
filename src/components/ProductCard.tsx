import { getDictionary } from '../i18n';
import type { Language, Product, ProductSize } from '../types/catalog';
import {
  formatPrice,
  getDisplayPriceInfo,
  getLocalizedText,
  hasValidOldPrice,
  stripMarkdown,
} from '../utils/format';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  lang: Language;
  onOpenDetail: (product: Product) => void;
  onQuickAdd: (product: Product, size: ProductSize) => void;
}

export function ProductCard({
  product,
  lang,
  onOpenDetail,
  onQuickAdd,
}: ProductCardProps) {
  const t = getDictionary(lang);
  const title = getLocalizedText(product.nameFr, product.nameAr, lang);
  const rawDesc = getLocalizedText(product.descriptionFr, product.descriptionAr, lang);
  const description = stripMarkdown(rawDesc);

  const { shownSize, hasMultipleDifferingPrices, allOutOfStock } = getDisplayPriceInfo(
    product.sizes,
  );
  const showOldPrice = hasValidOldPrice(shownSize);
  const hasMultipleSizes = product.sizes.length > 1;

  const currentPriceStr = shownSize ? formatPrice(shownSize.price, lang) : '';
  const oldPriceStr =
    showOldPrice && shownSize?.oldPrice ? formatPrice(shownSize.oldPrice, lang) : '';

  const handleAction = () => {
    if (allOutOfStock || !shownSize) {
      onOpenDetail(product);
      return;
    }
    if (!hasMultipleSizes) {
      onQuickAdd(product, shownSize);
    } else {
      onOpenDetail(product);
    }
  };

  const previewNotes = (product.notes ?? []).slice(0, 3).join(' · ');
  const primaryHeading = title || product.brand || t.storeName;
  const showBrandEyebrow = Boolean(product.brand && title);
  const discountPercent =
    showOldPrice && shownSize?.oldPrice && shownSize.oldPrice > shownSize.price
      ? Math.round(((shownSize.oldPrice - shownSize.price) / shownSize.oldPrice) * 100)
      : 0;
  const sizeHint =
    product.sizes.length > 1
      ? lang === 'ar'
        ? `${product.sizes.length} أحجام`
        : `${product.sizes.length} formats`
      : shownSize?.label ?? '';

  return (
    <article className="group flex flex-col overflow-hidden rounded-[20px] border border-[rgba(18,13,10,0.09)] bg-white transition-all duration-300 md:hover:-translate-y-1 md:hover:border-[#C9A44C]/45 md:hover:shadow-[0_14px_32px_rgba(18,13,10,0.07)]">
      <button
        type="button"
        onClick={() => onOpenDetail(product)}
        className="relative aspect-square w-full overflow-hidden bg-[radial-gradient(circle_at_50%_42%,#FAF6EE_0%,#EFE8DA_100%)] p-4 sm:p-6 text-start focus-visible:outline-offset-[-2px]"
        aria-label={primaryHeading}
      >
        <ProductImage
          src={product.images[0]}
          alt={primaryHeading}
          width={400}
          height={400}
          className={`h-full w-full object-contain transition-transform duration-300 ease-out md:group-hover:scale-[1.04] ${
            allOutOfStock ? 'opacity-60' : ''
          }`}
        />
        {allOutOfStock ? (
          <span className="absolute top-3 start-3 rounded-[6px] border border-[rgba(18,13,10,0.12)] bg-[#F8F6F2]/95 px-2.5 py-1 text-[11px] font-medium text-[#6B615A]">
            {t.collection.outOfStock}
          </span>
        ) : (
          discountPercent >= 5 && (
            <span
              dir="ltr"
              className="tabular-nums absolute top-3 end-3 rounded-[6px] bg-[#120D0A]/92 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-[#E3C476]"
            >
              -{discountPercent}%
            </span>
          )
        )}
      </button>

      <div className="flex flex-1 flex-col border-t border-[rgba(18,13,10,0.06)] p-4 sm:p-5">
        {showBrandEyebrow && (
          <p
            className={`mb-1 truncate text-[#8A6A1F] ${
              lang === 'fr'
                ? 'text-[11px] font-semibold uppercase tracking-[0.14em]'
                : 'text-xs font-semibold'
            }`}
          >
            {product.brand}
          </p>
        )}

        <h3 className="font-display text-[17px] sm:text-lg font-semibold leading-snug text-[#120D0A] line-clamp-2">
          <button
            type="button"
            onClick={() => onOpenDetail(product)}
            className="block w-full py-0.5 text-start transition-colors hover:text-[#8A6A1F]"
          >
            {primaryHeading}
          </button>
        </h3>

        {previewNotes && (
          <p className="mt-1 truncate text-xs text-[#8A6A1F]/90">{previewNotes}</p>
        )}

        {description && (
          <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-[#6B615A] line-clamp-2">
            {description}
          </p>
        )}

        <div className="mt-auto pt-3.5">
          {shownSize && (
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
              <div
                className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5"
                aria-label={
                  showOldPrice
                    ? t.product.oldPriceAria(oldPriceStr, currentPriceStr)
                    : undefined
                }
              >
                {hasMultipleDifferingPrices && (
                  <span className="text-xs text-[#6B615A]">{t.collection.fromPrice}</span>
                )}
                <span className="tabular-nums text-base sm:text-[17px] font-semibold text-[#120D0A]" dir="ltr">
                  {currentPriceStr}
                </span>
                {showOldPrice && (
                  <span className="tabular-nums text-xs text-[#6B615A] line-through" dir="ltr">
                    {oldPriceStr}
                  </span>
                )}
              </div>
              {sizeHint && (
                <span className="text-[11px] font-medium text-[#6B615A]" dir="ltr">
                  {sizeHint}
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={allOutOfStock}
            onClick={handleAction}
            className={`flex min-h-[44px] w-full items-center justify-center rounded-[12px] px-3 py-2.5 text-xs sm:text-sm font-medium transition-all active:scale-[0.98] ${
              allOutOfStock
                ? 'cursor-not-allowed border border-[rgba(18,13,10,0.10)] bg-[#F8F6F2] text-[#6B615A]'
                : hasMultipleSizes
                  ? 'btn-glow-outline border border-[#C9A44C]/45 bg-white text-[#120D0A] hover:border-[#C9A44C] hover:bg-[#120D0A] hover:text-[#F8F6F2]'
                  : 'btn-glow-ink border border-[#C9A44C]/35 bg-[#120D0A] text-[#F8F6F2] hover:border-[#C9A44C]/70 hover:bg-[#1E1511]'
            }`}
          >
            {allOutOfStock
              ? t.collection.outOfStock
              : hasMultipleSizes
                ? t.collection.chooseSize
                : t.collection.addToCart}
          </button>
        </div>
      </div>
    </article>
  );
}
