export interface KarnatakaDistrict {
  slug: KarnatakaDistrictSlug;
  nameEn: string;
  nameKn: string;
  lat: number;
  lng: number;
  neighbors: readonly KarnatakaDistrictSlug[];
}

export const KARNATAKA_DISTRICT_SLUGS = [
  "bagalkote",
  "ballari",
  "belagavi",
  "bengaluru-rural",
  "bengaluru-urban",
  "bidar",
  "chamarajanagara",
  "chikkaballapura",
  "chikkamagaluru",
  "chitradurga",
  "dakshina-kannada",
  "davanagere",
  "dharwad",
  "gadag",
  "hassan",
  "haveri",
  "kalaburagi",
  "kodagu",
  "kolar",
  "koppal",
  "mandya",
  "mysuru",
  "raichur",
  "ramanagara",
  "shivamogga",
  "tumakuru",
  "udupi",
  "uttara-kannada",
  "vijayanagara",
  "vijayapura",
  "yadgir",
] as const;

export type KarnatakaDistrictSlug = (typeof KARNATAKA_DISTRICT_SLUGS)[number];

export const KARNATAKA_DISTRICTS: readonly KarnatakaDistrict[] = [
  {
    slug: "bagalkote",
    nameEn: "Bagalkote",
    nameKn: "ಬಾಗಲಕೋಟೆ",
    lat: 16.185,
    lng: 75.696,
    neighbors: ["belagavi", "vijayapura", "raichur", "koppal", "gadag"],
  },
  {
    slug: "ballari",
    nameEn: "Ballari",
    nameKn: "ಬಳ್ಳಾರಿ",
    lat: 15.139,
    lng: 76.921,
    neighbors: ["vijayanagara", "koppal", "raichur", "chitradurga"],
  },
  {
    slug: "belagavi",
    nameEn: "Belagavi",
    nameKn: "ಬೆಳಗಾವಿ",
    lat: 15.849,
    lng: 74.497,
    neighbors: ["uttara-kannada", "dharwad", "gadag", "bagalkote", "vijayapura"],
  },
  {
    slug: "bengaluru-rural",
    nameEn: "Bengaluru Rural",
    nameKn: "ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ",
    lat: 13.284,
    lng: 77.386,
    neighbors: ["bengaluru-urban", "ramanagara", "tumakuru", "chikkaballapura", "kolar"],
  },
  {
    slug: "bengaluru-urban",
    nameEn: "Bengaluru Urban",
    nameKn: "ಬೆಂಗಳೂರು ನಗರ",
    lat: 12.971,
    lng: 77.594,
    neighbors: ["bengaluru-rural", "ramanagara", "kolar"],
  },
  {
    slug: "bidar",
    nameEn: "Bidar",
    nameKn: "ಬೀದರ್",
    lat: 17.91,
    lng: 77.519,
    neighbors: ["kalaburagi"],
  },
  {
    slug: "chamarajanagara",
    nameEn: "Chamarajanagara",
    nameKn: "ಚಾಮರಾಜನಗರ",
    lat: 11.926,
    lng: 76.943,
    neighbors: ["mysuru", "mandya", "ramanagara"],
  },
  {
    slug: "chikkaballapura",
    nameEn: "Chikkaballapura",
    nameKn: "ಚಿಕ್ಕಬಳ್ಳಾಪುರ",
    lat: 13.435,
    lng: 77.731,
    neighbors: ["bengaluru-rural", "tumakuru", "kolar"],
  },
  {
    slug: "chikkamagaluru",
    nameEn: "Chikkamagaluru",
    nameKn: "ಚಿಕ್ಕಮಗಳೂರು",
    lat: 13.316,
    lng: 75.772,
    neighbors: [
      "shivamogga",
      "davanagere",
      "chitradurga",
      "tumakuru",
      "hassan",
      "dakshina-kannada",
      "udupi",
    ],
  },
  {
    slug: "chitradurga",
    nameEn: "Chitradurga",
    nameKn: "ಚಿತ್ರದುರ್ಗ",
    lat: 14.225,
    lng: 76.398,
    neighbors: ["vijayanagara", "ballari", "davanagere", "chikkamagaluru", "tumakuru"],
  },
  {
    slug: "dakshina-kannada",
    nameEn: "Dakshina Kannada",
    nameKn: "ದಕ್ಷಿಣ ಕನ್ನಡ",
    lat: 12.87,
    lng: 74.88,
    neighbors: ["udupi", "chikkamagaluru", "hassan", "kodagu"],
  },
  {
    slug: "davanagere",
    nameEn: "Davanagere",
    nameKn: "ದಾವಣಗೆರೆ",
    lat: 14.464,
    lng: 75.921,
    neighbors: ["haveri", "vijayanagara", "chitradurga", "chikkamagaluru", "shivamogga"],
  },
  {
    slug: "dharwad",
    nameEn: "Dharwad",
    nameKn: "ಧಾರವಾಡ",
    lat: 15.458,
    lng: 75.007,
    neighbors: ["belagavi", "gadag", "haveri", "uttara-kannada"],
  },
  {
    slug: "gadag",
    nameEn: "Gadag",
    nameKn: "ಗದಗ",
    lat: 15.431,
    lng: 75.635,
    neighbors: ["bagalkote", "koppal", "vijayanagara", "haveri", "dharwad", "belagavi"],
  },
  {
    slug: "hassan",
    nameEn: "Hassan",
    nameKn: "ಹಾಸನ",
    lat: 13.007,
    lng: 76.1,
    neighbors: [
      "chikkamagaluru",
      "tumakuru",
      "mandya",
      "mysuru",
      "kodagu",
      "dakshina-kannada",
    ],
  },
  {
    slug: "haveri",
    nameEn: "Haveri",
    nameKn: "ಹಾವೇರಿ",
    lat: 14.795,
    lng: 75.404,
    neighbors: ["dharwad", "gadag", "vijayanagara", "davanagere", "shivamogga", "uttara-kannada"],
  },
  {
    slug: "kalaburagi",
    nameEn: "Kalaburagi",
    nameKn: "ಕಲಬುರಗಿ",
    lat: 17.329,
    lng: 76.834,
    neighbors: ["bidar", "yadgir", "vijayapura"],
  },
  {
    slug: "kodagu",
    nameEn: "Kodagu",
    nameKn: "ಕೊಡಗು",
    lat: 12.424,
    lng: 75.738,
    neighbors: ["dakshina-kannada", "hassan", "mysuru"],
  },
  {
    slug: "kolar",
    nameEn: "Kolar",
    nameKn: "ಕೋಲಾರ",
    lat: 13.136,
    lng: 78.129,
    neighbors: ["chikkaballapura", "bengaluru-rural", "bengaluru-urban"],
  },
  {
    slug: "koppal",
    nameEn: "Koppal",
    nameKn: "ಕೊಪ್ಪಳ",
    lat: 15.35,
    lng: 76.154,
    neighbors: ["bagalkote", "raichur", "ballari", "vijayanagara", "gadag"],
  },
  {
    slug: "mandya",
    nameEn: "Mandya",
    nameKn: "ಮಂಡ್ಯ",
    lat: 12.522,
    lng: 76.895,
    neighbors: ["hassan", "tumakuru", "ramanagara", "chamarajanagara", "mysuru"],
  },
  {
    slug: "mysuru",
    nameEn: "Mysuru",
    nameKn: "ಮೈಸೂರು",
    lat: 12.295,
    lng: 76.639,
    neighbors: ["hassan", "mandya", "chamarajanagara", "kodagu"],
  },
  {
    slug: "raichur",
    nameEn: "Raichur",
    nameKn: "ರಾಯಚೂರು",
    lat: 16.212,
    lng: 77.343,
    neighbors: ["yadgir", "vijayapura", "bagalkote", "koppal", "ballari"],
  },
  {
    slug: "ramanagara",
    nameEn: "Ramanagara",
    nameKn: "ರಾಮನಗರ",
    lat: 12.715,
    lng: 77.281,
    neighbors: ["bengaluru-urban", "bengaluru-rural", "tumakuru", "mandya", "chamarajanagara"],
  },
  {
    slug: "shivamogga",
    nameEn: "Shivamogga",
    nameKn: "ಶಿವಮೊಗ್ಗ",
    lat: 13.929,
    lng: 75.568,
    neighbors: ["uttara-kannada", "haveri", "davanagere", "chikkamagaluru", "udupi"],
  },
  {
    slug: "tumakuru",
    nameEn: "Tumakuru",
    nameKn: "ತುಮಕೂರು",
    lat: 13.337,
    lng: 77.117,
    neighbors: [
      "chitradurga",
      "chikkaballapura",
      "bengaluru-rural",
      "ramanagara",
      "mandya",
      "hassan",
      "chikkamagaluru",
    ],
  },
  {
    slug: "udupi",
    nameEn: "Udupi",
    nameKn: "ಉಡುಪಿ",
    lat: 13.34,
    lng: 74.742,
    neighbors: ["uttara-kannada", "shivamogga", "chikkamagaluru", "dakshina-kannada"],
  },
  {
    slug: "uttara-kannada",
    nameEn: "Uttara Kannada",
    nameKn: "ಉತ್ತರ ಕನ್ನಡ",
    lat: 14.8,
    lng: 74.13,
    neighbors: ["belagavi", "dharwad", "haveri", "shivamogga", "udupi"],
  },
  {
    slug: "vijayanagara",
    nameEn: "Vijayanagara",
    nameKn: "ವಿಜಯನಗರ",
    lat: 15.268,
    lng: 76.39,
    neighbors: ["koppal", "ballari", "chitradurga", "davanagere", "haveri", "gadag"],
  },
  {
    slug: "vijayapura",
    nameEn: "Vijayapura",
    nameKn: "ವಿಜಯಪುರ",
    lat: 16.83,
    lng: 75.71,
    neighbors: ["belagavi", "bagalkote", "raichur", "yadgir", "kalaburagi"],
  },
  {
    slug: "yadgir",
    nameEn: "Yadgir",
    nameKn: "ಯಾದಗಿರಿ",
    lat: 16.77,
    lng: 77.137,
    neighbors: ["kalaburagi", "vijayapura", "raichur"],
  },
] as const;

