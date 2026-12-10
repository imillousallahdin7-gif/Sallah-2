import { MessageCircle } from 'lucide-react';
import { getDictionary } from '../i18n';
import type { Language } from '../types/catalog';
import { buildWhatsAppOrderUrl } from '../utils/format';

interface WhatsAppFabProps {
  lang: Language;
  whatsappNumber: string;
  hidden: boolean;
}

export function WhatsAppFab({ lang, whatsappNumber, hidden }: WhatsAppFabProps) {
  if (hidden) return null;

  const t = getDictionary(lang);
  const url = buildWhatsAppOrderUrl(
    whatsappNumber,
    lang === 'ar'
      ? 'السلام عليكم، أود الاستفسار عن عطوركم.'
      : 'Bonjour, je souhaite obtenir des renseignements sur votre collection.',
  );

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t.fab.ariaLabel}
      style={{ bottom: 'max(1rem, env(safe-area-inset-bottom))' }}
      className="btn-glow-whatsapp fixed end-4 z-[25] inline-flex h-14 w-14 items-center justify-center rounded-full border border-[#C9A44C]/45 bg-[#0F7B5F] text-white hover:bg-[#0B634C] active:scale-95 focus-visible:outline-offset-4"
    >
      <MessageCircle className="h-6 w-6" aria-hidden="true" />
    </a>
  );
}
