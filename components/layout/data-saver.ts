export const APP_DATA_SAVER_STORAGE_KEY = "veyro:data-saver";
export const LEGACY_DATA_SAVER_STORAGE_KEY = "veyro-data-saver";
export const DATA_SAVER_CHANGE_EVENT = "veyro:data-saver-change";

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function resolveStorage(explicit?: StorageLike | null): StorageLike | null {
  if (explicit !== undefined) return explicit;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Read the stored VEYRO Data Saver preference (SSR-safe).
 * Migrates any value from the legacy `"veyro-data-saver"` key on first read.
 */
export function readStoredDataSaver(explicitStorage?: StorageLike | null): boolean {
  const storage = resolveStorage(explicitStorage);
  if (!storage) return false;

  try {
    const current = storage.getItem(APP_DATA_SAVER_STORAGE_KEY);
    if (current !== null) {
      return current === "1" || current === "true";
    }

    const legacy = storage.getItem(LEGACY_DATA_SAVER_STORAGE_KEY);
    if (legacy !== null) {
      const enabled = legacy === "true" || legacy === "1";
      storage.setItem(APP_DATA_SAVER_STORAGE_KEY, enabled ? "1" : "0");
      storage.removeItem(LEGACY_DATA_SAVER_STORAGE_KEY);
      return enabled;
    }
  } catch {
    return false;
  }

  return false;
}

/**
 * Persist the Data Saver toggle using the single canonical key and broadcast
 * an in-tab change event so all subscribers update immediately.
 */
export function writeDataSaverSetting(
  enabled: boolean,
  explicitStorage?: StorageLike | null,
): void {
  const storage = resolveStorage(explicitStorage);
  if (storage) {
    try {
      storage.setItem(APP_DATA_SAVER_STORAGE_KEY, enabled ? "1" : "0");
      storage.removeItem(LEGACY_DATA_SAVER_STORAGE_KEY);
    } catch {
      // Ignore storage quota/privacy failures cleanly
    }
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(DATA_SAVER_CHANGE_EVENT, {
        detail: { enabled },
      }),
    );
  }
}

export function isBrowserSaveDataEnabled(nav?: {
  connection?: { saveData?: boolean };
}): boolean {
  const target =
    nav ??
    (typeof navigator !== "undefined"
      ? (navigator as Navigator & { connection?: { saveData?: boolean } })
      : undefined);
  return target?.connection?.saveData === true;
}

export function isEffectiveDataSaverEnabled(env?: {
  saveData?: boolean;
  appDataSaver?: boolean;
  storage?: StorageLike | null;
}): boolean {
  const saveData =
    env && typeof env.saveData === "boolean"
      ? env.saveData
      : isBrowserSaveDataEnabled();
  if (saveData) return true;

  const appDataSaver =
    env && typeof env.appDataSaver === "boolean"
      ? env.appDataSaver
      : readStoredDataSaver(env?.storage);
  return appDataSaver;
}

export function subscribeDataSaver(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  function handleStorage(event: StorageEvent) {
    if (
      event.key === null ||
      event.key === APP_DATA_SAVER_STORAGE_KEY ||
      event.key === LEGACY_DATA_SAVER_STORAGE_KEY
    ) {
      onStoreChange();
    }
  }

  window.addEventListener(DATA_SAVER_CHANGE_EVENT, onStoreChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(DATA_SAVER_CHANGE_EVENT, onStoreChange);
    window.removeEventListener("storage", handleStorage);
  };
}

export function getServerDataSaverSnapshot(): boolean {
  return false;
}
