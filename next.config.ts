import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PDF renderer and the SQLite driver are native/Node-only; keep them out of the bundler.
  output: "standalone",
  serverExternalPackages: ["@react-pdf/renderer", "better-sqlite3", "pino", "@prisma/adapter-pg", "pg", "@prisma/adapter-better-sqlite3", "pdf-parse", "mammoth", "word-extractor"],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
