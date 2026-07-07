import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf-parse (pdfjs-dist under the hood) dynamically imports its worker file by
  // path; bundling breaks that resolution, so run it via native Node require
  // instead of letting Turbopack rewrite the import.
  serverExternalPackages: ["pdf-parse", "pdfjs-dist"],
  // pdfjs-dist resolves its worker script (pdf.worker.mjs) at runtime via a dynamic
  // import that Next's output file tracing can't follow statically, so the file gets
  // dropped from the Vercel Lambda bundle unless explicitly included here.
  outputFileTracingIncludes: {
    "/api/profiles": ["./node_modules/pdfjs-dist/legacy/build/*.mjs"],
  },
};

export default nextConfig;
