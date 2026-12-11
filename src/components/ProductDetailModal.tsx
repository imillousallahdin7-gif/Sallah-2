import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MessageCircle, Minus, Plus, X } from 'lucide-react';
import { getDictionary } from '../i18n';
import type { CartItem, Language, Product, ProductSize } from '../types/catalog';
import {
  formatPrice,
  getLocalizedText,
  hasValidOldPrice,
  stripMarkdown,
} from '../utils/format';
import { ModalFrame } from './ModalFrame';
import { ProductImage } from './ProductImage';

interface ProductDetailModalProps {
  product: Product | null;
  categoryLabel?: string;
  lang: Language;
  onClose: () => void;
  onAddToCart: (item: CartItem) => void;
  onOrderDirect: (item: CartItem) => void;
}

export function ProductDetailModal({
  product,
  categoryLabel,
  lang,
  onClose,
  onAddToCart,
  onOrderDirect,
}: ProductDetailModalProps) {
  const t = getDictionary(lang);
  const [selectedSizeId, setSelectedSizeId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [activeImageIdx, setActiveImageIdx] = useState<number>(0);
  const [descExpanded, setDescExpanded] = useState<boolean>(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (!product) return;
    const firstInStock = product.sizes.find((s) => s.inStock) ?? product.sizes[0];
    setSelectedSizeId(firstInStock?.id ?? '');
    setQuantity(1);
    setActiveImageIdx(0);
    setDescExpanded(false);
  }, [product]);

  const imagesLength = product?.images.length ?? 0;

  useEffect(() => {
    if (!product || imagesLength <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') {
        setActiveImageIdx((prev) =>
          lang === 'ar'
            ? prev === 0
              ? imagesLength - 1
              : prev - 1
            : prev === imagesLength - 1
              ? 0
              : prev + 1,
        );
      } else if (e.key === 'ArrowLeft') {
        setActiveImageIdx((prev) =>
          lang === 'ar'
            ? prev === imagesLength - 1
              ? 0
              : prev + 1
            : prev === 0
              ? imagesLength - 1
              : prev - 1,
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, imagesLength, lang]);

  if (!product) return null;

  const title = getLocalizedText(product.nameFr, product.nameAr, lang);
  const rawDesc = getLocalizedText(product.descriptionFr, product.descriptionAr, lang);
  const description = stripMarkdown(rawDesc);
  const images = product.images.length > 0 ? product.images : [''];

  const selectedSize: ProductSize | undefined =
    product.sizes.find((s) => s.id === selectedSizeId) ?? product.sizes[0];
  const canBuy = Boolean(selectedSize && selectedSize.inStock);

  const showOldPrice = hasValidOldPrice(selectedSize ?? null);
  const currentPriceStr = selectedSize ? formatPrice(selectedSize.price, lang) : '';
  const oldPriceStr =
    showOldPrice && selectedSize?.oldPrice ? formatPrice(selectedSize.oldPrice, lang) : '';

  const buildCartItem = (): CartItem | null => {
    if (!selectedSize || !selectedSize.inStock) return null;
    return {
      productId: product.id,
      sizeId: selectedSize.id,
      quantity,
      productNameFr: product.nameFr,
      productNameAr: product.nameAr,
      sizeLabel: selectedSize.label,
      price: selectedSize.price,
      ...(hasValidOldPrice(selectedSize) ? { oldPrice: selectedSize.oldPrice } : {}),
      image: product.images[0] ?? '',
    };
  };

  const handleAddToCart = () => {
    const item = buildCartItem();
    if (!item) return;
    onAddToCart(item);
    onClose();
  };

  const handleOrderWhatsApp = () => {
    const item = buildCartItem();
    if (!item) return;
    onOrderDirect(item);
  };

  const goPrev = () => {
    setActiveImageIdx((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const goNext = () => {
    setActiveImageIdx((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  return (
    <ModalFrame
      open={Boolean(product)}
      onClose={onClose}
      labelledBy="product-detail-title"
      variant="sheet"
      maxWidthClass="max-w-3xl"
    >
      {/* Mobile drag handle */}
      <div className="flex justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
        <span className="h-1 w-10 rounded-full bg-[rgba(18,13,10,0.18)]" />
      </div>

      {/* Close button */}
      <button
        type="button"
        onClick={onClose}
        aria-label={t.product.close}
        className="absolute top-3 end-3 z-20 inline-flex h-[44px] w-[44px] items-center justify-center rounded-full bg-white/95 text-[#120D0A] border border-[rgba(18,13,10,0.12)] hover:bg-[#F8F6F2] transition-colors"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>

      {/* Scrollable body */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Swipeable gallery */}
          <div className="relative bg-[#FAF8F4] p-4 sm:p-6 border-b md:border-b-0 md:border-e border-[rgba(18,13,10,0.08)]">
            <div
              className="relative aspect-square w-full overflow-hidden rounded-[16px] bg-[radial-gradient(circle_at_50%_45%,#FAF6EE_0%,#EFE8DA_100%)] p-4 sm:p-6"
              onTouchStart={(e) => {
                touchStartX.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                if (touchStartX.current === null || images.length <= 1) return;
                const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
                const delta = endX - touchStartX.current;
                touchStartX.current = null;
                if (Math.abs(delta) < 35) return;
                const isRtl = lang === 'ar';
                if (delta < 0) {
                  isRtl ? goPrev() : goNext();
                } else {
                  isRtl ? goNext() : goPrev();
                }
              }}
            >
              <ProductImage
                src={images[activeImageIdx]}
                alt={`${title || product.brand || t.storeName} ${activeImageIdx + 1}`}
                width={600}
                height={600}
                priority
                className="h-full w-full object-contain"
              />

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label={t.product.prevImage}
                    className="absolute top-1/2 start-2.5 -translate-y-1/2 inline-flex h-[40px] w-[40px] items-center justify-center rounded-full bg-white/95 border border-[rgba(18,13,10,0.12)] text-[#120D0A] shadow-sm hover:bg-white transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label={t.product.nextImage}
                    className="absolute top-1/2 end-2.5 -translate-y-1/2 inline-flex h-[40px] w-[40px] items-center justify-center rounded-full bg-white/95 border border-[rgba(18,13,10,0.12)] text-[#120D0A] shadow-sm hover:bg-white transition-colors"
                  >
                    <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="mt-3 flex items-center justify-center gap-2 overflow-x-auto py-0.5">
                {images.map((imgSrc, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`${idx + 1} / ${images.length}`}
                    aria-current={activeImageIdx === idx ? 'true' : undefined}
                    className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-[10px] border bg-[#F4EFE6] p-1 transition-all ${
                      activeImageIdx === idx
                        ? 'border-[#C9A44C] ring-1 ring-[#C9A44C]'
                        : 'border-[rgba(18,13,10,0.10)] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <ProductImage
                      src={imgSrc}
                      alt=""
                      width={48}
                      height={48}
                      className="h-full w-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Purchase & Editorial Info */}
          <div className="flex flex-col p-5 sm:p-6 space-y-5">
            <div className="md:pe-12">
              {(product.brand || categoryLabel) && (
                <p
                  className={`text-[#8A6A1F] ${
                    lang === 'fr'
                      ? 'text-[11px] font-semibold uppercase tracking-[0.16em]'
                      : 'text-xs font-semibold'
                  }`}
                >
                  {[categoryLabel, product.brand].filter(Boolean).join(' · ')}
                </p>
              )}
              {(title || product.brand) && (
                <h2
                  id="product-detail-title"
                  className="font-display mt-1 text-2xl sm:text-3xl font-semibold leading-tight text-[#120D0A]"
                >
                  {title || product.brand}
                </h2>
              )}

              {selectedSize && (
                <div
                  className="mt-3 flex flex-wrap items-baseline gap-2.5"
                  aria-label={
                    showOldPrice
                      ? t.product.oldPriceAria(oldPriceStr, currentPriceStr)
                      : undefined
                  }
                >
                  <span
                    className="tabular-nums text-2xl font-semibold text-[#120D0A]"
                    dir="ltr"
                  >
                    {currentPriceStr}
                  </span>
                  {showOldPrice && (
                    <span
                      className="tabular-nums text-base text-[#6B615A] line-through"
                      dir="ltr"
                    >
                      {oldPriceStr}
                    </span>
                  )}
                  {!selectedSize.inStock && (
                    <span className="text-xs font-medium text-[#B42318]">
                      {t.collection.outOfStock}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Sizes */}
            <div>
              <p className="mb-2.5 text-sm font-medium text-[#120D0A]">
                {t.collection.chooseSize}
              </p>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((size) => {
                  const selected = size.id === selectedSize?.id;
                  return (
                    <button
                      key={size.id}
                      type="button"
                      disabled={!size.inStock}
                      onClick={() => setSelectedSizeId(size.id)}
                      aria-pressed={selected}
                      className={`min-h-[44px] rounded-[12px] border px-4 py-2 text-sm font-medium transition-colors ${
                        !size.inStock
                          ? 'cursor-not-allowed border-[rgba(18,13,10,0.10)] bg-[#F8F6F2] text-[#6B615A] line-through'
                          : selected
                            ? 'border-[#C9A44C] bg-[#120D0A] text-[#F8F6F2]'
                            : 'border-[rgba(18,13,10,0.16)] bg-white text-[#120D0A] hover:border-[#120D0A]'
                      }`}
                    >
                      <span dir="ltr">{size.label}</span>
                      {!size.inStock && (
                        <span className="ms-1.5 text-xs no-underline">
                          ({t.collection.outOfStock})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity stepper */}
            <div className="flex items-center justify-between border-y border-[rgba(18,13,10,0.10)] py-3">
              <span className="text-sm font-medium text-[#120D0A]">{t.product.quantity}</span>
              <div className="inline-flex items-center rounded-[12px] border border-[rgba(18,13,10,0.14)] bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={!canBuy || quantity <= 1}
                  aria-label={t.product.decreaseQty}
                  className="inline-flex h-[44px] w-[44px] items-center justify-center text-[#120D0A] disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="tabular-nums min-w-[36px] text-center text-sm font-semibold">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  disabled={!canBuy}
                  aria-label={t.product.increaseQty}
                  className="inline-flex h-[44px] w-[44px] items-center justify-center text-[#120D0A] disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Olfactory notes */}
            {product.notes && product.notes.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-medium text-[#6B615A]">
                  {t.product.notes}
                </p>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-[#120D0A]">
                  {product.notes.map((note, idx) => (
                    <span key={idx} className="inline-flex items-center gap-2">
                      <span>{note}</span>
                      {idx < (product.notes?.length ?? 0) - 1 && (
                        <span aria-hidden="true" className="text-[#C9A44C]">
                          ·
                        </span>
                      )}
                    </span>
                  ))}
                </p>
              </div>
            )}

            {/* Description */}
            {description && (
              <div>
                <p className="mb-1 text-xs font-medium text-[#6B615A]">
                  {t.product.description}
                </p>
                <p
                  className={`text-sm leading-relaxed text-[#120D0A]/85 ${
                    !descExpanded ? 'line-clamp-3' : ''
                  }`}
                >
                  {description}
                </p>
                {description.length > 140 && (
                  <button
                    type="button"
                    onClick={() => setDescExpanded((v) => !v)}
                    className="mt-1 text-xs font-semibold text-[#8A6A1F] hover:underline"
                  >
                    {descExpanded ? t.product.readLess : t.product.readMore}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sticky action bar */}
      <div className="mt-auto shrink-0 border-t border-[rgba(18,13,10,0.10)] bg-white px-4 py-3 sm:px-6">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            disabled={!canBuy}
            onClick={handleAddToCart}
            className="btn-glow-outline flex min-h-[48px] flex-1 items-center justify-center rounded-[12px] border border-[#120D0A]/80 bg-white px-4 py-2.5 text-sm font-medium text-[#120D0A] hover:border-[#C9A44C] hover:bg-[#F8F6F2] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {canBuy ? t.collection.addToCart : t.collection.outOfStock}
          </button>
          <button
            type="button"
            disabled={!canBuy}
            onClick={handleOrderWhatsApp}
            className="btn-glow-gold flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-[12px] bg-[#C9A44C] px-4 py-2.5 text-sm font-semibold text-[#120D0A] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>{t.collection.orderWhatsApp}</span>
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}
