import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static-ready & 100% client-side computational photography studio:
  // Zero external API keys or backend storage required.
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
