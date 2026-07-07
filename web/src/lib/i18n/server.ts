import { cookies } from "next/headers";
import { dictionaries, isLocale, DEFAULT_LOCALE, LOCALE_COOKIE_NAME, type Locale, type Dictionary } from "./shared";

export async function getLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  return isLocale(raw) ? raw : DEFAULT_LOCALE;
}

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
