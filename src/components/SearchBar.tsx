import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { getDictionary } from '../i18n';
import type { Language } from '../types/catalog';

interface SearchBarProps {
  lang: Language;
  value: string;
  onDebouncedChange: (value: string) => void;
  onFocusChange?: (focused: boolean) => void;
}

export function SearchBar({
  lang,
  value,
  onDebouncedChange,
  onFocusChange,
}: SearchBarProps) {
  const t = getDictionary(lang);
  const [localValue, setLocalValue] = useState(value);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDebouncedChange(localValue);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [localValue, onDebouncedChange]);

  return (
    <div className="relative w-full">
      <Search
        className="pointer-events-none absolute top-1/2 start-4 h-4 w-4 -translate-y-1/2 text-[#6B615A]"
        aria-hidden="true"
      />
      <input
        type="search"
        value={localValue}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => onFocusChange?.(false)}
        onChange={(e) => setLocalValue(e.target.value)}
        placeholder={t.collection.searchPlaceholder}
        aria-label={t.collection.searchPlaceholder}
        className="h-12 w-full rounded-full border border-[rgba(18,13,10,0.14)] bg-white ps-11 pe-12 text-sm text-[#120D0A] placeholder:text-[#6B615A] focus:border-[#C9A44C] focus:outline-none sm:text-base"
      />
      {localValue && (
        <button
          type="button"
          onClick={() => {
            setLocalValue('');
            onDebouncedChange('');
          }}
          aria-label={t.collection.clearSearch}
          className="absolute top-1/2 end-1 flex h-[44px] w-[44px] -translate-y-1/2 items-center justify-center rounded-full text-[#6B615A] hover:text-[#120D0A] transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
