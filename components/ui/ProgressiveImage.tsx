import { Image, type ImageProps } from "expo-image";
import React, { useEffect, useRef, useState } from "react";

/**
 * Progressive image loading.
 *
 * Paints the small thumbnail straight away, then swaps in the full-quality
 * image once it has been fetched in the background. If the full image fails
 * it is retried with exponential backoff, and the thumbnail stays on screen
 * meanwhile, so a slow or broken original never leaves a blank card.
 *
 * The thumbnail is roughly 7x smaller than the processed original, so the
 * card is readable long before the full image arrives.
 */

/** Extra attempts on top of the first one. */
const MAX_RETRIES = 3;
/** Backoff before each retry, in milliseconds. */
const RETRY_DELAYS = [600, 1800, 4500];

type Props = Omit<ImageProps, "source"> & {
  /** Full-quality image URL. */
  uri?: string | null;
  /** Small rendition, shown first while `uri` loads. */
  thumbnailUri?: string | null;
};

export function ProgressiveImage({
  uri,
  thumbnailUri,
  onError,
  ...props
}: Props) {
  // The URL currently shown as the "full" image. Kept together with its
  // target so a new target never briefly shows the previous image.
  const [full, setFull] = useState<{ target: string; uri: string } | null>(
    null,
  );
  // Retry counter, scoped to the target it belongs to.
  const [retry, setRetry] = useState<{ target: string; count: number }>({
    target: '',
    count: 0,
  });

  // Guards against setting state after unmount or after the target changed.
  const runRef = useRef(0);

  const target = uri ?? null;
  const hasThumb = !!thumbnailUri;
  const attempt = retry.target === target ? retry.count : 0;

  useEffect(() => {
    const run = ++runRef.current;

    if (!target) {
      setFull(null);
      return;
    }

    // Nothing to upgrade to - the thumbnail is the best we have.
    if (target === thumbnailUri) {
      setFull({ target, uri: target });
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      try {
        // `prefetch` resolves `false` when the image could not be fetched
        // rather than rejecting, so the result has to be checked.
        const ok = await Image.prefetch(target);
        if (cancelled || run !== runRef.current) return;
        if (!ok) throw new Error("prefetch failed");
        setFull({ target, uri: target });
      } catch {
        if (cancelled || run !== runRef.current) return;
        if (attempt < MAX_RETRIES) {
          timer = setTimeout(
            () =>
              setRetry({ target, count: attempt + 1 }),
            RETRY_DELAYS[Math.min(attempt, RETRY_DELAYS.length - 1)],
          );
        }
        // Otherwise the thumbnail simply stays on screen; the ad is still
        // readable.
      }
    };

    void load();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [target, thumbnailUri, attempt]);

  const fullUri = full && full.target === target ? full.uri : null;
  const source = fullUri ?? (hasThumb ? thumbnailUri : null) ?? undefined;

  // With no thumbnail and no successful full load there is nothing to show;
  // the caller usually supplies a blurhash placeholder for that case.
  if (!source && !props.placeholder) {
    return null;
  }

  return (
    <Image
      {...props}
      source={source ? { uri: source } : undefined}
      transition={220}
      onError={(event) => {
        onError?.(event);
      }}
    />
  );
}

export default ProgressiveImage;
