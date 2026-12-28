"use client";

import { LAUNCH_CITY } from "@/config/hubli-dharwad";
import type { UploadDraft } from "../types";

import VideoTitleInput from "./VideoTitleInput";
import VideoDescriptionInput from "./VideoDescriptionInput";
import VideoCategorySelect from "./VideoCategorySelect";
import VideoLanguageSelect from "./VideoLanguageSelect";
import VideoAreaSelect from "./VideoAreaSelect";
import VideoRegionSelect from "./VideoRegionSelect";
import VideoAudienceSelect from "./VideoAudienceSelect";
import VideoTagsInput from "./VideoTagsInput";
import VideoThumbnailInput from "./VideoThumbnailInput";

interface Props {
  draft: UploadDraft;

  updateDraft: <K extends keyof UploadDraft>(
    key: K,
    value: UploadDraft[K],
  ) => void;

  thumbnailPreview: string;
  onThumbnailSelect: (file: File) => void;
  onThumbnailRemove: () => void;
}

export default function UploadDetailsStep({
  draft,
  updateDraft,
  thumbnailPreview,
  onThumbnailSelect,
  onThumbnailRemove,
}: Props) {
  return (
    <div>
      {/* Heading */}
      <h2 className="text-xl font-semibold">Video details</h2>

      <p className="mt-2 text-sm text-gray-400">
        Add information to help viewers discover your video.
      </p>

      <div className="mt-7 space-y-6">
        {/* Video title */}
        <VideoTitleInput
          value={draft.title}
          onChange={(value) => updateDraft("title", value)}
        />

        {/* Video description */}
        <VideoDescriptionInput
          value={draft.description}
          onChange={(value) => updateDraft("description", value)}
        />

        {/* Custom thumbnail */}
        <VideoThumbnailInput
          previewUrl={thumbnailPreview}
          onSelect={onThumbnailSelect}
          onRemove={onThumbnailRemove}
        />

        {/* Category and language */}
        <div className="grid gap-5 sm:grid-cols-2">
          <VideoCategorySelect
            value={draft.category}
            onChange={(value) => updateDraft("category", value)}
          />

          <VideoLanguageSelect
            value={draft.language}
            onChange={(value) => updateDraft("language", value)}
          />
        </div>

        {/* Hubli-Dharwad area (or Karnataka district in multi-district mode) */}
        {LAUNCH_CITY.multiDistrictEnabled ? (
          <VideoRegionSelect
            value={draft.region}
            onChange={(value) => updateDraft("region", value)}
          />
        ) : (
          <VideoAreaSelect
            value={draft.area}
            onChange={(value) => updateDraft("area", value)}
          />
        )}

        {/* Audience */}
        <VideoAudienceSelect
          value={draft.audience}
          onChange={(value) => updateDraft("audience", value)}
        />

        {/* Tags */}
        <VideoTagsInput
          value={draft.tags}
          onChange={(value) => updateDraft("tags", value)}
        />
      </div>
    </div>
  );
}
