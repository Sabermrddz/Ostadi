export const locales = ["ar", "fr"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "ar";

export const localeMeta: Record<Locale, { dir: "rtl" | "ltr"; label: string; htmlLang: string }> = {
  ar: { dir: "rtl", label: "العربية", htmlLang: "ar-DZ" },
  fr: { dir: "ltr", label: "Français", htmlLang: "fr-DZ" },
};

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

export function dirOf(locale: Locale) {
  return localeMeta[locale].dir;
}

/** DZD amounts are integers. Formatted with the locale's digits + "DA". */
export function formatDZD(amount: number, locale: Locale) {
  const n = new Intl.NumberFormat(locale === "ar" ? "ar-DZ" : "fr-DZ", {
    maximumFractionDigits: 0,
  }).format(amount ?? 0);
  return locale === "ar" ? `${n} دج` : `${n} DA`;
}

export function formatDate(value: string | Date, locale: Locale, withTime = false) {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-DZ" : "fr-DZ", {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" as const } : {}),
    timeZone: "Africa/Algiers",
  }).format(d);
}

export function formatMonth(value: string | Date, locale: Locale) {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-DZ" : "fr-DZ", {
    month: "long",
    year: "numeric",
    timeZone: "Africa/Algiers",
  }).format(d);
}
