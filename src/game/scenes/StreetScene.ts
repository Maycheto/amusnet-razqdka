import Phaser from 'phaser';

export class StreetScene extends Phaser.Scene {
  constructor() {
    super('StreetScene');
  }

  create(): void {
    const { width, height } = this.scale;

    this.cameras.main.setBackgroundColor('#808080');

    this.add.rectangle(width / 2, height / 2, 200, 120, 0xe8743b);

    this.add
      .text(width / 2, height / 2 + 100, 'StreetScene', {
        fontFamily: 'sans-serif',
        fontSize: '32px',
        color: '#ffffff',
      })
      .setOrigin(0.5);
  }
}
