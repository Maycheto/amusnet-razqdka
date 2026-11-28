// Раздел 7.2: задържания без звезда, но със следа. Покрива диапазоните.
// p1 2 сек. от 7.5 и p1 3 сек. от 6.5 (COFFEE_ON_BOY, BALL_BOUNCES_OFF) вече са в star2-chain.test.ts.
import { describe, expect, it } from 'vitest';
import { simulate } from './sim';
import { has, starsOf, starts } from './testUtil';
import type { ActiveId, Hold } from './types';

function rows(id: ActiveId, durs: Hold['dur'][], from: number, to: number, step: number): Hold[] {
  return durs.flatMap((dur) => starts(from, to, step).map((start) => ({ id, start, dur })));
}

const NO_STARS = { hair: false, crash: false, meet: false };

describe('автобус 1 сек.: „за малко“', () => {
  it.each(rows('bus', [1], 6.0, 10.0, 1.0))('$id $dur сек. от $start → без MEET', (hold) => {
    expect(has(simulate([hold]), 'MEET')).toBe(false);
  });
});

describe('куче 1 сек.: колата намалява и бибитка', () => {
  it.each(rows('dog', [1], 0.0, 17.0, 1.0))('$id $dur сек. от $start → CAR_HONKS, без CRASH', (hold) => {
    const events = simulate([hold]);
    expect(has(events, 'CAR_HONKS')).toBe(true);
    expect(has(events, 'CRASH')).toBe(false);
  });
});

describe('куче 3 сек.: чака D4 да мине и лае', () => {
  it.each(rows('dog', [3], 0.0, 18.0, 1.0))('$id $dur сек. от $start → DOG_WAITS_BARKS, без CRASH', (hold) => {
    const events = simulate([hold]);
    expect(has(events, 'DOG_WAITS_BARKS')).toBe(true);
    expect(has(events, 'CRASH')).toBe(false);
  });
});

describe('дърво 2–3 сек.: пада след като Човек 1 е минал', () => {
  it.each(rows('tree', [2, 3], 0.0, 6.0, 1.0))('$id $dur сек. от $start → без COFFEE_ON_P1', (hold) => {
    expect(has(simulate([hold]), 'COFFEE_ON_P1')).toBe(false);
  });
});

describe('Човек 1 1 сек. при 6.2–7.1: нищо (замразен, когато дървото пада)', () => {
  it.each(rows('p1', [1], 6.2, 7.1, 0.1))('$id $dur сек. от $start → нито една звезда', (hold) => {
    expect(starsOf(simulate([hold]))).toEqual(NO_STARS);
  });
});

describe('Човек 2: никога сам (нарочната фалшива следа)', () => {
  it.each(rows('p2', [1, 2, 3], 0.0, 29.0, 0.5))('$id $dur сек. от $start → нито една звезда', (hold) => {
    expect(starsOf(simulate([hold]))).toEqual(NO_STARS);
  });
});
