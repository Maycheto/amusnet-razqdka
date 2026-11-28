// ============================================================
// src/sim/mockSim.ts
// Deterministic simulation implementing SimApi & calibrated geometry
// ============================================================

import type {
  ActiveId,
  EntityId,
  EntityView,
  Hold,
  SimApi,
  SimEvent,
  SimState,
} from './types';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

interface Point {
  x: number;
  y: number;
}

function pointOnPath(points: Point[], dist: number): { pt: Point; dirAngle: number } {
  if (points.length === 0) return { pt: { x: 0, y: 0 }, dirAngle: 0 };
  if (points.length === 1 || dist <= 0) {
    const p0 = points[0];
    const p1 = points[1] ?? p0;
    return { pt: { ...p0 }, dirAngle: Math.atan2(p1.y - p0.y, p1.x - p0.x) };
  }

  let remaining = dist;
  for (let i = 0; i < points.length - 1; i++) {
    const pA = points[i];
    const pB = points[i + 1];
    const segLen = Math.hypot(pB.x - pA.x, pB.y - pA.y);
    if (remaining <= segLen) {
      const frac = segLen > 0 ? remaining / segLen : 0;
      return {
        pt: {
          x: lerp(pA.x, pB.x, frac),
          y: lerp(pA.y, pB.y, frac),
        },
        dirAngle: Math.atan2(pB.y - pA.y, pB.x - pA.x),
      };
    }
    remaining -= segLen;
  }

  const last = points[points.length - 1];
  const prev = points[points.length - 2];
  return { pt: { ...last }, dirAngle: Math.atan2(last.y - prev.y, last.x - prev.x) };
}

function angleToDir(angleRad: number): 'ul' | 'ur' | 'dl' | 'dr' {
  const deg = (angleRad * 180) / Math.PI;
  if (deg >= 0 && deg < 90) return 'dr';
  if (deg >= 90 && deg <= 180) return 'dl';
  if (deg < 0 && deg >= -90) return 'ur';
  return 'ul';
}

export class MockSim implements SimApi {
  private currentTick = 0; // Each tick = 1/60s
  private holds: Hold[] = [];
  private activeHold: { id: ActiveId; startT: number } | null = null;
  private queuedEvents: SimEvent[] = [];
  private emittedOnce = new Set<string>();

