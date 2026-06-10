import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  // typedRoutes moved out of experimental in Next 15.
  typedRoutes: true,
  /** Transpile workspace packages that ship raw TS. */
  transpilePackages: ["@atlas/ui", "@atlas/core", "@atlas/config", "@atlas/db", "@atlas/types"],
  logging: {
    fetches: { fullUrl: false },
  },
  // We prioritise a stable running app over build-time strictness here.
  // (Type/lint are still enforced via `pnpm typecheck` / CI separately.)
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
};

export default config;
