"use client";

import Image from "next/image";
import { useState, useMemo, useCallback } from "react";
import {
  normalizeCoverImageUrl,
  shouldProxyImageUrl,
} from "@/lib/image-utils";

function useImageSrc(rawSrc: string | undefined): string | undefined {
  return useMemo(() => {
    const normalized = normalizeCoverImageUrl(rawSrc);
    if (!normalized || !normalized.startsWith("http")) return normalized;

    if (shouldProxyImageUrl(normalized)) {
      return `/api/image-proxy?url=${encodeURIComponent(normalized)}`;
    }

    return normalized;
  }, [rawSrc]);
}

interface GameImageProps {
  src?: string;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
  priority?: boolean;
  fill?: boolean;
}

export default function GameImage({
  src,
  alt,
  width = 300,
  height = 400,
  className = "",
  priority = false,
  fill = false,
}: GameImageProps) {
  // Remembered by address, so a new one gets its own chance to load
  const [failedSrc, setFailedSrc] = useState<string>();
  const imageSrc = useImageSrc(src);
  const handleError = () => setFailedSrc(imageSrc);

  // A server-rendered image can fail before React is listening for it
  const checkEarlyFailure = useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.complete && img.naturalWidth === 0) setFailedSrc(imageSrc);
    },
    [imageSrc]
  );

  if (!imageSrc || failedSrc === imageSrc) {
    if (fill) {
      return (
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center bg-[rgb(var(--bg-card-alt))] px-3 text-center ${className}`}
        >
          <p className="text-[rgb(var(--text-secondary))] text-sm font-medium">
            No Image Available
          </p>
          <p className="text-[rgb(var(--text-muted))] text-xs mt-1">
            Help us add one!
          </p>
        </div>
      );
    }

    return (
      <div
        className={`relative flex items-center justify-center bg-[rgb(var(--bg-card))] border border-[rgb(var(--border-color))] rounded-lg shadow-lg ${className}`}
        style={{ width, height }}
      >
        <div className="text-center p-4">
          <div className="mb-3">
            <svg
              width="60"
              height="60"
              viewBox="0 0 60 60"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="mx-auto"
            >
              <circle cx="30" cy="30" r="25" fill="rgb(var(--bg-card-alt))" />
              <path
                d="M20 30L30 20L40 30L30 40Z"
                fill="rgb(var(--text-muted))"
                opacity="0.5"
              />
            </svg>
          </div>
          <p className="text-[rgb(var(--text-secondary))] text-sm font-medium">
            No Image Available
          </p>
          <p className="text-[rgb(var(--text-muted))] text-xs mt-1">
            Help us add one!
          </p>
        </div>
      </div>
    );
  }

  const isProxyUrl =
    typeof imageSrc === "string" && imageSrc.startsWith("/api/image-proxy");
  const isRemoteUrl =
    typeof imageSrc === "string" && imageSrc.startsWith("http");
  const useNativeImg = isProxyUrl || isRemoteUrl;
  const objectFitClass = /\bobject-/.test(className) ? "" : "object-cover";

  if (useNativeImg) {
    if (fill) {
      return (
        <img
          ref={checkEarlyFailure}
          src={imageSrc}
          alt={alt}
          className={`absolute inset-0 h-full w-full ${objectFitClass} ${className}`.trim()}
          loading={priority ? "eager" : "lazy"}
          referrerPolicy="no-referrer"
          onError={handleError}
        />
      );
    }

    return (
      <img
        ref={checkEarlyFailure}
        src={imageSrc}
        alt={alt}
        width={width}
        height={height}
        className={`${objectFitClass} ${className}`.trim()}
        loading={priority ? "eager" : "lazy"}
        referrerPolicy="no-referrer"
        onError={handleError}
      />
    );
  }

  if (fill) {
    return (
      <Image
        src={imageSrc}
        alt={alt}
        fill
        className={`${objectFitClass} ${className}`.trim()}
        priority={priority}
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        onError={handleError}
      />
    );
  }

  return (
    <Image
      src={imageSrc}
      alt={alt}
      width={width}
      height={height}
      className={className}
      priority={priority}
      loading={priority ? undefined : "lazy"}
      onError={handleError}
    />
  );
}
