"use client";

import { useState } from "react";
import { Check, MapPin, Tag } from "lucide-react";
import { Button } from "@/components/ui";
import VideoAreaSelect from "@/components/studio/upload/details/VideoAreaSelect";
import VideoRegionSelect from "@/components/studio/upload/details/VideoRegionSelect";
import {
  CREATOR_CATEGORIES,
  LAUNCH_CITY,
  getCreatorCategoryBySlug,
  getLocalAreaBySlug,
} from "@/config/hubli-dharwad";
import { getRegionBySlug } from "@/config/regions";

interface StudioDefaultRegionCardProps {
  initialRegion: string | null;
  initialArea?: string | null;
  initialPrimaryCategory?: string | null;
}

export default function StudioDefaultRegionCard({
  initialRegion,
  initialArea = null,
  initialPrimaryCategory = null,
}: StudioDefaultRegionCardProps) {
  const [region, setRegion] = useState<string | null>(
    initialRegion ?? LAUNCH_CITY.slug,
  );
  const [savedRegion, setSavedRegion] = useState<string | null>(
    initialRegion ?? LAUNCH_CITY.slug,
  );
  const [area, setArea] = useState<string | null>(initialArea);
  const [savedArea, setSavedArea] = useState<string | null>(initialArea);
  const [primaryCategory, setPrimaryCategory] = useState<string | null>(
    initialPrimaryCategory,
  );
  const [savedPrimaryCategory, setSavedPrimaryCategory] = useState<
    string | null
  >(initialPrimaryCategory);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const isDirty =
    region !== savedRegion ||
    area !== savedArea ||
    primaryCategory !== savedPrimaryCategory;
  const savedDistrict = getRegionBySlug(savedRegion);
  const savedAreaItem = getLocalAreaBySlug(savedArea);
  const savedCategoryItem = getCreatorCategoryBySlug(savedPrimaryCategory);

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSavedNotice(false);

    try {
      const response = await fetch("/api/studio/channel", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          region: LAUNCH_CITY.multiDistrictEnabled
            ? region
            : (region ?? LAUNCH_CITY.slug),
          area,
          primary_category: primaryCategory,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        region?: string | null;
        area?: string | null;
        primary_category?: string | null;
        error?: string;
      };

      if (!response.ok) {
        setError(payload.error || "Could not save your channel defaults.");
        return;
      }

      const nextRegion = payload.region ?? LAUNCH_CITY.slug;
      const nextArea = payload.area ?? null;
      const nextCategory = payload.primary_category ?? null;
      setRegion(nextRegion);
      setSavedRegion(nextRegion);
      setArea(nextArea);
      setSavedArea(nextArea);
      setPrimaryCategory(nextCategory);
      setSavedPrimaryCategory(nextCategory);
      setSavedNotice(true);
    } catch {
      setError("Network error while saving your channel defaults.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-card border border-slate-800 bg-veyro-surface p-5">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-control bg-veyro-gold/15 text-veyro-gold">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">
                Channel defaults ({LAUNCH_CITY.nameEn})
              </h2>
              <p className="text-xs text-veyro-muted">
                {savedAreaItem || savedCategoryItem
                  ? `Listed on Creators directory${savedAreaItem ? ` · ${savedAreaItem.nameEn}` : ""}${savedCategoryItem ? ` · ${savedCategoryItem.label}` : ""}.`
                  : LAUNCH_CITY.multiDistrictEnabled && savedDistrict
                    ? `Pre-selected on new uploads as ${savedDistrict.nameEn} (${savedDistrict.nameKn}).`
                    : "Choose your default neighborhood and primary category so viewers find your channel."}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <VideoAreaSelect
              id="studio-channel-area"
              value={area}
              onChange={(next) => {
                setArea(next);
                setSavedNotice(false);
              }}
              label="Default area"
              helperText="Pre-selected on new uploads and shown in the Creators directory."
            />

            <div className="space-y-2">
              <label
                htmlFor="studio-channel-category"
                className="flex items-center gap-1.5 text-sm font-medium text-white"
              >
                <Tag
                  className="h-3.5 w-3.5 text-veyro-coral"
                  aria-hidden="true"
                />
                <span>Primary category</span>
              </label>
              <select
                id="studio-channel-category"
                value={primaryCategory ?? ""}
                onChange={(event) => {
                  const next = event.target.value.trim();
                  setPrimaryCategory(next ? next : null);
                  setSavedNotice(false);
                }}
                className="h-10 w-full rounded-control border border-slate-700 bg-veyro-bg px-3 text-sm text-white outline-none transition focus:border-veyro-coral"
              >
                <option value="">No primary category</option>
                {CREATOR_CATEGORIES.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-veyro-muted">
                Used to filter your channel on /creators and pre-fill new uploads.
              </p>
            </div>
          </div>

          {LAUNCH_CITY.multiDistrictEnabled && (
            <div className="max-w-md">
              <VideoRegionSelect
                id="studio-channel-region"
                value={region}
                onChange={(next) => {
                  setRegion(next);
                  setSavedNotice(false);
                }}
                label="Default district"
                helperText="Creators can still override this per video before or after publishing."
              />
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving || !isDirty}
          >
            {saving ? "Saving..." : "Save defaults"}
          </Button>
          {savedNotice && (
            <p className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Channel defaults saved</span>
            </p>
          )}
          {error && <p className="text-xs text-veyro-coral">{error}</p>}
        </div>
      </div>
    </section>
  );
}
