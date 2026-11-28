// Звездите се пазят между пусканията (раздел 2.1). R не ги нулира.
import type { SimState } from '../sim/types';

export type Stars = SimState['stars'];

export class StarStore {
  private won: Stars = { hair: false, crash: false, meet: false };

  // Добавя звездите от текущото пускане и връща натрупаните.
  add(run: Stars): Stars {
    this.won = {
      hair: this.won.hair || run.hair,
      crash: this.won.crash || run.crash,
      meet: this.won.meet || run.meet,
    };
    return this.stars;
  }

  get stars(): Stars {
    return { ...this.won };
  }

  get count(): number {
    return Object.values(this.won).filter(Boolean).length;
  }
}
