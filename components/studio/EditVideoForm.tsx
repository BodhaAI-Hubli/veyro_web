"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Eye, Globe, Lock } from "lucide-react";
import { Button } from "@/components/ui";
import { LAUNCH_CITY } from "@/config/hubli-dharwad";
import type {
  CreatorVideoItem,
  VideoAudience,
  VideoVisibility,
} from "@/features/videos";
import { formatUploadDate } from "@/features/videos/utils";
import VideoAreaSelect from "./upload/details/VideoAreaSelect";
import VideoAudienceSelect from "./upload/details/VideoAudienceSelect";
import VideoCategorySelect from "./upload/details/VideoCategorySelect";
import VideoDescriptionInput from "./upload/details/VideoDescriptionInput";
import VideoLanguageSelect from "./upload/details/VideoLanguageSelect";
import VideoRegionSelect from "./upload/details/VideoRegionSelect";
import VideoTagsInput from "./upload/details/VideoTagsInput";
import VideoTitleInput from "./upload/details/VideoTitleInput";
import VideoStatusBadge from "./VideoStatusBadge";

interface EditVideoFormProps {
  video: CreatorVideoItem;
}

const VISIBILITY_OPTIONS: Array<{
  value: VideoVisibility;
  label: string;
  hint: string;
  icon: typeof Globe;
}> = [
  {
    value: "public",
    label: "Public",
    hint: "Anyone on Veyro can discover and watch this video.",
    icon: Globe,
  },
  {
    value: "unlisted",
    label: "Unlisted",
    hint: "Only viewers with the direct link can watch; hidden from feeds.",
    icon: Eye,
  },
  {
    value: "private",
    label: "Private",
    hint: "Only you can see this video while signed in.",
    icon: Lock,
  },
];

export default function EditVideoForm({ video }: EditVideoFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(video.title);
  const [description, setDescription] = useState(video.description);
  const [category, setCategory] = useState(video.category || "Other");
  const [language, setLanguage] = useState(video.language || "English");
  const [region, setRegion] = useState<string | null>(
    video.region ?? LAUNCH_CITY.slug,
  );
  const [area, setArea] = useState<string | null>(video.area ?? null);
  const [tags, setTags] = useState<string[]>(video.tags ?? []);
  const [audience, setAudience] = useState<VideoAudience>(
    video.audience ?? "not_made_for_kids",
  );
  const [visibility, setVisibility] = useState<VideoVisibility>(
    video.visibility ?? "private",
  );
  const [commentsEnabled, setCommentsEnabled] = useState(
    video.comments_enabled !== false,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(false);

    try {
      const response = await fetch(`/api/studio/videos/${video.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          category,
          language,
          region: LAUNCH_CITY.multiDistrictEnabled
            ? region
            : (region ?? LAUNCH_CITY.slug),
          ...(LAUNCH_CITY.multiDistrictEnabled ? {} : { area }),
          tags,
          audience,
          visibility,
          comments_enabled: commentsEnabled,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setError(payload.error ?? "Could not save changes.");
        setSaving(false);
        return;
      }

      setSaving(false);
      setSavedNotice(true);
      router.refresh();
    } catch {
      setError("Network error while saving video details.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-slate-800 bg-veyro-surface p-5">
        <div className="space-y-2">
          <Link
            href="/studio/videos"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-veyro-muted hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to your videos</span>
          </Link>
          <h1 className="text-xl font-bold text-white sm:text-2xl">
            Edit video details
          </h1>
          <p className="text-xs text-veyro-muted">
            Uploaded {formatUploadDate(video.created_at)}
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <VideoStatusBadge
            status={video.status}
            processingError={video.processing_error}
            showDescription
          />
          {video.status === "ready" && (
            <Link
              href={`/watch/${video.id}`}
              className="text-xs font-medium text-veyro-coral hover:underline"
            >
              Open watch page
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-card border border-veyro-coral/40 bg-veyro-coral/10 px-4 py-3 text-sm text-veyro-coral"
        >
          {error}
        </div>
      )}

      {savedNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-card border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Video details saved.</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5 rounded-card border border-slate-800 bg-veyro-surface p-5">
          <VideoTitleInput value={title} onChange={setTitle} />
          <VideoDescriptionInput value={description} onChange={setDescription} />

          <div className="grid gap-4 sm:grid-cols-2">
            <VideoCategorySelect value={category} onChange={setCategory} />
            <VideoLanguageSelect value={language} onChange={setLanguage} />
          </div>

          {LAUNCH_CITY.multiDistrictEnabled ? (
            <VideoRegionSelect value={region} onChange={setRegion} />
          ) : (
            <VideoAreaSelect value={area} onChange={setArea} />
          )}

          <VideoTagsInput value={tags} onChange={setTags} />
          <VideoAudienceSelect value={audience} onChange={setAudience} />

          <div className="rounded-control border border-slate-800 bg-veyro-bg p-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={commentsEnabled}
                onChange={(event) => setCommentsEnabled(event.target.checked)}
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-medium text-white">
                  Allow comments on this video
                </span>
                <span className="mt-1 block text-xs text-veyro-muted">
                  When turned off, viewers cannot see or post comments. As the channel owner, you can still review and delete existing comments on the watch page.
                </span>
              </span>
            </label>
          </div>
        </div>

        <div className="space-y-5">
          <div className="space-y-3 rounded-card border border-slate-800 bg-veyro-surface p-5">
            <h2 className="text-sm font-semibold text-white">Visibility</h2>
            <div className="space-y-2.5">
              {VISIBILITY_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = visibility === option.value;
                return (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-start gap-3 rounded-control border p-3 transition ${
                      selected
                        ? "border-veyro-coral bg-veyro-coral/10"
                        : "border-slate-800 bg-veyro-bg hover:border-slate-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="visibility"
                      value={option.value}
                      checked={selected}
                      onChange={() => setVisibility(option.value)}
                      className="mt-0.5"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-medium text-white">
                        <Icon className="h-3.5 w-3.5 text-veyro-muted" />
                        <span>{option.label}</span>
                      </span>
                      <span className="mt-1 block text-xs text-veyro-muted">
                        {option.hint}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2.5 rounded-card border border-slate-800 bg-veyro-surface p-5">
            <Button type="submit" disabled={saving || !title.trim()} fullWidth>
              {saving ? "Saving changes..." : "Save changes"}
            </Button>
            <Link
              href="/studio/videos"
              className="inline-flex h-10 w-full items-center justify-center rounded-control border border-slate-700 bg-veyro-surface-alt text-sm font-semibold text-white transition hover:border-slate-500"
            >
              Cancel
            </Link>
          </div>
        </div>
      </div>
    </form>
  );
}
