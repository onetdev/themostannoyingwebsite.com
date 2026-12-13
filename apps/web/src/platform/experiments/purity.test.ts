/**
 * @jest-environment node
 *
 * Experiment fragments are imported by the platform registry, which in turn is
 * imported by the store. Keeping them pure data is what prevents a
 * feature → store → registry → feature module cycle.
 */
import fs from 'node:fs';
import path from 'node:path';

const FEATURES_ROOT = path.resolve(process.cwd(), 'src/features');

const fragments = fs
  .readdirSync(FEATURES_ROOT, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => path.join(FEATURES_ROOT, entry.name, 'experiments.ts'))
  .filter((file) => fs.existsSync(file));

const IMPORT_PATTERN = /from\s+['"]([^'"]+)['"]/g;

describe('experiment fragments', () => {
  it('finds the feature contributions', () => {
    expect(fragments.length).toBeGreaterThan(0);
  });

  it.each(fragments)('%s imports only the platform facade', (file) => {
    const source = fs.readFileSync(file, 'utf8');
    const specifiers = [...source.matchAll(IMPORT_PATTERN)].map(
      (match) => match[1],
    );

    expect(
      specifiers.every(
        (specifier) => specifier === '@/platform/experiments/facade',
      ),
    ).toBe(true);
  });
});

describe('experiment registry', () => {
  it('imports feature fragments from leaf paths', () => {
    const registryFile = path.resolve(
      process.cwd(),
      'src/platform/experiments/registry.ts',
    );
    const source = fs.readFileSync(registryFile, 'utf8');
    const featureImports = [...source.matchAll(IMPORT_PATTERN)]
      .map((match) => match[1])
      .filter((specifier) => specifier.startsWith('@/features/'));

    expect(featureImports.length).toBeGreaterThan(0);
    expect(
      featureImports.every((specifier) =>
        /^@\/features\/[^/]+\/experiments$/.test(specifier),
      ),
    ).toBe(true);
  });
});
