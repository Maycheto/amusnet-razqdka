import { describe, expect, it } from 'vitest';
import { Sim } from '../sim/sim';
import type { ActiveId } from '../sim/types';
import { HoldInput } from './holdInput';
import { canStartHold, MAX_HOLDS } from './holds';

// Пуска Sim до t (в секунди) и проверява на всеки тик, че UI-то (canStartHold) казва
// същото като Sim (canHold): нов клик е възможен точно когато Sim го приема.
function runTo(sim: Sim, t: number, maxHolds: number): void {
  while (sim.state().t < t - 1e-9) {
    sim.step();
    const state = sim.state();
    expect(canStartHold(state, maxHolds, true)).toBe(state.canHold);
  }
}

// Натиска id на start сек. и пуска след pressed сек.
function hold(sim: Sim, input: HoldInput, id: ActiveId, start: number, pressed: number, maxHolds: number): boolean {
  runTo(sim, start, maxHolds);
  const ok = input.press(sim, id);
  runTo(sim, start + pressed, maxHolds);
  input.release(sim);
  return ok;
}

describe('до 3 последователни задържания с истинската Sim', () => {
  it('три задържания едно след друго на различни герои минават, четвъртото не', () => {
    const sim = new Sim({ maxHolds: MAX_HOLDS });
    const input = new HoldInput();
    expect(hold(sim, input, 'p1', 1, 0.5, MAX_HOLDS)).toBe(true);
    expect(hold(sim, input, 'tree', 3, 1.5, MAX_HOLDS)).toBe(true);
    expect(hold(sim, input, 'granny', 6, 0.2, MAX_HOLDS)).toBe(true);
    runTo(sim, 8, MAX_HOLDS);
    expect(sim.state().holds).toEqual([
      { id: 'p1', start: 1, dur: 1 },
      { id: 'tree', start: 3, dur: 2 },
      { id: 'granny', start: 6, dur: 1 },
    ]);
    expect(sim.drainEvents().filter((e) => e.type === 'HOLD_START')).toHaveLength(3);

    // Четвърто: Sim отказва, а UI-то не позволява клик.
    expect(canStartHold(sim.state(), MAX_HOLDS, true)).toBe(false);
    expect(sim.beginHold('dog')).toBe(false);
    expect(input.press(sim, 'dog')).toBe(false);
    expect(sim.state().holds).toHaveLength(3);
  });

  it('ново задържане, докато предишното е замразено, не започва', () => {
    const sim = new Sim({ maxHolds: MAX_HOLDS });
    const input = new HoldInput();
    // Пуснато на 1.3 → замразено до 2.0.
    expect(hold(sim, input, 'p1', 1, 0.3, MAX_HOLDS)).toBe(true);
    runTo(sim, 1.6, MAX_HOLDS);
    expect(sim.state().entities.find((e) => e.id === 'p1')!.frozen).toBe(true);
    expect(canStartHold(sim.state(), MAX_HOLDS, true)).toBe(false);
    expect(sim.beginHold('tree')).toBe(false);
    // След закръглената секунда може.
    runTo(sim, 2.1, MAX_HOLDS);
    expect(canStartHold(sim.state(), MAX_HOLDS, true)).toBe(true);
    expect(sim.beginHold('tree')).toBe(true);
  });

  it('докато бутонът е натиснат, второ задържане не започва', () => {
    const sim = new Sim({ maxHolds: MAX_HOLDS });
    const input = new HoldInput();
    runTo(sim, 1, MAX_HOLDS);
    expect(input.press(sim, 'p1')).toBe(true);
    runTo(sim, 1.5, MAX_HOLDS);
    expect(sim.beginHold('tree')).toBe(false);
    expect(input.press(sim, 'tree')).toBe(false);
  });

  it('при maxHolds 1 поведението е като досега: след едно задържане — нищо', () => {
    const sim = new Sim({ maxHolds: 1 });
    const input = new HoldInput();
    expect(hold(sim, input, 'p1', 1, 0.5, 1)).toBe(true);
    runTo(sim, 5, 1);
    expect(sim.state().canHold).toBe(false);
    expect(canStartHold(sim.state(), 1, true)).toBe(false);
    expect(sim.beginHold('tree')).toBe(false);
    expect(sim.state().holds).toEqual([{ id: 'p1', start: 1, dur: 1 }]);
  });

  it('по подразбиране Sim е с maxHolds 1', () => {
    const sim = new Sim();
    const input = new HoldInput();
    expect(hold(sim, input, 'p1', 1, 0.5, 1)).toBe(true);
    runTo(sim, 5, 1);
    expect(sim.beginHold('tree')).toBe(false);
  });
});
