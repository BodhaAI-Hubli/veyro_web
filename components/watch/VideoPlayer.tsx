"use client";

type VideoPlayerProps = {
  src: string;
  poster?: string | null;
  title: string;
};

export default function VideoPlayer({ src, poster, title }: VideoPlayerProps) {
  return (
    <div
      className="overflow-hidden rounded-xl bg-black"
      aria-label={`Video player: ${title}`}
    >
      <video
        src={src}
        poster={poster || undefined}
        controls
        playsInline
        className="aspect-video w-full object-contain"
      />
    </div>
  );
}
