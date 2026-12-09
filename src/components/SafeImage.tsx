import { useEffect, useState } from 'react';
import { FALLBACK_CARD_SVG } from '../lib/formatters';

interface SafeImageProps {
  src: string | null | undefined;
  fallbackSrc?: string | null;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export function SafeImage({
  src,
  fallbackSrc,
  alt,
  className = '',
  loading = 'lazy',
}: SafeImageProps) {
  const primary = src && src.trim() !== '' ? src : null;
  const secondary = fallbackSrc && fallbackSrc.trim() !== '' && fallbackSrc !== primary ? fallbackSrc : null;

  const [step, setStep] = useState<0 | 1 | 2>(() => {
    if (primary) return 0;
    if (secondary) return 1;
    return 2;
  });

  useEffect(() => {
    if (primary) {
      setStep(0);
    } else if (secondary) {
      setStep(1);
    } else {
      setStep(2);
    }
  }, [primary, secondary]);

  const resolvedSrc =
    step === 0 && primary
      ? primary
      : step === 1 && secondary
        ? secondary
        : FALLBACK_CARD_SVG;

  const handleError = () => {
    if (step === 0) {
      setStep(secondary ? 1 : 2);
    } else if (step === 1) {
      setStep(2);
    }
  };

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      onError={handleError}
      className={className}
    />
  );
}
