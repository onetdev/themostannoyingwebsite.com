import createMDX from '@next/mdx';
import { withSentryConfig } from '@sentry/nextjs/config';
import createNextIntlPlugin from 'next-intl/plugin';

import sentryConfig from './next-sentry.config.mjs';

/** @type {import('next').NextConfig} **/
const nextConfig = {
  // The dev server is reached through the project hostname instead of
  // localhost, so its HMR socket and dev-only assets need an explicit origin.
  allowedDevOrigins: ['local.themostannoyingwebsite.com'],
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
  pageExtensions: ['js', 'jsx', 'md', 'mdx', 'ts', 'tsx'],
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
  requestConfig: './src/core/i18n/request.ts',
});

/** @type {import('@next/mdx').NextMDXOptions} **/
const mdxConfig = {
  options: {
    remarkPlugins: ['remark-gfm'],
    rehypePlugins: [],
  },
};

const withMDX = createMDX(mdxConfig);

export default withSentryConfig(
  withNextIntl(withMDX(nextConfig)),
  sentryConfig,
);
