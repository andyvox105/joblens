"use client";

import { useI18n } from "./locale-provider";

export default function LanguageToggle() {
  const { locale, setLocale } = useI18n();

  return (
    <div className="flex items-center gap-1">
      <button
        onClick={() => setLocale("vi")}
        aria-current={locale === "vi"}
        className={locale === "vi" ? "font-semibold" : "opacity-60 hover:opacity-100"}
      >
        VI
      </button>
      <span className="opacity-40">/</span>
      <button
        onClick={() => setLocale("en")}
        aria-current={locale === "en"}
        className={locale === "en" ? "font-semibold" : "opacity-60 hover:opacity-100"}
      >
        EN
      </button>
    </div>
  );
}
