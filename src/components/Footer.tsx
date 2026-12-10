import { Instagram, MessageCircle } from 'lucide-react';
import { getDictionary } from '../i18n';
import type { Language, StoreSettings } from '../types/catalog';
import {
  buildWhatsAppOrderUrl,
  formatWhatsAppDisplay,
  getLocalizedText,
} from '../utils/format';
import { ArabesquePattern, OrnamentalDivider } from './ArabesqueMotifs';
import { Logo } from './Logo';

interface FooterProps {
  lang: Language;
  settings: StoreSettings;
  onNavigateAdmin: () => void;
}

export function Footer({ lang, settings, onNavigateAdmin }: FooterProps) {
  const t = getDictionary(lang);
  const deliveryClaim = getLocalizedText(
    settings.deliveryClaimFr,
    settings.deliveryClaimAr,
    lang,
  );
  const whatsappUrl = buildWhatsAppOrderUrl(
    settings.whatsappNumber,
    lang === 'ar'
      ? 'السلام عليكم، أود التواصل معكم.'
      : 'Bonjour, je souhaite contacter Maison Parfums & Beauté.',
  );

  return (
    <footer className="relative z-[1] mt-14 overflow-hidden bg-white pb-24 pt-6 sm:pb-12">
      <ArabesquePattern opacity={0.04} />
      <OrnamentalDivider className="mb-10" />

      <div className="relative mx-auto max-w-[1200px] px-4">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-sm space-y-3">
            <Logo lang={lang} tone="ink" variant="lockup" />
            <p className="text-sm leading-relaxed text-[#6B615A]">{t.tagline}</p>
            <p className="text-xs text-[#8A6A1F]">{t.scentNotesLine}</p>
            {deliveryClaim && (
              <p className="text-sm font-medium text-[#8A6A1F]">{deliveryClaim}</p>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:items-end">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-[#120D0A] hover:text-[#8A6A1F] transition-colors"
            >
              <MessageCircle className="h-4 w-4 shrink-0 text-[#0F7B5F]" aria-hidden="true" />
              <span>{t.footer.contactWhatsApp}</span>
              <span className="tabular-nums text-[#6B615A]" dir="ltr">
                ({formatWhatsAppDisplay(settings.whatsappNumber)})
              </span>
            </a>

            {settings.instagramUrl && (
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-[#120D0A] hover:text-[#8A6A1F] transition-colors"
              >
                <Instagram className="h-4 w-4 shrink-0 text-[#8A6A1F]" aria-hidden="true" />
                <span>{t.footer.followInstagram}</span>
              </a>
            )}
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-[rgba(18,13,10,0.10)] pt-6 text-xs text-[#6B615A] sm:flex-row sm:items-center sm:justify-between">
          <p>{t.footer.copyright(2026)}</p>
          <button
            type="button"
            onClick={onNavigateAdmin}
            className="inline-flex min-h-[44px] items-center self-start px-2 -ms-2 text-xs text-[#6B615A] hover:text-[#120D0A] hover:underline sm:ms-0 sm:self-auto"
          >
            {t.nav.admin}
          </button>
        </div>
      </div>
    </footer>
  );
}
