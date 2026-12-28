import { describe, expect, it, vi } from "vitest";
import {
  APP_DATA_SAVER_STORAGE_KEY,
  LEGACY_DATA_SAVER_STORAGE_KEY,
  isEffectiveDataSaverEnabled,
  readStoredDataSaver,
  writeDataSaverSetting,
} from "./data-saver";

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    map,
    getItem: vi.fn((key: string) => map.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      map.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      map.delete(key);
    }),
  };
}

describe("components/layout/data-saver", () => {
  it("migrates legacy veyro-data-saver='true' to canonical veyro:data-saver='1' and removes legacy key", () => {
    const store = createMemoryStorage({
      [LEGACY_DATA_SAVER_STORAGE_KEY]: "true",
    });

    expect(readStoredDataSaver(store)).toBe(true);
    expect(store.map.get(APP_DATA_SAVER_STORAGE_KEY)).toBe("1");
    expect(store.map.has(LEGACY_DATA_SAVER_STORAGE_KEY)).toBe(false);
  });

  it("writes canonical key and removes legacy key when toggling", () => {
    const store = createMemoryStorage({
      [LEGACY_DATA_SAVER_STORAGE_KEY]: "true",
    });

    writeDataSaverSetting(false, store);
    expect(store.map.get(APP_DATA_SAVER_STORAGE_KEY)).toBe("0");
    expect(store.map.has(LEGACY_DATA_SAVER_STORAGE_KEY)).toBe(false);

    writeDataSaverSetting(true, store);
    expect(store.map.get(APP_DATA_SAVER_STORAGE_KEY)).toBe("1");
  });

  it("handles missing storage safely and checks both browser saveData and stored preference", () => {
    expect(readStoredDataSaver(null)).toBe(false);
    expect(
      isEffectiveDataSaverEnabled({ saveData: true, appDataSaver: false }),
    ).toBe(true);
    expect(
      isEffectiveDataSaverEnabled({ saveData: false, appDataSaver: true }),
    ).toBe(true);
    expect(
      isEffectiveDataSaverEnabled({ saveData: false, appDataSaver: false }),
    ).toBe(false);
  });
});
