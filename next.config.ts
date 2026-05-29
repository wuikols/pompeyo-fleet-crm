import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["xlsx", "playwright", "playwright-core", "whatsapp-web.js", "puppeteer", "puppeteer-core"],
  allowedDevOrigins: ["*.trycloudflare.com"],
};

export default nextConfig;
