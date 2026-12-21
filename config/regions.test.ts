import { describe, expect, it } from "vitest";
import {
  KARNATAKA_DISTRICTS,
  KARNATAKA_DISTRICT_SLUGS,
  findNearestKarnatakaDistrict,
  formatRegionLabel,
  getRegionBySlug,
  isValidRegionSlug,
  normalizeRegionInput,
} from "./regions";
import {
  buildRegionCookie,
  clearRegionCookie,
  parseRegionCookie,
} from "@/components/local/region-cookie";

describe("config/regions & veyro-region cookie", () => {
  it("defines all 31 official Karnataka districts with valid, symmetric neighbour graphs", () => {
    expect(KARNATAKA_DISTRICTS).toHaveLength(31);
    expect(KARNATAKA_DISTRICT_SLUGS).toHaveLength(31);

    const slugSet = new Set(KARNATAKA_DISTRICTS.map((d) => d.slug));
    expect(slugSet.size).toBe(31);

    for (const district of KARNATAKA_DISTRICTS) {
      expect(district.nameEn.length).toBeGreaterThan(2);
      expect(district.nameKn.length).toBeGreaterThan(1);
      expect(district.neighbors.length).toBeGreaterThan(0);

      for (const neighborSlug of district.neighbors) {
        expect(neighborSlug).not.toBe(district.slug);
        expect(slugSet.has(neighborSlug)).toBe(true);
        const neighbor = getRegionBySlug(neighborSlug);
        expect(neighbor?.neighbors).toContain(district.slug);
      }
    }
  });

  it("validates and normalizes district slugs strictly", () => {
    expect(isValidRegionSlug("mysuru")).toBe(true);
    expect(isValidRegionSlug("  BENGALURU-URBAN ")).toBe(true);
    expect(isValidRegionSlug("mumbai")).toBe(false);
    expect(isValidRegionSlug(null)).toBe(false);

    expect(normalizeRegionInput(undefined)).toEqual({ ok: true, region: null });
    expect(normalizeRegionInput("")).toEqual({ ok: true, region: null });
    expect(normalizeRegionInput("  ")).toEqual({ ok: true, region: null });
    expect(normalizeRegionInput(" UDUPI ")).toEqual({ ok: true, region: "udupi" });
    expect(normalizeRegionInput("chennai").ok).toBe(false);
    expect(normalizeRegionInput(123).ok).toBe(false);
  });

  it("matches coordinates to nearest Karnataka district centroid on device", () => {
    expect(findNearestKarnatakaDistrict(12.97, 77.59)?.slug).toBe(
      "bengaluru-urban",
    );
    expect(findNearestKarnatakaDistrict(12.3, 76.64)?.slug).toBe("mysuru");
    expect(findNearestKarnatakaDistrict(12.91, 74.85)?.slug).toBe(
      "dakshina-kannada",
    );
    expect(findNearestKarnatakaDistrict(17.33, 76.83)?.slug).toBe("kalaburagi");
    expect(findNearestKarnatakaDistrict(15.85, 74.5)?.slug).toBe("belagavi");
    expect(findNearestKarnatakaDistrict(Number.NaN, 77)).toBeNull();
    expect(findNearestKarnatakaDistrict(120, 77)).toBeNull();
  });

  it("parses, builds, and clears veyro-region cookies safely", () => {
    expect(parseRegionCookie(undefined)).toBeNull();
    expect(parseRegionCookie("veyro-language=kn; veyro-region=mysuru")).toBe(
      "mysuru",
    );
    expect(parseRegionCookie("veyro-region=invalid-city")).toBeNull();
    expect(parseRegionCookie("veyro-region=%E0%A4%A")).toBeNull();

    expect(buildRegionCookie("dharwad")).toBe(
      "veyro-region=dharwad; path=/; max-age=31536000; SameSite=Lax",
    );
    expect(buildRegionCookie("invalid")).toBe(clearRegionCookie());

    expect(formatRegionLabel("mysuru", "en")).toBe("Mysuru");
    expect(formatRegionLabel("mysuru", "kn")).toBe("Mysuru (ಮೈಸೂರು)");
  });
});
