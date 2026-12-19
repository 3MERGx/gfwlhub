"use client";

import { useMemo, useState } from "react";
import { useDebounce } from "@/hooks/useDebounce";
import { getCoverAspectWarning } from "@/lib/image-utils";

interface CoverImagePreviewProps {
  url: string;
  /** Holds the preview's place while there's no address. */
  showEmpty?: boolean;
}

export default function CoverImagePreview({
  url,
  showEmpty = false,
}: CoverImagePreviewProps) {
  const trimmed = url.trim();
  const debouncedUrl = useDebounce(trimmed, 400);
  const previewSrc = useMemo(() => {
    if (!debouncedUrl) return null;
    // Some covers are files served by this site
    if (/^\/(?!\/)/.test(debouncedUrl)) return debouncedUrl;
    try {
      const parsed = new URL(debouncedUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return null;
      }
      return `/api/image-proxy?url=${encodeURIComponent(debouncedUrl)}`;
    } catch {
      return null;
    }
  }, [debouncedUrl]);

  if (!trimmed) {
    return showEmpty ? (
      <div className="mt-3 flex w-28 aspect-[3/4] items-center justify-center rounded-lg border border-dashed border-[rgb(var(--border-color))] px-2 text-center text-xs text-[rgb(var(--text-muted))]">
        No cover yet
      </div>
    ) : null;
  }

  if (!previewSrc) {
    return (
      <p className="text-xs text-amber-600 dark:text-amber-400">
        Enter a valid http(s) image URL to preview cover art.
      </p>
    );
  }

  // Keyed, so a new address starts fresh. Resetting after the fact could
  // hide an image that had already loaded from the browser's cache.
  return <Preview key={previewSrc} src={previewSrc} />;
}

function Preview({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);

  return (
    <div className="mt-3 space-y-2">
      <div className="relative w-28 aspect-[3/4] overflow-hidden rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))]">
        {!loaded && !failed && (
          <p className="absolute inset-0 flex items-center justify-center px-2 text-center text-[10px] text-[rgb(var(--text-muted))]">
            Loading preview…
          </p>
        )}
        {failed && (
          <p className="absolute inset-0 flex items-center justify-center px-2 text-center text-[10px] text-[rgb(var(--text-muted))]">
            Couldn&apos;t load preview
          </p>
        )}
        <img
          src={src}
          alt="Cover art preview"
          className={`absolute inset-0 h-full w-full object-contain ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
          onLoad={(event) => {
            const image = event.currentTarget;
            setLoaded(true);
            setFailed(false);
            setWarning(
              getCoverAspectWarning(image.naturalWidth, image.naturalHeight)
            );
          }}
          onError={() => {
            setFailed(true);
            setLoaded(false);
            setWarning(null);
          }}
        />
      </div>
      {loaded && !warning && (
        <p className="text-xs text-[rgb(var(--text-muted))]">
          Looks like a 3:4 portrait cover.
        </p>
      )}
      {warning && (
        <p className="text-xs text-amber-600 dark:text-amber-400">{warning}</p>
      )}
    </div>
  );
}
