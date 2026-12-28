import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // O AGENTS.md é escrito à mão: impede o Next de acrescentar blocos automáticos nele
  agentRules: false,
  experimental: { agentUpgrade: false },
  cacheComponents: true,
  partialPrefetching: true,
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
