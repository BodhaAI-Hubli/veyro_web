import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CREATOR_CATEGORY_SLUGS,
  LOCAL_AREA_SLUGS,
  normalizeAreaInput,
  normalizeCategorySlugInput,
} from "./hubli-dharwad";

function extractConstraintSlugs(sql: string, constraintName: string): string[] {
  const escapedName = constraintName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(
    `ADD CONSTRAINT ${escapedName}[\\s\\S]*?IN \\(([\\s\\S]*?)\\)`,
    "m",
  );
  const match = pattern.exec(sql);
  if (!match?.[1]) {
    throw new Error(`Could not find IN (...) list for constraint ${constraintName}`);
  }
  return Array.from(match[1].matchAll(/'([^']+)'/g), (item) => item[1]);
}

describe("config/hubli-dharwad sync with SQL migration", () => {
  const migrationPath = path.join(
    process.cwd(),
    "supabase",
    "migrations",
    "20261228000000_hubli_dharwad_local_first.sql",
  );
  const sql = fs.readFileSync(migrationPath, "utf8");

  it("matches channels_area_hubli_dharwad_check and videos_area_hubli_dharwad_check exactly", () => {
    expect(
      extractConstraintSlugs(sql, "channels_area_hubli_dharwad_check"),
    ).toEqual([...LOCAL_AREA_SLUGS]);
    expect(
      extractConstraintSlugs(sql, "videos_area_hubli_dharwad_check"),
    ).toEqual([...LOCAL_AREA_SLUGS]);
  });

  it("matches channels_primary_category_check exactly", () => {
    expect(
      extractConstraintSlugs(sql, "channels_primary_category_check"),
    ).toEqual([...CREATOR_CATEGORY_SLUGS]);
  });

  it("validates area and category slug inputs cleanly", () => {
    expect(normalizeAreaInput("Vidyanagar")).toEqual({
      ok: true,
      area: "vidyanagar",
    });
    expect(normalizeAreaInput("")).toEqual({ ok: true, area: null });
    expect(normalizeAreaInput("unknown-place").ok).toBe(false);

    expect(normalizeCategorySlugInput("startups-tech")).toEqual({
      ok: true,
      category: "startups-tech",
    });
    expect(normalizeCategorySlugInput(null)).toEqual({
      ok: true,
      category: null,
    });
    expect(normalizeCategorySlugInput("invalid-cat").ok).toBe(false);
  });
});
