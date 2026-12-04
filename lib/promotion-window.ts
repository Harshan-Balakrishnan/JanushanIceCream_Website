/** Modern Sri Lankan business dates use UTC+05:30, not the viewer's timezone. */
const COLOMBO_OFFSET_MS = 330 * 60_000;
export function promotionBoundary(value: string | undefined, isEnd = false): number {
  const trimmed = value?.trim();
  if (!trimmed) return isEnd ? Infinity : -Infinity;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (match) {
    const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
    const utc = Date.UTC(year, month - 1, day);
    const date = new Date(utc);
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return NaN;
    return utc - COLOMBO_OFFSET_MS + (isEnd ? 86400000 : 0);
  }
  // Ambiguous timestamps are not a publishable offer window.
  if (!/^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:\d{2})$/.test(trimmed)) return NaN;
  return Date.parse(trimmed);
}
export function isPromotionLive(promotion: {startDate?: string; endDate?: string}, now: number): boolean {
  const start = promotionBoundary(promotion.startDate);
  const end = promotionBoundary(promotion.endDate, true);
  return start <= now && end > now;
}
