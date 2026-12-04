export type ScoopMood = "classic" | "fruit" | "chocolate" | "celebrate" | "surprise";
export type MatchableProduct = {
  id: string; name: string; eyebrow: string; blurb: string; active: boolean;
  availability?: string; featured?: boolean; sortOrder?: number; price: number;
};
const cues: Record<Exclude<ScoopMood,"surprise">, RegExp> = {
  classic: /\b(vanilla|classic|cup|cone)\b/i,
  fruit: /\b(mango|strawberry|fruit|fruity)\b/i,
  chocolate: /\b(chocolate|chock|cocoa)\b/i,
  celebrate: /\b(special|waffle|boat)\b/i,
};
/** Preference-based matching from published descriptions only. Not allergy/ingredient advice. */
export function matchScoop<T extends MatchableProduct>(products: readonly T[], mood: ScoopMood, live: boolean): T | null {
  if (!live) return null;
  const candidates = products.filter(p => p.active === true && p.availability !== "sold-out" &&
    typeof p.name === "string" && typeof p.eyebrow === "string" && typeof p.blurb === "string" &&
    Number.isFinite(p.price) && p.price >= 0);
  const matches = mood === "surprise" ? candidates : candidates.filter(p => cues[mood].test(`${p.name} ${p.eyebrow} ${p.blurb}`));
  const order = (p: T) => typeof p.sortOrder === "number" && Number.isFinite(p.sortOrder) ? p.sortOrder : Number.MAX_SAFE_INTEGER;
  return [...matches].sort((a,b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
    order(a)-order(b) || a.id.localeCompare(b.id,"en"))[0] ?? null;
}
