import {
  getRegionBySlug,
  isValidRegionSlug,
  type KarnatakaDistrictSlug,
} from "@/config/regions";

export const REGION_COOKIE_NAME = "veyro-region";
export const REGION_CHANGE_EVENT = "veyro:region-change";

export function parseRegionCookie(
  cookieHeader: string | null | undefined,
): KarnatakaDistrictSlug | null {
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(";")) {
    const [rawKey, ...rawValueParts] = part.trim().split("=");
    if (rawKey === REGION_COOKIE_NAME) {
      let decoded = "";
      try {
        decoded = decodeURIComponent(rawValueParts.join("=").trim());
      } catch {
        return null;
      }
      const match = getRegionBySlug(decoded);
      if (match) {
        return match.slug;
      }
    }
  }

  return null;
}

export function buildRegionCookie(regionSlug: string): string {
  if (!isValidRegionSlug(regionSlug)) {
    return clearRegionCookie();
  }

  const normalized = regionSlug.trim().toLowerCase();
  return `${REGION_COOKIE_NAME}=${encodeURIComponent(normalized)}; path=/; max-age=31536000; SameSite=Lax`;
}

export function clearRegionCookie(): string {
  return `${REGION_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

export function writeRegionCookieInBrowser(regionSlug: string): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  document.cookie = buildRegionCookie(regionSlug);
  window.dispatchEvent(new Event(REGION_CHANGE_EVENT));
}

export function clearRegionCookieInBrowser(): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  document.cookie = clearRegionCookie();
  window.dispatchEvent(new Event(REGION_CHANGE_EVENT));
}
