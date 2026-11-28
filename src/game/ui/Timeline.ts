// ============================================================
// src/game/ui/Timeline.ts
// 0s-30s bottom timeline scrubber with hold bar and event markers
// ============================================================

import Phaser from 'phaser';
import type { Hold, SimEvent } from '../../sim/types';
import { HOLD_STYLE } from '../holds';

export class Timeline {
  private gfx: Phaser.GameObjects.Graphics;
  private pillGfx: Phaser.GameObjects.Graphics;
  private timeText: Phaser.GameObjects.Text;
  private legendText: Phaser.GameObjects.Text;

  private readonly barX = 140;
  private readonly barY = 668;
  private readonly barW = 1000;
  private readonly barH = 10;

  private recordedEvents: Array<{ t: number; color: number }> = [];
  // Етикетите на задържанията над лентата (по един на задържане, до MAX_HOLDS).
  private holdLabels: Phaser.GameObjects.Text[] = [];
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.gfx = scene.add.graphics().setDepth(9200);
    this.pillGfx = scene.add.graphics().setDepth(9200);

    // Subtle dark translucent pill behind the bottom hotkey text
    this.pillGfx.fillStyle(0x020617, 0.78);
    this.pillGfx.fillRoundedRect(640 - 275, 693, 550, 22, 6);
    this.pillGfx.lineStyle(1, 0x334155, 0.6);
    this.pillGfx.strokeRoundedRect(640 - 275, 693, 550, 22, 6);

    this.timeText = scene.add
      .text(this.barX - 10, this.barY + 5, '0.0s', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#f8fafc',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0.5)
      .setDepth(9201);

    this.legendText = scene.add
      .text(640, 704, 'R: Restart  |  Space: Pause  |  F: 2x Speed  |  D: Toggle Debug', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#e2e8f0',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(9201);
  }

  public recordEvents(events: SimEvent[]): void {
    for (const ev of events) {
      if (ev.type.includes('CRASH') || ev.type.includes('COFFEE_ON_P1') || ev.type.includes('MEET')) {
        this.recordedEvents.push({ t: ev.t, color: 0xfacc15 }); // Gold star event
      } else if (ev.type.includes('BRAKE') || ev.type.includes('SLIP') || ev.type.includes('BONK')) {
        this.recordedEvents.push({ t: ev.t, color: 0xef4444 }); // Alert event
      } else if (ev.type.includes('BOARD') || ev.type.includes('DROP')) {
        this.recordedEvents.push({ t: ev.t, color: 0x38bdf8 }); // Blue event
      }
    }
  }

  public update(t: number, holds: Hold[], activeHoldProgress?: { start: number; dur: number }): void {
    this.gfx.clear();

    const curT = Math.min(30, Math.max(0, t));
    this.timeText.setText(`${curT.toFixed(1)}s / 30.0s`);

    // 1. Background timeline track
    this.gfx.fillStyle(0x0f172a, 0.88);
    this.gfx.fillRoundedRect(this.barX, this.barY, this.barW, this.barH, 5);
    this.gfx.lineStyle(1, 0x334155, 1);
    this.gfx.strokeRoundedRect(this.barX, this.barY, this.barW, this.barH, 5);

    // 2. Second tick marks (every 5 seconds)
    for (let sec = 5; sec <= 25; sec += 5) {
      const tx = this.barX + (sec / 30) * this.barW;
      this.gfx.lineStyle(1, 0x475569, 0.6);
      this.gfx.lineBetween(tx, this.barY, tx, this.barY + this.barH);
    }

    // 3. Всички задържания на пускането, всяко с цвета и етикета на героя.
    holds.forEach((h, i) => {
      const { label, color } = HOLD_STYLE[h.id];
      const hx = this.barX + (Math.min(30, h.start) / 30) * this.barW;
      const hw = Math.max(4, (h.dur / 30) * this.barW);
      this.gfx.fillStyle(color, 0.9);
      this.gfx.fillRoundedRect(hx, this.barY - 3, hw, this.barH + 6, 4);
      this.gfx.lineStyle(1, 0xf8fafc, 0.9);
      this.gfx.strokeRoundedRect(hx, this.barY - 3, hw, this.barH + 6, 4);
      this.holdLabel(i)
        .setText(label)
        .setColor(`#${color.toString(16).padStart(6, '0')}`)
        .setPosition(hx, this.barY - 5)
        .setVisible(true);
    });
    for (let i = holds.length; i < this.holdLabels.length; i++) this.holdLabels[i].setVisible(false);

    // Active live hold
    if (activeHoldProgress) {
      const hx = this.barX + (Math.min(30, activeHoldProgress.start) / 30) * this.barW;
      const hw = Math.max(4, (activeHoldProgress.dur / 30) * this.barW);
      this.gfx.fillStyle(0x0ea5e9, 0.7);
      this.gfx.fillRoundedRect(hx, this.barY - 3, hw, this.barH + 6, 4);
    }

    // 4. Event markers on timeline
    for (const ev of this.recordedEvents) {
      const ex = this.barX + (Math.min(30, ev.t) / 30) * this.barW;
      this.gfx.fillStyle(ev.color, 1);
      this.gfx.fillCircle(ex, this.barY + this.barH / 2, 4);
    }

    // 5. Scrubber cursor
    const cursorX = this.barX + (curT / 30) * this.barW;
    this.gfx.fillStyle(0xf8fafc, 1);
    this.gfx.fillCircle(cursorX, this.barY + this.barH / 2, 6);
    this.gfx.lineStyle(2, 0x0284c7, 1);
    this.gfx.strokeCircle(cursorX, this.barY + this.barH / 2, 6);
  }

  private holdLabel(i: number): Phaser.GameObjects.Text {
    while (this.holdLabels.length <= i) {
      this.holdLabels.push(
        this.scene.add
          .text(0, 0, '', { fontFamily: 'monospace', fontSize: '11px', fontStyle: 'bold', stroke: '#000000', strokeThickness: 3 })
          .setOrigin(0, 1)
          .setDepth(9201),
      );
    }
    return this.holdLabels[i];
  }

  public reset(): void {
    for (const l of this.holdLabels) l.setVisible(false);
    this.recordedEvents = [];
    this.gfx.clear();
    this.timeText.setText('0.0s / 30.0s');
  }

  public destroy(): void {
    this.gfx.destroy();
    this.pillGfx.destroy();
    this.timeText.destroy();
    this.legendText.destroy();
    for (const l of this.holdLabels) l.destroy();
  }
}
