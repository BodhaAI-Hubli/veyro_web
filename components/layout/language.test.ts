import { describe, expect, it } from "vitest";
import {
  ALL_LANGUAGES,
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  buildLanguageCookie,
  isSupportedLanguage,
  parseLanguageCookie,
} from "./language";

describe("components/layout/language", () => {
  it("shows Kannada, English, Hindi in toggles while preserving all six language codes", () => {
    expect(SUPPORTED_LANGUAGES.map((item) => item.code)).toEqual([
      "kn",
      "en",
      "hi",
    ]);
    expect(ALL_LANGUAGES.map((item) => item.code)).toEqual([
      "kn",
      "en",
      "hi",
      "te",
      "ta",
      "mr",
    ]);
    expect(isSupportedLanguage("kn")).toBe(true);
    expect(isSupportedLanguage("ta")).toBe(true);
    expect(isSupportedLanguage("ml")).toBe(false);
  });

  it("parses valid language cookies (including preserved codes) and falls back to default", () => {
    expect(parseLanguageCookie(undefined)).toBe(DEFAULT_LANGUAGE);
    expect(parseLanguageCookie("other=1; veyro-language=ta")).toBe("ta");
    expect(parseLanguageCookie("veyro-language=invalid")).toBe(
      DEFAULT_LANGUAGE,
    );
  });

  it("builds a persistent SameSite=Lax cookie string", () => {
    expect(buildLanguageCookie("hi")).toBe(
      "veyro-language=hi; path=/; max-age=31536000; SameSite=Lax",
    );
    expect(buildLanguageCookie("unknown")).toBe(
      `veyro-language=${DEFAULT_LANGUAGE}; path=/; max-age=31536000; SameSite=Lax`,
    );
  });
});
