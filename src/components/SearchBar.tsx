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
        className="h-12 w-full rounded-[12px] border border-[rgba(18,13,10,0.12)] bg-white ps-11 pe-12 text-sm text-[#120D0A] shadow-[0_1px_2px_rgba(18,13,10,0.03)] transition-[border-color,box-shadow] placeholder:text-[#6B615A] focus:border-[#C9A44C] focus:ring-2 focus:ring-[#C9A44C]/15 focus:outline-none sm:text-[15px]"
      />
      {localValue && (
        <button
          type="button"
          onClick={() => {
            setLocalValue('');
            onDebouncedChange('');
          }}
          aria-label={t.collection.clearSearch}
          className="absolute top-1/2 end-1 flex h-[40px] w-[40px] -translate-y-1/2 items-center justify-center rounded-[10px] text-[#6B615A] transition-colors hover:bg-[#F8F6F2] hover:text-[#120D0A]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
