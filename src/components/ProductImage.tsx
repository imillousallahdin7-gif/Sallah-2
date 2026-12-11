import { useEffect, useState } from 'react';
import { isFirestoreImageRef, resolveImageUrl } from '../services/imageService';

interface ProductImageProps {
  src?: string;
  alt: string;
  className?: string;
  priority?: boolean;
  width?: number;
  height?: number;
}

export function ProductImage({
  src,
  alt,
  className = '',
  priority = false,
  width = 400,
  height = 400,
}: ProductImageProps) {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(() =>
    src && !isFirestoreImageRef(src) ? src : null,
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);

    if (!src) {
      setResolvedUrl(null);
      return;
    }

    if (!isFirestoreImageRef(src)) {
      setResolvedUrl(src);
      return;
    }

    resolveImageUrl(src).then((url) => {
      if (!cancelled) {
        if (url) {
          setResolvedUrl(url);
        } else {
          setFailed(true);
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [src]);

  const isLoading = Boolean(src && isFirestoreImageRef(src) && !resolvedUrl && !failed);

  if (isLoading) {
    return (
      <div
        className={`h-full w-full animate-pulse bg-[#F8F6F2] ${className}`}
        aria-hidden="true"
      />
    );
  }

  if (!resolvedUrl || failed) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#FAF8F4] to-[#F1ECE1] text-[#8A6A1F]/55 ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          width="36"
          height="36"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="10"
            y="12"
            width="16"
            height="19"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <path
            d="M14 12V8.5C14 7.672 14.672 7 15.5 7H20.5C21.328 7 22 7.672 22 8.5V12"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <circle cx="18" cy="21" r="2.2" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
