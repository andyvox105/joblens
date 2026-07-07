import vi from "./dictionaries/vi";
import en from "./dictionaries/en";

export type { Dictionary } from "./dictionaries/vi";

export const dictionaries = { vi, en } as const;
export type Locale = keyof typeof dictionaries;

export const LOCALE_COOKIE_NAME = "locale";
export const DEFAULT_LOCALE: Locale = "vi";

export function isLocale(value: string | undefined): value is Locale {
  return value === "en" || value === "vi";
}

export function formatMessage(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) => (key in vars ? String(vars[key]) : match));
}
