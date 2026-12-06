import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../constants';

export default class GameOverScene extends Phaser.Scene {
  constructor() { super('GameOverScene'); }

  init(data: { score: number; money: number }) {
    this.data.set('score', data.score ?? 0);
    this.data.set('money', data.money ?? 0);
  }

  create() {
    const score = this.data.get('score') as number;
    const money = this.data.get('money') as number;

    this.add.graphics()
      .fillStyle(0x000000, 0.85)
      .fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 120, 'WASTED', {
      fontSize: '80px',
      fontFamily: 'monospace',
      color: '#FF0000',
      stroke: '#880000',
      strokeThickness: 6,
    }).setOrigin(0.5);

    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 20, `SCORE: ${score}`, {
      fontSize: '28px', fontFamily: 'monospace', color: '#FFD700',
    }).setOrigin(0.5);

    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 20, `MONEY: $${money}`, {
      fontSize: '24px', fontFamily: 'monospace', color: '#44ff44',
    }).setOrigin(0.5);

    const restart = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 90, '[ PRESS ENTER TO PLAY AGAIN ]', {
      fontSize: '20px', fontFamily: 'monospace', color: '#ffffff',
    }).setOrigin(0.5);

    this.tweens.add({ targets: restart, alpha: 0, duration: 600, yoyo: true, repeat: -1 });

    this.input.keyboard?.on('keydown-ENTER', () => {
      this.scene.start('GameScene');
    });
    this.input.keyboard?.on('keydown-SPACE', () => {
      this.scene.start('GameScene');
    });
    this.input.on('pointerdown', () => this.scene.start('GameScene'));
  }
}
