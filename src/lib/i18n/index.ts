import ar, { type Dictionary } from "./dictionaries/ar";
import fr from "./dictionaries/fr";
import { type Locale, defaultLocale, isLocale } from "./config";

export * from "./config";
export type { Dictionary };

const dictionaries: Record<Locale, Dictionary> = { ar, fr };

export function getDictionary(locale: string): Dictionary {
  return dictionaries[isLocale(locale) ? locale : defaultLocale];
}

/** Interpolates {placeholders}: t(d.dashboard.welcome, { name: "Amine" }) */
export function t(template: string, vars: Record<string, string | number> = {}) {
  return template.replace(/\{(\w+)\}/g, (_, key) =>
    key in vars ? String(vars[key]) : `{${key}}`,
  );
}

/** Builds a locale-prefixed href. */
export function localePath(locale: Locale, path = "") {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `/${locale}${clean === "/" ? "" : clean}`;
}

export function otherLocale(locale: Locale): Locale {
  return locale === "ar" ? "fr" : "ar";
}
