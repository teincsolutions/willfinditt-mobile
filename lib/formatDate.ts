/**
 * Posting-time display (mobile).
 *
 * Shows a relative time ("3h ago", "2d ago"). Once an ad is older than the
 * configurable cut-off the timestamp is hidden entirely (returns ""), so old
 * listings no longer show a stale date.
 *
 * Cut-off comes from `EXPO_PUBLIC_SHOW_TIME_AGO_DAYS` (default 30), baked in at
 * build time. Implemented without date-fns to keep list rendering light.
 */
const parsedCutoff = Number(process.env.EXPO_PUBLIC_SHOW_TIME_AGO_DAYS);
export const SHOW_TIME_AGO_DAYS =
  Number.isFinite(parsedCutoff) && parsedCutoff > 0 ? parsedCutoff : 30;

export function formatPostedDate(input?: string | Date | null): string {
  if (!input) return '';
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  // Guard against clock skew / future timestamps.
  if (diffMs < 0) return 'Just now';

  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < SHOW_TIME_AGO_DAYS) return `${days}d ago`;

  // Older than the cut-off: hide the posting time.
  return '';
}
