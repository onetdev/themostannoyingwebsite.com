/**
 * @jest-environment node
 *
 * Environment variables must be read in exactly one place. Next.js inlines
 * public values, and scattered reads make the runtime configuration
 * non-deterministic and impossible to validate.
 */
import fs from 'node:fs';
import path from 'node:path';

const SRC_ROOT = path.resolve(process.cwd(), 'src');
const ENV_READER = path.join(SRC_ROOT, 'config', 'env.ts');
const NEXT_RUNTIME_READER = path.join(SRC_ROOT, 'instrumentation.ts');
const CONTENT_CLIENT_COMPOSITION = path.join(
  SRC_ROOT,
  'platform',
  'di',
  'container.base.ts',
);
const ALLOWED_ENV_READERS = new Set([ENV_READER, NEXT_RUNTIME_READER]);

const ENV_PATTERN = /\bprocess\.env\b/;
const CONTENT_CLIENT_PATTERN =
  /\b(?:createContentClient|createAppContentClient)\b|\bnew ContentApiClient\b/;

function collectSources(): string[] {
  return fs
    .readdirSync(SRC_ROOT, { recursive: true, encoding: 'utf8' })
    .filter(
      (entry) =>
        /\.(ts|tsx)$/.test(entry) &&
        !entry.includes('.test.') &&
        !entry.endsWith('.d.ts'),
    )
    .map((entry) => path.join(SRC_ROOT, entry));
}

describe('environment access', () => {
  it('reads process.env only in the config module', () => {
    const offenders = collectSources().filter((file) => {
      if (ALLOWED_ENV_READERS.has(file)) {
        return false;
      }

      return ENV_PATTERN.test(fs.readFileSync(file, 'utf8'));
    });

    expect(offenders).toEqual([]);
  });

  it('creates the Content API client only in the DI container', () => {
    const offenders = collectSources().filter((file) => {
      if (file === CONTENT_CLIENT_COMPOSITION) {
        return false;
      }

      return CONTENT_CLIENT_PATTERN.test(fs.readFileSync(file, 'utf8'));
    });

    expect(offenders).toEqual([]);
  });
});
