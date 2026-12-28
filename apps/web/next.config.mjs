import { withSentryConfig } from '@sentry/nextjs/config';
import createNextIntlPlugin from 'next-intl/plugin';

import sentryConfig from './next-sentry.config.mjs';

/** @type {import('next').NextConfig} **/
const nextConfig = {
  transpilePackages: [
    'emittery',
    'inversify',
    '@inversifyjs/common',
    '@inversifyjs/container',
    '@inversifyjs/core',
    '@inversifyjs/plugin',
    '@inversifyjs/prototype-utils',
    '@inversifyjs/reflect-metadata-utils',
  ],
  trailingSlash: true,
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'media.themostannoyingwebsite.com',
        pathname: '/assets/**',
      },
      {
        protocol: 'https',
        hostname: 'dev.media.themostannoyingwebsite.com',
        pathname: '/assets/**',
      },
    ],
  },
  pageExtensions: ['js', 'jsx', 'ts', 'tsx'],
  async rewrites() {
    return [
      {
        // Dev only: assets owned by @maw/egg-tower are streamed by the route
        // handler. Builds copy them into public/ first, and public files take
        // precedence over afterFiles rewrites.
        source: '/assets/egg-tower/:path*',
        destination: '/egg-tower-assets/:path*',
      },
    ];
  },
  experimental: {
    // Root layout lives at `[locale]`, so unmatched URLs need a global 404.
    globalNotFound: true,
  },
  async headers() {
    const oneDayCache = {
      key: 'Cache-Control',
      value: 'public, max-age=86400, stale-while-revalidate=600',
    };
    const oneYearCache = {
      key: 'Cache-Control',
      value: 'public, max-age=31536000, immutable',
    };

    return [
      {
        source: '/ads/:all*',
        headers: [oneYearCache],
      },
      {
        source: '/assets/:all*',
        headers: [oneYearCache],
      },
      {
        // Egg Tower models are re-exported from the procedural builders; keep
        // them revalidatable so browsers never stick to a stale cached GLB.
        // Later matching entries override earlier ones for the same header.
        source: '/assets/egg-tower/models/:all*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
        ],
      },
      {
        source: '/manifest/:all*',
        headers: [oneYearCache],
      },
      {
        source: '/deployment-meta.json',
        headers: [oneDayCache],
      },
      {
        source: '/favicon.ico',
        headers: [oneYearCache],
      },
    ];
  },
  poweredByHeader: false,
};

const withNextIntl = createNextIntlPlugin({
  requestConfig: './src/i18n/runtime/request.ts',
});

export default withSentryConfig(withNextIntl(nextConfig), sentryConfig);
