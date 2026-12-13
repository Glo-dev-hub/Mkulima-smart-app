import React, { useEffect, useState } from 'react';
import { Sprout } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'lazy' | 'eager';
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  fallbackSrc,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  loading = 'lazy',
}) => {
  const [failed, setFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    setFallbackFailed(false);
  }, [src, fallbackSrc]);

  const validSrc =
    src && (src.startsWith('/') || src.startsWith('https://')) ? src : undefined;
  const validFallbackSrc =
    fallbackSrc && (fallbackSrc.startsWith('/') || fallbackSrc.startsWith('https://'))
      ? fallbackSrc
      : undefined;

  const activeSrc =
    validSrc && !failed
      ? validSrc
      : validFallbackSrc && !fallbackFailed
      ? validFallbackSrc
      : undefined;

  if (!activeSrc) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#e9f2ec] to-[#d6e7dc] text-[#1A6B3C] p-4 ${className}`}
      >
        <Sprout className="w-8 h-8 mb-1.5 opacity-80" />
        <span className="text-xs font-medium text-center text-[#0E3A26] line-clamp-2">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => {
        if (validSrc && !failed) {
          setFailed(true);
        } else {
          setFallbackFailed(true);
        }
      }}
      className={className}
    />
  );
};
