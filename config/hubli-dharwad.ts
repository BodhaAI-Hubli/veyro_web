export const LAUNCH_CITY = {
  /** Maps to the existing Karnataka district CHECK constraint (`dharwad` covers Hubballi-Dharwad). */
  slug: "dharwad",
  nameEn: "Hubli-Dharwad",
  nameKn: "ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ",
  /** Flip to true later to re-enable multi-district discovery UI across Karnataka. */
  multiDistrictEnabled: false,
} as const;

export type LocalAreaKind = "city" | "neighborhood" | "taluk";

export interface LocalArea {
  slug: LocalAreaSlug;
  nameEn: string;
  nameKn: string;
  kind: LocalAreaKind;
}

/**
 * Editable starter list of Hubli-Dharwad areas and nearby taluks.
 * Before launch: review and edit here, update the SQL CHECK constraint in
 * `supabase/migrations/20261228000000_hubli_dharwad_local_first.sql`,
 * and run `config/hubli-dharwad.test.ts` to confirm both lists match exactly.
 */
export const LOCAL_AREA_SLUGS = [
  "hubballi",
  "dharwad",
  "vidyanagar",
  "keshwapur",
  "gokul-road",
  "deshpande-nagar",
  "old-hubballi",
  "saptapur",
  "kalyan-nagar",
  "navanagar",
  "unkal",
  "rayapur",
  "kalghatgi",
  "kundgol",
  "navalgund",
  "alnavar",
  "annigeri",
] as const;

export type LocalAreaSlug = (typeof LOCAL_AREA_SLUGS)[number];

export const LOCAL_AREAS: readonly LocalArea[] = [
  { slug: "hubballi", nameEn: "Hubballi", nameKn: "ಹುಬ್ಬಳ್ಳಿ", kind: "city" },
  { slug: "dharwad", nameEn: "Dharwad", nameKn: "ಧಾರವಾಡ", kind: "city" },
  {
    slug: "vidyanagar",
    nameEn: "Vidyanagar",
    nameKn: "ವಿದ್ಯಾನಗರ",
    kind: "neighborhood",
  },
  {
    slug: "keshwapur",
    nameEn: "Keshwapur",
    nameKn: "ಕೇಶ್ವಾಪುರ",
    kind: "neighborhood",
  },
  {
    slug: "gokul-road",
    nameEn: "Gokul Road",
    nameKn: "ಗೋಕುಲ ರಸ್ತೆ",
    kind: "neighborhood",
  },
  {
    slug: "deshpande-nagar",
    nameEn: "Deshpande Nagar",
    nameKn: "ದೇಶಪಾಂಡೆ ನಗರ",
    kind: "neighborhood",
  },
  {
    slug: "old-hubballi",
    nameEn: "Old Hubballi",
    nameKn: "ಹಳೆ ಹುಬ್ಬಳ್ಳಿ",
    kind: "neighborhood",
  },
  {
    slug: "saptapur",
    nameEn: "Saptapur",
    nameKn: "ಸಪ್ತಾಪುರ",
    kind: "neighborhood",
  },
  {
    slug: "kalyan-nagar",
    nameEn: "Kalyan Nagar",
    nameKn: "ಕಲ್ಯಾಣ ನಗರ",
    kind: "neighborhood",
  },
  {
    slug: "navanagar",
    nameEn: "Navanagar",
    nameKn: "ನವನಗರ",
    kind: "neighborhood",
  },
  { slug: "unkal", nameEn: "Unkal", nameKn: "ಉಣಕಲ್", kind: "neighborhood" },
  {
    slug: "rayapur",
    nameEn: "Rayapur",
    nameKn: "ರಾಯಾಪುರ",
    kind: "neighborhood",
  },
  { slug: "kalghatgi", nameEn: "Kalghatgi", nameKn: "ಕಲಘಟಗಿ", kind: "taluk" },
  { slug: "kundgol", nameEn: "Kundgol", nameKn: "ಕುಂದಗೋಳ", kind: "taluk" },
  { slug: "navalgund", nameEn: "Navalgund", nameKn: "ನವಲಗುಂದ", kind: "taluk" },
  { slug: "alnavar", nameEn: "Alnavar", nameKn: "ಅಳ್ನಾವರ", kind: "taluk" },
  { slug: "annigeri", nameEn: "Annigeri", nameKn: "ಅಣ್ಣಿಗೇರಿ", kind: "taluk" },
] as const;

export const CREATOR_CATEGORY_SLUGS = [
  "local-news",
  "food-street-eats",
  "education",
  "agri-rural",
  "startups-tech",
  "culture-music",
  "travel",
  "sports",
  "comedy",
  "other",
] as const;

export type CreatorCategorySlug = (typeof CREATOR_CATEGORY_SLUGS)[number];

export interface CreatorCategory {
  slug: CreatorCategorySlug;
  label: string;
}

export const CREATOR_CATEGORIES: readonly CreatorCategory[] = [
  { slug: "local-news", label: "Local News" },
  { slug: "food-street-eats", label: "Food & Street Eats" },
  { slug: "education", label: "Education" },
  { slug: "agri-rural", label: "Agri & Rural" },
  { slug: "startups-tech", label: "Startups & Tech" },
  { slug: "culture-music", label: "Culture & Music" },
  { slug: "travel", label: "Travel" },
  { slug: "sports", label: "Sports" },
  { slug: "comedy", label: "Comedy" },
  { slug: "other", label: "Other" },
] as const;

const LOCAL_AREA_MAP = new Map<string, LocalArea>(
  LOCAL_AREAS.map((area) => [area.slug, area]),
);

const CREATOR_CATEGORY_MAP = new Map<string, CreatorCategory>(
  CREATOR_CATEGORIES.map((category) => [category.slug, category]),
);

export function isLocalAreaSlug(value: string): value is LocalAreaSlug {
  return LOCAL_AREA_MAP.has(value);
}

export function getLocalAreaBySlug(
  value: string | null | undefined,
): LocalArea | null {
  if (!value) return null;
  return LOCAL_AREA_MAP.get(value.trim().toLowerCase()) ?? null;
}

export function normalizeAreaInput(
  raw: unknown,
): { ok: true; area: LocalAreaSlug | null } | { ok: false; message: string } {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, area: null };
  }
  if (typeof raw !== "string") {
    return { ok: false, message: "Area must be a valid Hubli-Dharwad slug." };
  }
  const normalized = raw.trim().toLowerCase();
  if (!normalized) {
    return { ok: true, area: null };
  }
  if (!isLocalAreaSlug(normalized)) {
    return { ok: false, message: "Selected area is not in Hubli-Dharwad list." };
  }
  return { ok: true, area: normalized };
}

export function isCreatorCategorySlug(
  value: string,
): value is CreatorCategorySlug {
  return CREATOR_CATEGORY_MAP.has(value);
}

export function getCreatorCategoryBySlug(
  value: string | null | undefined,
): CreatorCategory | null {
  if (!value) return null;
  return CREATOR_CATEGORY_MAP.get(value.trim().toLowerCase()) ?? null;
}

export function normalizeCategorySlugInput(
  raw: unknown,
):
  | { ok: true; category: CreatorCategorySlug | null }
  | { ok: false; message: string } {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, category: null };
  }
  if (typeof raw !== "string") {
    return { ok: false, message: "Category must be a valid slug." };
  }
  const normalized = raw.trim().toLowerCase();
  if (!normalized) {
    return { ok: true, category: null };
  }
  if (!isCreatorCategorySlug(normalized)) {
    return { ok: false, message: "Selected category is not supported." };
  }
  return { ok: true, category: normalized };
}
