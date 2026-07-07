import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf-parse (pdfjs-dist under the hood) dynamically imports its worker file by
  // path; bundling breaks that resolution, so run it via native Node require
  // instead of letting Turbopack rewrite the import.
  serverExternalPackages: ["pdf-parse"],
};

export default nextConfig;
