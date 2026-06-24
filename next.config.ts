import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  images: {
    unoptimized: true,
  },
  // GitHub Pages project site: wangensi.github.io/StockLens/
  basePath: '/StockLens',
};

export default nextConfig;
