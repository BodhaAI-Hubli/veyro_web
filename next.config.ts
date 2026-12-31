import type { NextConfig } from "next";

function toRemotePattern(rawUrl?: string) {
  if (!rawUrl) return [];
  try {
    const parsed = new URL(rawUrl);
    return [
      {
        protocol: parsed.protocol.replace(":", "") as "http" | "https",
        hostname: parsed.hostname,
      },
    ];
  } catch {
    return [];
  }
}

const extraRemotePatterns = [
  ...toRemotePattern(process.env.NEXT_PUBLIC_MEDIA_BASE_URL),
  ...toRemotePattern(process.env.NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL),
  ...toRemotePattern(process.env.B2_PROXY_BASE_URL),
];

const nextConfig: NextConfig = {
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "img.clerk.com",
      },
      {
        protocol: "https",
        hostname: "**.backblazeb2.com",
      },
      ...extraRemotePatterns,
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
