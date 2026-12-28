import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import type { NextRequest } from 'next/server';
import { env } from '@/config/env';

/**
 * Dev-only source for `/assets/egg-tower/**`, which is owned by
 * `@maw/egg-tower`. Production builds copy those files into the web app's
 * `public/assets/egg-tower` directory (`build:egg-tower-assets`), so static
 * files win and this handler never serves a request.
 */
const ASSETS_DIR = path.resolve(
  process.cwd(),
  '../../packages/egg-tower/assets/dist',
);

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.glb': 'model/gltf-binary',
  '.mp4': 'video/mp4',
  '.webp': 'image/webp',
};

function resolveAssetPath(segments: readonly string[]): string | undefined {
  const resolved = path.resolve(ASSETS_DIR, ...segments);
  if (
    resolved !== ASSETS_DIR &&
    !resolved.startsWith(`${ASSETS_DIR}${path.sep}`)
  ) {
    return undefined;
  }
  return resolved;
}

function parseRange(
  header: string,
  size: number,
): { start: number; end: number } | undefined {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match) return undefined;
  const [, startRaw = '', endRaw = ''] = match;
  const start = startRaw ? Number(startRaw) : 0;
  const end = endRaw ? Number(endRaw) : size - 1;
  if (
    Number.isNaN(start) ||
    Number.isNaN(end) ||
    start < 0 ||
    end >= size ||
    start > end
  ) {
    return undefined;
  }
  return { start, end };
}

function notFound() {
  return new Response('Not found', { status: 404 });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  if (!env.isDevelopment) {
    return notFound();
  }

  const { path: segments } = await context.params;
  const assetPath = resolveAssetPath(segments);
  if (!assetPath) {
    return notFound();
  }

  let fileSize: number;
  try {
    // Dev-only route: the package directory is outside the app and must not be
    // traced into the production server bundle.
    fileSize = (await stat(/*turbopackIgnore: true*/ assetPath)).size;
  } catch {
    return notFound();
  }

  const contentType =
    CONTENT_TYPES[path.extname(assetPath).toLowerCase()] ??
    'application/octet-stream';

  const rangeHeader = request.headers.get('range');
  const range = rangeHeader ? parseRange(rangeHeader, fileSize) : undefined;
  if (rangeHeader && !range) {
    return new Response('Range Not Satisfiable', {
      status: 416,
      headers: { 'Content-Range': `bytes */${fileSize}` },
    });
  }

  const start = range?.start ?? 0;
  const end = range?.end ?? fileSize - 1;
  const headers = {
    'Content-Type': contentType,
    'Content-Length': String(end - start + 1),
    'Accept-Ranges': 'bytes',
    ...(range ? { 'Content-Range': `bytes ${start}-${end}/${fileSize}` } : {}),
  };

  if (request.method === 'HEAD') {
    return new Response(null, { status: range ? 206 : 200, headers });
  }

  const buffer = await readFile(/*turbopackIgnore: true*/ assetPath);
  return new Response(new Uint8Array(buffer.subarray(start, end + 1)), {
    status: range ? 206 : 200,
    headers,
  });
}

export async function HEAD(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return GET(request, context);
}

export const dynamic = 'force-dynamic';
