export type PromotionLanguage = "en" | "ta" | "si";
type Copy = Record<PromotionLanguage, string>;
export type Campaign = { title: Copy; message: Copy };
export type PromotionSnapshot = { expiresAt: number; campaign: Campaign | null; funZone: boolean };

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function copy(value: unknown, max: number): Copy | null {
  const obj = object(value);
  if (!obj || Object.keys(obj).length !== 3) return null;
  const { en, ta, si } = obj;
  const valid = (s: unknown): s is string => typeof s === "string" && s.trim().length > 0 && Array.from(s).length <= max && !/[\u0000-\u001f\u007f]/u.test(s);
  return valid(en) && valid(ta) && valid(si) ? { en, ta, si } : null;
}
function instant(value: unknown): number {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value) ? Date.parse(value) : NaN;
}
export function parsePromotionSnapshot(value: unknown, now = Date.now()): PromotionSnapshot | null {
  const obj = object(value);
  if (!obj || obj.schemaVersion !== 1 || typeof obj.funZone !== "boolean") return null;
  const generated = instant(obj.generatedAt), expiresAt = instant(obj.expiresAt);
  if (!Number.isFinite(generated) || !Number.isFinite(expiresAt) || generated > now + 60000 || expiresAt <= now || expiresAt <= generated || expiresAt - generated > 300000) return null;
  if (obj.campaign === null) return obj.funZone ? null : { campaign: null, expiresAt, funZone: false };
  const campaign = object(obj.campaign);
  const title = copy(campaign?.title, 80), message = copy(campaign?.message, 180);
  return title && message ? { campaign: { title, message }, expiresAt, funZone: obj.funZone } : null;
}
