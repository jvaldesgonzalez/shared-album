import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Required when accessing the dev server through a non-localhost origin
  // (e.g. ngrok, your LAN IP, a custom domain). Without this, Next.js 15+
  // blocks cross-origin HMR/asset requests, which leaves React Fast Refresh
  // in a half-broken state — state updates silently fail to re-render.
  allowedDevOrigins: [
    "*.ngrok-free.dev",
    "*.ngrok-free.app",
    "*.ngrok.io",
    "*.ngrok.app",
    "*.trycloudflare.com",
    "192.168.0.0/16",
    "10.0.0.0/8",
  ],
};

export default nextConfig;
