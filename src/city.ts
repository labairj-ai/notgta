import {
  CITY_TILES, STRIDE, ROAD_WIDTH, SIDEWALK_IDX,
  TILE_ROAD, TILE_ROAD_H, TILE_ROAD_V,
  TILE_SIDEWALK, TILE_BUILDING_A, TILE_BUILDING_B, TILE_BUILDING_C, TILE_BUILDING_D,
  TILE_SIZE
} from './constants';

export const enum TileType { ROAD, SIDEWALK, BUILDING }

export interface CityData {
  tileIndices: number[][];
  types: TileType[][];
}

export function generateCity(): CityData {
  const tileIndices: number[][] = [];
  const types: TileType[][] = [];

  for (let row = 0; row < CITY_TILES; row++) {
    tileIndices[row] = [];
    types[row] = [];
    for (let col = 0; col < CITY_TILES; col++) {
      const cx = col % STRIDE;
      const cy = row % STRIDE;
      const roadX = cx < ROAD_WIDTH;
      const roadY = cy < ROAD_WIDTH;
      const swX = cx === SIDEWALK_IDX;
      const swY = cy === SIDEWALK_IDX;

      let type: TileType;
      let idx: number;

      if (roadX || roadY) {
        type = TileType.ROAD;
        if (roadX && roadY) {
          idx = TILE_ROAD;
        } else if (roadY) {
          idx = cy === 1 ? TILE_ROAD_H : TILE_ROAD;
        } else {
          idx = cx === 1 ? TILE_ROAD_V : TILE_ROAD;
        }
      } else if (swX || swY) {
        type = TileType.SIDEWALK;
        idx = TILE_SIDEWALK;
      } else {
        type = TileType.BUILDING;
        const bx = Math.floor(col / STRIDE);
        const by = Math.floor(row / STRIDE);
        const v = (bx * 7 + by * 13) & 3;
        idx = [TILE_BUILDING_A, TILE_BUILDING_B, TILE_BUILDING_C, TILE_BUILDING_D][v];
      }

      tileIndices[row][col] = idx;
      types[row][col] = type;
    }
  }
  return { tileIndices, types };
}

export function getTileTypeAt(types: TileType[][], wx: number, wy: number): TileType {
  const col = Math.floor(wx / TILE_SIZE);
  const row = Math.floor(wy / TILE_SIZE);
  if (col < 0 || col >= CITY_TILES || row < 0 || row >= CITY_TILES) return TileType.BUILDING;
  return types[row][col];
}

export function randomRoadPos(types: TileType[][]): { x: number; y: number } {
  let col: number, row: number;
  do {
    col = Phaser.Math.Between(1, CITY_TILES - 2);
    row = Phaser.Math.Between(1, CITY_TILES - 2);
  } while (types[row][col] !== TileType.ROAD);
  return { x: (col + 0.5) * TILE_SIZE, y: (row + 0.5) * TILE_SIZE };
}

export function randomSidewalkPos(types: TileType[][]): { x: number; y: number } {
  let col: number, row: number, tries = 0;
  do {
    col = Phaser.Math.Between(1, CITY_TILES - 2);
    row = Phaser.Math.Between(1, CITY_TILES - 2);
    tries++;
    if (tries > 500) return randomRoadPos(types);
  } while (types[row][col] !== TileType.SIDEWALK);
  return { x: (col + 0.5) * TILE_SIZE, y: (row + 0.5) * TILE_SIZE };
}
