import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSim } from './createSim';
import { MockSim } from './sim/mockSim';
import { Sim } from './sim/sim';

describe('createSim', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('VITE_USE_MOCK_SIM=false → Sim, holdsEnabled стига до нея', () => {
    vi.stubEnv('VITE_USE_MOCK_SIM', 'false');
    const watch = createSim({ holdsEnabled: false });
    expect(watch).toBeInstanceOf(Sim);
    expect(watch.state().canHold).toBe(false);
    expect(watch.beginHold('p1')).toBe(false);

    expect(createSim({ holdsEnabled: true }).state().canHold).toBe(true);
    expect(createSim().state().canHold).toBe(true);
  });

  it('VITE_USE_MOCK_SIM=false → maxHolds стига до Sim', () => {
    vi.stubEnv('VITE_USE_MOCK_SIM', 'false');
    // След едно приключило задържане: при maxHolds 1 не може повече, при 2 може.
    const after = (maxHolds: number) => {
      const sim = createSim({ holdsEnabled: true, maxHolds });
      sim.beginHold('p1');
      sim.endHold('p1');
      for (let i = 0; i < 61; i++) sim.step();
      return sim.state().canHold;
    };
    expect(after(1)).toBe(false);
    expect(after(2)).toBe(true);
  });

  it('VITE_USE_MOCK_SIM=true → MockSim, опциите се игнорират', () => {
    vi.stubEnv('VITE_USE_MOCK_SIM', 'true');
    const mock = createSim({ holdsEnabled: false });
    expect(mock).toBeInstanceOf(MockSim);
    expect(mock.state().canHold).toBe(true);
  });
});
