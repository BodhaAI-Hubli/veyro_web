export const LANGUAGE_COOKIE_NAME = "veyro-language";
export const DEFAULT_LANGUAGE = "kn";
export const LANGUAGE_CHANGE_EVENT = "veyro:language-change";

export interface LanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  { code: "kn", label: "Kannada", nativeLabel: "ಕನ್ನಡ" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी" },
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "te", label: "Telugu", nativeLabel: "తెలుగు" },
  { code: "ta", label: "Tamil", nativeLabel: "தமிழ்" },
  { code: "mr", label: "Marathi", nativeLabel: "मराठी" },
] as const;

export function isSupportedLanguage(value: string): boolean {
  return SUPPORTED_LANGUAGES.some((item) => item.code === value);
}

export function parseLanguageCookie(
  cookieHeader: string | null | undefined,
): string {
  if (!cookieHeader) return DEFAULT_LANGUAGE;

  for (const part of cookieHeader.split(";")) {
    const [rawKey, ...rawValueParts] = part.trim().split("=");
    if (rawKey === LANGUAGE_COOKIE_NAME) {
      const value = decodeURIComponent(rawValueParts.join("=").trim());
      if (isSupportedLanguage(value)) {
        return value;
      }
    }
  }

  return DEFAULT_LANGUAGE;
}

export function buildLanguageCookie(languageCode: string): string {
  const safeCode = isSupportedLanguage(languageCode)
    ? languageCode
    : DEFAULT_LANGUAGE;
  return `${LANGUAGE_COOKIE_NAME}=${encodeURIComponent(safeCode)}; path=/; max-age=31536000; SameSite=Lax`;
}
