// ============================================================
// src/game/ui/StarsPanel.ts
// Top-right objectives panel showing the 3 star tasks in English
// ============================================================

import Phaser from 'phaser';

export class StarsPanel {
  private panelBg: Phaser.GameObjects.Graphics;
  private headerText: Phaser.GameObjects.Text;
  private holdsText: Phaser.GameObjects.Text;
  private taskLines: Phaser.GameObjects.Text[] = [];

  private readonly x = 860;
  private readonly y = 16;
  private readonly w = 404;
  private readonly h = 96;

  private readonly TASKS = [
    { key: 'hair', text: 'Morning Hairdo: Grandma coffee on Person 1' },
    { key: 'crash', text: 'Traffic Jam: Cause a car crash' },
    { key: 'meet', text: 'Chance Encounter: Person 1 & 2 meet' },
  ] as const;

  constructor(scene: Phaser.Scene) {
    this.panelBg = scene.add.graphics().setDepth(9100);

    // Rounded background card
    this.panelBg.fillStyle(0x0f172a, 0.85);
    this.panelBg.fillRoundedRect(this.x, this.y, this.w, this.h, 8);
    this.panelBg.lineStyle(1, 0x334155, 1);
    this.panelBg.strokeRoundedRect(this.x, this.y, this.w, this.h, 8);

    this.headerText = scene.add
      .text(this.x + 12, this.y + 8, 'OBJECTIVES', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#94a3b8',
        fontStyle: 'bold',
      })
      .setDepth(9101);

    // Брояч на задържанията ("Holds: 1/3") вдясно на заглавния ред.
    this.holdsText = scene.add
      .text(this.x + this.w - 12, this.y + 8, '', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#38bdf8',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0)
      .setDepth(9101);

    this.TASKS.forEach((task, i) => {
      const line = scene.add
        .text(this.x + 12, this.y + 26 + i * 21, `[ ] ${task.text}`, {
          fontFamily: 'sans-serif',
          fontSize: '12px',
          color: '#cbd5e1',
        })
        .setDepth(9101);
      this.taskLines.push(line);
    });
  }

  public update(stars: { hair: boolean; crash: boolean; meet: boolean }): void {
    const statuses = [stars.hair, stars.crash, stars.meet];
    this.TASKS.forEach((task, i) => {
      const done = statuses[i];
      if (done) {
        this.taskLines[i]
          .setText(`[★] ${task.text}`)
          .setColor('#facc15')
          .setFontStyle('bold');
      } else {
        this.taskLines[i]
          .setText(`[☆] ${task.text}`)
          .setColor('#94a3b8')
          .setFontStyle('normal');
      }
    });
  }

  public setHolds(text: string): void {
    this.holdsText.setText(text);
  }

  public destroy(): void {
    this.panelBg.destroy();
    this.headerText.destroy();
    this.holdsText.destroy();
    for (const line of this.taskLines) line.destroy();
  }
}
