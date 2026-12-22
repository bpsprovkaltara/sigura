import type { NextConfig } from "next";
import path from "node:path";
import withPWAInit from "next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: true,
  skipWaiting: true,

  // Force fresh SW on every deploy
  fallbacks: {
    document: "/offline",
  },

  // Revalidate cache setiap kali ada request
  runtimeCaching: [
    {
      // Form enumerator yang pernah dibuka harus dapat diluncurkan kembali
      // setelah cold restart tanpa jaringan.
      urlPattern: /^https?:\/\/.*\/lapangan(?:\/.*)?$/i,
      handler: "NetworkFirst",
      options: {
        cacheName: "field-pages",
        expiration: {
          maxEntries: 64,
          maxAgeSeconds: 60 * 60 * 24 * 30,
        },
        networkTimeoutSeconds: 5,
      },
    },
    {
      // API routes - always network first
      urlPattern: /^https?:\/\/.*\/api\/.*/i,
      handler: "NetworkFirst",
      options: {
        cacheName: "api-cache",
        expiration: {
          maxEntries: 32,
          maxAgeSeconds: 60 * 5, // 5 minutes
        },
        networkTimeoutSeconds: 10,
      },
    },
    {
      // Static assets - cache first but revalidate
      urlPattern: /\.(?:js|css|woff2?)$/i,
      handler: "StaleWhileRevalidate",
      options: {
        cacheName: "static-resources",
        expiration: {
          maxEntries: 64,
          maxAgeSeconds: 60 * 60 * 24, // 24 hours
        },
      },
    },
    {
      // Images - cache with longer TTL
      urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp|avif|ico)$/i,
      handler: "CacheFirst",
      options: {
        cacheName: "image-cache",
        expiration: {
          maxEntries: 128,
          maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
        },
      },
    },
    {
      // HTML pages - network first for fresh content
      urlPattern: /^https?:\/\/.*\/(?!api\/).*/i,
      handler: "NetworkFirst",
      options: {
        cacheName: "pages-cache",
        expiration: {
          maxEntries: 32,
          maxAgeSeconds: 60 * 60, // 1 hour
        },
        networkTimeoutSeconds: 10,
      },
    },
  ],
});

const nextConfig: NextConfig = {
  output: 'standalone', // Required for Docker deployment

  // Dev only: hosts (e.g. a Cloudflare tunnel) allowed to load /_next dev resources; comma-separated.
  allowedDevOrigins: process.env.DEV_ALLOWED_ORIGINS?.split(",").map(host => host.trim()).filter(Boolean),

  // Stop `next dev` rewriting the tracked AGENTS.md on every start (see also experimental.agentUpgrade).
  agentRules: false,

  // Pin the workspace root so Turbopack does not walk the parent multi-repo tree.
  turbopack: {
    root: path.resolve(__dirname),
  },

  // Production optimizations
  poweredByHeader: false, // Remove X-Powered-By header
  compress: true, // Enable gzip compression

  // Optimize images
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days
  },

  // Reduce bundle size
  experimental: {
    optimizePackageImports: ['lucide-react', '@radix-ui/react-icons'],
    agentUpgrade: false,
  },
};

export default withPWA(nextConfig);
