const clubCrestsEnabled = process.env.EFCC_LOCAL_CLUBS !== "0";

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  outputFileTracingIncludes: clubCrestsEnabled ? {
    "/assets/clubs/local/*": [
      "./assets/club-crests/assets/*.svg",
      "./assets/club-crests/LICENSE",
    ],
    "/assets/clubs/catalog": ["./assets/club-crests/catalog.json"],
  } : {},
  outputFileTracingExcludes: clubCrestsEnabled ? {} : { "/*": ["./assets/club-crests/**"] },
  images: {
    qualities: [75, 90],
    localPatterns: [
      { pathname: "/hero/**", search: "" },
      { pathname: "/site/guide/**", search: "" },
      { pathname: "/help/*.webp", search: "" },
      { pathname: "/backgrounds/*", search: "" },
      { pathname: "/frames/*", search: "" },
    ],
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "base-uri 'self'; form-action 'self'; frame-ancestors 'self'; object-src 'none'" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=()" },
      ],
    }, {
      source: "/preview-art/:file*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }, {
      source: "/ai/u2netp.onnx",
      headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
    }, {
      source: "/ai/ort/:file*",
      headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
    }, {
      source: "/assets/clubs/local/:file",
      headers: [{
        key: "Content-Security-Policy",
        value: "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'self'",
      }],
    }];
  },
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
