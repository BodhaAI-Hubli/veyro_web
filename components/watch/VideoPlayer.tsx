"use client";

type VideoPlayerProps = {
  src: string;
  poster?: string | null;
  title: string;
};

export default function VideoPlayer({ src, poster, title }: VideoPlayerProps) {
  return (
    <div
      className="overflow-hidden rounded-control border border-white/10 bg-black"
      aria-label={`Video player: ${title}`}
    >
      <video
        src={src}
        poster={poster || undefined}
        controls
        playsInline
        preload="metadata"
        className="aspect-video w-full object-contain"
      />
    </div>
  );
}
