export let GAME_WIDTH = 800;
export let GAME_HEIGHT = 600;

export function setGameDimensions(w: number, h: number) {
  GAME_WIDTH  = w;
  GAME_HEIGHT = h;
}

export const TILE_SIZE = 32;
export const CITY_TILES = 96;          // 8 blocks × 12-tile stride
export const WORLD_SIZE = CITY_TILES * TILE_SIZE; // 3072px

export const STRIDE = 12;             // road+sidewalk+buildings repeat unit
export const ROAD_WIDTH = 3;          // road tiles per stride (0,1,2)
export const SIDEWALK_IDX = 3;        // sidewalk tile index within stride

// Tile GIDs (1-based, 0 = empty in Phaser)
export const TILE_ROAD        = 1;
export const TILE_ROAD_H      = 2;    // horizontal center dash
export const TILE_ROAD_V      = 3;    // vertical center dash
export const TILE_SIDEWALK    = 4;
export const TILE_BUILDING_A  = 5;
export const TILE_BUILDING_B  = 6;
export const TILE_BUILDING_C  = 7;
export const TILE_BUILDING_D  = 8;
export const TILE_COUNT       = 8;

// Player car
export const PLAYER_MAX_SPEED   = 290;
export const PLAYER_ACCEL       = 380;
export const PLAYER_BRAKE       = 520;
export const PLAYER_TURN_SPEED  = 2.6;  // rad/s
export const PLAYER_FOOT_SPEED  = 110;

// Car dimensions (textures)
export const CAR_W = 36;
export const CAR_H = 20;

// NPC
export const NPC_FOOT_SPEED    = 48;
export const CIV_CAR_SPEED     = 110;
export const COP_SPEED         = 230;
export const NUM_PEDESTRIANS   = 50;
export const NUM_CIV_CARS      = 18;

// Wanted
export const WANTED_DECAY_RATE = 8;    // heat points per second when no crime
export const HEAT_RUN_OVER_PED = 25;
export const HEAT_SHOOT_PED    = 20;
export const HEAT_PER_STAR     = 50;
export const MAX_WANTED        = 5;

// Combat
export const BULLET_SPEED      = 520;
export const BULLET_DAMAGE     = 18;
export const COP_SHOOT_RANGE   = 200;
export const COP_SHOOT_RATE    = 1800;  // ms between shots
export const CRASH_DAMAGE_MIN_SPEED = 80;

// Pickups
export const NUM_GUN_PICKUPS    = 12;
export const NUM_HEALTH_PICKUPS = 10;
export const NUM_MONEY_PICKUPS  = 20;
export const GUN_AMMO           = 40;
export const HEALTH_RESTORE     = 35;
export const MONEY_VALUE        = 50;

// Colors (hex numbers for Phaser)
export const COLOR_ROAD        = 0x2a2a2a;
export const COLOR_ROAD_LINE   = 0xe8c820;
export const COLOR_SIDEWALK    = 0x7a7a7a;
export const BUILDING_COLORS   = [0x8B6218, 0x556070, 0x6a3022, 0x2e5230] as const;
export const COLOR_PLAYER_CAR  = 0xFFD700;
export const COLOR_COP_CAR     = 0x2244FF;
export const CIV_COLORS        = [0xCC3333, 0x33AA33, 0x3344CC, 0xCC8822, 0x22AACC, 0xAA33AA] as const;
export const COLOR_PED_SKIN    = 0xFFBB88;
