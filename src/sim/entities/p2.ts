// Човек 2 (спецификация, раздел 4.6). Чете само lt('p2').
import { GEO, P2 as CFG } from '../config';
import { toScreen, type RoadPoint } from '../geometry';
import type { EntityView } from '../types';
import type { Entity, SimContext } from './entity';

export type P2State = 'up' | 'call' | 'down' | 'meet_talk';

const ANIM: Record<P2State, string> = { up: 'walk', call: 'phone', down: 'walk', meet_talk: 'talk' };

const EPS = 1e-9;

export class P2 implements Entity {
  readonly id = 'p2' as const;

  private state: P2State = 'up';
  private prevLt = 0;
  private s: number = CFG.START_S;

  private talkUntil = 0;
  private resumeTo: P2State = 'up';
  private pendingTalk: number | null = null;

  get current(): P2State {
    return this.state;
  }

  get position(): RoadPoint {
    return { s: this.s, q: CFG.Q };
  }

  // R12: спира за seconds сек. и после продължава оттам, където е бил.
  // Прилага се в началото на следващия update, като interrupt() на p1.
  talk(seconds: number): void {
    this.pendingTalk = seconds;
  }

  update(ctx: SimContext): void {
    if (ctx.isFrozen(this.id)) return;

    const lt = ctx.lt(this.id);
    const dt = lt - this.prevLt;
    this.prevLt = lt;

    if (this.pendingTalk !== null) {
      if (this.state !== 'meet_talk') this.resumeTo = this.state;
      this.state = 'meet_talk';
      this.talkUntil = lt + this.pendingTalk;
      this.pendingTalk = null;
      return;
    }

    switch (this.state) {
      case 'up':
        // От P2_START нагоре (s намалява) до P2_TOP.
        this.s = Math.max(GEO.P2_TOP_S, this.s - CFG.V * dt);
        if (this.s <= GEO.P2_TOP_S + EPS) this.state = 'call';
        break;
      case 'call':
        if (lt >= CFG.CALL_END_LT - EPS) this.state = 'down';
        break;
      case 'down':
        // Надолу по десния тротоар (s расте): STOP при ~21.4, CW_R при ~24.0.
        this.s += CFG.V * dt;
        break;
      case 'meet_talk':
        if (lt >= this.talkUntil - EPS) this.state = this.resumeTo;
        break;
    }
  }

  view(): EntityView {
    const { x, y } = toScreen(this.position);
    const dir = this.state === 'up' || this.state === 'call' ? 'ul' : 'dr';
    return { id: this.id, x, y, anim: ANIM[this.state], dir, visible: true, frozen: false };
  }
}
