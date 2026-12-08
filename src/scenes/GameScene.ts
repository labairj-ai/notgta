import Phaser from 'phaser';
import {
  GAME_WIDTH, GAME_HEIGHT,
  TILE_SIZE, CITY_TILES, WORLD_SIZE,
  TILE_BUILDING_A, TILE_BUILDING_D,
  PLAYER_MAX_SPEED, PLAYER_ACCEL, PLAYER_BRAKE, PLAYER_TURN_SPEED, PLAYER_FOOT_SPEED,
  CAR_W, CAR_H,
  NPC_FOOT_SPEED, CIV_CAR_SPEED, COP_SPEED,
  NUM_PEDESTRIANS, NUM_CIV_CARS,
  WANTED_DECAY_RATE, HEAT_RUN_OVER_PED, HEAT_SHOOT_PED, HEAT_PER_STAR, MAX_WANTED,
  BULLET_SPEED, BULLET_DAMAGE, COP_SHOOT_RANGE, COP_SHOOT_RATE, CRASH_DAMAGE_MIN_SPEED,
  NUM_GUN_PICKUPS, NUM_HEALTH_PICKUPS, NUM_MONEY_PICKUPS, GUN_AMMO, HEALTH_RESTORE, MONEY_VALUE,
  CIV_COLORS,
} from '../constants';
import { generateCity, getTileTypeAt, randomRoadPos, randomSidewalkPos, TileType, type CityData } from '../city';
import { joyState, fireDown, consumeCarPress, enableMobileControls, disableMobileControls } from '../mobile-controls';

interface PedData {
  sprite: Phaser.GameObjects.Sprite;
  vx: number;
  vy: number;
  dirTimer: number;
  alive: boolean;
  fleeing: boolean;
}

interface CivCarData {
  sprite: Phaser.GameObjects.Sprite;
  angle: number;
  speed: number;
  turnCooldown: number;
}

interface CopData {
  sprite: Phaser.GameObjects.Sprite;
  health: number;
  shootTimer: number;
  alive: boolean;
  onFoot: boolean;
  footVx: number;
  footVy: number;
}

export interface GameState {
  health: number;
  money: number;
  ammo: number;
  wantedLevel: number;
  wantedHeat: number;
  score: number;
  inCar: boolean;
  gameOver: boolean;
}

export default class GameScene extends Phaser.Scene {
  private cityData!: CityData;
  private buildingLayer!: Phaser.Tilemaps.TilemapLayer;

  // Player
  private player!: Phaser.Physics.Arcade.Sprite;
  private playerAngle = 0;
  private playerSpeed = 0;
  private state: GameState = {
    health: 100, money: 0, ammo: 40, wantedLevel: 0,
    wantedHeat: 0, score: 0, inCar: true, gameOver: false,
  };

  // NPCs
  private peds: PedData[] = [];
  private civCars: CivCarData[] = [];
  private cops: CopData[] = [];

  // Bullets
  private bullets!: Phaser.Physics.Arcade.Group;
  private pickups!: Phaser.Physics.Arcade.StaticGroup;

  // Minimap dot
  private minimapPlayerDot!: Phaser.GameObjects.Graphics;
  private minimapCopDots!: Phaser.GameObjects.Graphics;

  // Player indicator arrow (floats above player)
  private playerArrow!: Phaser.GameObjects.Graphics;

  // Cop spawn timer
  private copSpawnTimer = 0;
  private shootCooldown = 0;
  private damageFlash = 0;

  // Input
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyF!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyShift!: Phaser.Input.Keyboard.Key;
  private keyFJustDown = false;

  constructor() { super('GameScene'); }

  create() {
    this.cityData = generateCity();
    this.createTilemap();
    this.createPlayer();
    this.createNPCs();
    this.createPickups();
    this.setupInput();
    this.setupMinimap();
    this.setupCollisions();
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    this.scene.launch('UIScene', { gameScene: this });
    enableMobileControls();
    this.events.once('shutdown', () => disableMobileControls());
  }

