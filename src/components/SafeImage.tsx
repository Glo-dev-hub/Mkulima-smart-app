import React, { useState } from 'react';
import { Sprout } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'lazy' | 'eager';
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  loading = 'lazy',
}) => {
  const [failed, setFailed] = useState(false);

  const validSrc =
    src && (src.startsWith('/') || src.startsWith('https://')) ? src : undefined;

  if (!validSrc || failed) {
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
      src={validSrc}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
