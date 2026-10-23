import type { AdImageMeta } from "@/types";

/**
 * Image layout helpers.
 *
 * The API returns per-image metadata (thumbnail URL + original pixel size)
 * alongside every ad's image list. Using it lets a card reserve the exact
 * space the image will need, so the grid never reflows once pictures
 * arrive, and lets the small thumbnail paint straight away.
 */

/** Metadata for one image of an ad, if the API supplied any. */
export function getImageMeta(
  ad: { imageMeta?: AdImageMeta[] } | undefined,
  index = 0,
): AdImageMeta | undefined {
  return ad?.imageMeta?.[index];
}

/**
 * Height for an image rendered at `width`, following the original aspect
 * ratio.
 *
 * The ratio is clamped so a very tall panorama or a very wide banner cannot
 * produce a card that is unusably tall or thin. Returns `undefined` when the
 * API sent no dimensions, letting the caller fall back to a default height.
 */
export function imageHeightForWidth(
  meta: AdImageMeta | undefined,
  width: number,
  { min = 0.6, max = 1.8 }: { min?: number; max?: number } = {},
): number | undefined {
  if (!meta?.width || !meta?.height || width <= 0) return undefined;
  const ratio = meta.height / meta.width;
  if (!Number.isFinite(ratio) || ratio <= 0) return undefined;
  return Math.round(width * Math.min(max, Math.max(min, ratio)));
}
