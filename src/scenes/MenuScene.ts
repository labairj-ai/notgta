import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../constants';

export default class MenuScene extends Phaser.Scene {
  constructor() { super('MenuScene'); }

  create() {
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x000000, 0x000000, 0x111133, 0x111133, 1);
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Title
    this.add.text(GAME_WIDTH / 2, 100, 'NOT GTA', {
      fontSize: '72px',
      fontFamily: 'monospace',
      color: '#FFD700',
      stroke: '#000000',
      strokeThickness: 6,
    }).setOrigin(0.5);

    this.add.text(GAME_WIDTH / 2, 165, 'TOP-DOWN CITY CHAOS', {
      fontSize: '20px',
      fontFamily: 'monospace',
      color: '#aaaaaa',
    }).setOrigin(0.5);

    // Controls
    const controls = [
      ['W / ↑', 'Accelerate'],
      ['S / ↓', 'Brake / Reverse'],
      ['A / ←  D / →', 'Steer'],
      ['F', 'Enter / Exit Car'],
      ['SPACE', 'Shoot (on foot)'],
      ['SHIFT', 'Shoot from car (drive-by)'],
    ];

    const panelX = GAME_WIDTH / 2 - 220;
    let y = 240;

    this.add.text(GAME_WIDTH / 2, y - 30, 'CONTROLS', {
      fontSize: '18px', fontFamily: 'monospace', color: '#FFD700',
    }).setOrigin(0.5);

    controls.forEach(([key, action]) => {
      this.add.text(panelX, y, key, {
        fontSize: '14px', fontFamily: 'monospace', color: '#88ddff',
      });
      this.add.text(panelX + 230, y, action, {
        fontSize: '14px', fontFamily: 'monospace', color: '#eeeeee',
      });
      y += 26;
    });

    // Tips
    y += 10;
    const tips = [
      '★ Run over pedestrians to raise your WANTED level',
      '★ Pick up weapons, health, and money on the streets',
      '★ Police will chase you — survive as long as you can!',
    ];
    tips.forEach(tip => {
      this.add.text(GAME_WIDTH / 2, y, tip, {
        fontSize: '13px', fontFamily: 'monospace', color: '#ffaa44',
      }).setOrigin(0.5);
      y += 22;
    });

    // Start button
    const startBtn = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT - 70, '[ TAP HERE OR PRESS ENTER TO START ]', {
      fontSize: '22px',
      fontFamily: 'monospace',
      color: '#ffffff',
      stroke: '#FFD700',
      strokeThickness: 2,
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    // Invisible full-canvas tap target so any tap on the game area starts
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0)
      .setInteractive();

    // Blink
    this.tweens.add({
      targets: startBtn,
      alpha: 0,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Linear',
    });

    let started = false;
    const startGame = () => {
      if (started) return;
      started = true;
      this.scene.start('GameScene');
    };
    this.input.on('pointerdown', startGame);
    this.input.keyboard?.on('keydown-ENTER', startGame);
    this.input.keyboard?.on('keydown-SPACE', startGame);
  }
}
