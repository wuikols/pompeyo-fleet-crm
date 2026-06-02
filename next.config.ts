import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["xlsx", "playwright", "playwright-core"],
  allowedDevOrigins: ["*.trycloudflare.com"],
};

export default nextConfig;
