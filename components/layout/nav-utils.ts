<<<<<<< HEAD
const OVERLAY_SIDEBAR_PREFIXES = ["/watch/", "/shorts"] as const;
=======
import {
  APP_DATA_SAVER_STORAGE_KEY,
  isBrowserSaveDataEnabled,
  readStoredDataSaver,
} from "./data-saver";

export { APP_DATA_SAVER_STORAGE_KEY };

const OVERLAY_SIDEBAR_PREFIXES = ["/watch/"] as const;
>>>>>>> feature/mobile-app-ui

/** Determine whether the mobile bottom navigation bar should render on a route. */
export type MobileBottomNavVisibility = "visible" | "hidden";

export function getMobileBottomNavVisibility(
  pathname: string | null | undefined,
): MobileBottomNavVisibility {
  if (typeof pathname !== "string") return "visible";
  if (pathname === "/watch" || pathname.startsWith("/watch/")) {
    return "hidden";
  }
  if (pathname === "/shorts" || pathname.startsWith("/shorts/")) {
    return "hidden";
  }
  return "visible";
}

/** Determine whether a sidebar navigation link should show active styling. */
export function isSidebarLinkActive(pathname: string, href: string): boolean {
  if (!href || href.includes("?")) {
    return false;
  }

  if (href === "/") {
    return pathname === "/";
  }

  if (href === "/studio") {
    return pathname === "/studio";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Determine whether a route uses the overlay-only navigation drawer
 * instead of a docked desktop sidebar/rail.
 */
export function isOverlaySidebarRoute(
  pathname: string | null | undefined,
): boolean {
  if (typeof pathname !== "string") return false;
  return OVERLAY_SIDEBAR_PREFIXES.some((prefix) =>
    prefix.endsWith("/")
      ? pathname.startsWith(prefix)
      : pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export interface ScrimBlurEnv {
  supportsBackdropFilter?: boolean;
  saveData?: boolean;
  appDataSaver?: boolean;
  prefersReducedTransparency?: boolean;
}

export function shouldUseDrawerScrimBlur(env?: ScrimBlurEnv): boolean {
  const saveData =
    env && typeof env.saveData === "boolean"
      ? env.saveData
      : isBrowserSaveDataEnabled();

  if (saveData) return false;

  const appDataSaver =
    env && typeof env.appDataSaver === "boolean"
      ? env.appDataSaver
      : readStoredDataSaver();

  if (appDataSaver) return false;

  const prefersReducedTransparency =
    env && typeof env.prefersReducedTransparency === "boolean"
      ? env.prefersReducedTransparency
      : typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-transparency: reduce)").matches;

  if (prefersReducedTransparency) return false;

  const supportsBackdropFilter =
    env && typeof env.supportsBackdropFilter === "boolean"
      ? env.supportsBackdropFilter
      : typeof CSS !== "undefined" &&
        typeof CSS.supports === "function" &&
        (CSS.supports("backdrop-filter", "blur(5px)") ||
          CSS.supports("-webkit-backdrop-filter", "blur(5px)"));

  return supportsBackdropFilter;
}

export function getDrawerScrimClassName(blurEnabled: boolean): string {
  return blurEnabled
    ? "absolute inset-0 bg-black/65 backdrop-blur-[5px]"
    : "absolute inset-0 bg-black/75";
}

export function trapDrawerTabFocus(
  event: Pick<KeyboardEvent, "key" | "shiftKey" | "preventDefault">,
  focusables: Array<{ focus: () => void }>,
  activeElement: unknown,
): boolean {
  if (event.key !== "Tab" || focusables.length === 0) {
    return false;
  }

  const first = focusables[0];
  const last = focusables[focusables.length - 1];

  if (event.shiftKey) {
    if (activeElement === first || !focusables.includes(activeElement as { focus: () => void })) {
      event.preventDefault();
      last.focus();
      return true;
    }
    return false;
  }

  if (activeElement === last || !focusables.includes(activeElement as { focus: () => void })) {
    event.preventDefault();
    first.focus();
    return true;
  }

  return false;
}

export function handleDrawerKeyDown(
  event: Pick<KeyboardEvent, "key" | "shiftKey" | "preventDefault">,
  focusables: Array<{ focus: () => void }>,
  activeElement: unknown,
  onEscape: () => void,
): void {
  if (event.key === "Escape") {
    event.preventDefault();
    onEscape();
    return;
  }

  trapDrawerTabFocus(event, focusables, activeElement);
}

export function lockDocumentScrollWithoutShift(
  doc: Pick<Document, "documentElement" | "body"> | undefined = typeof document !== "undefined"
    ? document
    : undefined,
  win: Pick<Window, "innerWidth"> | undefined = typeof window !== "undefined"
    ? window
    : undefined,
): () => void {
  if (!doc || !win) {
    return () => {};
  }

  const bodyStyle = doc.body.style;
  const previousOverflow = bodyStyle.overflow;
  const previousPaddingRight = bodyStyle.paddingRight;
  const scrollbarWidth = Math.max(0, win.innerWidth - doc.documentElement.clientWidth);

  bodyStyle.overflow = "hidden";
  if (scrollbarWidth > 0) {
    bodyStyle.paddingRight = `${scrollbarWidth}px`;
  }

  return () => {
    bodyStyle.overflow = previousOverflow;
    bodyStyle.paddingRight = previousPaddingRight;
  };
}
