import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, MAX_WANTED } from '../constants';
import type { GameState } from './GameScene';
import type GameScene from './GameScene';

export default class UIScene extends Phaser.Scene {
  private healthBar!: Phaser.GameObjects.Graphics;
  private healthBg!: Phaser.GameObjects.Graphics;
  private wantedStars: Phaser.GameObjects.Text[] = [];
  private moneyText!: Phaser.GameObjects.Text;
  private ammoText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private modeText!: Phaser.GameObjects.Text;
  private damageOverlay!: Phaser.GameObjects.Graphics;
  private minimapBorder!: Phaser.GameObjects.Graphics;
  private gameScene!: GameScene;

  constructor() { super({ key: 'UIScene', active: false }); }

  init(data: { gameScene: GameScene }) {
    this.gameScene = data.gameScene;
  }

  create() {
    // Damage flash overlay
    this.damageOverlay = this.add.graphics();
    this.damageOverlay.setDepth(100);

    // Health bar background
    this.healthBg = this.add.graphics();
    this.healthBg.fillStyle(0x333333);
    this.healthBg.fillRect(10, 10, 154, 18);
    this.healthBg.lineStyle(1, 0x666666);
    this.healthBg.strokeRect(10, 10, 154, 18);
    this.healthBg.setDepth(20);

    // Health bar (red)
    this.healthBar = this.add.graphics().setDepth(21);

    // HP label
    this.add.text(14, 11, 'HP', {
      fontSize: '12px', fontFamily: 'monospace', color: '#ffffff',
    }).setDepth(22);

    // Wanted stars
    for (let i = 0; i < MAX_WANTED; i++) {
      const star = this.add.text(10 + i * 24, 34, '★', {
        fontSize: '20px', fontFamily: 'monospace', color: '#333333',
      }).setDepth(20);
      this.wantedStars.push(star);
    }

    // Money
    this.moneyText = this.add.text(10, 60, '$0', {
      fontSize: '16px', fontFamily: 'monospace', color: '#44ff44',
      stroke: '#000000', strokeThickness: 2,
    }).setDepth(20);

    // Score
    this.scoreText = this.add.text(10, 80, 'SCORE: 0', {
      fontSize: '14px', fontFamily: 'monospace', color: '#ffff44',
      stroke: '#000000', strokeThickness: 2,
    }).setDepth(20);

    // Ammo (bottom-left)
    this.ammoText = this.add.text(10, GAME_HEIGHT - 30, 'GUN: 40', {
      fontSize: '16px', fontFamily: 'monospace', color: '#88ddff',
      stroke: '#000000', strokeThickness: 2,
    }).setDepth(20);

    // Mode (bottom-left above ammo)
    this.modeText = this.add.text(10, GAME_HEIGHT - 50, '[ IN CAR ]', {
      fontSize: '14px', fontFamily: 'monospace', color: '#ffaa44',
      stroke: '#000000', strokeThickness: 2,
    }).setDepth(20);

    // Mini-map border
    const mmW = 192, mmH = 192;
    const mmX = GAME_WIDTH - mmW - 4, mmY = GAME_HEIGHT - mmH - 4;
    this.minimapBorder = this.add.graphics().setDepth(30);
    this.minimapBorder.lineStyle(2, 0xffffff, 0.8);
    this.minimapBorder.strokeRect(mmX - 1, mmY - 1, mmW + 2, mmH + 2);
    this.minimapBorder.fillStyle(0x000000, 0.3);
    this.minimapBorder.fillRect(mmX - 1, mmY - 1, mmW + 2, mmH + 2);
    this.minimapBorder.lineStyle(1, 0xFFD700, 0.6);
    this.minimapBorder.strokeRect(mmX - 2, mmY - 2, mmW + 4, mmH + 4);

    // Map label
    this.add.text(mmX + mmW / 2, mmY - 14, 'MAP', {
      fontSize: '11px', fontFamily: 'monospace', color: '#aaaaaa',
    }).setOrigin(0.5).setDepth(30);

    // Controls reminder (top right)
    this.add.text(GAME_WIDTH - 10, 10, 'F = Enter/Exit Car   SHIFT = Drive-by', {
      fontSize: '11px', fontFamily: 'monospace', color: '#888888',
      stroke: '#000000', strokeThickness: 1,
    }).setOrigin(1, 0).setDepth(20);

    // Listen for state updates from GameScene
    const gs = this.scene.get('GameScene') as GameScene;
    gs.events.on('stateUpdate', (state: GameState) => this.updateUI(state));
  }

  private updateUI(state: GameState) {
    // Health bar
    this.healthBar.clear();
    const hFrac = state.health / 100;
    const hColor = hFrac > 0.5 ? 0x44ff44 : hFrac > 0.25 ? 0xffaa00 : 0xff2222;
    this.healthBar.fillStyle(hColor);
    this.healthBar.fillRect(28, 11, Math.round(132 * hFrac), 16);

    // Wanted stars
    for (let i = 0; i < MAX_WANTED; i++) {
      this.wantedStars[i].setColor(i < state.wantedLevel ? '#ff4444' : '#333333');
    }

    // Text fields
    this.moneyText.setText(`$${state.money}`);
    this.scoreText.setText(`SCORE: ${state.score}`);
    this.ammoText.setText(state.ammo > 0 ? `GUN: ${state.ammo}` : 'NO AMMO');
    this.ammoText.setColor(state.ammo > 0 ? '#88ddff' : '#ff4444');
    this.modeText.setText(state.inCar ? '[ IN CAR ]' : '[ ON FOOT ]');

    // Damage flash
    const flash = this.scene.get('GameScene') instanceof Phaser.Scene
      ? (this.scene.get('GameScene') as GameScene).getDamageFlash()
      : 0;
    this.damageOverlay.clear();
    if (flash > 0) {
      this.damageOverlay.fillStyle(0xff0000, flash * 0.4);
      this.damageOverlay.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }
  }
}