  private stars = {
    hair: false,
    crash: false,
    meet: false,
  };

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.currentTick = 0;
    this.holds = [];
    this.activeHold = null;
    this.queuedEvents = [];
    this.emittedOnce.clear();
    this.stars = { hair: false, crash: false, meet: false };
  }

  public step(): void {
    if (this.currentTick >= 30 * 60) return;

    this.currentTick++;
    const t = this.currentTick / 60;

    // Auto-release at 3.0s max hold
    if (this.activeHold) {
      const pressTime = t - this.activeHold.startT;
      if (pressTime >= 3.0) {
        this.endHold(this.activeHold.id);
      }
    }

    this.evaluateTriggers(t);
  }

  public state(): SimState {
    const t = Math.min(30, this.currentTick / 60);
    const entities = this.buildEntities(t);

    const busClearedT = this.getBusClearedCrosswalkTime();
    const redStart = busClearedT + 1.5;
    const redEnd = redStart + 8.0;
    const light: 'green' | 'red' = t >= redStart && t < redEnd ? 'red' : 'green';

    return {
      t,
      light,
      entities,
      holds: [...this.holds],
      stars: { ...this.stars },
      canHold: this.holds.length === 0,
    };
  }

  public drainEvents(): SimEvent[] {
    const events = this.queuedEvents;
    this.queuedEvents = [];
    return events;
  }

  public beginHold(id: ActiveId): boolean {
    if (this.holds.length > 0 || this.activeHold !== null) {
      return false;
    }
    const t = this.currentTick / 60;
    this.activeHold = { id, startT: t };
    this.queuedEvents.push({ t, type: 'HOLD_START', id });
    return true;
  }

  public endHold(id: ActiveId): void {
    if (!this.activeHold || this.activeHold.id !== id) return;

    const t = this.currentTick / 60;
    const pressTime = t - this.activeHold.startT;
    const dur = Math.min(3, Math.max(1, Math.ceil(pressTime))) as 1 | 2 | 3;

    this.holds.push({ id, start: this.activeHold.startT, dur });
    this.activeHold = null;

    this.queuedEvents.push({ t, type: 'HOLD_END', id });
  }

  // ---------------------------------------------------------------------------
  // One-shot Event Dispatcher
  // ---------------------------------------------------------------------------
  private emitOnce(t: number, type: SimEvent['type'], id?: EntityId): void {
    const key = `${type}_${id ?? ''}`;
    if (!this.emittedOnce.has(key)) {
      this.emittedOnce.add(key);
      this.queuedEvents.push({ t, type, id });
    }
  }

  private getEffectiveHold(id: ActiveId): { start: number; dur: number } | null {
    const committed = this.holds.find((h) => h.id === id);
    if (committed) return committed;
    if (this.activeHold && this.activeHold.id === id) {
      const t = this.currentTick / 60;
      return { start: this.activeHold.startT, dur: t - this.activeHold.startT };
    }
    return null;
  }

  private getLocalTime(id: ActiveId, globalT: number): number {
    const hold = this.getEffectiveHold(id);
    if (!hold) return globalT;
    if (globalT < hold.start) return globalT;

    if (this.activeHold && this.activeHold.id === id) {
      return hold.start;
    }

    const resumeT = hold.start + hold.dur;
    if (globalT < resumeT) {
      return hold.start;
    }
    return globalT - hold.dur;
  }

  private isEntityFrozen(id: ActiveId, globalT: number): boolean {
    const hold = this.getEffectiveHold(id);
    if (!hold) return false;
    if (this.activeHold && this.activeHold.id === id) {
      return globalT >= hold.start;
    }
    return globalT >= hold.start && globalT < hold.start + hold.dur;
  }

  private getHoldProgress(id: ActiveId, globalT: number): number {
    if (this.activeHold && this.activeHold.id === id) {
      return Math.min(3, Math.max(0, globalT - this.activeHold.startT));
    }
    return 0;
  }

  private getBusClearedCrosswalkTime(): number {
    const busHold = this.getEffectiveHold('bus');
    if (busHold && busHold.start < 11.0) {
      return 11.0 + busHold.dur;
    }
    return 11.0;
  }

  // ---------------------------------------------------------------------------
  // Trigger Evaluation
  // ---------------------------------------------------------------------------
  private evaluateTriggers(t: number): void {
    const treeLt = this.getLocalTime('tree', t);
    const p1Lt = this.getLocalTime('p1', t);
    const grannyLt = this.getLocalTime('granny', t);

    // Tree events
    if (treeLt >= 6.4 && treeLt < 7.2) {
      this.emitOnce(t, 'TREE_CRACK', 'tree');
    }
    if (treeLt >= 7.2) {
      this.emitOnce(t, 'TREE_IMPACT', 'tree');
    }

    // P1 reaches area under Grandma's window
    if (p1Lt >= 8.8) {
      this.emitOnce(t, 'P1_UNDER_WINDOW', 'p1');
      if (grannyLt >= 9.4) {
        this.emitOnce(t, 'CUP_DROP', 'granny');
      }
    }

    // Coffee landing
    const coffeeFallTime = 10.0 + (this.getEffectiveHold('granny')?.dur ?? 0);
    if (t >= coffeeFallTime && !this.emittedOnce.has('coffee_landed')) {
      this.emittedOnce.add('coffee_landed');

      const treeHeld1 = this.holds.some((h) => h.id === 'tree' && h.dur >= 1 && h.start <= 7.1);
      const p1HeldAtWindow = this.holds.some(
        (h) => h.id === 'p1' && h.start >= 8.8 && h.start <= 9.6
      );

      if (treeHeld1 || p1HeldAtWindow) {
        // Star 1: Morning Hairdo
        this.stars.hair = true;
        this.emitOnce(t, 'COFFEE_ON_P1', 'p1');
        this.emitOnce(t, 'STAR');
      } else {
        const p1EarlyHold = this.holds.some(
          (h) =>
            h.id === 'p1' &&
            h.dur >= 1 &&
            ((h.start >= 0 && h.start <= 6.1) || (h.start >= 7.2 && h.start <= 8.8))
        );
        const grannyHeld1 = this.holds.some(
          (h) => h.id === 'granny' && h.dur >= 1 && h.start >= 8.0 && h.start <= 9.4
        );

        if (p1EarlyHold || grannyHeld1) {
          // Boy slips on coffee -> car crash
          this.emitOnce(t + 0.5, 'BOY_SLIPS', 'boy');
          this.emitOnce(t + 0.7, 'BALL_ROLLS', 'ball');
          this.emitOnce(t + 1.2, 'EMERGENCY_BRAKE', 'D1');
          this.emitOnce(t + 1.5, 'CRASH', 'D2');
          this.emitOnce(t + 1.5, 'STAR');
          this.stars.crash = true;
        } else {
          this.emitOnce(t, 'PUDDLE', 'puddle');
        }
      }
    }

    // Dog chain reaction: Dog held 2s -> D3 emergency brakes -> D4 crashes!
    const dogHeld2 = this.holds.some((h) => h.id === 'dog' && h.dur === 2 && h.start <= 19.4);
    if (dogHeld2 && t >= 20.2 && !this.stars.crash) {
      this.stars.crash = true;
      this.emitOnce(t, 'DOG_RUNS', 'dog');
      this.emitOnce(t + 0.3, 'EMERGENCY_BRAKE', 'D3');
      this.emitOnce(t + 0.6, 'CRASH', 'D4');
      this.emitOnce(t + 0.6, 'STAR');
    }

    // Bus chain reaction: Bus held 2-3s -> meet at stop
    const busHeld2 = this.holds.some((h) => h.id === 'bus' && h.dur >= 2 && h.start <= 11.0);
    const p1MissedBusLate = this.holds.some(
      (h) => h.id === 'p1' && h.dur >= 2 && h.start >= 11.5 && h.start <= 19.3
    );
    const p1TreeBonk = this.holds.some(
      (h) => h.id === 'p1' && h.dur >= 2 && h.start >= 0 && h.start <= 5.1
    );

    if (t >= 21.4 && (busHeld2 || p1MissedBusLate || p1TreeBonk)) {
      if (!this.stars.meet) {
        this.stars.meet = true;
        this.emitOnce(t, 'MEET', 'p1');
        this.emitOnce(t, 'STAR');
      }
    }

    if (t >= 18.8 && t < 19.3 && !busHeld2 && !p1MissedBusLate && !p1TreeBonk && !this.stars.crash) {
      this.emitOnce(t, 'P1_BOARDED', 'p1');
    } else if (t >= 20.0 && (this.stars.crash || busHeld2 || p1MissedBusLate || p1TreeBonk)) {
      this.emitOnce(t, 'P1_MISSED_BUS', 'p1');
    }
  }

  // ---------------------------------------------------------------------------
  // Build Entities at Time t (Calibrated to Real bg.png)
  // ---------------------------------------------------------------------------
  private buildEntities(t: number): EntityView[] {
    const list: EntityView[] = [];

    const p1Lt = this.getLocalTime('p1', t);
    const treeLt = this.getLocalTime('tree', t);
    const grannyLt = this.getLocalTime('granny', t);
    const busLt = this.getLocalTime('bus', t);
    const p2Lt = this.getLocalTime('p2', t);
    const dogLt = this.getLocalTime('dog', t);

    // 1. TREE at TREE_BASE (715, 545)
    // Rotates clockwise from 0 to 75 deg around base, crashing canopy onto Lane D (915, 525)
    let treeAngle = 0;
    if (treeLt >= 6.4 && treeLt < 7.2) {
      const frac = (treeLt - 6.4) / 0.8;
      treeAngle = frac * 75;
    } else if (treeLt >= 7.2) {
      treeAngle = 75;
    }
    list.push({
      id: 'tree',
      x: 715,
      y: 545,
      anim: 'idle',
      dir: 'dl',
      visible: true,
      frozen: this.isEntityFrozen('tree', t),
      angle: treeAngle,
      holdProgress: this.getHoldProgress('tree', t),
    });

    // 2. GRANNY in window sill at (262, 205)
    let grannyAnim = 'idle';
    if (p1Lt >= 8.8 && grannyLt >= 8.8 && grannyLt < 9.4) {
      grannyAnim = 'lean';
    } else if (grannyLt >= 9.4) {
      grannyAnim = 'shocked';
    }
    list.push({
      id: 'granny',
      x: 262,
      y: 205,
      anim: grannyAnim,
      dir: 'dl',
      visible: true,
      frozen: this.isEntityFrozen('granny', t),
      holdProgress: this.getHoldProgress('granny', t),
    });

    // 3. CUP: falls from GRANNY_WINDOW (262, 205) down to W (485, 325)
    const cupStartTime = 9.4 + (this.getEffectiveHold('granny')?.dur ?? 0);
    const cupEndTime = cupStartTime + 0.6;
    if (t >= cupStartTime && t < cupEndTime) {
      const frac = (t - cupStartTime) / 0.6;
      list.push({
        id: 'cup',
        x: lerp(262, 485, frac),
        y: lerp(205, 325, frac),
        anim: 'fall',
        dir: 'dl',
        visible: true,
        frozen: false,
      });
    }

    // 4. PUDDLE: forms at W (485, 325) on the sidewalk
    if (t >= cupEndTime) {
      list.push({
        id: 'puddle',
        x: 485,
        y: 325,
        anim: 'fresh',
        dir: 'dl',
        visible: true,
        frozen: false,
      });
    }

    // 5. PERSON 1 (p1)
    // Path 1: BENCH (390, 625) -> PARK_EXIT (675, 560) -> W (485, 325) -> CW_L (605, 365)
    // Path 2: CW_L (605, 365) -> across zebra stripes to CW_R (865, 215) -> STOP (885, 175)
    const p1Path1: Point[] = [
      { x: 390, y: 625 },
      { x: 675, y: 560 },
      { x: 485, y: 325 },
      { x: 605, y: 365 },
    ];
    const p1Path2: Point[] = [
      { x: 605, y: 365 },
      { x: 865, y: 215 },
      { x: 885, y: 175 },
    ];

    let p1X = 390;
    let p1Y = 625;
    let p1Dir: 'ul' | 'ur' | 'dl' | 'dr' = 'dl';
    let p1Anim = 'sit';

    if (p1Lt < 2.0) {
      p1X = 390;
      p1Y = 625;
      p1Anim = 'sit';
      p1Dir = 'dl';
    } else if (p1Lt < 2.5) {
      p1X = 390;
      p1Y = 625;
      p1Anim = 'idle';
      p1Dir = 'ur';
    } else {
      const walkTime = p1Lt - 2.5;
      const dist1 = walkTime * 58;
      const totalLen1 = 570;

      const isStartled = p1Lt >= 7.2 && p1Lt < 8.2 && !this.holds.some((h) => h.id === 'tree');

      if (dist1 < totalLen1) {
        const { pt, dirAngle } = pointOnPath(p1Path1, dist1);
        p1X = pt.x;
        p1Y = pt.y;
        p1Dir = angleToDir(dirAngle);
        p1Anim = isStartled ? 'startle' : 'walk';
      } else {
        const redStart = this.getBusClearedCrosswalkTime() + 1.5;
        const canCross = t >= redStart && !this.stars.crash;

        if (!canCross) {
          p1X = 605;
          p1Y = 365;
          p1Dir = 'ur';
          p1Anim = 'idle';
        } else {
          const crossingWalkTime = (t - redStart) * 58;
          const { pt, dirAngle } = pointOnPath(p1Path2, crossingWalkTime);
          p1X = pt.x;
          p1Y = pt.y;
          p1Dir = angleToDir(dirAngle);
          p1Anim = 'walk';

          if (crossingWalkTime >= 340) {
            p1X = 885;
            p1Y = 175;
            p1Dir = 'dl';
            p1Anim = t >= 19.3 && !this.stars.meet ? 'sad' : 'idle';
          }
        }
      }
    }

    if (this.stars.hair && t >= 10.0) {
      p1Anim = 'dazed';
    }

    const p1Visible = !(t >= 19.3 && !this.stars.meet && !this.stars.crash);
    list.push({
      id: 'p1',
      x: p1X,
      y: p1Y,
      anim: p1Anim,
      dir: p1Dir,
      visible: p1Visible,
      frozen: this.isEntityFrozen('p1', t),
      holdProgress: this.getHoldProgress('p1', t),
    });

    // 6. PERSON 2 (p2)
    // Walks on right tiled sidewalk: (1030, 330) -> STOP (885, 175) -> P2_TOP (765, 50) -> talks on phone -> walks back down past STOP
    let p2X = 1030;
    let p2Y = 330;
    let p2Dir: 'ul' | 'ur' | 'dl' | 'dr' = 'ul';
    let p2Anim = 'walk';

    if (p2Lt < 8.8) {
      const frac = p2Lt / 8.8;
      p2X = lerp(1030, 765, frac);
      p2Y = lerp(330, 50, frac);
      p2Dir = 'ul';
      p2Anim = 'walk';
    } else if (p2Lt < 19.5) {
      p2X = 765;
      p2Y = 50;
      p2Dir = 'dl';
      p2Anim = 'phone';
    } else {
      const frac = (p2Lt - 19.5) / 10.5;
      p2X = lerp(765, 1030, frac);
      p2Y = lerp(50, 330, frac);
      p2Dir = 'dr';
      p2Anim = 'walk';
    }
    list.push({
      id: 'p2',
      x: p2X,
      y: p2Y,
      anim: p2Anim,
      dir: p2Dir,
      visible: true,
      frozen: this.isEntityFrozen('p2', t),
      holdProgress: this.getHoldProgress('p2', t),
    });

    // 7. BOY
    // Walks strictly along left tiled sidewalk: (60, 395) -> W (485, 325) -> CW_L (605, 365) -> PARK_ENTRY (765, 590)
    const boyPath: Point[] = [
      { x: 60, y: 395 },
      { x: 485, y: 325 },
      { x: 605, y: 365 },
      { x: 765, y: 590 },
    ];
    const boyDist = t * 45;
    const { pt: boyPt } = pointOnPath(boyPath, boyDist);

    let boyAnim = 'walk';
    if (this.stars.crash && t >= 10.5 && t < 12.5) {
      boyAnim = 'slip';
    } else if (this.stars.crash && t >= 12.5 && t < 13.5) {
      boyAnim = 'flinch';
    }
    list.push({
      id: 'boy',
      x: boyPt.x,
      y: boyPt.y,
      anim: boyAnim,
      dir: 'dr',
      visible: true,
      frozen: false,
    });

    // 8. BALL
    if (this.stars.crash && t >= 10.7) {
      const rollFrac = Math.min(1, (t - 10.7) / 1.5);
      list.push({
        id: 'ball',
        x: lerp(485, 710, rollFrac),
        y: lerp(325, 390, rollFrac),
        anim: 'roll',
        dir: 'dl',
        visible: true,
        frozen: false,
        angle: (t * 360) % 360,
      });
    }

    // 9. DOG
    // Starts sitting on right sidewalk at DOG_START (895, 225)
    // At t=18.0, runs across crosswalk: (895, 225) -> CW_R (865, 215) -> CW_L (605, 365) -> PARK_EXIT (675, 560) -> BENCH (390, 625)
    const dogPath: Point[] = [
      { x: 895, y: 225 },
      { x: 865, y: 215 },
      { x: 605, y: 365 },
      { x: 675, y: 560 },
      { x: 390, y: 625 },
    ];
    let dogX = 895;
    let dogY = 225;
    let dogAnim = 'sit';
    let dogDir: 'ul' | 'ur' | 'dl' | 'dr' = 'dl';

    if (dogLt < 18.0) {
      dogX = 895;
      dogY = 225;
      dogAnim = 'sit';
      dogDir = 'dl';
    } else {
      const runDist = (dogLt - 18.0) * 160;
      const { pt, dirAngle } = pointOnPath(dogPath, runDist);
      dogX = pt.x;
      dogY = pt.y;
      dogDir = angleToDir(dirAngle);
      dogAnim = 'run';
    }
    list.push({
      id: 'dog',
      x: dogX,
      y: dogY,
      anim: dogAnim,
      dir: dogDir,
      visible: true,
      frozen: this.isEntityFrozen('dog', t),
      holdProgress: this.getHoldProgress('dog', t),
    });

    // 10. BUS on Lane U (right lane: (1222, 720) -> (567, 0))
    // Stops at BUS_DOCK (825, 225) beside shelter
    let busVisible = false;
    let busX = 1350;
    let busY = 750;
    if (busLt >= 4.5) {
      busVisible = true;
      if (busLt < 11.2) {
        const driveFrac = Math.max(0, Math.min(1, (busLt - 5.2) / 6.0));
        busX = lerp(1222, 825, driveFrac);
        busY = lerp(720, 225, driveFrac);
      } else if (busLt < 20.5) {
        busX = 825;
        busY = 225;
      } else {
        const departFrac = (busLt - 20.5) / 5.0;
        busX = lerp(825, 400, departFrac);
        busY = lerp(225, -250, departFrac);
      }
    }
    list.push({
      id: 'bus',
      x: busX,
      y: busY,
      anim: 'drive',
      dir: 'ul',
      visible: busVisible,
      frozen: this.isEntityFrozen('bus', t),
      holdProgress: this.getHoldProgress('bus', t),
    });

    // 11. TRAFFIC LIGHT at LIGHT (930, 250) on right tiled sidewalk
    const redStart = this.getBusClearedCrosswalkTime() + 1.5;
    const isRed = t >= redStart && t < redStart + 8.0;
    list.push({
      id: 'light',
      x: 930,
      y: 250,
      anim: isRed ? 'red' : 'green',
      dir: 'dl',
      visible: true,
      frozen: false,
    });

    // 12. CARS ON LANE D (Left lane: top-left (397, 0) -> bottom-right (1052, 720))
    // D0: passes t in [1.5, 6.0]
    const d0T = t - 1.5;
    if (d0T >= 0 && d0T <= 5.0) {
      const frac = d0T / 5.0;
      list.push({
        id: 'D0',
        x: lerp(397, 1052, frac),
        y: lerp(0, 720, frac),
        anim: 'drive',
        dir: 'dr',
        visible: true,
        frozen: false,
      });
    }

    // D1 & D2: Lane D, arrive at crosswalk at t ≈ 11.375
    if (t >= 7.5 && t <= 25.0) {
      const baseFrac = (t - 7.5) / 6.0;
      let d1X = lerp(397, 1052, baseFrac);
      let d1Y = lerp(0, 720, baseFrac);
      let d2X = d1X - 75;
      let d2Y = d1Y - 82;
      let d1Anim = 'drive';
      let d2Anim = 'drive';

      if (this.stars.crash && t >= 11.5) {
        d1X = 735;
        d1Y = 370;
        d2X = 660;
        d2Y = 290;
        d1Anim = 'crashed';
        d2Anim = 'crashed';
      }

      list.push({
        id: 'D1',
        x: d1X,
        y: d1Y,
        anim: d1Anim,
        dir: 'dr',
        visible: true,
        frozen: false,
      });
      list.push({
        id: 'D2',
        x: d2X,
        y: d2Y,
        anim: d2Anim,
        dir: 'dr',
        visible: true,
        frozen: false,
      });
    }

    // D3 & D4: Lane D, arrive at t ≈ 20.88
    if (t >= 16.5 && t <= 30.0) {
      const baseFrac = (t - 16.5) / 6.0;
      let d3X = lerp(397, 1052, baseFrac);
      let d3Y = lerp(0, 720, baseFrac);
      let d4X = d3X - 75;
      let d4Y = d3Y - 82;
      let d3Anim = 'drive';
      let d4Anim = 'drive';

      if (this.stars.crash && t >= 20.5 && dogLt >= 18.0) {
        d3X = 790;
        d3Y = 430;
        d4X = 720;
        d4Y = 355;
        d3Anim = 'crashed';
        d4Anim = 'crashed';
      }

      list.push({
        id: 'D3',
        x: d3X,
        y: d3Y,
        anim: d3Anim,
        dir: 'dr',
        visible: true,
        frozen: false,
      });
      list.push({
        id: 'D4',
        x: d4X,
        y: d4Y,
        anim: d4Anim,
        dir: 'dr',
        visible: true,
        frozen: false,
      });
    }

    // U1: Lane U (right lane: bottom-right (1222, 720) -> top-left (567, 0))
    if (t >= 0 && t <= 4.5) {
      const frac = t / 4.5;
      list.push({
        id: 'U1',
        x: lerp(1222, 567, frac),
        y: lerp(720, 0, frac),
        anim: 'drive',
        dir: 'ul',
        visible: true,
        frozen: false,
      });
    }

    return list;
  }
}
