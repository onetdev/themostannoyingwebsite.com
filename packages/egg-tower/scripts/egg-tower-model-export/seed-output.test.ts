import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertSeedOutputAvailable } from './seed-output';

describe('seed output protection', () => {
  let testDir: string;
  let outputPath: string;

  beforeEach(() => {
    testDir = mkdtempSync(join(tmpdir(), 'egg-tower-seed-'));
    outputPath = join(testDir, 'models.blend');
  });

  afterEach(() => {
    rmSync(testDir, { force: true, recursive: true });
  });

  it('allows a new project but refuses to overwrite an existing master', () => {
    expect(() => assertSeedOutputAvailable(outputPath, false)).not.toThrow();

    writeFileSync(outputPath, 'authored source');
    expect(() => assertSeedOutputAvailable(outputPath, false)).toThrow(
      'Refusing to overwrite existing Blender project',
    );
  });

  it('allows an explicit forced replacement', () => {
    writeFileSync(outputPath, 'authored source');
    expect(() => assertSeedOutputAvailable(outputPath, true)).not.toThrow();
  });
});
