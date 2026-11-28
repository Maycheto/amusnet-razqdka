import { describe, expect, it } from 'vitest';
import type { ActiveId, Hold } from '../sim/types';
import { canStartHold, HOLD_STYLE, holdCounterText, holdListLines, holdRunning, holdsLeft, MAX_HOLDS } from './holds';

const hold = (id: ActiveId, start: number, dur: Hold['dur']): Hold => ({ id, start, dur });

describe('оставащи задържания', () => {
  it('до MAX_HOLDS, в първото пускане (само гледане) нито едно', () => {
    expect(MAX_HOLDS).toBe(3);
    expect(holdsLeft(0, 3, true)).toBe(3);
    expect(holdsLeft(2, 3, true)).toBe(1);
    expect(holdsLeft(3, 3, true)).toBe(0);
    expect(holdsLeft(0, 3, false)).toBe(0);
    expect(holdsLeft(0, 1, true)).toBe(1);
  });

  it('брояч до звездите', () => {
    expect(holdCounterText(1, 3, true)).toBe('Holds: 1/3');
    expect(holdCounterText(0, 1, true)).toBe('Holds: 0/1');
    expect(holdCounterText(0, 3, false)).toBe('Holds: watch only');
  });
});

describe('може ли да започне ново задържане', () => {
  const free = { canHold: true };

  it('докато предишното трае (натиснато или замразено до закръглената секунда) — не', () => {
    const holds = [hold('p1', 1, 2)];
    expect(holdRunning({ t: 2.5, holds })).toBe(true);
    expect(canStartHold({ ...free, t: 2.5, holds }, 3, true)).toBe(false);
    expect(canStartHold({ ...free, t: 3, holds }, 3, true)).toBe(true);
  });

  it('когато задържанията свършат — не', () => {
    const holds = [hold('p1', 1, 1), hold('tree', 3, 1), hold('dog', 10, 2)];
    expect(canStartHold({ ...free, t: 20, holds }, 3, true)).toBe(false);
    expect(canStartHold({ ...free, t: 20, holds: holds.slice(0, 2) }, 3, true)).toBe(true);
  });

  it('първото пускане и Sim с canHold = false — не', () => {
    expect(canStartHold({ ...free, t: 5, holds: [] }, 3, false)).toBe(false);
    expect(canStartHold({ canHold: false, t: 5, holds: [] }, 3, true)).toBe(false);
  });

  it('при 1 задържане (MVP) след първото — не', () => {
    expect(canStartHold({ ...free, t: 20, holds: [hold('p1', 1, 1)] }, 1, true)).toBe(false);
  });
});

describe('лентата на времето и екранът "Край"', () => {
  it('всеки герой има свой етикет и цвят', () => {
    const colors = Object.values(HOLD_STYLE).map((s) => s.color);
    expect(new Set(colors).size).toBe(6);
  });

  it('списъкът задържания: герой, начало, секунди', () => {
    expect(holdListLines([hold('p1', 5, 1), hold('dog', 10.25, 3)])).toEqual([
      '1. Person 1: from 5.0 s, 1 s',
      '2. Dog: from 10.3 s, 3 s',
    ]);
    expect(holdListLines([])).toEqual(['No holds this run']);
  });
});
