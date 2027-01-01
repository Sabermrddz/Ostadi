import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The e2b live-preview proxies the dev server under a *.e2b.app host.
  allowedDevOrigins: ["*.e2b.app", "*.e2b.dev", "localhost", "127.0.0.1"],
  experimental: {
    serverActions: { allowedOrigins: ["*.e2b.app", "localhost:3000", "127.0.0.1:3000"] },
  },
};

export default nextConfig;
