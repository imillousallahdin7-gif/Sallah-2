import { MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { getDictionary } from '../i18n';
import type { CartItem, Language, StoreSettings } from '../types/catalog';
import {
  formatPrice,
  getLocalizedText,
  hasValidOldPrice,
} from '../utils/format';
import { ModalFrame } from './ModalFrame';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  items: CartItem[];
  settings: StoreSettings;
  onUpdateQty: (productId: string, sizeId: string, quantity: number) => void;
  onRemoveItem: (productId: string, sizeId: string) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  onClose,
  lang,
  items,
  settings,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}: CartDrawerProps) {
  const t = getDictionary(lang);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryNote = getLocalizedText(settings.deliveryNoteFr, settings.deliveryNoteAr, lang);

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      labelledBy="cart-drawer-title"
      variant="drawer-end"
    >
      <div className="shrink-0 flex items-center justify-between border-b border-[rgba(18,13,10,0.08)] bg-[#FAF8F4] px-5 py-4">
        <h2 id="cart-drawer-title" className="font-display text-2xl font-semibold text-[#120D0A]">
          {t.cart.title}
          {totalItems > 0 && (
            <span className="tabular-nums ms-2 text-base font-normal text-[#8A6A1F]" dir="ltr">
              ({totalItems})
            </span>
          )}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.cart.close}
          className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-[12px] text-[#120D0A] hover:bg-[#EFEADF] transition-colors"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#C9A44C]/30 bg-[#F4EFE6] text-[#8A6A1F]">
            <ShoppingBag className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="font-display mt-4 text-xl font-semibold text-[#120D0A]">
            {t.cart.empty}
          </p>
          <p className="mt-1.5 max-w-xs text-sm text-[#6B615A]">{t.cart.emptyHint}</p>
          <button
            type="button"
            onClick={onClose}
            className="btn-glow-gold mt-6 inline-flex min-h-[44px] items-center justify-center rounded-[12px] bg-[#C9A44C] px-5 py-2.5 text-sm font-semibold text-[#120D0A] active:scale-[0.98]"
          >
            {t.cart.browse}
          </button>
        </div>
      ) : (
        <>
          <ul className="min-h-0 flex-1 divide-y divide-[rgba(18,13,10,0.10)] overflow-y-auto overscroll-contain px-5">
            {items.map((item) => {
              const name = getLocalizedText(item.productNameFr, item.productNameAr, lang);
              const lineTotal = item.price * item.quantity;
              const showOld = hasValidOldPrice(item);
              const lineOldTotal =
                showOld && item.oldPrice ? item.oldPrice * item.quantity : 0;
              const lineTotalStr = formatPrice(lineTotal, lang);
              const lineOldStr = showOld ? formatPrice(lineOldTotal, lang) : '';

              return (
                <li key={`${item.productId}__${item.sizeId}`} className="flex gap-3.5 py-4">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-[12px] border border-[rgba(18,13,10,0.08)] bg-[#F4EFE6] p-2">
                    <ProductImage
                      src={item.image}
                      alt={name}
                      width={80}
                      height={80}
                      className="h-full w-full object-contain"
                    />
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-display text-base font-semibold leading-snug text-[#120D0A] line-clamp-2">
                          {name}
                        </p>
                        <p className="mt-0.5 text-xs text-[#6B615A]" dir="ltr">
                          {item.sizeLabel}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.productId, item.sizeId)}
                        aria-label={`${t.cart.remove} ${name}`}
                        className="inline-flex h-[44px] w-[44px] -mt-2 -me-2 shrink-0 items-center justify-center rounded-[10px] text-[#6B615A] hover:bg-[#F8F6F2] hover:text-[#B42318] transition-colors"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-[10px] border border-[rgba(18,13,10,0.14)]">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(item.productId, item.sizeId, item.quantity - 1)
                          }
                          aria-label={t.product.decreaseQty}
                          className="inline-flex h-[38px] w-[38px] items-center justify-center text-[#120D0A]"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="tabular-nums min-w-[28px] text-center text-sm font-medium">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(item.productId, item.sizeId, item.quantity + 1)
                          }
                          aria-label={t.product.increaseQty}
                          className="inline-flex h-[38px] w-[38px] items-center justify-center text-[#120D0A]"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div
                        className="flex flex-col items-end"
                        aria-label={
                          showOld ? t.product.oldPriceAria(lineOldStr, lineTotalStr) : undefined
                        }
                      >
                        <span
                          className="tabular-nums text-sm font-semibold text-[#120D0A]"
                          dir="ltr"
                        >
                          {lineTotalStr}
                        </span>
                        {showOld && (
                          <span
                            className="tabular-nums text-xs text-[#6B615A] line-through"
                            dir="ltr"
                          >
                            {lineOldStr}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="mt-auto shrink-0 border-t border-[rgba(18,13,10,0.10)] bg-[#F8F6F2] px-5 py-4 space-y-3">
            {deliveryNote && (
              <p className="text-xs leading-relaxed text-[#6B615A]">{deliveryNote}</p>
            )}

            <div className="flex items-baseline justify-between">
              <span className="text-base font-medium text-[#120D0A]">{t.cart.total}</span>
              <span className="tabular-nums text-xl font-bold text-[#120D0A]" dir="ltr">
                {formatPrice(subtotal, lang)}
              </span>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="btn-glow-gold flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#C9A44C] px-5 py-3 text-sm font-semibold text-[#120D0A] active:scale-[0.98]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>{t.cart.orderNow}</span>
            </button>
          </div>
        </>
      )}
    </ModalFrame>
  );
}
