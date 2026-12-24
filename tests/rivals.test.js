import { beforeEach, describe, expect, it } from 'vitest';
import { forget, history, recall, record, remember } from '../src/fight/rivals.js';

describe('rivals', () => {
  beforeEach(forget);
  it('counts who has beaten whom, and who is owed a rematch', () => {
    record('volt', 'shade');
    record('volt', 'shade');
    expect(history('volt', 'shade')).toEqual({ a: 2, b: 0, owed: false });
    expect(history('shade', 'volt')).toEqual({ a: 0, b: 2, owed: true });
    record('shade', 'volt');
    expect(history('shade', 'volt')).toEqual({ a: 1, b: 2, owed: false });
    expect(history('volt', 'shade').owed).toBe(true);
  });
  it('ignores mirror matches', () => {
    record('volt', 'volt');
    expect(history('volt', 'volt')).toEqual({ a: 0, b: 0, owed: false });
  });
  it('remembers half of what was learned', () => {
    remember('volt', 'ice', { even: { light: 4 } });
    expect(recall('volt', 'ice')).toEqual({ even: { light: 2 } });
    expect(recall('ice', 'volt')).toEqual({});
  });
});
