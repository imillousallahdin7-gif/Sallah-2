import type { Language } from '../types/catalog';

interface LanguageToggleProps {
  lang: Language;
  onChange: (lang: Language) => void;
  tone?: 'dark' | 'light';
}

export function LanguageToggle({ lang, onChange, tone = 'dark' }: LanguageToggleProps) {
  const isDark = tone === 'dark';

  return (
    <div
      role="group"
      aria-label={lang === 'ar' ? 'اختيار اللغة' : 'Choisir la langue'}
      className={`inline-flex items-center rounded-[10px] border p-0.5 ${
        isDark
          ? 'border-[#C9A44C]/30 bg-[#1E1511]/80'
          : 'border-[rgba(18,13,10,0.14)] bg-[#F8F6F2]'
      }`}
    >
      <button
        type="button"
        onClick={() => onChange('ar')}
        aria-pressed={lang === 'ar'}
        className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[7px] px-2 text-[11px] font-semibold tracking-wide transition-all duration-200 whitespace-nowrap shrink-0 ${
          lang === 'ar'
            ? isDark
              ? 'bg-[#C9A44C] text-[#120D0A] shadow-[0_0_12px_rgba(201,164,76,0.5)]'
              : 'bg-[#120D0A] text-[#F8F6F2] shadow-[0_0_10px_rgba(201,164,76,0.28)]'
            : isDark
              ? 'text-[#F8F6F2]/85 hover:text-[#F8F6F2]'
              : 'text-[#6B615A] hover:text-[#120D0A]'
        }`}
      >
        AR
      </button>
      <button
        type="button"
        onClick={() => onChange('fr')}
        aria-pressed={lang === 'fr'}
        className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[7px] px-2 text-[11px] font-semibold tracking-wide transition-all duration-200 whitespace-nowrap shrink-0 ${
          lang === 'fr'
            ? isDark
              ? 'bg-[#C9A44C] text-[#120D0A] shadow-[0_0_12px_rgba(201,164,76,0.5)]'
              : 'bg-[#120D0A] text-[#F8F6F2] shadow-[0_0_10px_rgba(201,164,76,0.28)]'
            : isDark
              ? 'text-[#F8F6F2]/85 hover:text-[#F8F6F2]'
              : 'text-[#6B615A] hover:text-[#120D0A]'
        }`}
      >
        FR
      </button>
    </div>
  );
}
