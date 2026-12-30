"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui";
import ChannelImageUploader from "@/components/studio/ChannelImageUploader";
import VideoAreaSelect from "@/components/studio/upload/details/VideoAreaSelect";
import { CREATOR_CATEGORIES } from "@/config/hubli-dharwad";
import type { FeaturedVideoOption } from "@/features/channels/customization";

interface ChannelCustomizationFormProps {
  initialChannel: {
    id: string;
    channel_name: string;
    handle: string;
    description: string;
    avatar_url: string | null;
    banner_url: string | null;
    area: string | null;
    primary_category: string | null;
    featured_video_id: string | null;
  };
  readyPublicVideos: FeaturedVideoOption[];
}

export default function ChannelCustomizationForm({
  initialChannel,
  readyPublicVideos,
}: ChannelCustomizationFormProps) {
  const router = useRouter();
  const [channelName, setChannelName] = useState(initialChannel.channel_name);
  const [handle, setHandle] = useState(initialChannel.handle);
  const [savedHandle, setSavedHandle] = useState(initialChannel.handle);
  const [description, setDescription] = useState(initialChannel.description);
  const [area, setArea] = useState<string | null>(initialChannel.area);
  const [primaryCategory, setPrimaryCategory] = useState<string | null>(
    initialChannel.primary_category,
  );
  const [featuredVideoId, setFeaturedVideoId] = useState<string | null>(
    initialChannel.featured_video_id,
  );
  const [handleStatus, setHandleStatus] = useState<
    "idle" | "checking" | "available" | "taken" | "invalid"
  >("idle");
  const [handleMessage, setHandleMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const normalizedHandle = handle.trim().replace(/^@+/, "").toLowerCase();
  const handleChanged = normalizedHandle !== savedHandle;

  async function checkHandle() {
    if (!handleChanged) {
      setHandleStatus("idle");
      setHandleMessage(null);
      return;
    }

    setHandleStatus("checking");
    setHandleMessage(null);
    try {
      const res = await fetch(
        `/api/studio/channel/handle-check?handle=${encodeURIComponent(normalizedHandle)}`,
      );
      const payload = (await res.json().catch(() => ({}))) as {
        available?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setHandleStatus("invalid");
        setHandleMessage(payload.error || "Invalid handle format.");
        return;
      }
      if (payload.available) {
        setHandleStatus("available");
        setHandleMessage("Handle is available.");
      } else {
        setHandleStatus("taken");
        setHandleMessage("That handle is already taken.");
      }
    } catch {
      setHandleStatus("idle");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const res = await fetch("/api/studio/channel/customization", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel_name: channelName,
          handle: normalizedHandle,
          description,
          area,
          primary_category: primaryCategory,
          featured_video_id: featuredVideoId,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        channel?: { handle: string };
        error?: string;
      };

      if (!res.ok) {
        setError(payload.error || "Could not save customization changes.");
        return;
      }

      if (payload.channel?.handle) {
        setSavedHandle(payload.channel.handle);
        setHandle(payload.channel.handle);
      }
      setHandleStatus("idle");
      setHandleMessage(null);
      setSaved(true);
      router.refresh();
    } catch {
      setError("Network error while saving changes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Branding images (separate RPC-backed uploader) */}
      <section className="space-y-4 rounded-card border border-slate-800 bg-veyro-surface p-5">
        <div>
          <h2 className="text-base font-semibold text-white">Branding images</h2>
          <p className="text-xs text-veyro-muted">
            Uploaded directly to verified storage (JPEG, PNG, or WebP).
          </p>
        </div>

        <ChannelImageUploader
          kind="avatar"
          channelName={channelName || initialChannel.channel_name}
          initialUrl={initialChannel.avatar_url}
        />

        <ChannelImageUploader
          kind="banner"
          channelName={channelName || initialChannel.channel_name}
          initialUrl={initialChannel.banner_url}
        />
      </section>

      {/* Channel profile & discovery form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-card border border-slate-800 bg-veyro-surface p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-white">
            Channel details
          </h2>
          <Link
            href={`/channel/${encodeURIComponent(savedHandle)}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-veyro-coral hover:underline"
          >
            <span>View channel</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="custom-channel-name"
            className="block text-sm font-medium text-white"
          >
            Channel name
          </label>
          <input
            id="custom-channel-name"
            type="text"
            value={channelName}
            onChange={(e) => {
              setChannelName(e.target.value);
              setSaved(false);
            }}
            maxLength={100}
            required
            className="h-10 w-full rounded-control border border-slate-700 bg-veyro-bg px-3 text-sm text-white outline-none focus:border-veyro-coral"
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="custom-channel-handle"
            className="block text-sm font-medium text-white"
          >
            Handle
          </label>
          <div className="flex items-center rounded-control border border-slate-700 bg-veyro-bg px-3 focus-within:border-veyro-coral">
            <span className="text-sm text-veyro-muted">@</span>
            <input
              id="custom-channel-handle"
              type="text"
              value={handle}
              onChange={(e) => {
                setHandle(e.target.value);
                setHandleStatus("idle");
                setHandleMessage(null);
                setSaved(false);
              }}
              onBlur={checkHandle}
              maxLength={30}
              required
              className="h-10 min-w-0 flex-1 bg-transparent pl-1 text-sm text-white outline-none"
            />
          </div>
          {handleChanged && (
            <p className="flex items-start gap-1.5 rounded-control border border-veyro-gold/30 bg-veyro-gold/10 px-3 py-2 text-xs text-veyro-gold">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Changing your handle changes your channel URL from{" "}
                <strong>@{savedHandle}</strong> to{" "}
                <strong>@{normalizedHandle || "..."}</strong>. Old shared links
                will stop working.
              </span>
            </p>
          )}
          {handleMessage && (
            <p
              className={`text-xs ${
                handleStatus === "available"
                  ? "text-emerald-400"
                  : "text-veyro-coral"
              }`}
            >
              {handleMessage}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="custom-channel-description"
            className="block text-sm font-medium text-white"
          >
            Description
          </label>
          <textarea
            id="custom-channel-description"
            rows={4}
            maxLength={1000}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setSaved(false);
            }}
            placeholder="Tell viewers in Hubli-Dharwad what your channel is about..."
            className="w-full resize-y rounded-control border border-slate-700 bg-veyro-bg px-3 py-2 text-sm text-white outline-none focus:border-veyro-coral"
          />
          <p className="text-right text-[11px] text-veyro-muted">
            {description.length}/1000
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <VideoAreaSelect
            id="custom-channel-area"
            value={area}
            onChange={(next) => {
              setArea(next);
              setSaved(false);
            }}
          />

          <div className="space-y-2">
            <label
              htmlFor="custom-channel-category"
              className="block text-sm font-medium text-white"
            >
              Primary category
            </label>
            <select
              id="custom-channel-category"
              value={primaryCategory ?? ""}
              onChange={(e) => {
                setPrimaryCategory(e.target.value || null);
                setSaved(false);
              }}
              className="h-10 w-full rounded-control border border-slate-700 bg-veyro-bg px-3 text-sm text-white outline-none focus:border-veyro-coral"
            >
              <option value="">No primary category</option>
              {CREATOR_CATEGORIES.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="custom-featured-video"
            className="block text-sm font-medium text-white"
          >
            Featured video (optional)
          </label>
          <select
            id="custom-featured-video"
            value={featuredVideoId ?? ""}
            onChange={(e) => {
              setFeaturedVideoId(e.target.value || null);
              setSaved(false);
            }}
            className="h-10 w-full rounded-control border border-slate-700 bg-veyro-bg px-3 text-sm text-white outline-none focus:border-veyro-coral"
          >
            <option value="">None</option>
            {readyPublicVideos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.title}
                {v.isShort ? " (Short)" : ""}
              </option>
            ))}
          </select>
          <p className="text-xs text-veyro-muted">
            Highlighted at the top of your channel Home tab. Only ready, public
            videos on your channel can be featured.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-control border border-veyro-coral/40 bg-veyro-coral/10 px-3 py-2 text-xs text-veyro-coral"
          >
            {error}
          </p>
        )}

        {saved && (
          <p
            role="status"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Channel customization saved.</span>
          </p>
        )}

        <div className="pt-1">
          <Button
            type="submit"
            disabled={
              saving ||
              handleStatus === "taken" ||
              handleStatus === "invalid"
            }
          >
            {saving ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}