const DISTRICT_BY_SLUG = new Map<string, KarnatakaDistrict>(
  KARNATAKA_DISTRICTS.map((district) => [district.slug, district]),
);

export function isValidRegionSlug(
  value: string | null | undefined,
): value is KarnatakaDistrictSlug {
  if (!value) return false;
  return DISTRICT_BY_SLUG.has(value.trim().toLowerCase());
}

export function getRegionBySlug(
  value: string | null | undefined,
): KarnatakaDistrict | null {
  if (!value) return null;
  return DISTRICT_BY_SLUG.get(value.trim().toLowerCase()) ?? null;
}

/**
 * Validate optional creator region input:
 * - empty / null / undefined -> { ok: true, region: null }
 * - valid Karnataka district slug -> { ok: true, region: slug }
 * - anything else -> { ok: false, message }
 */
export function normalizeRegionInput(
  raw: unknown,
): { ok: true; region: KarnatakaDistrictSlug | null } | { ok: false; message: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, region: null };
  }

  if (typeof raw !== "string") {
    return { ok: false, message: "Please select a valid Karnataka district." };
  }

  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) {
    return { ok: true, region: null };
  }

  const match = getRegionBySlug(trimmed);
  if (!match) {
    return { ok: false, message: "Please select a valid Karnataka district." };
  }

  return { ok: true, region: match.slug };
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

/**
 * Compute the nearest Karnataka district centroid on the device.
 * Returns null if coordinates are invalid.
 */
export function findNearestKarnatakaDistrict(
  lat: number,
  lng: number,
): KarnatakaDistrict | null {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  let best: KarnatakaDistrict | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const district of KARNATAKA_DISTRICTS) {
    const distance = haversineDistanceKm(lat, lng, district.lat, district.lng);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = district;
    }
  }

  return best;
}

export function formatRegionLabel(
  slug: string | null | undefined,
  languageCode?: string | null,
): string | null {
  const district = getRegionBySlug(slug);
  if (!district) return null;
  if (languageCode === "kn") {
    return `${district.nameEn} (${district.nameKn})`;
  }
  return district.nameEn;
}