  // ─── Tilemap ──────────────────────────────────────────────────────────────
  private createTilemap() {
    const map = this.make.tilemap({
      data: this.cityData.tileIndices,
      tileWidth: TILE_SIZE,
      tileHeight: TILE_SIZE,
    });
    const tileset = map.addTilesetImage('tileset', 'tileset', TILE_SIZE, TILE_SIZE, 0, 0, 1)!;
    const layer = map.createLayer(0, tileset, 0, 0)!;
    layer.setCollisionBetween(TILE_BUILDING_A, TILE_BUILDING_D);
    this.buildingLayer = layer;
    this.physics.world.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
  }

  // ─── Player ───────────────────────────────────────────────────────────────
  private createPlayer() {
    const startPos = this.findRoadPos();
    this.player = this.physics.add.sprite(startPos.x, startPos.y, 'car_player');
    this.player.setDepth(10);
    this.player.setCircle(10, (CAR_W + 2) / 2 - 10, (CAR_H + 3) / 2 - 10);
    this.player.setDragX(0).setDragY(0);
    this.player.setCollideWorldBounds(true);
    this.state = { health: 100, money: 0, ammo: 40, wantedLevel: 0, wantedHeat: 0, score: 0, inCar: true, gameOver: false };
    this.playerAngle = 0;
    this.playerSpeed = 0;

    // Downward-pointing green arrow that floats above the player
    this.playerArrow = this.add.graphics().setDepth(16);
    this.playerArrow.fillStyle(0x44ff44, 0.95);
    this.playerArrow.lineStyle(1, 0x000000, 0.6);
    this.playerArrow.fillTriangle(-6, 0, 6, 0, 0, 10);
    this.playerArrow.strokeTriangle(-6, 0, 6, 0, 0, 10);
  }

  private findRoadPos() {
    return randomRoadPos(this.cityData.types);
  }

  // ─── NPCs ─────────────────────────────────────────────────────────────────
  private createNPCs() {
    // Pedestrians
    for (let i = 0; i < NUM_PEDESTRIANS; i++) {
      const pos = randomSidewalkPos(this.cityData.types);
      const sprite = this.add.sprite(pos.x, pos.y, 'ped').setDepth(8);
      this.peds.push({ sprite, vx: 0, vy: 0, dirTimer: 0, alive: true, fleeing: false });
    }

    // Civilian cars
    for (let i = 0; i < NUM_CIV_CARS; i++) {
      const pos = randomRoadPos(this.cityData.types);
      const colorIdx = i % CIV_COLORS.length;
      const angle = [0, Math.PI / 2, Math.PI, -Math.PI / 2][Phaser.Math.Between(0, 3)];
      const sprite = this.add.sprite(pos.x, pos.y, `car_civ_${colorIdx}`).setDepth(9);
      sprite.setRotation(angle);
      this.civCars.push({ sprite, angle, speed: CIV_CAR_SPEED, turnCooldown: 0 });
    }
  }

  // ─── Pickups ──────────────────────────────────────────────────────────────
  private createPickups() {
    this.pickups = this.physics.add.staticGroup();
    this.spawnPickups(NUM_GUN_PICKUPS, 'pickup_gun');
    this.spawnPickups(NUM_HEALTH_PICKUPS, 'pickup_health');
    this.spawnPickups(NUM_MONEY_PICKUPS, 'pickup_money');
  }

  private spawnPickups(count: number, key: string) {
    for (let i = 0; i < count; i++) {
      const pos = randomSidewalkPos(this.cityData.types);
      const pickup = this.pickups.create(pos.x, pos.y, key) as Phaser.Physics.Arcade.Image;
      pickup.setDepth(5);
      this.tweens.add({
        targets: pickup, y: pos.y - 4, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.InOut',
      });
    }
  }

