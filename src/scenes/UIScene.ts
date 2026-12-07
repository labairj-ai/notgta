import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, MAX_WANTED } from '../constants';
import type { GameState } from './GameScene';
import type GameScene from './GameScene';

// Fixed button hit zones
const SHOOT_BTN = { x: 555, y: 545, r: 44 };
const F_BTN     = { x: 460, y: 490, r: 34 };
const JOY_RADIUS = 65;  // max thumb travel
const JOY_DEAD   = 0.15; // deadzone

export default class UIScene extends Phaser.Scene {
  // ── HUD ──────────────────────────────────────────────────────────────────
  private healthBar!: Phaser.GameObjects.Graphics;
  private healthBg!: Phaser.GameObjects.Graphics;
  private wantedStars: Phaser.GameObjects.Text[] = [];
  private moneyText!: Phaser.GameObjects.Text;
  private ammoText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private modeText!: Phaser.GameObjects.Text;
  private damageOverlay!: Phaser.GameObjects.Graphics;

  // ── Mobile controls ──────────────────────────────────────────────────────
  private joyBaseGfx!: Phaser.GameObjects.Graphics;
  private joyThumbGfx!: Phaser.GameObjects.Graphics;
  private shootBtnGfx!: Phaser.GameObjects.Graphics;
  private fBtnGfx!: Phaser.GameObjects.Graphics;

  private joyActive = false;
  private joyPid = -1;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyX = 0; // -1..1
  private joyY = 0; // -1..1
  private thumbScreenX = 0;
  private thumbScreenY = 0;

  private shootActive = false;
  private fBtnDown = false; // tracks press state so we emit edge only

  constructor() { super({ key: 'UIScene', active: false }); }

