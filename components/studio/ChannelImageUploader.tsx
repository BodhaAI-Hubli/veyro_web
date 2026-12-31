"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Avatar, Button } from "@/components/ui";
import type { ChannelImageKind } from "@/features/channels/types";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

interface ChannelImageUploaderProps {
  kind: ChannelImageKind;
  channelName: string;
  initialUrl: string | null;
  onUpdated?: (nextUrl: string | null) => void;
}

export default function ChannelImageUploader({
  kind,
  channelName,
  initialUrl,
  onUpdated,
}: ChannelImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(initialUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const isAvatar = kind === "avatar";
  const maxMb = isAvatar ? 2 : 4;
  const maxBytes = maxMb * 1024 * 1024;
  const label = isAvatar ? "Channel avatar" : "Channel banner";
  const guidance = isAvatar
    ? "Square JPEG, PNG, or WebP (recommended 400×400 px, max 2 MB)."
    : "Wide JPEG, PNG, or WebP (recommended 1600×400 px, max 4 MB).";

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError(null);
    setStatus(null);

    const mimeType = file.type.trim().toLowerCase();
    if (!ALLOWED_TYPES.has(mimeType)) {
      setError("Please select a JPEG, PNG, or WebP image.");
      return;
    }

    if (file.size <= 0 || file.size > maxBytes) {
      setError(`Image must be ${maxMb} MB or smaller.`);
      return;
    }

    setBusy(true);
    try {
      const signRes = await fetch("/api/studio/channel/image/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          mimeType,
          fileSizeBytes: file.size,
        }),
      });
      const signData = (await signRes.json().catch(() => ({}))) as {
        success?: boolean;
        uploadUrl?: string;
        storageKey?: string;
        contentType?: string;
        cacheControl?: string;
        error?: string;
      };

      if (!signRes.ok || !signData.uploadUrl || !signData.storageKey) {
        setError(signData.error || "Could not start image upload.");
        return;
      }

      const putHeaders: Record<string, string> = {
        "Content-Type": signData.contentType || mimeType,
      };
      if (signData.cacheControl) {
        putHeaders["Cache-Control"] = signData.cacheControl;
      }

      const putRes = await fetch(signData.uploadUrl, {
        method: "PUT",
        headers: putHeaders,
        body: file,
      });

      if (!putRes.ok) {
        setError("Upload to storage failed. Please try again.");
        return;
      }

      const completeRes = await fetch("/api/studio/channel/image/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          storageKey: signData.storageKey,
        }),
      });
      const completeData = (await completeRes.json().catch(() => ({}))) as {
        success?: boolean;
        imageUrl?: string | null;
        error?: string;
      };

      if (!completeRes.ok || !completeData.success) {
        setError(completeData.error || "Image verification failed.");
        return;
      }

      const nextUrl = completeData.imageUrl ?? null;
      setImageUrl(nextUrl);
      setStatus(`${isAvatar ? "Avatar" : "Banner"} updated.`);
      onUpdated?.(nextUrl);
    } catch {
      setError("Network error while uploading image.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    setBusy(true);
    setError(null);
    setStatus(null);

    try {
      const res = await fetch("/api/studio/channel/image", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };

      if (!res.ok || !payload.success) {
        setError(payload.error || "Could not remove image.");
        return;
      }

      setImageUrl(null);
      setStatus(`${isAvatar ? "Avatar" : "Banner"} removed.`);
      onUpdated?.(null);
    } catch {
      setError("Network error while removing image.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-control border border-white/10 bg-veyro-bg p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-white">{label}</p>
          <p className="text-xs text-veyro-muted">{guidance}</p>
        </div>
      </div>

      <div
        className={`flex gap-4 ${
          isAvatar ? "flex-col items-start sm:flex-row sm:items-center" : "flex-col"
        }`}
      >
        {isAvatar ? (
          <Avatar
            src={imageUrl}
            alt={`${channelName} avatar preview`}
            name={channelName}
            size="xl"
            ring
          />
        ) : (
          <div className="relative h-28 w-full overflow-hidden rounded-control border border-white/10 bg-gradient-to-br from-veyro-surface via-veyro-surface-alt to-veyro-coral/25 sm:h-36">
            {imageUrl && (
              <Image
                src={imageUrl}
                alt={`${channelName} banner preview`}
                fill
                sizes="(max-width: 768px) 100vw, 720px"
                unoptimized
                className="object-cover"
              />
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="sr-only"
            aria-label={`Upload ${label}`}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{imageUrl ? `Replace ${kind}` : `Upload ${kind}`}</span>
          </Button>

          {imageUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={handleRemove}
              className="text-veyro-coral hover:bg-veyro-coral/10 hover:text-veyro-coral"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remove</span>
            </Button>
          )}
        </div>
      </div>

      {status && (
        <p role="status" className="text-xs font-medium text-emerald-400">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-veyro-coral">
          {error}
        </p>
      )}
    </div>
  );
}
