// Раздел 7.1: проверените решения, всеки диапазон на всеки 0.1 сек.
// Известни отклонения: CAR.REACT (be/06), задържане от t важи от следващия тик (be/07),
// p1 1 сек. от 8.8 дава ★1 вместо ★2 (be/07, виж star2-chain.test.ts).
import { describe, expect, it } from 'vitest';
import { simulate } from './sim';
import { has, starts } from './testUtil';
import type { ActiveId, EventType, Hold } from './types';

function rows(id: ActiveId, dur: Hold['dur'], from: number, to: number): Hold[] {
  return starts(from, to).map((start) => ({ id, start, dur }));
}

function check(type: EventType) {
  return (hold: Hold) => expect(has(simulate([hold]), type)).toBe(true);
}

describe('★1 COFFEE_ON_P1 (раздел 7.1)', () => {
  it.each([
    ...rows('tree', 1, 0.0, 7.1),
    ...([1, 2, 3] as const).flatMap((dur) => rows('p1', dur, 8.9, 9.5)),
  ])('$id $dur сек. от $start', check('COFFEE_ON_P1'));
});

describe('★2 CRASH (раздел 7.1)', () => {
  it.each([
    ...rows('dog', 2, 0.0, 19.4),
    ...rows('p1', 1, 0.0, 6.1),
    ...rows('p1', 1, 7.2, 8.7), // 8.8 е граничен тик (be/07)
    ...rows('granny', 1, 8.3, 9.4),
    ...rows('granny', 2, 7.3, 8.0),
    ...rows('granny', 3, 6.3, 7.0),
    ...rows('dog', 3, 18.9, 19.4),
  ])('$id $dur сек. от $start', check('CRASH'));
});

describe('★3 MEET (раздел 7.1)', () => {
  it.each([
    ...rows('bus', 2, 5.3, 10.9),
    ...rows('bus', 3, 5.3, 10.9),
    ...rows('p1', 2, 0.0, 5.1),
    ...rows('p1', 3, 0.0, 4.1),
    ...rows('p1', 2, 11.8, 19.3),
    ...rows('p1', 3, 10.8, 19.3),
  ])('$id $dur сек. от $start', check('MEET'));
});
