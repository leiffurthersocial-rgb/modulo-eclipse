import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The arenas build meshes while loading, which needs a browser, so this reads their source
const source = readFileSync(new URL('../src/world/arenas.js', import.meta.url), 'utf8');

describe('files that only load in a browser', () => {
  it('loads nothing from other servers', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    expect(html).not.toMatch(/(href|src)="https?:/);
  });
  it('has four arenas with a name each', () => {
    for (const name of [
      'The Broken Temple',
      'The Lake of Long Sleep',
      'The Under-Forge',
      'The Garden That Won',
    ])
      expect(source).toContain(name);
  });
});
