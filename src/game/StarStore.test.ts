import { describe, expect, it } from 'vitest';
import { StarStore } from './StarStore';

const NONE = { hair: false, crash: false, meet: false };

describe('StarStore', () => {
  it('в началото няма звезди', () => {
    const store = new StarStore();
    expect(store.stars).toEqual(NONE);
    expect(store.count).toBe(0);
  });

  it('звездите от различни пускания се натрупват и не се губят', () => {
    const store = new StarStore();
    expect(store.add({ ...NONE, crash: true })).toEqual({ ...NONE, crash: true });
    // Ново пускане (R): симулацията започва без звезди.
    expect(store.add(NONE)).toEqual({ ...NONE, crash: true });
    store.add({ ...NONE, hair: true, meet: true });
    expect(store.stars).toEqual({ hair: true, crash: true, meet: true });
    expect(store.count).toBe(3);
  });

  it('stars е копие и не може да се промени отвън', () => {
    const store = new StarStore();
    store.stars.hair = true;
    expect(store.count).toBe(0);
  });
});
