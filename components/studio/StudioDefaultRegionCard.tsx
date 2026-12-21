"use client";

import { useState } from "react";
import { Check, MapPin } from "lucide-react";
import { Button } from "@/components/ui";
import VideoRegionSelect from "@/components/studio/upload/details/VideoRegionSelect";
import { getRegionBySlug } from "@/config/regions";

interface StudioDefaultRegionCardProps {
  initialRegion: string | null;
}

export default function StudioDefaultRegionCard({
  initialRegion,
}: StudioDefaultRegionCardProps) {
  const [region, setRegion] = useState<string | null>(initialRegion);
  const [savedRegion, setSavedRegion] = useState<string | null>(initialRegion);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const isDirty = region !== savedRegion;
  const savedDistrict = getRegionBySlug(savedRegion);

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSavedNotice(false);

    try {
      const response = await fetch("/api/studio/channel", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ region }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        region?: string | null;
        error?: string;
      };

      if (!response.ok) {
        setError(payload.error || "Could not save your default district.");
        return;
      }

      const nextRegion = payload.region ?? null;
      setRegion(nextRegion);
      setSavedRegion(nextRegion);
      setSavedNotice(true);
    } catch {
      setError("Network error while saving your channel district.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-card border border-slate-800 bg-veyro-surface p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-control bg-veyro-gold/15 text-veyro-gold">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">
                Channel default district
              </h2>
              <p className="text-xs text-veyro-muted">
                {savedDistrict
                  ? `Pre-selected on new uploads as ${savedDistrict.nameEn} (${savedDistrict.nameKn}).`
                  : "Pick your Karnataka district so new uploads default to your area."}
              </p>
            </div>
          </div>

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
        </div>

        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving || !isDirty}
          >
            {saving ? "Saving..." : "Save district"}
          </Button>
          {savedNotice && (
            <p className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Default district saved</span>
            </p>
          )}
          {error && <p className="text-xs text-veyro-coral">{error}</p>}
        </div>
      </div>
    </section>
  );
}
