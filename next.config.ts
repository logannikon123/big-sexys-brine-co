import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Stop `next dev` from writing its own notes into agents.md and CLAUDE.md.
  agentRules: false,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
    ],
    // Vercel resizes each photo once per width and keeps the copy. Every
    // copy it makes is one download of the original from Supabase, which
    // counts against the Supabase bandwidth limit. Uploaded photos get a new
    // file name each time and never change, so keep the copies for 31 days
    // instead of the default 4 hours.
    minimumCacheTTL: 2678400,
    // Fewer widths means fewer copies, so fewer downloads from Supabase.
    // Phones (640, 828), laptops (1200) and large or sharp screens (1920).
    // 1200 is also the width link previews use (src/lib/image-url.ts).
    deviceSizes: [640, 828, 1200, 1920],
  },
  async headers() {
    return [
      {
        // Photos and icons in public/images. Let browsers and the CDN keep
        // them for a day, and serve the old copy while fetching a new one
        // for a week after that.
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
