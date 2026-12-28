"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useClerk } from "@clerk/nextjs";
import {
  ChevronRight,
  Globe,
  HardDriveDownload,
  LogOut,
  MapPin,
} from "lucide-react";
import {
  getServerDataSaverSnapshot,
  readStoredDataSaver,
  subscribeDataSaver,
  writeDataSaverSetting,
} from "@/components/layout/data-saver";
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_CHANGE_EVENT,
  SUPPORTED_LANGUAGES,
  buildLanguageCookie,
  parseLanguageCookie,
} from "@/components/layout/language";
import {
  REGION_CHANGE_EVENT,
  parseRegionCookie,
} from "@/components/local/region-cookie";
import { Button } from "@/components/ui";
import { LAUNCH_CITY } from "@/config/hubli-dharwad";
import { getRegionBySlug } from "@/config/regions";

function subscribeLanguage(onStoreChange: () => void) {
  window.addEventListener(LANGUAGE_CHANGE_EVENT, onStoreChange);
  return () => window.removeEventListener(LANGUAGE_CHANGE_EVENT, onStoreChange);
}

function getClientLanguage() {
  return parseLanguageCookie(document.cookie);
}

function getServerLanguage() {
  return DEFAULT_LANGUAGE;
}

function subscribeRegion(onStoreChange: () => void) {
  window.addEventListener(REGION_CHANGE_EVENT, onStoreChange);
  return () => window.removeEventListener(REGION_CHANGE_EVENT, onStoreChange);
}

function getClientRegion() {
  return parseRegionCookie(document.cookie);
}

function getServerRegion() {
  return null;
}

export const POLICY_LINKS = [
  { label: "Terms of Service", href: "/terms" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Copyright Policy", href: "/copyright" },
  { label: "Community Guidelines", href: "/community-guidelines" },
  { label: "Contact", href: "/contact" },
] as const;

export function YouPreferencesSection({
  showDistrict = false,
  initialRegionSlug = null,
}: {
  showDistrict?: boolean;
  initialRegionSlug?: string | null;
}) {
  const selectedLanguage = useSyncExternalStore(
    subscribeLanguage,
    getClientLanguage,
    getServerLanguage,
  );
  const dataSaver = useSyncExternalStore(
    subscribeDataSaver,
    () => readStoredDataSaver(),
    getServerDataSaverSnapshot,
  );
  const clientRegionSlug = useSyncExternalStore(
    subscribeRegion,
    getClientRegion,
    getServerRegion,
  );
  const district = getRegionBySlug(clientRegionSlug ?? initialRegionSlug);

  function handleLanguageChange(nextLanguage: string) {
    document.cookie = buildLanguageCookie(nextLanguage);
    window.dispatchEvent(new CustomEvent(LANGUAGE_CHANGE_EVENT));
  }

  return (
    <section
      aria-label="Preferences"
      className="divide-y divide-white/[0.08] overflow-hidden rounded-card border border-white/[0.08] bg-veyro-surface"
    >
      {/* Language selector */}
      <label className="flex min-h-14 items-center gap-3 px-4 py-2.5">
        <Globe
          size={18}
          className="shrink-0 text-veyro-muted"
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 text-sm font-medium text-white">
          Language
        </span>
        <select
          aria-label="Select language"
          value={selectedLanguage}
          onChange={(event) => handleLanguageChange(event.target.value)}
          className="h-10 cursor-pointer rounded-control border border-white/10 bg-veyro-bg px-3 text-xs font-medium text-white outline-none transition focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          {SUPPORTED_LANGUAGES.map((language) => (
            <option
              key={language.code}
              value={language.code}
              className="bg-veyro-surface text-white"
            >
              {language.nativeLabel} ({language.label})
            </option>
          ))}
        </select>
      </label>

      {/* Shared Data Saver switch */}
      <div className="flex min-h-14 items-center gap-3 px-4 py-2.5">
        <HardDriveDownload
          size={18}
          className="shrink-0 text-veyro-muted"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-white">Data Saver</p>
          <p className="text-xs text-veyro-muted">
            Reduce video preload and autoplay usage
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={dataSaver}
          aria-label="Toggle Data Saver"
          onClick={() => writeDataSaverSetting(!dataSaver)}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-pill transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
            dataSaver ? "bg-veyro-coral" : "bg-veyro-bg ring-1 ring-white/15"
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-pill bg-white transition-transform motion-reduce:transition-none ${
              dataSaver ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      {/* District link (only rendered in multi-district mode when a district is selected) */}
      {LAUNCH_CITY.multiDistrictEnabled && showDistrict && district && (
        <Link
          href={`/local?region=${encodeURIComponent(district.slug)}`}
          className="flex min-h-14 items-center gap-3 px-4 py-2.5 transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-veyro-coral"
        >
          <MapPin
            size={18}
            className="shrink-0 text-veyro-gold"
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-white">
              District
            </span>
            <span className="block text-xs text-veyro-muted">
              {district.nameEn}
            </span>
          </span>
          <ChevronRight
            size={16}
            className="shrink-0 text-veyro-muted"
            aria-hidden="true"
          />
        </Link>
      )}
    </section>
  );
}

export function YouPolicyLinksSection() {
  return (
    <section
      aria-label="Policies and contact"
      className="divide-y divide-white/[0.08] overflow-hidden rounded-card border border-white/[0.08] bg-veyro-surface"
    >
      {POLICY_LINKS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="flex min-h-12 items-center justify-between gap-3 px-4 py-2.5 text-sm text-veyro-secondary transition hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-veyro-coral"
        >
          <span>{item.label}</span>
          <ChevronRight
            size={16}
            className="shrink-0 text-veyro-muted"
            aria-hidden="true"
          />
        </Link>
      ))}
    </section>
  );
}

export function YouSignOutControl() {
  const { signOut } = useClerk();
  const [confirming, setConfirming] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleConfirmSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut({ redirectUrl: "/" });
    } catch {
      setSigningOut(false);
    }
  }

  if (confirming) {
    return (
      <div
        role="alertdialog"
        aria-label="Confirm sign out"
        className="rounded-card border border-veyro-coral/40 bg-veyro-surface p-4"
      >
        <p className="text-sm font-semibold text-white">Sign out of VEYRO?</p>
        <p className="mt-1 text-xs text-veyro-muted">
          You will need to sign in again to access Watch later, History, and
          Creator Studio.
        </p>
        <div className="mt-4 flex gap-2.5">
          <Button
            type="button"
            variant="outline"
            disabled={signingOut}
            onClick={() => setConfirming(false)}
            className="min-h-11 flex-1"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            loading={signingOut}
            onClick={() => void handleConfirmSignOut()}
            className="min-h-11 flex-1"
          >
            {signingOut ? "Signing out..." : "Sign out"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-card border border-white/[0.08] bg-veyro-surface px-4 py-3 text-sm font-semibold text-veyro-coral transition hover:border-veyro-coral/40 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
    >
      <LogOut size={17} aria-hidden="true" />
      <span>Sign out</span>
    </button>
  );
}
