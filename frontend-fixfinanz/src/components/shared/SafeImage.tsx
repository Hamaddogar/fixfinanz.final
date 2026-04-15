"use client";

import Image, { ImageProps } from "next/image";
import * as React from "react";

export type SafeImageProps = Omit<ImageProps, "src"> & {
  src?: string | null;
  fallbackSrc: string;
};

const normalizeSrc = (src: string | null | undefined, fallbackSrc: string) => {
  if (!src) return fallbackSrc;
  const trimmed = src.trim();
  return trimmed ? trimmed : fallbackSrc;
};

export default function SafeImage({
  src,
  fallbackSrc,
  onError,
  ...props
}: SafeImageProps) {
  const normalized = React.useMemo(
    () => normalizeSrc(src, fallbackSrc),
    [src, fallbackSrc],
  );

  const [currentSrc, setCurrentSrc] = React.useState<string>(normalized);

  // If the incoming src changes (e.g. user updates avatar), reset the rendered src.
  React.useEffect(() => {
    setCurrentSrc(normalized);
  }, [normalized]);

  return (
    <Image
      {...props}
      src={currentSrc}
      onError={(e) => {
        // Avoid flip-flopping on re-renders: once we fall back, stay on fallback
        // until parent provides a different (working) src.
        setCurrentSrc((prev) => (prev === fallbackSrc ? prev : fallbackSrc));
        onError?.(e);
      }}
    />
  );
}
