import Phaser from 'phaser';
import {
  TILE_SIZE, TILE_COUNT, BUILDING_COLORS,
  COLOR_ROAD, COLOR_ROAD_LINE, COLOR_SIDEWALK,
  COLOR_PLAYER_CAR, COLOR_COP_CAR, CIV_COLORS,
  CAR_W, CAR_H
} from '../constants';

export default class BootScene extends Phaser.Scene {
  constructor() { super('BootScene'); }

  create() {
    this.generateTileset();
    this.generateCarTextures();
    this.generatePedTextures();
    this.generatePickupTextures();
    this.generateBulletTexture();
    this.generateExplosionTexture();
    this.scene.start('MenuScene');
  }

  private generateTileset() {
    const W = TILE_SIZE * TILE_COUNT;
    const ct = this.textures.createCanvas('tileset', W, TILE_SIZE)!;
    const ctx = ct.getContext()!;

    const drawRoad = (tx: number) => {
      ctx.fillStyle = '#2a2a2a';
      ctx.fillRect(tx, 0, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = '#1e1e1e';
      ctx.fillRect(tx, 0, 1, TILE_SIZE);
      ctx.fillRect(tx + TILE_SIZE - 1, 0, 1, TILE_SIZE);
    };

    // Tile 1 (GID 1 → offset 0): plain road / intersection
    drawRoad(0);

    // Tile 2 (GID 2 → offset 32): road with horizontal center dash
    drawRoad(TILE_SIZE);
    ctx.fillStyle = '#e8c820';
    ctx.fillRect(TILE_SIZE + 2, TILE_SIZE / 2 - 1, 10, 2);
    ctx.fillRect(TILE_SIZE + 20, TILE_SIZE / 2 - 1, 10, 2);

    // Tile 3 (GID 3 → offset 64): road with vertical center dash
    drawRoad(TILE_SIZE * 2);
    ctx.fillStyle = '#e8c820';
    ctx.fillRect(TILE_SIZE * 2 + TILE_SIZE / 2 - 1, 2, 2, 10);
    ctx.fillRect(TILE_SIZE * 2 + TILE_SIZE / 2 - 1, 20, 2, 10);

    // Tile 4 (GID 4 → offset 96): sidewalk
    ctx.fillStyle = '#7a7a7a';
    ctx.fillRect(TILE_SIZE * 3, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#909090';
    ctx.fillRect(TILE_SIZE * 3, 0, TILE_SIZE, 1);
    ctx.fillRect(TILE_SIZE * 3, 0, 1, TILE_SIZE);
    ctx.fillStyle = '#686868';
    ctx.fillRect(TILE_SIZE * 3 + TILE_SIZE - 1, 0, 1, TILE_SIZE);
    ctx.fillRect(TILE_SIZE * 3, TILE_SIZE - 1, TILE_SIZE, 1);

    // Tiles 5-8 (GIDs 5-8): buildings A-D
    BUILDING_COLORS.forEach((color, i) => {
      const tx = TILE_SIZE * (4 + i);
      const r = (color >> 16) & 0xff;
      const g = (color >> 8) & 0xff;
      const b = color & 0xff;

      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(tx, 0, TILE_SIZE, TILE_SIZE);

      // Darker edge for 3D feel
      ctx.fillStyle = `rgba(0,0,0,0.3)`;
      ctx.fillRect(tx + TILE_SIZE - 3, 0, 3, TILE_SIZE);
      ctx.fillRect(tx, TILE_SIZE - 3, TILE_SIZE, 3);

      // Window grid
      ctx.fillStyle = `rgba(255,255,180,0.6)`;
      for (let wy = 4; wy < TILE_SIZE - 6; wy += 8) {
        for (let wx = 4; wx < TILE_SIZE - 6; wx += 8) {
          ctx.fillRect(tx + wx, wy, 4, 5);
        }
      }
    });

    ct.refresh();
  }

  private generateCarTextures() {
    // Player car (yellow)
    this.drawCar('car_player', COLOR_PLAYER_CAR, false);
    // Cop car (blue with roof light)
    this.drawCar('car_cop', COLOR_COP_CAR, true);
    // Civilian cars
    CIV_COLORS.forEach((color, i) => this.drawCar(`car_civ_${i}`, color, false));
  }

  private drawCar(key: string, color: number, isCop: boolean) {
    const g = this.make.graphics();

    // Shadow
    g.fillStyle(0x000000, 0.3);
    g.fillRect(2, 3, CAR_W, CAR_H);

    // Body
    g.fillStyle(color);
    g.fillRect(0, 0, CAR_W, CAR_H);

    // Windshields
    g.fillStyle(0x88ccff, 0.8);
    g.fillRect(2, 2, 10, CAR_H - 4);    // front windshield
    g.fillRect(CAR_W - 12, 2, 10, CAR_H - 4); // rear windshield

    // Headlights
    g.fillStyle(0xffffaa);
    g.fillRect(0, 1, 3, 4);
    g.fillRect(0, CAR_H - 5, 3, 4);

    // Taillights
    g.fillStyle(0xff2222);
    g.fillRect(CAR_W - 3, 1, 3, 4);
    g.fillRect(CAR_W - 3, CAR_H - 5, 3, 4);

    // Roof rack for cop
    if (isCop) {
      g.fillStyle(0xffffff);
      g.fillRect(10, 4, 16, CAR_H - 8);
      g.fillStyle(0xff0000);
      g.fillRect(10, 4, 8, 4);
      g.fillStyle(0x0000ff);
      g.fillRect(18, 4, 8, 4);
    }

    g.generateTexture(key, CAR_W + 2, CAR_H + 3);
    g.destroy();
  }

  private generatePedTextures() {
    // Regular pedestrian — blue jacket, brown skin
    const pg = this.make.graphics();
    pg.fillStyle(0x885533);
    pg.fillRect(5, 0, 6, 6);  // head
    pg.fillStyle(0x4455aa);
    pg.fillRect(4, 6, 8, 8);  // body
    pg.fillStyle(0x885533);
    pg.fillRect(3, 14, 4, 6); // legs
    pg.fillRect(9, 14, 4, 6);
    pg.generateTexture('ped', 16, 20);
    pg.destroy();

    // Cop pedestrian — dark navy, gold badge
    const cg = this.make.graphics();
    cg.fillStyle(0xddbb99);
    cg.fillRect(5, 0, 6, 6);
    cg.fillStyle(0x1133aa);
    cg.fillRect(4, 6, 8, 8);
    cg.fillStyle(0x1133aa);
    cg.fillRect(3, 14, 4, 6);
    cg.fillRect(9, 14, 4, 6);
    cg.fillStyle(0xffdd00);
    cg.fillRect(7, 7, 3, 3);  // badge
    cg.generateTexture('cop_ped', 16, 20);
    cg.destroy();

    // Player on-foot — clearly the protagonist:
    //   light skin, orange-red jacket, dark jeans, white sneakers
    const pp = this.make.graphics();
    // Hair (dark cap/hair)
    pp.fillStyle(0x221100);
    pp.fillRect(4, 0, 8, 2);
    // Head (light skin)
    pp.fillStyle(0xffcc99);
    pp.fillRect(5, 1, 6, 5);
    // Jacket (bright orange-red — unmistakable protagonist colour)
    pp.fillStyle(0xff5500);
    pp.fillRect(3, 6, 10, 9);
    // Jacket stripe down center
    pp.fillStyle(0xffffff);
    pp.fillRect(7, 7, 2, 7);
    // Dark jeans
    pp.fillStyle(0x223366);
    pp.fillRect(3, 15, 4, 5);
    pp.fillRect(9, 15, 4, 5);
    // White sneakers
    pp.fillStyle(0xffffff);
    pp.fillRect(2, 18, 5, 2);
    pp.fillRect(9, 18, 5, 2);
    pp.generateTexture('player_ped', 16, 20);
    pp.destroy();
  }

  private generatePickupTextures() {
    // Health (red cross)
    const hg = this.make.graphics();
    hg.fillStyle(0xffffff);
    hg.fillCircle(10, 10, 10);
    hg.fillStyle(0xff2222);
    hg.fillRect(5, 8, 10, 4);
    hg.fillRect(8, 5, 4, 10);
    hg.generateTexture('pickup_health', 20, 20);
    hg.destroy();

    // Gun (gray)
    const gg = this.make.graphics();
    gg.fillStyle(0xdddddd);
    gg.fillRect(0, 6, 18, 6);  // barrel
    gg.fillRect(6, 10, 7, 8);  // grip
    gg.fillStyle(0x222222);
    gg.fillRect(0, 7, 2, 4);   // muzzle
    gg.generateTexture('pickup_gun', 20, 20);
    gg.destroy();

    // Money (dollar sign)
    const mg = this.make.graphics();
    mg.fillStyle(0x44cc44);
    mg.fillCircle(10, 10, 9);
    mg.fillStyle(0xffffff);
    mg.fillRect(9, 2, 2, 16);
    mg.fillRect(5, 5, 10, 3);
    mg.fillRect(5, 11, 10, 3);
    mg.generateTexture('pickup_money', 20, 20);
    mg.destroy();
  }

  private generateBulletTexture() {
    const bg = this.make.graphics();
    bg.fillStyle(0xffff88);
    bg.fillCircle(3, 3, 3);
    bg.generateTexture('bullet', 6, 6);
    bg.destroy();
  }

  private generateExplosionTexture() {
    // 4 frames of explosion: frame 0-3 at 32px each
    const eg = this.make.graphics();
    for (let f = 0; f < 4; f++) {
      const x = f * 32;
      const r = (f + 1) * 7;
      eg.fillStyle(0xff8800, 1 - f * 0.2);
      eg.fillCircle(x + 16, 16, r);
      eg.fillStyle(0xffff00, 0.8 - f * 0.2);
      eg.fillCircle(x + 16, 16, r * 0.6);
    }
    eg.generateTexture('explosion', 128, 32);
    eg.destroy();
  }
}
