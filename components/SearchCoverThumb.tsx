"use client";

import { memo, useMemo, useState } from "react";
import {
  normalizeCoverImageUrl,
  shouldProxyImageUrl,
} from "@/lib/image-utils";

const THUMB_WIDTH = 32;
const THUMB_HEIGHT = 43;

interface SearchCoverThumbProps {
  src?: string;
}

function SearchCoverThumb({ src }: SearchCoverThumbProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const imageSrc = useMemo(() => {
    const normalized = normalizeCoverImageUrl(src);
    if (!normalized) return undefined;
    if (!normalized.startsWith("http")) return normalized;
    if (shouldProxyImageUrl(normalized)) {
      return `/api/image-proxy?url=${encodeURIComponent(normalized)}`;
    }
    return normalized;
  }, [src]);

  const showImage = Boolean(imageSrc) && failedSrc !== imageSrc;

  return (
    <span
      className="relative block h-[2.6875rem] w-8 shrink-0 overflow-hidden rounded-sm bg-[rgb(var(--bg-card-alt))]"
      aria-hidden
    >
      {showImage ? (
        <img
          src={imageSrc}
          alt=""
          width={THUMB_WIDTH}
          height={THUMB_HEIGHT}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain"
          onError={() => {
            if (imageSrc) setFailedSrc(imageSrc);
          }}
        />
      ) : null}
    </span>
  );
}

export default memo(SearchCoverThumb);
