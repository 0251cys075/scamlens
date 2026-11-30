export const SUPPORTED = ["en", "hi", "es", "pt", "fr", "id"] as const;

export type LangCode = (typeof SUPPORTED)[number];

export interface LangInfo {
  code: LangCode;
  label: string;
  bcp47: string;
}

export const LANGS: Record<LangCode, LangInfo> = {
  en: { code: "en", label: "English", bcp47: "en-US" },
  hi: { code: "hi", label: "हिन्दी", bcp47: "hi-IN" },
  es: { code: "es", label: "Español", bcp47: "es-ES" },
  pt: { code: "pt", label: "Português", bcp47: "pt-BR" },
  fr: { code: "fr", label: "Français", bcp47: "fr-FR" },
  id: { code: "id", label: "Bahasa Indonesia", bcp47: "id-ID" },
};

export const LANG_STORAGE_KEY = "scamlens_lang";

import { TRANSLATIONS } from "./translations";

export function isSupportedLang(value: string): value is LangCode {
  return (SUPPORTED as readonly string[]).includes(value);
}

/**
 * Translates a dictionary key into the requested language with English fallback
 * and {param} placeholder interpolation.
 */
export function t(
  key: string,
  lang: LangCode = "en",
  params?: Record<string, string | number>,
): string {
  const dict = TRANSLATIONS[lang] ?? TRANSLATIONS.en;
  let template = dict[key] ?? TRANSLATIONS.en[key] ?? key;

  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      template = template.replaceAll(`{${paramKey}}`, String(paramValue));
    }
  }

  return template;
}

/**
 * Resolves the initial language from localStorage ("scamlens_lang") or navigator.language,
 * safely inside try/catch, defaulting to "en".
 */
export function getInitialLang(): LangCode {
  try {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved && isSupportedLang(saved)) {
        return saved;
      }
      const navLang = (
        window.navigator?.language ||
        window.navigator?.languages?.[0] ||
        ""
      )
        .toLowerCase()
        .split("-")[0];
      if (navLang && isSupportedLang(navLang)) {
        return navLang;
      }
    }
  } catch {
    // Ignore storage/navigator access errors.
  }
  return "en";
}