  // ─── Input ────────────────────────────────────────────────────────────────
  private setupInput() {
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keyW = this.input.keyboard!.addKey('W');
    this.keyA = this.input.keyboard!.addKey('A');
    this.keyS = this.input.keyboard!.addKey('S');
    this.keyD = this.input.keyboard!.addKey('D');
    this.keyF = this.input.keyboard!.addKey('F');
    this.keySpace = this.input.keyboard!.addKey('SPACE');
    this.keyShift = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);
  }

  // ─── Minimap ──────────────────────────────────────────────────────────────
  private setupMinimap() {
    // Minimap camera: shows full city at reduced scale
    const mmW = 192, mmH = 192;
    const mmX = GAME_WIDTH - mmW - 4, mmY = GAME_HEIGHT - mmH - 4;
    const miniCam = this.cameras.add(mmX, mmY, mmW, mmH);
    miniCam.setZoom(mmW / WORLD_SIZE);
    miniCam.setScroll(0, 0);
    miniCam.setBackgroundColor(0x001a00);

    // Large dots visible at minimap zoom
    this.minimapPlayerDot = this.add.graphics().setDepth(50);
    this.minimapPlayerDot.fillStyle(0xFFD700);
    this.minimapPlayerDot.fillCircle(0, 0, 60);

    this.minimapCopDots = this.add.graphics().setDepth(50);

    // Hide large dots from main camera; minimap camera sees all world objects naturally
    this.cameras.main.ignore(this.minimapPlayerDot);
    this.cameras.main.ignore(this.minimapCopDots);
  }

  // ─── Collisions ───────────────────────────────────────────────────────────
  private setupCollisions() {
    this.bullets = this.physics.add.group({
      defaultKey: 'bullet',
      maxSize: 60,
      runChildUpdate: true,
    });

    // Player car vs buildings
    this.physics.add.collider(this.player, this.buildingLayer, () => {
      const spd = Math.abs(this.playerSpeed);
      if (spd > CRASH_DAMAGE_MIN_SPEED) {
        this.takeDamage(Math.floor((spd / PLAYER_MAX_SPEED) * 20));
      }
      this.playerSpeed *= -0.25;
    });

    // Player vs pickups
    this.physics.add.overlap(this.player, this.pickups, (_, pickup) => {
      this.collectPickup(pickup as Phaser.Physics.Arcade.Image);
    });

    // Bullets vs buildings
    this.physics.add.collider(this.bullets, this.buildingLayer, (bullet) => {
      (bullet as Phaser.Physics.Arcade.Sprite).destroy();
    });
  }

  // ─── Main Update ──────────────────────────────────────────────────────────
  update(_time: number, delta: number) {
    if (this.state.gameOver) return;
    const dt = delta / 1000;

    this.keyFJustDown = Phaser.Input.Keyboard.JustDown(this.keyF);

    // Consume mobile CAR press
    if (consumeCarPress()) this.keyFJustDown = true;

    const mobileShoot = fireDown;

    if (this.state.inCar) {
      this.updateCarDriving(dt);
      this.checkEnterExitCar();
      this.updateRunOverPeds();
      if ((Phaser.Input.Keyboard.JustDown(this.keyShift) || mobileShoot) && this.state.ammo > 0 && this.shootCooldown <= 0) {
        this.shootDriveby();
      }
    } else {
      this.updateFootMovement(dt);
      this.checkEnterExitCar();
      if ((Phaser.Input.Keyboard.JustDown(this.keySpace) || mobileShoot) && this.state.ammo > 0 && this.shootCooldown <= 0) {
        this.shootBullet(this.player.x, this.player.y, this.playerAngle);
        this.state.ammo--;
        this.shootCooldown = 350;
      }
    }

    this.shootCooldown -= delta;
    this.updatePeds(dt);
    this.updateCivCars(dt);
    this.updateCops(dt);
    this.updateWanted(dt);
    this.copSpawnTimer -= delta;
    this.checkCopSpawn();
    this.updateBullets();
    this.updateMinimapDots();
    this.damageFlash = Math.max(0, this.damageFlash - dt * 3);

    this.events.emit('stateUpdate', { ...this.state });
  }

  // ─── Car Driving ──────────────────────────────────────────────────────────
  private updateCarDriving(dt: number) {
    const jx = joyState.x, jy = joyState.y;
    const up    = this.cursors.up.isDown    || this.keyW.isDown || jy < -0.25;
    const down  = this.cursors.down.isDown  || this.keyS.isDown || jy >  0.25;
    const left  = this.cursors.left.isDown  || this.keyA.isDown || jx < -0.25;
    const right = this.cursors.right.isDown || this.keyD.isDown || jx >  0.25;

    if (up) {
      this.playerSpeed = Math.min(this.playerSpeed + PLAYER_ACCEL * dt, PLAYER_MAX_SPEED);
    } else if (down) {
      this.playerSpeed = Math.max(this.playerSpeed - PLAYER_BRAKE * dt, -PLAYER_MAX_SPEED * 0.4);
    } else {
      const friction = Math.abs(this.playerSpeed) > 20 ? 0.94 : 0.80;
      this.playerSpeed *= Math.pow(friction, dt * 60);
      if (Math.abs(this.playerSpeed) < 2) this.playerSpeed = 0;
    }

    if (Math.abs(this.playerSpeed) > 15) {
      const dir = this.playerSpeed > 0 ? 1 : -1;
      const speedRatio = Math.abs(this.playerSpeed) / PLAYER_MAX_SPEED;
      if (left) this.playerAngle -= PLAYER_TURN_SPEED * dt * speedRatio * dir;
      if (right) this.playerAngle += PLAYER_TURN_SPEED * dt * speedRatio * dir;
    }

    const vx = Math.cos(this.playerAngle) * this.playerSpeed;
    const vy = Math.sin(this.playerAngle) * this.playerSpeed;
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(vx, vy);
    this.player.setRotation(this.playerAngle);
  }

  // ─── Foot Movement ────────────────────────────────────────────────────────
  private updateFootMovement(dt: number) {
    const jx = joyState.x, jy = joyState.y;
    const up    = this.cursors.up.isDown    || this.keyW.isDown || jy < -0.25;
    const down  = this.cursors.down.isDown  || this.keyS.isDown || jy >  0.25;
    const left  = this.cursors.left.isDown  || this.keyA.isDown || jx < -0.25;
    const right = this.cursors.right.isDown || this.keyD.isDown || jx >  0.25;

    let vx = 0, vy = 0;
    // Analog foot movement from joystick
    if (Math.abs(jx) > 0.25 || Math.abs(jy) > 0.25) {
      vx = jx * PLAYER_FOOT_SPEED;
      vy = jy * PLAYER_FOOT_SPEED;
    } else {
      if (up)    vy = -PLAYER_FOOT_SPEED;
      if (down)  vy =  PLAYER_FOOT_SPEED;
      if (left)  vx = -PLAYER_FOOT_SPEED;
      if (right) vx =  PLAYER_FOOT_SPEED;
    }

    // Normalize diagonal
    if (vx !== 0 && vy !== 0) { vx *= 0.707; vy *= 0.707; }

    if (vx !== 0 || vy !== 0) {
      this.playerAngle = Math.atan2(vy, vx);
    }
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(vx, vy);
    this.player.setRotation(this.playerAngle);
    this.playerSpeed = 0;
  }

  // ─── Enter / Exit Car ─────────────────────────────────────────────────────
  private checkEnterExitCar() {
    if (!this.keyFJustDown) return;
    if (this.state.inCar) {
      // Exit car
      this.state.inCar = false;
      this.player.setTexture('player_ped');
      this.player.setCircle(6, 2, 4);
      this.playerSpeed = 0;
    } else {
      // Look for nearby civ car or stay in car spawned position
      this.state.inCar = true;
      this.player.setTexture('car_player');
      this.player.setCircle(10, (CAR_W + 2) / 2 - 10, (CAR_H + 3) / 2 - 10);
    }
  }

  // ─── Run Over Peds ────────────────────────────────────────────────────────
  private updateRunOverPeds() {
    if (!this.state.inCar || Math.abs(this.playerSpeed) < 50) return;
    const px = this.player.x, py = this.player.y;
    for (const ped of this.peds) {
      if (!ped.alive) continue;
      const dx = ped.sprite.x - px, dy = ped.sprite.y - py;
      if (dx * dx + dy * dy < 28 * 28) {
        this.killPed(ped);
      }
    }
  }

  private killPed(ped: PedData) {
    ped.alive = false;
    ped.sprite.setTint(0x880000);
    ped.sprite.setAlpha(0.5);
    this.addHeat(HEAT_RUN_OVER_PED);
    this.state.score += 10;
    this.time.delayedCall(4000, () => {
      ped.sprite.destroy();
    });
  }

  // ─── Pedestrians ──────────────────────────────────────────────────────────
  private updatePeds(dt: number) {
    const px = this.player.x, py = this.player.y;
    for (const ped of this.peds) {
      if (!ped.alive) continue;
      const sp = ped.sprite;
      ped.dirTimer -= dt;

      const dx = px - sp.x, dy = py - sp.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Flee from player car at speed
      if (dist < 100 && this.state.inCar && Math.abs(this.playerSpeed) > 40) {
        ped.fleeing = true;
        const len = Math.max(1, dist);
        ped.vx = -(dx / len) * NPC_FOOT_SPEED * 1.4;
        ped.vy = -(dy / len) * NPC_FOOT_SPEED * 1.4;
        ped.dirTimer = 0.5;
      } else if (ped.fleeing && dist > 150) {
        ped.fleeing = false;
      }

      if (!ped.fleeing && ped.dirTimer <= 0) {
        // Random direction
        const angle = Math.random() * Math.PI * 2;
        const spd = NPC_FOOT_SPEED * (0.5 + Math.random() * 0.5);
        ped.vx = Math.cos(angle) * spd;
        ped.vy = Math.sin(angle) * spd;
        ped.dirTimer = 1 + Math.random() * 2;
      }

      const nx = sp.x + ped.vx * dt;
      const ny = sp.y + ped.vy * dt;

      // Only walk on non-building tiles
      const tileAtNext = getTileTypeAt(this.cityData.types, nx, ny);
      if (tileAtNext !== TileType.BUILDING) {
        sp.x = Phaser.Math.Clamp(nx, 0, WORLD_SIZE);
        sp.y = Phaser.Math.Clamp(ny, 0, WORLD_SIZE);
      } else {
        ped.vx *= -1; ped.vy *= -1;
        ped.dirTimer = 0.3;
      }

      if (ped.vx !== 0 || ped.vy !== 0) {
        sp.setRotation(Math.atan2(ped.vy, ped.vx));
      }
    }
  }

  // ─── Civilian Cars ────────────────────────────────────────────────────────
  private updateCivCars(dt: number) {
    for (const car of this.civCars) {
      const sp = car.sprite;
      car.turnCooldown -= dt;

      const nx = sp.x + Math.cos(car.angle) * car.speed * dt;
      const ny = sp.y + Math.sin(car.angle) * car.speed * dt;

      const tileNext = getTileTypeAt(this.cityData.types, nx, ny);
      if (tileNext === TileType.ROAD) {
        sp.x = nx;
        sp.y = ny;
        // Randomly turn at "intersections" (every STRIDE tiles)
        const col = Math.floor(sp.x / TILE_SIZE);
        const row = Math.floor(sp.y / TILE_SIZE);
        if (col % 12 < 3 && row % 12 < 3 && car.turnCooldown <= 0) {
          if (Math.random() < 0.4) {
            const turns = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
            car.angle = turns[Phaser.Math.Between(0, 3)];
          }
          car.turnCooldown = 1.5;
        }
      } else {
        // Turn around
        car.angle += Math.PI;
        car.turnCooldown = 1;
      }

      sp.setRotation(car.angle);
    }
  }

  // ─── Cops ────────────────────────────────────────────────────────────────
  private checkCopSpawn() {
    if (this.state.wantedLevel < 1 || this.copSpawnTimer > 0) return;
    const targetCount = this.state.wantedLevel;
    if (this.cops.filter(c => c.alive).length >= targetCount) return;

    // Spawn cop off-screen near player
    const angle = Math.random() * Math.PI * 2;
    const dist = 350 + Math.random() * 200;
    const spawnX = Phaser.Math.Clamp(this.player.x + Math.cos(angle) * dist, TILE_SIZE * 4, WORLD_SIZE - TILE_SIZE * 4);
    const spawnY = Phaser.Math.Clamp(this.player.y + Math.sin(angle) * dist, TILE_SIZE * 4, WORLD_SIZE - TILE_SIZE * 4);

    const sprite = this.add.sprite(spawnX, spawnY, 'car_cop').setDepth(10);
    this.cops.push({ sprite, health: 60, shootTimer: 0, alive: true, onFoot: false, footVx: 0, footVy: 0 });
    this.copSpawnTimer = 5000;
  }

  private updateCops(dt: number) {
    if (this.state.wantedLevel === 0) return;
    const px = this.player.x, py = this.player.y;

    for (const cop of this.cops) {
      if (!cop.alive) continue;
      const sp = cop.sprite;
      const dx = px - sp.x, dy = py - sp.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (!cop.onFoot) {
        // Drive toward player
        const targetAngle = Math.atan2(dy, dx);
        const angleDiff = Phaser.Math.Angle.Wrap(targetAngle - sp.rotation);
        sp.rotation += Phaser.Math.Clamp(angleDiff, -2.5 * dt, 2.5 * dt);

        const tileType = getTileTypeAt(this.cityData.types, sp.x, sp.y);
        const speedMod = tileType === TileType.ROAD ? 1 : 0.4;
        const nx = sp.x + Math.cos(sp.rotation) * COP_SPEED * speedMod * dt;
        const ny = sp.y + Math.sin(sp.rotation) * COP_SPEED * speedMod * dt;
        const tileNext = getTileTypeAt(this.cityData.types, nx, ny);
        if (tileNext !== TileType.BUILDING) {
          sp.x = nx; sp.y = ny;
        } else {
          sp.rotation += Math.PI * 0.5; // try to turn
        }

        if (dist < 80) cop.onFoot = true;
      } else {
        // Cop on foot
        sp.setTexture('cop_ped');
        const len = Math.max(1, dist);
        cop.footVx = (dx / len) * COP_SPEED * 0.4;
        cop.footVy = (dy / len) * COP_SPEED * 0.4;
        const nx = sp.x + cop.footVx * dt;
        const ny = sp.y + cop.footVy * dt;
        const tile = getTileTypeAt(this.cityData.types, nx, ny);
        if (tile !== TileType.BUILDING) {
          sp.x = nx; sp.y = ny;
        }
        sp.setRotation(Math.atan2(cop.footVy, cop.footVx));
      }

      // Cop shoots player
      cop.shootTimer -= dt * 1000;
      if (dist < COP_SHOOT_RANGE && cop.shootTimer <= 0) {
        this.shootBullet(sp.x, sp.y, Math.atan2(dy, dx), true);
        cop.shootTimer = COP_SHOOT_RATE + Phaser.Math.Between(-300, 300);
      }

      // Ramming damage (cop car hits player)
      if (!cop.onFoot && dist < 30 && this.state.inCar) {
        this.takeDamage(5);
      }
    }
  }

  private shootBullet(x: number, y: number, angle: number, isCopBullet = false) {
    const bullet = this.bullets.get(x, y, 'bullet') as Phaser.Physics.Arcade.Sprite;
    if (!bullet) return;
    bullet.setActive(true).setVisible(true).setDepth(15);
    bullet.setData('cop', isCopBullet);
    bullet.setData('life', 1200);
    const bx = Math.cos(angle) * BULLET_SPEED;
    const by = Math.sin(angle) * BULLET_SPEED;
    (bullet.body as Phaser.Physics.Arcade.Body).setVelocity(bx, by);
  }

  private shootDriveby() {
    if (this.state.ammo <= 0) return;
    this.state.ammo--;
    this.shootBullet(this.player.x, this.player.y, this.playerAngle + (Math.random() - 0.5) * 0.3);
    this.shootCooldown = 200;
  }

  // ─── Bullets ─────────────────────────────────────────────────────────────
  private updateBullets() {
    const px = this.player.x, py = this.player.y;
    this.bullets.getChildren().forEach(obj => {
      const bullet = obj as Phaser.Physics.Arcade.Sprite;
      if (!bullet.active) return;

      const life = bullet.getData('life') as number - 16;
      bullet.setData('life', life);
      if (life <= 0) { bullet.setActive(false).setVisible(false); return; }

      const isCop = bullet.getData('cop') as boolean;

      if (isCop) {
        // Cop bullet hits player
        const dx = bullet.x - px, dy = bullet.y - py;
        if (dx * dx + dy * dy < 20 * 20) {
          this.takeDamage(BULLET_DAMAGE);
          bullet.setActive(false).setVisible(false);
        }
      } else {
        // Player bullet hits peds / cops
        for (const ped of this.peds) {
          if (!ped.alive) continue;
          const dx = bullet.x - ped.sprite.x, dy = bullet.y - ped.sprite.y;
          if (dx * dx + dy * dy < 18 * 18) {
            this.killPed(ped);
            this.addHeat(HEAT_SHOOT_PED);
            bullet.setActive(false).setVisible(false);
            return;
          }
        }
        for (const cop of this.cops) {
          if (!cop.alive) continue;
          const dx = bullet.x - cop.sprite.x, dy = bullet.y - cop.sprite.y;
          if (dx * dx + dy * dy < 20 * 20) {
            cop.health -= BULLET_DAMAGE;
            bullet.setActive(false).setVisible(false);
            if (cop.health <= 0) {
              cop.alive = false;
              cop.sprite.setTint(0x880000);
              this.time.delayedCall(3000, () => cop.sprite.destroy());
              this.state.score += 100;
            }
            return;
          }
        }
      }
    });
  }

  // ─── Pickups ─────────────────────────────────────────────────────────────
  private collectPickup(pickup: Phaser.Physics.Arcade.Image) {
    const key = pickup.texture.key;
    if (key === 'pickup_health') {
      this.state.health = Math.min(100, this.state.health + HEALTH_RESTORE);
    } else if (key === 'pickup_gun') {
      this.state.ammo = Math.min(120, this.state.ammo + GUN_AMMO);
    } else if (key === 'pickup_money') {
      this.state.money += MONEY_VALUE;
      this.state.score += MONEY_VALUE;
    }
    pickup.destroy();
  }

  // ─── Wanted System ────────────────────────────────────────────────────────
  private addHeat(amount: number) {
    this.state.wantedHeat = Math.min(this.state.wantedHeat + amount, MAX_WANTED * HEAT_PER_STAR);
    this.state.wantedLevel = Math.min(MAX_WANTED, Math.floor(this.state.wantedHeat / HEAT_PER_STAR));
  }

  private updateWanted(dt: number) {
    if (this.state.wantedHeat > 0) {
      this.state.wantedHeat = Math.max(0, this.state.wantedHeat - WANTED_DECAY_RATE * dt);
      this.state.wantedLevel = Math.min(MAX_WANTED, Math.floor(this.state.wantedHeat / HEAT_PER_STAR));
    }
    // Despawn cops when wanted drops
    if (this.state.wantedLevel === 0) {
      for (const cop of this.cops) {
        if (!cop.alive) continue;
        const dx = this.player.x - cop.sprite.x;
        const dy = this.player.y - cop.sprite.y;
        if (dx * dx + dy * dy > 500 * 500) {
          cop.alive = false;
          cop.sprite.destroy();
        }
      }
    }
  }

  // ─── Damage ───────────────────────────────────────────────────────────────
  private takeDamage(amount: number) {
    if (this.state.gameOver) return;
    this.state.health = Math.max(0, this.state.health - amount);
    this.damageFlash = 1;
    this.cameras.main.shake(80, 0.008);
    if (this.state.health <= 0) this.triggerGameOver();
  }

  private triggerGameOver() {
    this.state.gameOver = true;
    this.player.setTint(0xff0000);
    this.time.delayedCall(2000, () => {
      this.scene.stop('UIScene');
      this.scene.start('GameOverScene', { score: this.state.score, money: this.state.money });
    });
  }

  // ─── Minimap dots ────────────────────────────────────────────────────────
  private updateMinimapDots() {
    this.minimapPlayerDot.x = this.player.x;
    this.minimapPlayerDot.y = this.player.y;

    // Keep arrow above player (tip 20px above sprite center)
    this.playerArrow.setPosition(this.player.x, this.player.y - 20);

    this.minimapCopDots.clear();
    for (const cop of this.cops) {
      if (!cop.alive) continue;
      this.minimapCopDots.fillStyle(0xff2222);
      this.minimapCopDots.fillCircle(cop.sprite.x, cop.sprite.y, 50);
    }
  }

  // ─── Public getters for UIScene ──────────────────────────────────────────
  getState(): GameState { return this.state; }
  getDamageFlash(): number { return this.damageFlash; }
}
