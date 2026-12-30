// Owner-approved mobile. Keep customer chat separate from the configurable shop landline.
export const jicWhatsApp = "+94776015041";
export const jicChatUrl = "https://wa.me/" + jicWhatsApp.slice(1);

export type PickupState = "busy" | "paused" | "call_first";
export type PickupNotice = { state: PickupState; expiresAt: number };

export function parsePickup(input: unknown, nowMs: number): PickupNotice | null {
  if (!Number.isFinite(nowMs) || !input || typeof input !== "object" || Array.isArray(input)) return null;
  const row = input as Record<string, unknown>;
  if (Object.keys(row).sort().join(",") !== "expiresAt,generatedAt,schema,state" ||
      row.schema !== "jic.pickup.v1") return null;
  const { state, generatedAt, expiresAt } = row;
  if (state !== "busy" && state !== "paused" && state !== "call_first") return null;
  if (typeof generatedAt !== "number" || typeof expiresAt !== "number" ||
      !Number.isSafeInteger(generatedAt) || !Number.isSafeInteger(expiresAt)) return null;
  const now = Math.floor(nowMs / 1000);
  if (generatedAt > now + 15 || generatedAt < now - 90 || expiresAt <= now ||
      expiresAt <= generatedAt || expiresAt - generatedAt > 90) return null;
  return { state, expiresAt: expiresAt * 1000 };
}

export function erpOrigin(value?: string): string | null {
  if (!value || !/^https:\/\/[^/?#\\\s@]+\/?$/i.test(value.trim())) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || !url.hostname || url.port === "0" ||
        url.username || url.password || url.search || url.hash || url.pathname !== "/") return null;
    return url.origin;
  } catch { return null; }
}

export function shopPhone(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const digits = raw.replace(/[ ()-]/g, "");
  if (!/^(?:\+?94|0)[1-9]\d{8}$/.test(digits)) return null;
  return "+94" + digits.slice(-9);
}

export function displayPhone(phone: string) {
  return [phone.slice(0,3), phone.slice(3,5), phone.slice(5,8), phone.slice(8)].join(" ");
}

export function enquiryUrl(phone: unknown, item: string, quantity: number): string | null {
  const valid = shopPhone(phone);
  const name = item.replace(/\s+/g, " ").trim();
  if (!valid || !name || name.length > 180 || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) return null;
  const text = "Hello Janushan! Could you confirm the price and availability of " +
    quantity + " × " + name + " for pickup at Nelukkulam? What time could I collect?";
  return "https://wa.me/" + valid.slice(1) + "?text=" + encodeURIComponent(text);
}
