// Тук, а не в src/sim/, защото src/sim не трябва да зависи от Vite.
import { MockSim } from './sim/mockSim';
import { Sim, type SimOptions } from './sim/sim';
import type { SimApi } from './sim/types';

// VITE_USE_MOCK_SIM=false → истинската Sim, иначе (true или липсва) → MockSim.
// holdsEnabled и maxHolds стигат до Sim; MockSim ги игнорира.
export function createSim(opts?: Pick<SimOptions, 'holdsEnabled' | 'maxHolds'>): SimApi {
  return import.meta.env.VITE_USE_MOCK_SIM === 'false' ? new Sim(opts) : new MockSim();
}
