import type { NextConfig } from "next";

const config: NextConfig = {
  // Development chrome must not cover the arcade controls. No production effect.
  devIndicators: false,
};

export default config;
