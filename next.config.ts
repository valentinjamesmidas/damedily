import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const root = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
  webpack: (config, { isServer, webpack }) => {
    if (isServer && process.env.CF_WORKER_BUILD === "1") {
      config.plugins.push(
        new webpack.NormalModuleReplacementPlugin(/images-node/, (resource: { request: string }) => {
          if (resource.request.includes("images-node.workers")) return;
          resource.request = path.join(root, "lib/search/images-node.workers.ts");
        }),
      );
    }
    return config;
  },
};

export default nextConfig;

initOpenNextCloudflareForDev();