  create() {
    // ── Damage overlay ──────────────────────────────────────────────────
    this.damageOverlay = this.add.graphics().setDepth(100);

    // ── Health bar ──────────────────────────────────────────────────────
    this.healthBg = this.add.graphics().setDepth(20);
    this.healthBg.fillStyle(0x333333);
    this.healthBg.fillRect(10, 10, 154, 18);
    this.healthBg.lineStyle(1, 0x666666);
    this.healthBg.strokeRect(10, 10, 154, 18);

    this.healthBar = this.add.graphics().setDepth(21);
    this.add.text(14, 11, 'HP', { fontSize: '12px', fontFamily: 'monospace', color: '#ffffff' }).setDepth(22);

    // ── Wanted stars ────────────────────────────────────────────────────
    for (let i = 0; i < MAX_WANTED; i++) {
      this.wantedStars.push(
        this.add.text(10 + i * 24, 34, '★', {
          fontSize: '20px', fontFamily: 'monospace', color: '#333333',
        }).setDepth(20)
      );
    }

    // ── Money / score ───────────────────────────────────────────────────
    this.moneyText = this.add.text(10, 60, '$0', {
      fontSize: '16px', fontFamily: 'monospace', color: '#44ff44',
      stroke: '#000000', strokeThickness: 2,
    }).setDepth(20);
    this.scoreText = this.add.text(10, 80, 'SCORE: 0', {
      fontSize: '14px', fontFamily: 'monospace', color: '#ffff44',
      stroke: '#000000', strokeThickness: 2,
    }).setDepth(20);

    // ── Mode / ammo (top-left stacked, away from joystick zone) ─────────
    this.modeText = this.add.text(10, 100, '[ IN CAR ]', {
      fontSize: '13px', fontFamily: 'monospace', color: '#ffaa44',
      stroke: '#000000', strokeThickness: 2,
    }).setDepth(20);
    this.ammoText = this.add.text(10, 118, 'GUN: 40', {
      fontSize: '13px', fontFamily: 'monospace', color: '#88ddff',
      stroke: '#000000', strokeThickness: 2,
    }).setDepth(20);

    // ── Minimap border ──────────────────────────────────────────────────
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

    // ── Mobile controls ──────────────────────────────────────────────────
    this.joyBaseGfx  = this.add.graphics().setDepth(60);
    this.joyThumbGfx = this.add.graphics().setDepth(61);
    this.shootBtnGfx = this.add.graphics().setDepth(60);
    this.fBtnGfx     = this.add.graphics().setDepth(60);
    this.drawButtons(false, false);

    // Button labels (inside buttons)
    this.add.text(F_BTN.x, F_BTN.y, 'CAR', {
      fontSize: '14px', fontFamily: 'monospace', color: '#ffffff',
      stroke: '#000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(62);
    this.add.text(SHOOT_BTN.x, SHOOT_BTN.y, 'FIRE', {
      fontSize: '15px', fontFamily: 'monospace', color: '#ffffff',
      stroke: '#000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(62);

    // Static joystick zone hint (bottom-left)
    const joyHint = this.add.graphics().setDepth(59);
    joyHint.lineStyle(2, 0xffffff, 0.2);
    joyHint.strokeCircle(100, GAME_HEIGHT - 100, JOY_RADIUS);
    joyHint.fillStyle(0xffffff, 0.05);
    joyHint.fillCircle(100, GAME_HEIGHT - 100, JOY_RADIUS);
    this.add.text(100, GAME_HEIGHT - 100, '🕹', {
      fontSize: '28px',
    }).setOrigin(0.5).setDepth(59).setAlpha(0.4);

    // ── Pointer events ───────────────────────────────────────────────────
    this.input.on('pointerdown',    this.onDown,    this);
    this.input.on('pointermove',    this.onMove,    this);
    this.input.on('pointerup',      this.onUp,      this);
    this.input.on('pointerupoutside', this.onUp,    this);

    // ── Game state listener ──────────────────────────────────────────────
    const gs = this.scene.get('GameScene') as GameScene;
    gs.events.on('stateUpdate', (state: GameState) => this.updateHUD(state));

    // ── Init registry ───────────────────────────────────────────────────
    this.game.registry.set('mobileJoy',    { x: 0, y: 0 });
    this.game.registry.set('mobileShoot',  false);
    this.game.registry.set('mobileFPress', false);
  }

  // ── Every frame: push controls to registry + redraw thumb ─────────────
  update() {
    this.game.registry.set('mobileJoy',   { x: this.joyX, y: this.joyY });
    this.game.registry.set('mobileShoot', this.shootActive);

    // Redraw joystick thumb
    this.joyThumbGfx.clear();
    if (this.joyActive) {
      this.joyThumbGfx.fillStyle(0xffffff, 0.85);
      this.joyThumbGfx.fillCircle(this.thumbScreenX, this.thumbScreenY, 28);
      this.joyThumbGfx.lineStyle(2, 0xFFD700, 0.9);
      this.joyThumbGfx.strokeCircle(this.thumbScreenX, this.thumbScreenY, 28);
    }
  }

  // ── Pointer handlers ──────────────────────────────────────────────────
  private onDown(ptr: Phaser.Input.Pointer) {
    const { x, y } = ptr;

    // F button
    if (this.inCircle(x, y, F_BTN)) {
      if (!this.fBtnDown) {
        this.fBtnDown = true;
        this.game.registry.set('mobileFPress', true);
        this.drawButtons(this.shootActive, true);
      }
      return;
    }

    // Shoot button
    if (this.inCircle(x, y, SHOOT_BTN)) {
      this.shootActive = true;
      this.drawButtons(true, this.fBtnDown);
      return;
    }

    // Joystick zone: left half, bottom 60%
    if (x < GAME_WIDTH / 2 && !this.joyActive) {
      this.joyActive   = true;
      this.joyPid      = ptr.id;
      this.joyOriginX  = x;
      this.joyOriginY  = y;
      this.thumbScreenX = x;
      this.thumbScreenY = y;
      this.joyX = 0; this.joyY = 0;

      // Draw base ring
      this.joyBaseGfx.clear();
      this.joyBaseGfx.lineStyle(3, 0xffffff, 0.35);
      this.joyBaseGfx.strokeCircle(x, y, JOY_RADIUS);
      this.joyBaseGfx.fillStyle(0xffffff, 0.07);
      this.joyBaseGfx.fillCircle(x, y, JOY_RADIUS);
    }
  }

  private onMove(ptr: Phaser.Input.Pointer) {
    if (!this.joyActive || ptr.id !== this.joyPid) return;
    const dx = ptr.x - this.joyOriginX;
    const dy = ptr.y - this.joyOriginY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const clamped = Math.min(dist, JOY_RADIUS);
    const angle = Math.atan2(dy, dx);

    this.thumbScreenX = this.joyOriginX + Math.cos(angle) * clamped;
    this.thumbScreenY = this.joyOriginY + Math.sin(angle) * clamped;

    const raw = clamped / JOY_RADIUS;
    this.joyX = Math.abs(dx / (dist || 1)) * raw > JOY_DEAD ? Math.cos(angle) * raw : 0;
    this.joyY = Math.abs(dy / (dist || 1)) * raw > JOY_DEAD ? Math.sin(angle) * raw : 0;
  }

  private onUp(ptr: Phaser.Input.Pointer) {
    const { x, y } = ptr;

    // Release joystick
    if (this.joyActive && ptr.id === this.joyPid) {
      this.joyActive = false;
      this.joyX = 0; this.joyY = 0;
      this.joyBaseGfx.clear();
      this.joyThumbGfx.clear();
    }

    // Release shoot
    if (this.inCircle(x, y, SHOOT_BTN) || this.shootActive) {
      this.shootActive = false;
      this.drawButtons(false, this.fBtnDown);
    }

    // Release F
    if (this.fBtnDown && (this.inCircle(x, y, F_BTN) || ptr.id !== this.joyPid)) {
      this.fBtnDown = false;
      this.drawButtons(this.shootActive, false);
    }
  }

  // ── Draw fixed buttons ────────────────────────────────────────────────
  private drawButtons(shootPressed: boolean, fPressed: boolean) {
    // Shoot button
    this.shootBtnGfx.clear();
    this.shootBtnGfx.fillStyle(0xcc0000, shootPressed ? 1.0 : 0.75);
    this.shootBtnGfx.fillCircle(SHOOT_BTN.x, SHOOT_BTN.y, SHOOT_BTN.r);
    this.shootBtnGfx.lineStyle(3, 0xff4444, 1.0);
    this.shootBtnGfx.strokeCircle(SHOOT_BTN.x, SHOOT_BTN.y, SHOOT_BTN.r);

    // F button
    this.fBtnGfx.clear();
    this.fBtnGfx.fillStyle(0xcc6600, fPressed ? 1.0 : 0.75);
    this.fBtnGfx.fillCircle(F_BTN.x, F_BTN.y, F_BTN.r);
    this.fBtnGfx.lineStyle(3, 0xffaa00, 1.0);
    this.fBtnGfx.strokeCircle(F_BTN.x, F_BTN.y, F_BTN.r);
  }

  private inCircle(x: number, y: number, btn: { x: number; y: number; r: number }) {
    const dx = x - btn.x, dy = y - btn.y;
    return dx * dx + dy * dy <= btn.r * btn.r;
  }

  // ── HUD update ────────────────────────────────────────────────────────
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

    // Shoot button label changes with mode
    this.drawButtons(this.shootActive, this.fBtnDown);

    // Damage flash
    const flash = (this.scene.get('GameScene') as GameScene).getDamageFlash();
    this.damageOverlay.clear();
    if (flash > 0) {
      this.damageOverlay.fillStyle(0xff0000, flash * 0.4);
      this.damageOverlay.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }
  }
}
