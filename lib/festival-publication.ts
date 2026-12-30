export type PublishedFestival = { theme: string | null; expiresAt: number };
const allowed = new Set(["pongal", "newyear", "deepavali", "vesak", "halloween", "christmas", "independence", "ramadan", "eid", "valentine"]);
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

/** Reject unknown, stale, implausible or oversized-lifetime publications. */
export function parseFestivalSnapshot(input: unknown, now: number): PublishedFestival | null {
  if (!Number.isFinite(now) || !input || typeof input !== "object" || Array.isArray(input)) return null;
  const data = input as Record<string, unknown>;
  if (Object.keys(data).sort().join(",") !== "expiresAt,generatedAt,schemaVersion,theme" || data.schemaVersion !== 1) return null;
  if (data.theme !== null && (typeof data.theme !== "string" || !allowed.has(data.theme))) return null;
  if (typeof data.generatedAt !== "string" || typeof data.expiresAt !== "string" ||
      !timestamp.test(data.generatedAt) || !timestamp.test(data.expiresAt)) return null;
  const generated = Date.parse(data.generatedAt), expires = Date.parse(data.expiresAt);
  if (!Number.isFinite(generated) || !Number.isFinite(expires) ||
      new Date(generated).toISOString().replace(".000Z", "Z") !== data.generatedAt ||
      new Date(expires).toISOString().replace(".000Z", "Z") !== data.expiresAt ||
      generated > now + 30_000 || expires <= now || expires <= generated || expires - generated > 300_000) return null;
  return { theme: data.theme as string | null, expiresAt: expires };
}

export function previewFestivalUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.hash) return null;
    return url.href;
  } catch { return null; }
}
