import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, X } from 'lucide-react';
import { DEFAULT_DELIVERY_CITIES } from '../data/demoCatalog';
import { getDictionary } from '../i18n';
import type { CartItem, CustomerOrderForm, Language, StoreSettings } from '../types/catalog';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppOrderUrl,
  formatPrice,
  getLocalizedText,
  validateMoroccanPhone,
} from '../utils/format';
import { ModalFrame } from './ModalFrame';

interface CustomerOrderModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  items: CartItem[];
  settings: StoreSettings;
  onOrderConfirmed: () => void;
}

interface FormErrors {
  fullName?: string;
  phone?: string;
  city?: string;
  address?: string;
}

const OTHER_CITY_VALUE = '__other__';

export function CustomerOrderModal({
  open,
  onClose,
  lang,
  items,
  settings,
  onOrderConfirmed,
}: CustomerOrderModalProps) {
  const t = getDictionary(lang);
  const availableCities = useMemo(
    () => (settings.deliveryCities.length > 0 ? settings.deliveryCities : DEFAULT_DELIVERY_CITIES),
    [settings.deliveryCities],
  );

  const [form, setForm] = useState<CustomerOrderForm>({
    fullName: '',
    phone: '',
    city: availableCities[0] ?? '',
    address: '',
    note: '',
  });
  const [cityChoice, setCityChoice] = useState<string>(availableCities[0] ?? '');
  const [customCity, setCustomCity] = useState<string>('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submittedUrl, setSubmittedUrl] = useState<string | null>(null);
  const [submittedMsg, setSubmittedMsg] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setErrors({});
      setSubmittedUrl(null);
      setSubmittedMsg('');
      setCopied(false);
      setCityChoice((prev) => {
        if (prev === OTHER_CITY_VALUE) return prev;
        if (prev && availableCities.includes(prev)) return prev;
        return availableCities[0] ?? '';
      });
    }
  }, [open, availableCities]);

  const effectiveCity = cityChoice === OTHER_CITY_VALUE ? customCity.trim() : cityChoice.trim();
  const grandTotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (form.fullName.trim().length < 2) {
      next.fullName = t.order.errors.fullName;
    }
    if (!validateMoroccanPhone(form.phone).valid) {
      next.phone = t.order.errors.phone;
    }
    if (effectiveCity.length < 2) {
      next.city = t.order.errors.city;
    }
    if (form.address.trim().length < 4) {
      next.address = t.order.errors.address;
    }
    return next;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0 || items.length === 0) return;

    const message = buildWhatsAppOrderMessage({
      lang,
      storeName: t.storeName,
      items,
      customer: { ...form, city: effectiveCity },
    });
    const url = buildWhatsAppOrderUrl(settings.whatsappNumber, message);

    setSubmittedMsg(message);
    setSubmittedUrl(url);
    onOrderConfirmed();

    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopy = async () => {
    if (!submittedMsg) return;
    try {
      await navigator.clipboard.writeText(submittedMsg);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be restricted in some iframes
    }
  };

  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      labelledBy="order-modal-title"
      variant="sheet"
      maxWidthClass="max-w-lg"
    >
      <div className="shrink-0 flex items-center justify-between border-b border-[rgba(18,13,10,0.08)] bg-[#FAF8F4] px-5 py-4">
        <h2 id="order-modal-title" className="font-display text-2xl font-semibold text-[#120D0A]">
          {submittedUrl ? t.order.confirmedTitle : t.order.title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.product.close}
          className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-[12px] text-[#120D0A] hover:bg-[#EFEADF] transition-colors"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {submittedUrl ? (
        <div className="overflow-y-auto p-6 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#C9A44C]/15 text-[#8A6A1F]">
            <Check className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="text-sm leading-relaxed text-[#6B615A]">{t.order.confirmedBody}</p>

          {submittedMsg && (
            <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-[12px] border border-[rgba(18,13,10,0.10)] bg-[#F8F6F2] p-3 text-start font-sans text-xs leading-relaxed text-[#120D0A]">
              {submittedMsg}
            </pre>
          )}

          <div className="space-y-2.5">
            <a
              href={submittedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-glow-gold flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#C9A44C] px-5 py-3 text-sm font-semibold text-[#120D0A] active:scale-[0.98]"
            >
              <span>{t.order.openWhatsAppLink}</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={handleCopy}
              className="btn-glow-outline flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-white px-4 py-2.5 text-sm font-medium text-[#120D0A] hover:border-[#C9A44C] hover:bg-[#F8F6F2]"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>{copied ? t.order.copiedMessage : t.order.copyMessage}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[44px] w-full items-center justify-center rounded-[12px] text-sm font-medium text-[#6B615A] hover:text-[#120D0A] transition-colors"
            >
              {t.order.done}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
            <p className="text-sm text-[#6B615A]">{t.order.subtitle}</p>

            {/* Compact summary */}
            <div className="rounded-[14px] border border-[rgba(18,13,10,0.08)] bg-[#F4EFE6]/70 p-3.5 space-y-2">
              <p className="text-xs font-semibold text-[#8A6A1F]">{t.order.summaryTitle}</p>
              <ul className="space-y-1 text-xs sm:text-sm text-[#120D0A]">
                {items.map((item) => (
                  <li
                    key={`${item.productId}_${item.sizeId}`}
                    className="flex items-baseline justify-between gap-2"
                  >
                    <span className="min-w-0 truncate">
                      {getLocalizedText(item.productNameFr, item.productNameAr, lang)}{' '}
                      <span className="text-[#6B615A]" dir="ltr">
                        ({item.sizeLabel} × {item.quantity})
                      </span>
                    </span>
                    <span className="tabular-nums shrink-0 font-medium" dir="ltr">
                      {formatPrice(item.price * item.quantity, lang)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex items-baseline justify-between border-t border-[rgba(18,13,10,0.10)] pt-2">
                <span className="text-sm font-semibold">{t.cart.total}</span>
                <span className="tabular-nums text-base font-bold text-[#120D0A]" dir="ltr">
                  {formatPrice(grandTotal, lang)}
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="order-fullname" className="mb-1 block text-sm font-medium text-[#120D0A]">
                {t.order.fullName} *
              </label>
              <input
                id="order-fullname"
                type="text"
                autoComplete="name"
                value={form.fullName}
                onChange={(e) => {
                  setForm({ ...form, fullName: e.target.value });
                  if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
                }}
                placeholder={t.order.fullNamePlaceholder}
                className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-white px-3.5 text-sm text-[#120D0A] focus:border-[#C9A44C] focus:ring-2 focus:ring-[#C9A44C]/15 focus:outline-none"
              />
              {errors.fullName && (
                <p className="mt-1 text-xs text-[#B42318]">{errors.fullName}</p>
              )}
            </div>

            <div>
              <label htmlFor="order-phone" className="mb-1 block text-sm font-medium text-[#120D0A]">
                {t.order.phone} *
              </label>
              <input
                id="order-phone"
                type="tel"
                dir="ltr"
                autoComplete="tel"
                value={form.phone}
                onChange={(e) => {
                  setForm({ ...form, phone: e.target.value });
                  if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                }}
                placeholder={t.order.phonePlaceholder}
                className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-white px-3.5 text-sm text-[#120D0A] focus:border-[#C9A44C] focus:ring-2 focus:ring-[#C9A44C]/15 focus:outline-none"
              />
              {errors.phone && (
                <p className="mt-1 text-xs text-[#B42318]">{errors.phone}</p>
              )}
            </div>

            <div>
              <label htmlFor="order-city" className="mb-1 block text-sm font-medium text-[#120D0A]">
                {t.order.city} *
              </label>
              <select
                id="order-city"
                value={cityChoice}
                onChange={(e) => {
                  setCityChoice(e.target.value);
                  if (errors.city) setErrors((prev) => ({ ...prev, city: undefined }));
                }}
                className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-white px-3.5 text-sm text-[#120D0A] focus:border-[#C9A44C] focus:ring-2 focus:ring-[#C9A44C]/15 focus:outline-none"
              >
                <option value="">{t.order.cityPlaceholder}</option>
                {availableCities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
                <option value={OTHER_CITY_VALUE}>{t.order.otherCity}</option>
              </select>
              {cityChoice === OTHER_CITY_VALUE && (
                <input
                  id="order-city-custom"
                  type="text"
                  aria-label={t.order.otherCityPlaceholder}
                  value={customCity}
                  onChange={(e) => {
                    setCustomCity(e.target.value);
                    if (errors.city) setErrors((prev) => ({ ...prev, city: undefined }));
                  }}
                  placeholder={t.order.otherCityPlaceholder}
                  className="mt-2 h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-white px-3.5 text-sm text-[#120D0A] focus:border-[#C9A44C] focus:ring-2 focus:ring-[#C9A44C]/15 focus:outline-none"
                />
              )}
              {errors.city && (
                <p className="mt-1 text-xs text-[#B42318]">{errors.city}</p>
              )}
            </div>

            <div>
              <label htmlFor="order-address" className="mb-1 block text-sm font-medium text-[#120D0A]">
                {t.order.address} *
              </label>
              <input
                id="order-address"
                type="text"
                autoComplete="street-address"
                value={form.address}
                onChange={(e) => {
                  setForm({ ...form, address: e.target.value });
                  if (errors.address) setErrors((prev) => ({ ...prev, address: undefined }));
                }}
                placeholder={t.order.addressPlaceholder}
                className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-white px-3.5 text-sm text-[#120D0A] focus:border-[#C9A44C] focus:ring-2 focus:ring-[#C9A44C]/15 focus:outline-none"
              />
              {errors.address && (
                <p className="mt-1 text-xs text-[#B42318]">{errors.address}</p>
              )}
            </div>

            <div>
              <label htmlFor="order-note" className="mb-1 block text-sm font-medium text-[#120D0A]">
                {t.order.note}
              </label>
              <textarea
                id="order-note"
                rows={2}
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder={t.order.notePlaceholder}
                className="w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-white px-3.5 py-2.5 text-sm text-[#120D0A] focus:border-[#C9A44C] focus:ring-2 focus:ring-[#C9A44C]/15 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-auto shrink-0 border-t border-[rgba(18,13,10,0.10)] bg-white px-5 py-3.5">
            <button
              type="submit"
              className="btn-glow-gold flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#C9A44C] px-5 py-3 text-sm font-semibold text-[#120D0A] active:scale-[0.98]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>{t.order.submit}</span>
            </button>
          </div>
        </form>
      )}
    </ModalFrame>
  );
}
