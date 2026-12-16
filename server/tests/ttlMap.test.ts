import { describe, expect, it } from 'vitest';
import { TtlMap } from '../src/utils/ttlMap.js';

describe('TtlMap', () => {
  it('stores and returns values', () => {
    let now = 0;
    const map = new TtlMap<string>({ ttlMs: 1000, maxEntries: 5, now: () => now });
    map.set('a', '1');
    expect(map.get('a')).toBe('1');
    now = 500;
    expect(map.get('a')).toBe('1');
  });

  it('expires entries after the TTL', () => {
    let now = 0;
    const map = new TtlMap<string>({ ttlMs: 1000, maxEntries: 5, now: () => now });
    map.set('a', '1');
    now = 1001;
    expect(map.get('a')).toBeUndefined();
    expect(map.size).toBe(0);
  });

  it('evicts the oldest entry when full', () => {
    let now = 0;
    const map = new TtlMap<string>({ ttlMs: 10_000, maxEntries: 2, now: () => now });
    map.set('a', '1');
    map.set('b', '2');
    map.set('c', '3');

    expect(map.get('a')).toBeUndefined();
    expect(map.get('b')).toBe('2');
    expect(map.get('c')).toBe('3');
  });

  it('overwrites without growing', () => {
    let now = 0;
    const map = new TtlMap<string>({ ttlMs: 10_000, maxEntries: 2, now: () => now });
    map.set('a', '1');
    now = 10;
    map.set('a', '2');
    map.set('b', '3');

    expect(map.size).toBe(2);
    expect(map.get('a')).toBe('2');
  });
});
