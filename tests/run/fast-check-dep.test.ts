import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

describe('fast-check dependency', () => {
  it('is a devDependency only', () => {
    expect(pkg.devDependencies?.['fast-check']).toBeTruthy();
    expect(pkg.dependencies?.['fast-check']).toBeUndefined();
  });

  it('can run a seeded property', async () => {
    const fc = (await import('fast-check')).default;
    fc.assert(
      fc.property(fc.integer(), fc.integer(), (a, b) => a + b === b + a),
      { seed: 20261203, numRuns: 50 },
    );
  });
});
