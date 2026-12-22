import { describe, expect, it } from 'vitest';
import { Vox } from '../src/render/voxels.js';

const faces = (g) => g.index.count / 6;

describe('Vox', () => {
  it('draws six faces for one cube', () => {
    const g = new Vox().set(0, 0, 0, '#ffffff').geo(1);
    expect(faces(g)).toBe(6);
  });

  it('skips faces between neighbours', () => {
    const g = new Vox().box(0, 0, 0, 2, 2, 2, '#ffffff').geo(0.5);
    expect(faces(g)).toBe(54);
    // 26 of 27 cubes can be seen from outside
    expect(g.pts).toHaveLength(26);
  });

  it('removes cubes set to null', () => {
    const v = new Vox().box(0, 0, 0, 1, 0, 0, '#ffffff').set(1, 0, 0, null);
    expect(v.m.size).toBe(1);
  });
});
