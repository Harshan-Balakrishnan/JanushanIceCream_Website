/** Festival dates are approved by an administrator, not inferred from calendars. */
export const FESTIVAL_THEMES = {
  independence: { label: "Independence Day", greeting: "Happy Independence Day", accent: "#ffd885" },
  ramadan: { label: "Ramadan", greeting: "Ramadan Kareem", accent: "#f8d988" },
  eid: { label: "Eid al-Fitr", greeting: "Eid Mubarak", accent: "#fce3a1" },
  valentine: { label: "Valentine’s Day", greeting: "Happy Valentine’s Day", accent: "#ffb6cb" },
  pongal: { label: "Pongal", greeting: "Happy Pongal", accent: "#f4b848" },
  newyear: { label: "Sinhala and Tamil New Year", greeting: "Happy Sinhala and Tamil New Year", accent: "#efaa5d" },
  deepavali: { label: "Deepavali", greeting: "Happy Deepavali", accent: "#efb955" },
  vesak: { label: "Vesak", greeting: "Wishing you a peaceful Vesak", accent: "#c5b7ff" },
  halloween: { label: "Halloween", greeting: "Happy Halloween", accent: "#ff9a52" },
  christmas: { label: "Christmas", greeting: "Merry Christmas", accent: "#f3c96a" },
} as const;

export type FestivalTheme = keyof typeof FESTIVAL_THEMES;
export type FestivalSettings = {
  festivalMode?: unknown;
  festivalAutoFixed?: unknown;
  festivalTheme?: unknown;
  festivalStartDate?: unknown;
  festivalEndDate?: unknown;
};

function localDay(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 2000 || year > 2100) return null;
  const utc = Date.UTC(year, month - 1, day);
  const date = new Date(utc);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? utc : null;
}

export function festivalTheme(value: unknown): FestivalTheme | null {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(FESTIVAL_THEMES, value)
    ? value as FestivalTheme : null;
}

/** A finite window avoids accidentally leaving a seasonal campaign enabled. */
export function validateFestivalSettings(settings: FestivalSettings): string | null {
  if (settings.festivalAutoFixed !== undefined && settings.festivalAutoFixed !== "" && settings.festivalAutoFixed !== "on") return "Choose a valid recurring-theme setting.";
  if (settings.festivalMode === undefined || settings.festivalMode === "" || settings.festivalMode === "off") return null;
  if (settings.festivalMode !== "scheduled" || !festivalTheme(settings.festivalTheme)) return "Choose a festival theme or turn the theme off.";
  const start = localDay(settings.festivalStartDate);
  const end = localDay(settings.festivalEndDate);
  if (start === null || end === null || end < start || end - start > 30 * 86400000) {
    return "Choose valid start and end dates, up to 31 days inclusive.";
  }
  return null;
}

export function activeFestival(settings: FestivalSettings, now: number): FestivalTheme | null {
  if (!Number.isFinite(now) || validateFestivalSettings(settings)) return null;
  if (settings.festivalMode === "scheduled") {
    const start = localDay(settings.festivalStartDate)! - 7 * 86400000 - 330 * 60000;
    const end = localDay(settings.festivalEndDate)! - 330 * 60000 + 86400000;
    if (now >= start && now < end) return festivalTheme(settings.festivalTheme);
  }
  if (settings.festivalAutoFixed === "on") {
    const local = new Date(now + 330 * 60000);
    const month = local.getUTCMonth() + 1, day = local.getUTCDate();
    if (month === 2 && day <= 4) return "independence";
    if (month === 2 && day >= 8 && day <= 14) return "valentine";
    if (month === 10 && day >= 24 && day <= 31) return "halloween";
    if (month === 12 && day >= 18 && day <= 25) return "christmas";
  }
  return null;
}
