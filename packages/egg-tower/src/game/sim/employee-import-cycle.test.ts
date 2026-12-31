import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const PACKAGE_SRC = path.resolve(__dirname, '..', '..');
const STATIC_IMPORT =
  /^\s*import\s+(?!type\s)(?:[\s\S]*?\sfrom\s+)?['"]([^'"]+)['"]/gm;

function dependenciesOf(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  const dependencies: string[] = [];
  for (const match of source.matchAll(STATIC_IMPORT)) {
    const specifier = match[1];
    if (!specifier) {
      continue;
    }
    const base = specifier.startsWith('#/')
      ? path.join(PACKAGE_SRC, specifier.slice(2))
      : specifier.startsWith('.')
        ? path.resolve(path.dirname(file), specifier)
        : null;
    if (!base) {
      continue;
    }
    const resolved = [
      `${base}.ts`,
      `${base}.tsx`,
      path.join(base, 'index.ts'),
    ].find((candidate) => existsSync(candidate));
    if (resolved) {
      dependencies.push(resolved);
    }
  }
  return dependencies;
}

function findImportCycle(entry: string): string[] {
  const visited = new Set<string>();
  const visiting: string[] = [];
  function visit(file: string): string[] {
    const cycleStart = visiting.indexOf(file);
    if (cycleStart >= 0) {
      return [...visiting.slice(cycleStart), file];
    }
    if (visited.has(file)) {
      return [];
    }
    visiting.push(file);
    for (const dependency of dependenciesOf(file)) {
      const cycle = visit(dependency);
      if (cycle.length > 0) {
        return cycle;
      }
    }
    visiting.pop();
    visited.add(file);
    return [];
  }
  return visit(entry);
}

describe('employee module boundaries', () => {
  it.each(['sim-employees.ts', 'dog.ts'])(
    'keeps %s out of runtime import cycles',
    (entry) => {
      expect(findImportCycle(path.join(__dirname, entry))).toEqual([]);
    },
  );
});
