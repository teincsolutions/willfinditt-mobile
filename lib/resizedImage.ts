/** Widths the website's image service accepts (Next.js defaults). */
export type ResizedWidth = 128 | 256 | 384 | 640 | 750 | 828 | 1080;

const WEBSITE = "https://willfinditt.com";
const CDN = "https://cdn.willfind8.com/";

/**
 * Address of a smaller copy, made by the website's own image service.
 * Pictures from anywhere else, and formats it does not resize, are
 * returned as they are.
 */
export function resizedImageUrl(url: string, width: ResizedWidth): string {
  if (!/\.(png|jpe?g|webp)$/i.test(url)) return url;
  let source: string;
  if (url.startsWith(CDN)) source = url;
  else if (url.startsWith(`${WEBSITE}/`)) source = url.slice(WEBSITE.length);
  else return url;
  return `${WEBSITE}/_next/image?url=${encodeURIComponent(source)}&w=${width}&q=75`;
}
