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

  constructor() { super({ key: 'UIScene', active: false }); }

  create() {
    this.damageOverlay = this.add.graphics().setDepth(100);

    // Health bar background
    this.healthBg = this.add.graphics().setDepth(20);
    this.healthBg.fillStyle(0x333333);
    this.healthBg.fillRect(10, 10, 154, 18);
    this.healthBg.lineStyle(1, 0x666666);
    this.healthBg.strokeRect(10, 10, 154, 18);

    this.healthBar = this.add.graphics().setDepth(21);
    this.add.text(14, 11, 'HP', {
      fontSize: '12px', fontFamily: 'monospace', color: '#ffffff',
    }).setDepth(22);

    // Wanted stars
    for (let i = 0; i < MAX_WANTED; i++) {
      this.wantedStars.push(
        this.add.text(10 + i * 24, 34, '★', {
          fontSize: '20px', fontFamily: 'monospace', color: '#333333',
        }).setDepth(20)
      );
    }

    // Money / score
    this.moneyText = this.add.text(10, 60, '$0', {
      fontSize: '16px', fontFamily: 'monospace', color: '#44ff44',
      stroke: '#000000', strokeThickness: 2,
    }).setDepth(20);
    this.scoreText = this.add.text(10, 80, 'SCORE: 0', {
      fontSize: '14px', fontFamily: 'monospace', color: '#ffff44',
      stroke: '#000000', strokeThickness: 2,
    }).setDepth(20);

    // Mode / ammo
    this.modeText = this.add.text(10, 100, '[ IN CAR ]', {
      fontSize: '13px', fontFamily: 'monospace', color: '#ffaa44',
      stroke: '#000000', strokeThickness: 2,
    }).setDepth(20);
    this.ammoText = this.add.text(10, 118, 'GUN: 40', {
      fontSize: '13px', fontFamily: 'monospace', color: '#88ddff',
      stroke: '#000000', strokeThickness: 2,
    }).setDepth(20);

    // Minimap border
    const mmW = 192, mmH = 192;
    const mmX = GAME_WIDTH - mmW - 4, mmY = GAME_HEIGHT - mmH - 4;
    const mmBorder = this.add.graphics().setDepth(30);
    mmBorder.lineStyle(2, 0xffffff, 0.8);
    mmBorder.strokeRect(mmX - 1, mmY - 1, mmW + 2, mmH + 2);
    mmBorder.lineStyle(1, 0xFFD700, 0.6);
    mmBorder.strokeRect(mmX - 2, mmY - 2, mmW + 4, mmH + 4);
    this.add.text(mmX + mmW / 2, mmY - 14, 'MAP', {
      fontSize: '11px', fontFamily: 'monospace', color: '#aaaaaa',
    }).setOrigin(0.5).setDepth(30);

    // Listen for state updates from GameScene
    const gs = this.scene.get('GameScene') as GameScene;
    gs.events.on('stateUpdate', (state: GameState) => this.updateHUD(state));
  }

  private updateHUD(state: GameState) {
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

    this.moneyText.setText(`$${state.money}`);
    this.scoreText.setText(`SCORE: ${state.score}`);
    this.ammoText.setText(state.ammo > 0 ? `GUN: ${state.ammo}` : 'NO AMMO');
    this.ammoText.setColor(state.ammo > 0 ? '#88ddff' : '#ff4444');
    this.modeText.setText(state.inCar ? '[ IN CAR ]' : '[ ON FOOT ]');

    // Damage flash
    const flash = (this.scene.get('GameScene') as GameScene).getDamageFlash();
    this.damageOverlay.clear();
    if (flash > 0) {
      this.damageOverlay.fillStyle(0xff0000, flash * 0.4);
      this.damageOverlay.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }
  }
}
