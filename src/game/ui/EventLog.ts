// ============================================================
// src/game/ui/EventLog.ts
// Compact live log placed strictly in top-left corner
// ============================================================

import Phaser from 'phaser';
import type { SimEvent } from '../../sim/types';

export class EventLog {
  private panelBg: Phaser.GameObjects.Graphics;
  private headerText: Phaser.GameObjects.Text;
  private logTexts: Phaser.GameObjects.Text[] = [];
  private messages: Array<{ text: string; highlight: boolean }> = [];
  private seenEventKeys = new Set<string>();

  // Shifted and sized so it never clips Grandma's window at (262, 205)
  private readonly x = 8;
  private readonly y = 8;
  private readonly w = 205;
  private readonly h = 94;

  constructor(scene: Phaser.Scene) {
    this.panelBg = scene.add.graphics().setDepth(9100);

    this.panelBg.fillStyle(0x0f172a, 0.90);
    this.panelBg.fillRoundedRect(this.x, this.y, this.w, this.h, 6);
    this.panelBg.lineStyle(1, 0x334155, 1);
    this.panelBg.strokeRoundedRect(this.x, this.y, this.w, this.h, 6);

    this.headerText = scene.add
      .text(this.x + 8, this.y + 5, 'WHAT HAPPENED', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#94a3b8',
        fontStyle: 'bold',
      })
      .setDepth(9101);

    for (let i = 0; i < 5; i++) {
      const line = scene.add
        .text(this.x + 8, this.y + 17 + i * 15, '', {
          fontFamily: 'sans-serif',
          fontSize: '10px',
          color: '#e2e8f0',
        })
        .setDepth(9101);
      this.logTexts.push(line);
    }
  }

  public pushEvents(events: SimEvent[]): void {
    for (const ev of events) {
      const dedupKey = `${ev.type}_${ev.id ?? ''}_${Math.floor(ev.t)}`;
      if (this.seenEventKeys.has(dedupKey)) continue;
      this.seenEventKeys.add(dedupKey);

      const msg = this.formatEvent(ev);
      if (msg) {
        if (this.messages.length > 0 && this.messages[this.messages.length - 1].text === msg.text) {
          continue;
        }
        this.messages.push(msg);
        if (this.messages.length > 5) {
          this.messages.shift();
        }
      }
    }
    this.renderLines();
  }

  private formatEvent(ev: SimEvent): { text: string; highlight: boolean } | null {
    const timeStr = `[${ev.t.toFixed(1)}s]`;
    switch (ev.type) {
      case 'HOLD_START':
        return { text: `${timeStr} Holding ${ev.id}...`, highlight: false };
      case 'HOLD_END':
        return { text: `${timeStr} Released ${ev.id}`, highlight: false };
      case 'TREE_CRACK':
        return { text: `${timeStr} Tree cracking...`, highlight: false };
      case 'TREE_IMPACT':
        return { text: `${timeStr} The tree fell!`, highlight: false };
      case 'TREE_BONK_P1':
        return { text: `${timeStr} The tree hit Person 1!`, highlight: true };
      case 'P1_CLIMB_TRUNK':
        return { text: `${timeStr} Person 1 climbed tree`, highlight: false };
      case 'CUP_DROP':
        return { text: `${timeStr} Grandma dropped coffee`, highlight: false };
      case 'COFFEE_ON_P1':
        return { text: `${timeStr} Coffee on Person 1! ★`, highlight: true };
      case 'COFFEE_ON_BOY':
        return { text: `${timeStr} Coffee landed on boy`, highlight: false };
      case 'BOY_SLIPS':
        return { text: `${timeStr} Boy slipped on coffee!`, highlight: true };
      case 'BALL_ROLLS':
        return { text: `${timeStr} Ball rolled into road!`, highlight: false };
      case 'EMERGENCY_BRAKE':
        return { text: `${timeStr} ${ev.id ?? 'Car'} slammed brakes!`, highlight: true };
      case 'CRASH':
        return { text: `${timeStr} Crash on road! ★`, highlight: true };
      case 'MEET':
        return { text: `${timeStr} Person 1 & 2 met! ★`, highlight: true };
      case 'P1_BOARDED':
        return { text: `${timeStr} Person 1 caught bus`, highlight: false };
      case 'P1_MISSED_BUS':
        return { text: `${timeStr} Person 1 missed bus`, highlight: false };
      default:
        return null;
    }
  }

  private renderLines(): void {
    for (let i = 0; i < 5; i++) {
      const item = this.messages[i];
      if (item) {
        this.logTexts[i]
          .setText(item.text)
          .setColor(item.highlight ? '#facc15' : '#cbd5e1')
          .setFontStyle(item.highlight ? 'bold' : 'normal');
      } else {
        this.logTexts[i].setText('');
      }
    }
  }

  public reset(): void {
    this.messages = [];
    this.seenEventKeys.clear();
    this.renderLines();
  }

  public destroy(): void {
    this.panelBg.destroy();
    this.headerText.destroy();
    for (const t of this.logTexts) t.destroy();
  }
}
