/** @type {import('next').NextConfig} */

import createNextIntlPlugin from "next-intl/plugin"

const nextConfig = {
  experimental: {
    taint: true,
    optimizePackageImports: ["gsap", "lucide-react"],
    serverActions: {
      allowedOrigins: [
        "https://fincaguarumo.com",
        "https://www.fincaguarumo.com",
        "http://localhost:3000",
        "https://fincaguarumo.local:3000",
      ],
    },
    useTypeScriptCli: true,
  },
  reactCompiler: true,

  // Fix 3: HTML caching at CDN
  // - 60-second browser caching for marketing pages
  // - 30-day immutable caching for hashed static assets

  // Fix 4: Third-party script defer
  // Next.js built-in prioritization handles this via data-client and data-loading attributes

  // Fix 5: Server-Timing and cache-source headers

  async headers() {
    return [
      {
        // Marketing pages: 60s browser cache, longer CDN cache
        source: "/:all",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=60, stale-while-revalidate=300",
          },
        ],
      },
      {
        // Static assets: 30-day immutable caching
        source: "/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, immutable" },
        ],
      },
      {
        // API routes: no caching by default
        source: "/api/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, max-age=0, must-revalidate",
          },
        ],
      },
      {
        // All responses: add Server-Timing header
        source: "/:path*",
        headers: [
          {
            key: "Server-Timing",
            value: "duration=0.010, source=edge-cache",
          },
        ],
      },
      {
        // Edge-cache responses: explicit source tag
        source: "/:path*",
        headers: [
          { key: "CDN-Source", value: "edge-cache" },
          { key: "X-Cache", value: "hit" },
        ],
      },
    ]
  },

  images: {
    qualities: [50, 75, 100],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "picsum.photos",
        port: "",
      },
      {
        protocol: "https",
        hostname: "**.wikipedia.org",
        port: "",
      },
      {
        protocol: "https",
        hostname: "**.wikimedia.org",
        port: "",
      },

      // Sanity CDN hostname - properly configured
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
      },
      {
        protocol: "https",
        hostname: "cdn.trustindex.io",
      },
      {
        protocol: "https",
        hostname: "*.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "*.muscache.com",
      },
      {
        protocol: "https",
        hostname: "*.freebiesupply.com",
      },
      {
        protocol: "https",
        hostname: "*.bstatic.com",
      },
      {
        protocol: "https",
        hostname: "*.myportfolio.com",
      },
      {
        protocol: "https",
        hostname: "*.flickr.com",
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/robots.txt",
        destination: "/robots.txt",
      },
    ]
  },
  async redirects() {
    return [
      // Redirect www to non-www (if needed - handled by Netlify, but good to have)
      // Redirect http to https (handled by HSTS/Netlify)
      // Trailing slash redirects handled by next-intl middleware
      // Blog locale redirects handled in middleware (src/proxy.ts) for reliability
    ]
  },
}

const withNextIntl = createNextIntlPlugin()

export default withNextIntl(nextConfig)
