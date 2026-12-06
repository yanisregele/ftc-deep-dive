import type { NextConfig } from "next";

const config: NextConfig = {
  ...(process.env.GITHUB_PAGES === "true" ? { output: "export" as const, basePath: "/ftc-deep-dive", trailingSlash: true } : {}),
  // Development chrome must not cover the arcade controls. No production effect.
  devIndicators: false,
};

export default config;
