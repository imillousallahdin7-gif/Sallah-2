import { Instagram, MessageCircle } from 'lucide-react';
import { getDictionary } from '../i18n';
import type { Language, StoreSettings } from '../types/catalog';
import {
  buildWhatsAppOrderUrl,
  formatWhatsAppDisplay,
  getLocalizedText,
} from '../utils/format';
import { ArabesquePattern } from './ArabesqueMotifs';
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
    <footer className="relative z-[1] mt-16 overflow-hidden border-t border-[#C9A44C]/25 bg-[#120D0A] pb-24 pt-12 text-[#F8F6F2] sm:pb-12">
      <ArabesquePattern opacity={0.045} />

      <div className="relative mx-auto max-w-[1200px] px-4">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-sm space-y-3">
            <Logo lang={lang} tone="gold" variant="lockup" />
            <p className="text-sm leading-relaxed text-[#F8F6F2]/75">{t.tagline}</p>
            <p className="text-xs text-[#E3C476]/85">{t.scentNotesLine}</p>
            {deliveryClaim && (
              <p className="text-sm font-medium text-[#C9A44C]">{deliveryClaim}</p>
            )}
          </div>

          <div className="flex flex-col gap-2.5 sm:items-end">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-[#F8F6F2] transition-colors hover:text-[#E3C476]"
            >
              <MessageCircle className="h-4 w-4 shrink-0 text-[#25D366]" aria-hidden="true" />
              <span>{t.footer.contactWhatsApp}</span>
              <span className="tabular-nums text-[#F8F6F2]/65" dir="ltr">
                ({formatWhatsAppDisplay(settings.whatsappNumber)})
              </span>
            </a>

            {settings.instagramUrl && (
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-[#F8F6F2] transition-colors hover:text-[#E3C476]"
              >
                <Instagram className="h-4 w-4 shrink-0 text-[#C9A44C]" aria-hidden="true" />
                <span>{t.footer.followInstagram}</span>
              </a>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-[#C9A44C]/18 pt-6 text-xs text-[#F8F6F2]/60 sm:flex-row sm:items-center sm:justify-between">
          <p>{t.footer.copyright(2026)}</p>
          <button
            type="button"
            onClick={onNavigateAdmin}
            className="inline-flex min-h-[44px] items-center self-start px-2 -ms-2 text-xs text-[#F8F6F2]/65 transition-colors hover:text-[#E3C476] hover:underline sm:ms-0 sm:self-auto"
          >
            {t.nav.admin}
          </button>
        </div>
      </div>
    </footer>
  );
}
