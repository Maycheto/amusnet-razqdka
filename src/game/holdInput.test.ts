import { describe, expect, it } from 'vitest';
import { DT } from '../sim/config';
import { Sim } from '../sim/sim';
import type { ActiveId } from '../sim/types';
import { holdRingProgress, HoldInput } from './holdInput';

const TPS = Math.round(1 / DT);

// Натиска id на start сек., държи pressed сек. и пуска. Брои тиковете, в които е замразен
// и в които HoldRing се вижда, и кога идва HOLD_END.
function press(id: ActiveId, start: number, pressed: number) {
  const sim = new Sim();
  const input = new HoldInput();
  const downTick = Math.round(start * TPS);
  const upTick = downTick + Math.round(pressed * TPS);
  let frozen = 0;
  let ring = 0;
  let lastRing = -1;
  let holdEnd: number | undefined;
  for (let tick = 0; tick < 30 * TPS; tick++) {
    if (tick === downTick) expect(input.press(sim, id)).toBe(true);
    if (tick === upTick) input.release(sim);
    sim.step();
    const view = sim.state().entities.find((e) => e.id === id)!;
    if (view.frozen) frozen++;
    if (holdRingProgress(view) > 0) {
      ring++;
      lastRing = tick + 1;
    }
    holdEnd ??= sim.drainEvents().find((e) => e.type === 'HOLD_END')?.t;
  }
  return { frozen: frozen / TPS, ring: ring / TPS, lastRing: lastRing / TPS, holdEnd, input };
}

describe('HoldInput', () => {
  it('натиснато 1.5 сек. → замразен 2 сек.', () => {
    const r = press('p1', 1, 1.5);
    expect(r.frozen).toBeCloseTo(2, 6);
    expect(r.holdEnd).toBeCloseTo(3, 6);
    // Кръгът се вижда и след пускането (2.5 сек.), до закръглената секунда.
    expect(r.lastRing).toBeGreaterThan(2.5);
    expect(r.ring).toBeGreaterThanOrEqual(2 - 2 * DT);
  });

  it('натиснато 0.3 сек. → замразен 1 сек.', () => {
    const r = press('p1', 1, 0.3);
    expect(r.frozen).toBeCloseTo(1, 6);
    expect(r.holdEnd).toBeCloseTo(2, 6);
  });

  it('натиснато 5 сек. → пуска се само на 3.0, замразен 3 сек.', () => {
    const r = press('p1', 1, 5);
    expect(r.frozen).toBeCloseTo(3, 6);
    expect(r.holdEnd).toBeCloseTo(4, 6);
    expect(r.lastRing).toBeLessThanOrEqual(4);
    expect(r.input.current).toBeNull();
  });

  it('второ натискане докато се държи не започва ново задържане', () => {
    const sim = new Sim({ maxHolds: 3 });
    const input = new HoldInput();
    expect(input.press(sim, 'p1')).toBe(true);
    expect(input.press(sim, 'tree')).toBe(false);
    expect(input.current).toBe('p1');
    input.release(sim);
    expect(input.current).toBeNull();
  });

  it('отказано задържане (невидим автобус) не остава „държано“', () => {
    const sim = new Sim();
    const input = new HoldInput();
    expect(input.press(sim, 'bus')).toBe(false);
    expect(input.current).toBeNull();
  });
});
