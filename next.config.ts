import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  images: {
    unoptimized: true,
  },
  // For GitHub Pages, set basePath if needed.
  // If deploying to a custom domain or user page (username.github.io), keep it empty.
  // If deploying to a project page (username.github.io/repo-name), set basePath: '/repo-name'
  // basePath: '',
};

export default nextConfig;
