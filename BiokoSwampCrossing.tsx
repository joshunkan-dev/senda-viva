// tslint:disable
/* eslint-disable */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {RotateCw, ArrowLeft, Trophy, Sparkles, Heart} from 'lucide-react';
import {getConfig} from './constants';
import {
  createFixedStepper,
  gameAudio,
  MenuOverlay,
  prepareCanvas,
} from './utils/helper';
import {SwipeDir, SwipeEvent, useSwipes} from './TouchControls';
import {SpriteAnimationState, SpriteRenderer} from './SpriteRenderer';
import {TRANSLATIONS, UiLanguage} from './translations';
import {CountryFlag} from './CountryFlag';

interface BiokoSwampCrossingProps {
  assets: Record<string, HTMLImageElement | null>;
  uiLang: UiLanguage;
  showTouchControls: boolean;
  assistOn: boolean;
  isPaused: boolean;
  onWin: (bonusPoints: number) => void;
  onExitToMalabo: () => void;
}

type ActiveCharacter = 'player' | 'okomo';
type RowKind =
  | 'start_bank'
  | 'road'
  | 'median'
  | 'water'
  | 'checkpoint'
  | 'sanctuary';

type AssetKey =
  | 'vehicle_malabo_taxi'
  | 'vehicle_cacao_truck'
  | 'vehicle_island_bus'
  | 'swamp_floating_log'
  | 'swamp_lily_pad';

interface LaneEntity {
  x: number;
  y: number;
  speed: number;
  width: number;
  height: number;
  assetKey: AssetKey;
  dir: 1 | -1;
  baseFacing: 'left' | 'right';
  padCount?: number;
}

interface CrossingLane {
  row: number;
  kind: 'road' | 'water';
  stage: 1 | 2 | 3;
  speedRank: number; // strictly increasing within road or water
  dir: 1 | -1;
  baseSpeed: number;
  entities: LaneEntity[];
}

interface StretchSpec {
  index: number;
  stage: 1 | 2 | 3;
  kind: 'road' | 'water';
  fromBankRow: number;
  toBankRow: number;
  isFinal: boolean;
  checkpointLabelEn?: string;
  checkpointLabelEs?: string;
}

interface GridCharacter {
  id: ActiveCharacter;
  col: number;
  row: number;
  x: number;
  y: number;
  facingRight: boolean;
  hopping: boolean;
  hopTimer: number;
  hopDuration: number;
  hopFromX: number;
  hopFromY: number;
  hopToX: number;
  hopToY: number;
  hopToRow: number;
  hopToCol: number;
  walkAnimTimer: number;
  animState: SpriteAnimationState;
}

interface SwampParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  ring?: boolean;
}

interface FloatingBanner {
  text: string;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
}

interface Firefly {
  x: number;
  y: number;
  phase: number;
  speed: number;
  driftX: number;
  driftY: number;
  size: number;
}

interface MistDrop {
  x: number;
  y: number;
  vy: number;
  vx: number;
  size: number;
  alpha: number;
  phase: number;
}

interface HudSnapshot {
  lives: number;
  maxLives: number;
  activeCharacter: ActiveCharacter;
  stage: 1 | 2 | 3;
  stretchIndex: number;
  stretchKind: 'road' | 'water';
  isFinalStretch: boolean;
  progressPct: number;
  outcome: 'PLAYING' | 'WIN' | 'FAIL';
}

interface TileTextureCache {
  startBank: HTMLCanvasElement;
  road: HTMLCanvasElement;
  median1: HTMLCanvasElement;
  median2: HTMLCanvasElement;
  median3: HTMLCanvasElement;
  checkpoint: HTMLCanvasElement;
  sanctuary: HTMLCanvasElement;
  water1: HTMLCanvasElement;
  water2: HTMLCanvasElement;
  water3: HTMLCanvasElement;
}

// ---------------------------------------------------------------------------
// CONTINUOUS 28-ROW VERTICAL COURSE GEOMETRY (Row 0 Bottom -> Row 27 Top!)
// ---------------------------------------------------------------------------
const LOGICAL_W = 1376;
const LOGICAL_H = 768;

const COLS = 17; // 0..16
const TOTAL_ROWS = 28; // Row 0 (Malabo Start) .. Row 27 (Cascadas de Iladyi Overlook)
const TOP_ROW = TOTAL_ROWS - 1; // 27

const TILE_W = 68;
const TILE_H = 66;
const BOARD_W = COLS * TILE_W; // 1156
const BOARD_LEFT = Math.round((LOGICAL_W - BOARD_W) / 2); // 110 (playable promenade bounds)
const BOARD_RIGHT = BOARD_LEFT + BOARD_W; // 1266
const WRAP_PAD = 240; // Deep off-screen spawn/despawn padding beyond full canvas width
const WORLD_SPAN = LOGICAL_W + WRAP_PAD * 2; // 1856px continuous edge-to-edge lane span

const SANCTUARY_VISTA_H = 310; // Top vista band showcasing bg_bioko_cascades_goal
const BOTTOM_PAD = 72;
const WORLD_H = SANCTUARY_VISTA_H + TOTAL_ROWS * TILE_H + BOTTOM_PAD; // ~2230px

const HOP_DURATION = 0.125;
const WALK_ANIM_WINDOW = 0.26; // Smooth 260ms walking stride visibility on every tap
const OKOMO_SHOUT_DURATION = 2.5;

// Exact row layout from Row 0 (South / Malabo) climbing northward to Row 27 (Cascadas de Iladyi)
const ROW_KINDS: RowKind[] = [
  'start_bank', // 0: Malabo Colonial Promenade
  'road',       // 1: Stage 1 Road 1
  'road',       // 2: Stage 1 Road 2
  'road',       // 3: Stage 1 Road 3
  'median',     // 4: Safe Median 1 — Palm Terrace
  'water',      // 5: Stage 1 Swamp 1
  'water',      // 6: Stage 1 Swamp 2
  'water',      // 7: Stage 1 Swamp 3
  'checkpoint', // 8: Checkpoint Bank 1 — Cacao Grove Rest
  'road',       // 9: Stage 2 Road 1
  'road',       // 10: Stage 2 Road 2
  'road',       // 11: Stage 2 Road 3
  'median',     // 12: Safe Median 2 — Ceiba Root Island
  'water',      // 13: Stage 2 Swamp 1
  'water',      // 14: Stage 2 Swamp 2
  'water',      // 15: Stage 2 Swamp 3
  'water',      // 16: Stage 2 Swamp 4
  'checkpoint', // 17: Checkpoint Bank 2 — Volcanic Basalt Overlook
  'road',       // 18: Stage 3 Road 1
  'road',       // 19: Stage 3 Road 2
  'road',       // 20: Stage 3 Road 3
  'road',       // 21: Stage 3 Road 4
  'median',     // 22: Safe Median 3 — Orchid Moss Bank
  'water',      // 23: Stage 3 Swamp 1
  'water',      // 24: Stage 3 Swamp 2
  'water',      // 25: Stage 3 Swamp 3
  'water',      // 26: Stage 3 Swamp 4
  'sanctuary',  // 27: Final Finish Sanctuary — Cascadas de Iladyi Overlook Deck
];

const STRETCHES: StretchSpec[] = [
  {
    index: 0,
    stage: 1,
    kind: 'road',
    fromBankRow: 0,
    toBankRow: 4,
    isFinal: false,
  },
  {
    index: 1,
    stage: 1,
    kind: 'water',
    fromBankRow: 4,
    toBankRow: 8,
    isFinal: false,
    checkpointLabelEn: 'CHECKPOINT: CACAO GROVE!',
    checkpointLabelEs: '¡PUNTO DE CONTROL: CACAOTAL!',
  },
  {
    index: 2,
    stage: 2,
    kind: 'road',
    fromBankRow: 8,
    toBankRow: 12,
    isFinal: false,
  },
  {
    index: 3,
    stage: 2,
    kind: 'water',
    fromBankRow: 12,
    toBankRow: 17,
    isFinal: false,
    checkpointLabelEn: 'CHECKPOINT: BASALT OVERLOOK!',
    checkpointLabelEs: '¡PUNTO DE CONTROL: MIRADOR BASALTO!',
  },
  {
    index: 4,
    stage: 3,
    kind: 'road',
    fromBankRow: 17,
    toBankRow: 22,
    isFinal: false,
  },
  {
    index: 5,
    stage: 3,
    kind: 'water',
    fromBankRow: 22,
    toBankRow: 27,
    isFinal: true,
    checkpointLabelEn: 'CASCADAS DE ILADYI!',
    checkpointLabelEs: '¡CASCADAS DE ILADYI!',
  },
];

function colToCenterX(col: number): number {
  return BOARD_LEFT + col * TILE_W + TILE_W / 2;
}

// Row 27 is at the top (just below SANCTUARY_VISTA_H); Row 0 is at the bottom!
function rowToWorldTopY(row: number): number {
  return SANCTUARY_VISTA_H + (TOP_ROW - row) * TILE_H;
}

function rowToWorldCenterY(row: number): number {
  return rowToWorldTopY(row) + TILE_H / 2;
}

function xToNearestCol(x: number): number {
  const raw = Math.round((x - BOARD_LEFT - TILE_W / 2) / TILE_W);
  return Math.max(0, Math.min(COLS - 1, raw));
}

function rowStage(row: number): 1 | 2 | 3 {
  if (row <= 8) return 1;
  if (row <= 17) return 2;
  return 3;
}

// Deterministic pseudo-random helper for crisp 16-bit pixel dithering
function hash2d(x: number, y: number, seed = 0): number {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------------------
// PRE-RENDERED 16-BIT PIXEL-DITHERED OFFSCREEN TILE TEXTURES (60fps!)
// ---------------------------------------------------------------------------
function makeOffscreen(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function createTileTextures(): TileTextureCache {
  const P = 2; // 2px retro pixel texel size

  // Shared helper: paint realistic manicured urban park turf with mowed lawn bands & blade micro-dither
  const fillManicuredTurf = (
    g: CanvasRenderingContext2D,
    yStart: number,
    yEnd: number,
    seed: number,
    palette: {
      bandA: string;
      bandB: string;
      bladeDark: string;
      bladeLight: string;
      speck: string;
    },
  ) => {
    for (let y = yStart; y < yEnd; y += P) {
      for (let x = 0; x < TILE_W; x += P) {
        // Soft vertical mowed lawn bands (34px half-tile cadence)
        const isLightStripe = Math.floor(x / 34) % 2 === 0;
        const v = hash2d(x, y, seed);
        if (v < 0.19) {
          g.fillStyle = palette.bladeDark;
        } else if (v > 0.84) {
          g.fillStyle = palette.bladeLight;
        } else if (v > 0.96) {
          g.fillStyle = palette.speck;
        } else {
          g.fillStyle = isLightStripe ? palette.bandA : palette.bandB;
        }
        g.fillRect(x, y, P, P);
      }
    }
  };

  // Shared helper: paint realistic beveled concrete Malabo city sidewalk slab band
  const fillConcreteSidewalk = (
    g: CanvasRenderingContext2D,
    yStart: number,
    height: number,
    curbEdge: 'top' | 'bottom',
    seed: number,
  ) => {
    g.fillStyle = '#bbb7ad';
    g.fillRect(0, yStart, TILE_W, height);
    // Subtle concrete aggregate micro-speckle
    for (let y = yStart; y < yStart + height; y += P) {
      for (let x = 0; x < TILE_W; x += P) {
        const v = hash2d(x, y, seed);
        if (v < 0.16) {
          g.fillStyle = '#a8a398';
          g.fillRect(x, y, P, P);
        } else if (v > 0.84) {
          g.fillStyle = '#cecac0';
          g.fillRect(x, y, P, P);
        }
      }
    }
    // Crisp slab expansion joints every half-tile (34px)
    g.fillStyle = '#7c776d';
    g.fillRect(0, yStart, 2, height);
    g.fillRect(34, yStart, 2, height);
    g.fillStyle = '#ddd9cf';
    g.fillRect(2, yStart, 2, height);
    g.fillRect(36, yStart, 2, height);

    if (curbEdge === 'top') {
      // Top concrete curb lip facing the road asphalt
      g.fillStyle = '#5c5851';
      g.fillRect(0, yStart, TILE_W, 2);
      g.fillStyle = '#e5e1d8';
      g.fillRect(0, yStart + 2, TILE_W, 2);
      // Dark recessed soil/curb seam where sidewalk meets park turf below
      g.fillStyle = '#4f4c45';
      g.fillRect(0, yStart + height - 2, TILE_W, 2);
    } else {
      // Recessed top seam against turf above + raised curb lip at bottom facing road
      g.fillStyle = '#6d685f';
      g.fillRect(0, yStart, TILE_W, 2);
      g.fillStyle = '#e5e1d8';
      g.fillRect(0, yStart + height - 4, TILE_W, 2);
      g.fillStyle = '#524e47';
      g.fillRect(0, yStart + height - 2, TILE_W, 2);
    }
  };

  // Shared helper: paint Malabo coastal stone riverfront seawall coping along water-facing bank edge
  const fillStoneSeawall = (
    g: CanvasRenderingContext2D,
    yStart: number,
    height: number,
    waterSide: 'top' | 'bottom',
    seed: number,
  ) => {
    g.fillStyle = '#736f67';
    g.fillRect(0, yStart, TILE_W, height);
    const blockW = 17;
    for (let bx = 0; bx < TILE_W; bx += blockW) {
      const v = hash2d(bx, yStart, seed);
      g.fillStyle = v < 0.35 ? '#8f8a80' : v < 0.72 ? '#a29c91' : '#827d73';
      g.fillRect(bx + 1, yStart + 1, blockW - 2, height - 2);
      g.fillStyle = '#c2bcb0';
      g.fillRect(bx + 1, yStart + 1, blockW - 3, 2);
      g.fillStyle = '#4f4c46';
      g.fillRect(bx + 1, yStart + height - 2, blockW - 2, 2);
    }
    // Subtle dark wet stone line right at the water edge
    g.fillStyle = '#2d3732';
    if (waterSide === 'top') {
      g.fillRect(0, yStart, TILE_W, 2);
    } else {
      g.fillRect(0, yStart + height - 2, TILE_W, 2);
    }
  };

  // 1. MALABO CITY PROMENADE & SIDEWALK (Row 0 — Start Bank)
  const [startBank, sb] = makeOffscreen(TILE_W, TILE_H);
  // Top beveled concrete city sidewalk facing Road 1
  fillConcreteSidewalk(sb, 0, 14, 'top', 11);
  // Warm Malabo coastal plaza tiled promenade (center walkable apron)
  sb.fillStyle = '#7b7468';
  sb.fillRect(0, 14, TILE_W, 38);
  const paverW = 17;
  const paverH = 12;
  for (let py = 14; py < 52; py += paverH) {
    const rowIdx = Math.floor((py - 14) / paverH);
    const shift = (rowIdx % 2) * 8;
    for (let px = -shift; px < TILE_W; px += paverW) {
      const hVal = hash2d(px + 13, py + 5, 3);
      const isSlate = hVal < 0.24;
      sb.fillStyle = isSlate
        ? '#928c82'
        : hVal < 0.64
          ? '#c7b89c'
          : '#d2c4aa';
      sb.fillRect(px + 1, py + 1, paverW - 2, paverH - 2);
      sb.fillStyle = isSlate ? '#aba59b' : '#e4d9c3';
      sb.fillRect(px + 1, py + 1, paverW - 3, 2);
      sb.fillStyle = '#7c7262';
      sb.fillRect(px + 1, py + paverH - 2, paverW - 2, 1);
    }
  }
  // Low cut-stone park edging & manicured lawn verge along bottom of promenade
  sb.fillStyle = '#9e998e';
  sb.fillRect(0, 52, TILE_W, 3);
  sb.fillStyle = '#1f331d';
  sb.fillRect(0, 55, TILE_W, 2);
  fillManicuredTurf(sb, 57, TILE_H, 17, {
    bandA: '#3e7238',
    bandB: '#356331',
    bladeDark: '#274d24',
    bladeLight: '#508946',
    speck: '#67a058',
  });

  // 2. MALABO URBAN VOLCANIC ASPHALT ROAD (Edge-to-Edge)
  const [road, rd] = makeOffscreen(TILE_W, TILE_H);
  rd.fillStyle = '#29292d';
  rd.fillRect(0, 0, TILE_W, TILE_H);
  for (let y = 0; y < TILE_H; y += P) {
    for (let x = 0; x < TILE_W; x += P) {
      const r = hash2d(x, y, 22);
      const inTireTrack = (y >= 13 && y <= 23) || (y >= 43 && y <= 53);
      if (inTireTrack && r < 0.44) {
        rd.fillStyle = '#202024';
        rd.fillRect(x, y, P, P);
      } else if (r < 0.18) {
        rd.fillStyle = '#343439';
        rd.fillRect(x, y, P, P);
      } else if (r > 0.88) {
        rd.fillStyle = '#404046';
        rd.fillRect(x, y, P, P);
      } else if (r > 0.83) {
        rd.fillStyle = '#1e1e22';
        rd.fillRect(x, y, P, P);
      }
    }
  }

  // 3. REALISTIC MALABO CITY-PARK GRASS MEDIANS (Rows 4, 12, 22)
  // North side faces river water (stone seawall promenade); South side faces road (beveled concrete sidewalk!)
  const buildCityParkMedian = (
    seed: number,
    turfPalette: {
      bandA: string;
      bandB: string;
      bladeDark: string;
      bladeLight: string;
      speck: string;
    },
    stonePadColor: string,
    stonePadHi: string,
  ): HTMLCanvasElement => {
    const [cv, g] = makeOffscreen(TILE_W, TILE_H);

    // North edge: Malabo riverfront cut-stone seawall (y = 0..10)
    fillStoneSeawall(g, 0, 10, 'top', seed + 1);

    // Dark recessed soil/grass seam along seawall edge
    g.fillStyle = '#1f331d';
    g.fillRect(0, 10, TILE_W, 2);

    // Center manicured striped city-park lawn (y = 12..53)
    fillManicuredTurf(g, 12, 53, seed, turfPalette);

    // Recessed curb-edge shadow seam where grass meets concrete sidewalk
    g.fillStyle = '#1d2f1c';
    g.fillRect(0, 51, TILE_W, 2);

    // Subtle inset rectangular garden flagstone step in center (clean urban park footpath feel)
    g.fillStyle = 'rgba(20, 34, 18, 0.35)';
    g.fillRect(15, 22, TILE_W - 28, 22);
    g.fillStyle = stonePadColor;
    g.fillRect(14, 21, TILE_W - 28, 21);
    g.fillStyle = stonePadHi;
    g.fillRect(15, 22, TILE_W - 30, 2);
    g.fillStyle = 'rgba(0, 0, 0, 0.18)';
    g.fillRect(14, 40, TILE_W - 28, 2);

    // South edge: crisp beveled concrete city sidewalk facing the road (y = 53..66)
    fillConcreteSidewalk(g, 53, TILE_H - 53, 'bottom', seed + 9);

    return cv;
  };

  // Stage 1 Median (Row 4): Sunlit manicured Malabo urban park grass
  const median1 = buildCityParkMedian(
    31,
    {
      bandA: '#42773b',
      bandB: '#386833',
      bladeDark: '#295026',
      bladeLight: '#56904c',
      speck: '#70a860',
    },
    '#c6bfb1',
    '#ded8cb',
  );
  // Stage 2 Median (Row 12): Coastal boulevard lush olive-emerald park lawn
  const median2 = buildCityParkMedian(
    47,
    {
      bandA: '#3b6d39',
      bandB: '#315d30',
      bladeDark: '#234623',
      bladeLight: '#4e8448',
      speck: '#6a9b57',
    },
    '#b8b0a1',
    '#d2cabd',
  );
  // Stage 3 Median (Row 22): Highland park terrace deep emerald lawn approaching volcanic sanctuary
  const median3 = buildCityParkMedian(
    63,
    {
      bandA: '#30613b',
      bandB: '#275232',
      bladeDark: '#1c3e25',
      bladeLight: '#417a4d',
      speck: '#5c9665',
    },
    '#9a9894',
    '#bab8b3',
  );

  // 4. CHECKPOINT PLAZA TERRACES (Rows 8, 17 — Road on North, River on South!)
  const [checkpoint, cp] = makeOffscreen(TILE_W, TILE_H);
  // Top edge: beveled concrete city sidewalk facing the road above (y = 0..13)
  fillConcreteSidewalk(cp, 0, 13, 'top', 71);
  // Center: Malabo colonial urban plaza tiles + subtle manicured turf trim band
  cp.fillStyle = '#6f695e';
  cp.fillRect(0, 13, TILE_W, 43);
  for (let y = 14; y < 54; y += 13) {
    const off = (Math.floor((y - 14) / 13) % 2) * 11;
    for (let x = -off; x < TILE_W; x += 22) {
      const v = hash2d(x + 3, y + 5, 77);
      cp.fillStyle = v < 0.32 ? '#b6a382' : v < 0.7 ? '#c7b595' : '#a39274';
      cp.fillRect(x + 1, y + 1, 20, 11);
      cp.fillStyle = '#dfd1b6';
      cp.fillRect(x + 1, y + 1, 18, 2);
      cp.fillStyle = '#786a52';
      cp.fillRect(x + 1, y + 10, 20, 2);
    }
  }
  // Subtle golden brass inlay strip along plaza centerline
  cp.fillStyle = '#b45309';
  cp.fillRect(0, 13, TILE_W, 2);
  cp.fillStyle = '#f59e0b';
  for (let x = 4; x < TILE_W; x += 14) {
    cp.fillRect(x, 13, 6, 2);
  }
  // South edge: Malabo coastal stone riverfront seawall facing water below (y = 56..66)
  fillStoneSeawall(cp, 56, TILE_H - 56, 'bottom', 83);

  // 5. FINAL SANCTUARY OVERLOOK DECK (Row 27 — Wet Mossy Volcanic Basalt overlooking Cascadas de Iladyi)
  const [sanctuary, sn] = makeOffscreen(TILE_W, TILE_H);
  sn.fillStyle = '#262b2d';
  sn.fillRect(0, 0, TILE_W, TILE_H);
  for (let y = 7; y < TILE_H - 8; y += 14) {
    const off = (Math.floor((y - 7) / 14) % 2) * 10;
    for (let x = -off; x < TILE_W; x += 22) {
      const v = hash2d(x + 13, y + 9, 88);
      sn.fillStyle = v < 0.4 ? '#444b4f' : v < 0.75 ? '#525b60' : '#383f43';
      sn.fillRect(x + 1, y + 1, 20, 12);
      sn.fillStyle = '#738288';
      sn.fillRect(x + 1, y + 1, 18, 2);
      if (v > 0.62) {
        sn.fillStyle = '#2f6e3a';
        sn.fillRect(x + 1, y + 11, 7, 2);
      }
    }
  }
  // Carved timber & basalt overlook rail along top edge facing waterfall lagoon
  sn.fillStyle = '#451a03';
  sn.fillRect(0, 0, TILE_W, 7);
  sn.fillStyle = '#b45309';
  sn.fillRect(0, 1, TILE_W, 3);
  sn.fillStyle = '#fde68a';
  sn.fillRect(6, 1, 6, 2);
  sn.fillRect(TILE_W - 12, 1, 6, 2);
  // South edge: stone riverfront seawall facing water row 26
  fillStoneSeawall(sn, TILE_H - 8, 8, 'bottom', 95);

  // 6. MANGROVE ESTUARY WATER TILES (3 progressive depths & hues — Edge-to-Edge!)
  const buildWaterTile = (
    seed: number,
    deep: string,
    mid: string,
    light: string,
    glint: string,
  ): HTMLCanvasElement => {
    const [cv, g] = makeOffscreen(TILE_W, TILE_H);
    g.fillStyle = deep;
    g.fillRect(0, 0, TILE_W, TILE_H);
    for (let y = 0; y < TILE_H; y += P) {
      const band = Math.sin((y / TILE_H) * Math.PI);
      for (let x = 0; x < TILE_W; x += P) {
        const v = hash2d(x, y, seed);
        if (v < 0.28 + band * 0.22) {
          g.fillStyle = mid;
          g.fillRect(x, y, P, P);
        } else if (v > 0.86) {
          g.fillStyle = light;
          g.fillRect(x, y, P, P);
        } else if (v > 0.965) {
          g.fillStyle = glint;
          g.fillRect(x, y, P, P);
        }
      }
    }
    return cv;
  };

  const water1 = buildWaterTile(101, '#0e4742', '#135d56', '#1b7a70', '#5eead4');
  const water2 = buildWaterTile(117, '#0a3a44', '#0f4e5a', '#166b78', '#67e8f9');
  const water3 = buildWaterTile(131, '#09344f', '#0d4a6e', '#146894', '#7dd3fc');

  return {
    startBank,
    road,
    median1,
    median2,
    median3,
    checkpoint,
    sanctuary,
    water1,
    water2,
    water3,
  };
}

// ---------------------------------------------------------------------------
// MONOTONICALLY ACCELERATING LANES ACROSS ALL 3 STAGES
// Every northward road lane is strictly faster than the road lane before it.
// Every northward water lane is strictly faster than the water lane before it.
// ---------------------------------------------------------------------------
function createContinuousLanes(): CrossingLane[] {
  const taxiRatio =
    (getConfig('assetVehicleTaxiAspectRatio') as number) || 852 / 461;
  const truckRatio =
    (getConfig('assetVehicleCacaoTruckAspectRatio') as number) || 1007 / 597;
  const busRatio =
    (getConfig('assetVehicleIslandBusAspectRatio') as number) || 726 / 604;

  // Full edge-to-edge off-screen span [-WRAP_PAD .. LOGICAL_W + WRAP_PAD]
  const makeSpacedPositions = (count: number, offsetFrac: number): number[] => {
    const step = WORLD_SPAN / count;
    const out: number[] = [];
    for (let i = 0; i < count; i++) {
      out.push(-WRAP_PAD + ((i + offsetFrac) * step) % WORLD_SPAN);
    }
    return out;
  };

  const lanes: CrossingLane[] = [];

  // --- ROAD LANES: 10 lanes across Stages 1, 2, 3 (strictly increasing speeds: 100 -> 244 px/s!) ---
  // Every vehicle height fits crisply inside TILE_H (66px) so tires & roofs stay strictly on asphalt!
  const roadSpecs: Array<{
    row: number;
    stage: 1 | 2 | 3;
    speedRank: number;
    dir: 1 | -1;
    speed: number;
    assetKey: AssetKey;
    height: number;
    width: number;
    baseFacing: 'left' | 'right';
    count: number;
    offset: number;
  }> = [
    // Stage 1 — Malabo Outskirts (Rows 1, 2, 3)
    {
      row: 1,
      stage: 1,
      speedRank: 0,
      dir: 1,
      speed: 100,
      assetKey: 'vehicle_malabo_taxi',
      height: 48,
      width: Math.round(48 * taxiRatio),
      baseFacing: 'left',
      count: 4,
      offset: 0.1,
    },
    {
      row: 2,
      stage: 1,
      speedRank: 1,
      dir: -1,
      speed: 116,
      assetKey: 'vehicle_cacao_truck',
      height: 54,
      width: Math.round(54 * truckRatio),
      baseFacing: 'right',
      count: 4,
      offset: 0.48,
    },
    {
      row: 3,
      stage: 1,
      speedRank: 2,
      dir: 1,
      speed: 132,
      assetKey: 'vehicle_island_bus',
      height: 58,
      width: Math.round(58 * busRatio),
      baseFacing: 'right',
      count: 4,
      offset: 0.26,
    },
    // Stage 2 — Bioko Coastal Highway (Rows 9, 10, 11 — strictly faster than Stage 1!)
    {
      row: 9,
      stage: 2,
      speedRank: 3,
      dir: -1,
      speed: 148,
      assetKey: 'vehicle_malabo_taxi',
      height: 48,
      width: Math.round(48 * taxiRatio),
      baseFacing: 'left',
      count: 4,
      offset: 0.66,
    },
    {
      row: 10,
      stage: 2,
      speedRank: 4,
      dir: 1,
      speed: 164,
      assetKey: 'vehicle_cacao_truck',
      height: 54,
      width: Math.round(54 * truckRatio),
      baseFacing: 'right',
      count: 4,
      offset: 0.18,
    },
    {
      row: 11,
      stage: 2,
      speedRank: 5,
      dir: -1,
      speed: 180,
      assetKey: 'vehicle_island_bus',
      height: 58,
      width: Math.round(58 * busRatio),
      baseFacing: 'right',
      count: 4,
      offset: 0.52,
    },
    // Stage 3 — Highland Pass (Rows 18, 19, 20, 21 — strictly faster than Stage 2!)
    {
      row: 18,
      stage: 3,
      speedRank: 6,
      dir: 1,
      speed: 196,
      assetKey: 'vehicle_malabo_taxi',
      height: 48,
      width: Math.round(48 * taxiRatio),
      baseFacing: 'left',
      count: 4,
      offset: 0.08,
    },
    {
      row: 19,
      stage: 3,
      speedRank: 7,
      dir: -1,
      speed: 212,
      assetKey: 'vehicle_cacao_truck',
      height: 54,
      width: Math.round(54 * truckRatio),
      baseFacing: 'right',
      count: 4,
      offset: 0.42,
    },
    {
      row: 20,
      stage: 3,
      speedRank: 8,
      dir: 1,
      speed: 228,
      assetKey: 'vehicle_island_bus',
      height: 58,
      width: Math.round(58 * busRatio),
      baseFacing: 'right',
      count: 4,
      offset: 0.74,
    },
    {
      row: 21,
      stage: 3,
      speedRank: 9,
      dir: -1,
      speed: 244,
      assetKey: 'vehicle_malabo_taxi',
      height: 48,
      width: Math.round(48 * taxiRatio),
      baseFacing: 'left',
      count: 4,
      offset: 0.28,
    },
  ];

  for (const spec of roadSpecs) {
    const cy = rowToWorldCenterY(spec.row);
    const positions = makeSpacedPositions(spec.count, spec.offset);
    lanes.push({
      row: spec.row,
      kind: 'road',
      stage: spec.stage,
      speedRank: spec.speedRank,
      dir: spec.dir,
      baseSpeed: spec.speed,
      entities: positions.map((px) => ({
        x: px,
        y: cy,
        speed: spec.speed,
        width: spec.width,
        height: spec.height,
        assetKey: spec.assetKey,
        dir: spec.dir,
        baseFacing: spec.baseFacing,
      })),
    });
  }

  // --- SWAMP & RAPIDS WATER LANES: 11 lanes across Stages 1, 2, 3 (strictly increasing: 74 -> 214 px/s!) ---
  const waterSpecs: Array<{
    row: number;
    stage: 1 | 2 | 3;
    speedRank: number;
    dir: 1 | -1;
    speed: number;
    assetKey: 'swamp_floating_log' | 'swamp_lily_pad';
    width: number;
    height: number;
    count: number;
    padCount: number;
    offset: number;
  }> = [
    // Stage 1 — Lower Mangrove (Rows 5, 6, 7)
    {
      row: 5,
      stage: 1,
      speedRank: 0,
      dir: 1,
      speed: 74,
      assetKey: 'swamp_floating_log',
      width: 226,
      height: 54,
      count: 5,
      padCount: 2,
      offset: 0.08,
    },
    {
      row: 6,
      stage: 1,
      speedRank: 1,
      dir: -1,
      speed: 88,
      assetKey: 'swamp_lily_pad',
      width: 186,
      height: 54,
      count: 5,
      padCount: 3,
      offset: 0.36,
    },
    {
      row: 7,
      stage: 1,
      speedRank: 2,
      dir: 1,
      speed: 102,
      assetKey: 'swamp_floating_log',
      width: 212,
      height: 54,
      count: 5,
      padCount: 2,
      offset: 0.64,
    },
    // Stage 2 — Deep Estuary (Rows 13, 14, 15, 16 — strictly faster than Stage 1!)
    {
      row: 13,
      stage: 2,
      speedRank: 3,
      dir: -1,
      speed: 116,
      assetKey: 'swamp_floating_log',
      width: 206,
      height: 54,
      count: 5,
      padCount: 2,
      offset: 0.16,
    },
    {
      row: 14,
      stage: 2,
      speedRank: 4,
      dir: 1,
      speed: 130,
      assetKey: 'swamp_lily_pad',
      width: 176,
      height: 54,
      count: 5,
      padCount: 3,
      offset: 0.5,
    },
    {
      row: 15,
      stage: 2,
      speedRank: 5,
      dir: -1,
      speed: 144,
      assetKey: 'swamp_floating_log',
      width: 198,
      height: 54,
      count: 5,
      padCount: 2,
      offset: 0.78,
    },
    {
      row: 16,
      stage: 2,
      speedRank: 6,
      dir: 1,
      speed: 158,
      assetKey: 'swamp_lily_pad',
      width: 144,
      height: 54,
      count: 6,
      padCount: 2,
      offset: 0.24,
    },
    // Stage 3 — Iladyi Rapids (Rows 23, 24, 25, 26 — strictly faster than Stage 2!)
    {
      row: 23,
      stage: 3,
      speedRank: 7,
      dir: 1,
      speed: 172,
      assetKey: 'swamp_floating_log',
      width: 198,
      height: 54,
      count: 5,
      padCount: 2,
      offset: 0.12,
    },
    {
      row: 24,
      stage: 3,
      speedRank: 8,
      dir: -1,
      speed: 186,
      assetKey: 'swamp_lily_pad',
      width: 172,
      height: 54,
      count: 5,
      padCount: 3,
      offset: 0.44,
    },
    {
      row: 25,
      stage: 3,
      speedRank: 9,
      dir: 1,
      speed: 200,
      assetKey: 'swamp_floating_log',
      width: 192,
      height: 54,
      count: 5,
      padCount: 2,
      offset: 0.7,
    },
    {
      row: 26,
      stage: 3,
      speedRank: 10,
      dir: -1,
      speed: 214,
      assetKey: 'swamp_lily_pad',
      width: 148,
      height: 54,
      count: 6,
      padCount: 2,
      offset: 0.3,
    },
  ];

  for (const spec of waterSpecs) {
    const cy = rowToWorldCenterY(spec.row);
    const positions = makeSpacedPositions(spec.count, spec.offset);
    lanes.push({
      row: spec.row,
      kind: 'water',
      stage: spec.stage,
      speedRank: spec.speedRank,
      dir: spec.dir,
      baseSpeed: spec.speed,
      entities: positions.map((px) => ({
        x: px,
        y: cy,
        speed: spec.speed,
        width: spec.width,
        height: spec.height,
        assetKey: spec.assetKey,
        dir: spec.dir,
        baseFacing: 'right',
        padCount: spec.padCount,
      })),
    });
  }

  return lanes;
}

function makeCharacter(
  id: ActiveCharacter,
  col: number,
  row: number,
): GridCharacter {
  const x = colToCenterX(col);
  const y = rowToWorldCenterY(row);
  return {
    id,
    col,
    row,
    x,
    y,
    facingRight: true,
    hopping: false,
    hopTimer: 0,
    hopDuration: HOP_DURATION,
    hopFromX: x,
    hopFromY: y,
    hopToX: x,
    hopToY: y,
    hopToRow: row,
    hopToCol: col,
    walkAnimTimer: 0,
    animState: {
      currentAction: 'idle',
      currentFrame: 0,
      timer: 0,
    },
  };
}

function createFireflies(): Firefly[] {
  const list: Firefly[] = [];
  // Keep gentle golden forest fireflies naturally around the Cascadas de Iladyi sanctuary vista!
  for (let i = 0; i < 20; i++) {
    const x = 36 + Math.random() * (LOGICAL_W - 72);
    const y = 40 + Math.random() * (SANCTUARY_VISTA_H + TILE_H - 30);
    list.push({
      x,
      y,
      phase: Math.random() * Math.PI * 2,
      speed: 0.8 + Math.random() * 1.4,
      driftX: 12 + Math.random() * 18,
      driftY: 10 + Math.random() * 16,
      size: 2.2 + Math.random() * 2.2,
    });
  }
  return list;
}

function createMistDrops(): MistDrop[] {
  const list: MistDrop[] = [];
  for (let i = 0; i < 36; i++) {
    list.push({
      x: BOARD_LEFT + 60 + Math.random() * (BOARD_W - 120),
      y: SANCTUARY_VISTA_H - 90 + Math.random() * 110,
      vy: -12 - Math.random() * 22,
      vx: (Math.random() - 0.5) * 16,
      size: 6 + Math.random() * 16,
      alpha: 0.14 + Math.random() * 0.22,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return list;
}

export const BiokoSwampCrossing: React.FC<BiokoSwampCrossingProps> = ({
  assets,
  uiLang,
  showTouchControls,
  assistOn,
  isPaused,
  onWin,
  onExitToMalabo,
}) => {
  const t = TRANSLATIONS[uiLang];
  const maxLives = (getConfig('swampStartingLives') as number) || 4;
  const winBonusPoints = (getConfig('swampWinBonusPoints') as number) || 150;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tilesRef = useRef<TileTextureCache | null>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();
  if (!stepperRef.current) {
    stepperRef.current = createFixedStepper(1000 / 60, 5);
  }

  // Dedicated 16-frame SpriteRenderers for both Player Traveler and Okomo!
  // Idle uses totalFrames: 1 (Frame 0 strictly -> grounded, zero spinning/nodding).
  // Walk uses all 16 frames (512x512 each) at 15 fps for crisp pixel-art stride cycles.
  const playerSpriteRef = useRef<SpriteRenderer | null>(null);
  if (!playerSpriteRef.current) {
    playerSpriteRef.current = new SpriteRenderer({
      walk: {
        imageUrl: 'player_traveler_walk',
        totalFrames: 16,
        frameWidth: 512,
        frameHeight: 512,
        fps: 15,
        loop: true,
      },
      idle: {
        imageUrl: 'player_traveler_idle',
        totalFrames: 1,
        frameWidth: 512,
        frameHeight: 512,
        fps: 1,
        loop: false,
      },
    });
  }

  const okomoSpriteRef = useRef<SpriteRenderer | null>(null);
  if (!okomoSpriteRef.current) {
    okomoSpriteRef.current = new SpriteRenderer({
      walk: {
        imageUrl: 'npc_okomo_guinea_walk',
        totalFrames: 16,
        frameWidth: 512,
        frameHeight: 512,
        fps: 15,
        loop: true,
      },
      idle: {
        imageUrl: 'npc_okomo_guinea_idle',
        totalFrames: 1,
        frameWidth: 512,
        frameHeight: 512,
        fps: 1,
        loop: false,
      },
    });
  }

  const assetsRef = useRef(assets);
  assetsRef.current = assets;
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const onWinRef = useRef(onWin);
  onWinRef.current = onWin;
  const uiLangRef = useRef(uiLang);
  uiLangRef.current = uiLang;

  // Build pre-rendered 16-bit pixel-dithered tile cache once on mount
  useEffect(() => {
    if (!tilesRef.current && typeof document !== 'undefined') {
      tilesRef.current = createTileTextures();
    }
  }, []);

  // Input buffer (stores latest directional hop for 160ms across hop animations)
  const queuedDirRef = useRef<{dir: SwipeDir; at: number} | null>(null);
  const swipeRef = useRef<SwipeEvent | null>(null);

  const [hud, setHud] = useState<HudSnapshot>({
    lives: maxLives,
    maxLives,
    activeCharacter: 'player',
    stage: 1,
    stretchIndex: 0,
    stretchKind: 'road',
    isFinalStretch: false,
    progressPct: 0,
    outcome: 'PLAYING',
  });

  // Responsive 4-way swipes across play surface (no cluttered D-pad buttons!)
  useSwipes(swipeRef, hud.outcome === 'PLAYING' && !isPaused, 20);

  // Prime Web Speech voices & cleanly cancel on unmount/pause
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.getVoices();
      } catch {}
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }
    };
  }, []);

  useEffect(() => {
    if (
      isPaused &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  }, [isPaused]);

  // Okomo's unique deep Afro-Hispanic Spanish voice callout ("¡Llévame contigo!")
  const speakOkomoLlevame = useCallback(() => {
    if (isPausedRef.current || gameAudio.getMuteState()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance('¡Llévame contigo!');
      utterance.lang = 'es-ES';
      utterance.pitch = 0.84;
      utterance.rate = 0.94;
      utterance.volume = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const esVoices = voices.filter(
        (v) => v.lang.startsWith('es') || v.lang.includes('es'),
      );
      if (esVoices.length > 0) {
        utterance.voice = esVoices[0];
        if (esVoices[0].lang) {
          utterance.lang = esVoices[0].lang;
        }
      }

      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore synthesis errors on restricted browsers
    }
  }, []);

  // Core simulation state ref (60fps, zero React re-render overhead)
  const initialCamY = Math.max(0, WORLD_H - LOGICAL_H);
  const simRef = useRef({
    outcome: 'PLAYING' as 'PLAYING' | 'WIN' | 'FAIL',
    lives: maxLives,
    stretchIndex: 0,
    activeCharacter: 'player' as ActiveCharacter,
    mainPlayer: makeCharacter('player', 8, 0),
    okomo: makeCharacter('okomo', 7, 0),
    checkpointRow: 0,
    checkpointCol: 8,
    targetCol: 8,
    highestRowReached: 0,
    lanes: createContinuousLanes(),
    camY: initialCamY,
    okomoShoutTimer: 0,
    respawnFreezeTimer: 0,
    shakeTimer: 0,
    shakeMag: 0,
    animTime: 0,
    winAwarded: false,
    particles: [] as SwampParticle[],
    banners: [] as FloatingBanner[],
    fireflies: createFireflies(),
    mistDrops: createMistDrops(),
  });

  const syncHud = useCallback(() => {
    const s = simRef.current;
    const stretch = STRETCHES[Math.min(s.stretchIndex, STRETCHES.length - 1)];
    const duoRow =
      s.outcome === 'WIN'
        ? TOP_ROW
        : Math.max(s.highestRowReached, Math.min(s.mainPlayer.row, s.okomo.row));
    const pct = Math.min(100, Math.round((duoRow / TOP_ROW) * 100));
    setHud({
      lives: s.lives,
      maxLives,
      activeCharacter: s.activeCharacter,
      stage: stretch.stage,
      stretchIndex: s.stretchIndex,
      stretchKind: stretch.kind,
      isFinalStretch: stretch.isFinal,
      progressPct: s.outcome === 'WIN' ? 100 : pct,
      outcome: s.outcome,
    });
  }, [maxLives]);

  const spawnBurst = useCallback(
    (
      x: number,
      y: number,
      count: number,
      colors: string[],
      speedMin: number,
      speedMax: number,
      sizeMin = 3,
      sizeMax = 7,
      addRing = false,
    ) => {
      const list = simRef.current.particles;
      if (addRing) {
        list.push({
          x,
          y,
          vx: 0,
          vy: 0,
          size: 10,
          color: colors[0] || '#38bdf8',
          life: 0,
          maxLife: 0.45,
          ring: true,
        });
      }
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        list.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 22,
          size: sizeMin + Math.random() * (sizeMax - sizeMin),
          color: colors[Math.floor(Math.random() * colors.length)],
          life: 0,
          maxLife: 0.42 + Math.random() * 0.42,
        });
      }
    },
    [],
  );

  const addBanner = useCallback(
    (text: string, x: number, y: number, color = '#fde047') => {
      simRef.current.banners.push({
        text,
        x,
        y,
        color,
        life: 0,
        maxLife: 1.45,
      });
    },
    [],
  );

  const resetRun = useCallback(() => {
    const s = simRef.current;
    s.outcome = 'PLAYING';
    s.lives = maxLives;
    s.stretchIndex = 0;
    s.activeCharacter = 'player';
    s.mainPlayer = makeCharacter('player', 8, 0);
    s.okomo = makeCharacter('okomo', 7, 0);
    s.checkpointRow = 0;
    s.checkpointCol = 8;
    s.targetCol = 8;
    s.highestRowReached = 0;
    s.lanes = createContinuousLanes();
    s.camY = Math.max(0, WORLD_H - LOGICAL_H);
    s.okomoShoutTimer = 0;
    s.respawnFreezeTimer = 0;
    s.shakeTimer = 0;
    s.shakeMag = 0;
    s.winAwarded = false;
    s.particles = [];
    s.banners = [];
    queuedDirRef.current = null;
    swipeRef.current = null;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }

    syncHud();
    gameAudio.playConfirmSelect();
  }, [maxLives, syncHud]);

  // Keyboard directional step listener (edge-triggered, !e.repeat -> crisp 1-tile hops!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPausedRef.current) return;
      if (simRef.current.outcome !== 'PLAYING') return;
      if (e.repeat) return;

      let dir: SwipeDir | null = null;
      if (
        e.key === 'ArrowUp' ||
        e.code === 'ArrowUp' ||
        e.key === 'w' ||
        e.key === 'W'
      ) {
        dir = 'up';
      } else if (
        e.key === 'ArrowDown' ||
        e.code === 'ArrowDown' ||
        e.key === 's' ||
        e.key === 'S'
      ) {
        dir = 'down';
      } else if (
        e.key === 'ArrowLeft' ||
        e.code === 'ArrowLeft' ||
        e.key === 'a' ||
        e.key === 'A'
      ) {
        dir = 'left';
      } else if (
        e.key === 'ArrowRight' ||
        e.code === 'ArrowRight' ||
        e.key === 'd' ||
        e.key === 'D'
      ) {
        dir = 'right';
      }

      if (dir) {
        e.preventDefault();
        queuedDirRef.current = {dir, at: performance.now()};
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Trigger Hazard Loss (Vehicle Crash or Swamp Splash) with Per-Bank Checkpoint Respawn
  const triggerHazardHit = useCallback(
    (kind: 'crash' | 'splash', hitX: number, hitY: number) => {
      const s = simRef.current;
      s.lives = Math.max(0, s.lives - 1);
      s.shakeTimer = 0.34;
      s.shakeMag = kind === 'crash' ? 11 : 9;
      queuedDirRef.current = null;
      swipeRef.current = null;

      if (kind === 'crash') {
        gameAudio.playChiptuneExplosion();
        gameAudio.playMeleePunch();
        spawnBurst(
          hitX,
          hitY,
          24,
          ['#f59e0b', '#ef4444', '#fde047', '#ffffff'],
          70,
          220,
          4,
          8,
        );
        addBanner(
          uiLangRef.current === 'en' ? 'CRASH!' : '¡CHOQUE!',
          hitX,
          hitY - 18,
          '#f87171',
        );
      } else {
        gameAudio.playWaterSplash();
        spawnBurst(
          hitX,
          hitY,
          26,
          ['#38bdf8', '#22d3ee', '#bae6fd', '#ffffff', '#0284c7'],
          60,
          190,
          4,
          8,
          true,
        );
        addBanner(
          uiLangRef.current === 'en' ? 'SPLASH!' : '¡AL AGUA!',
          hitX,
          hitY - 18,
          '#38bdf8',
        );
      }

      if (s.lives <= 0) {
        s.outcome = 'FAIL';
        gameAudio.playDefeatMotif();
        syncHud();
        return;
      }

      // Respawn ONLY the active character right at their current stretch's safe bank!
      const stretch = STRETCHES[s.stretchIndex];
      const respawnRow = stretch.fromBankRow;
      s.respawnFreezeTimer = 0.38;

      if (s.activeCharacter === 'player') {
        s.mainPlayer = makeCharacter('player', s.checkpointCol, respawnRow);
      } else {
        const okCol = respawnRow === 0 ? Math.max(0, s.checkpointCol - 1) : s.checkpointCol;
        s.okomo = makeCharacter('okomo', okCol, respawnRow);
      }
      syncHud();
    },
    [addBanner, spawnBurst, syncHud],
  );

  // Attempt a discrete grid-stepped hop for the active character
  const tryStartHop = useCallback(
    (dir: SwipeDir) => {
      const s = simRef.current;
      const actor = s.activeCharacter === 'player' ? s.mainPlayer : s.okomo;
      if (actor.hopping) return;

      const stretch = STRETCHES[s.stretchIndex];

      let dCol = 0;
      let dRow = 0;
      if (dir === 'up') dRow = 1; // Northward climb!
      else if (dir === 'down') dRow = -1;
      else if (dir === 'left') {
        dCol = -1;
        actor.facingRight = false;
      } else if (dir === 'right') {
        dCol = 1;
        actor.facingRight = true;
      }

      const nextRow = actor.row + dRow;

      // Stay within the active crossing stretch [fromBankRow .. toBankRow]
      if (nextRow < stretch.fromBankRow || nextRow > stretch.toBankRow) {
        gameAudio.playFootstepWood();
        return;
      }

      const nextRowKind = ROW_KINDS[nextRow];
      let targetX = actor.x + dCol * TILE_W;
      let targetCol = xToNearestCol(targetX);

      if (nextRowKind === 'water') {
        // Smooth horizontal hopping on moving logs/lily pads within playable channel
        if (
          targetX < BOARD_LEFT + TILE_W * 0.38 ||
          targetX > BOARD_RIGHT - TILE_W * 0.38
        ) {
          return;
        }
        targetCol = xToNearestCol(targetX);
      } else {
        // Solid land/road/bank/sanctuary: snap cleanly to discrete columns
        const curCol = xToNearestCol(actor.x);
        targetCol = curCol + dCol;
        if (targetCol < 0 || targetCol >= COLS) {
          return;
        }

        // Forgiving magnetic snap when Okomo hops onto toBankRow near mainPlayer's waiting column!
        if (
          s.activeCharacter === 'okomo' &&
          nextRow === stretch.toBankRow
        ) {
          const waitX = colToCenterX(s.targetCol);
          if (Math.abs(targetX - waitX) <= TILE_W * 0.72) {
            targetCol = s.targetCol;
          }
        }
        targetX = colToCenterX(targetCol);
      }

      // Dust puff when hopping off dry land/road
      const curRowKind = ROW_KINDS[actor.row];
      if (curRowKind !== 'water') {
        spawnBurst(
          actor.x,
          actor.y + 12,
          5,
          curRowKind === 'road'
            ? ['#a8a29e', '#d6d3d1', '#78716c']
            : ['#fde68a', '#d6b37d', '#86efac'],
          18,
          65,
          2.5,
          4.5,
        );
      }

      actor.hopping = true;
      actor.hopTimer = 0;
      actor.hopDuration = HOP_DURATION;
      actor.hopFromX = actor.x;
      actor.hopFromY = actor.y;
      actor.hopToX = targetX;
      actor.hopToY = rowToWorldCenterY(nextRow);
      actor.hopToRow = nextRow;
      actor.hopToCol = targetCol;
      // Trigger smooth 260ms walking stride animation (continues seamlessly on consecutive steps!)
      actor.walkAnimTimer = WALK_ANIM_WINDOW;
      if (actor.animState.currentAction !== 'walk') {
        actor.animState = {
          currentAction: 'walk',
          currentFrame: 0,
          timer: 0,
        };
      }

      gameAudio.playRetroJump();
    },
    [spawnBurst],
  );

  // -------------------------------------------------------------------------
  // UPDATE LOOP
  // -------------------------------------------------------------------------
  const update = (dt: number) => {
    if (isPausedRef.current) return;

    const s = simRef.current;
    s.animTime += dt;

    // Update waterfall mist particles continuously
    for (const m of s.mistDrops) {
      m.y += m.vy * dt;
      m.x += (m.vx + Math.sin(s.animTime * 1.4 + m.phase) * 8) * dt;
      if (m.y < SANCTUARY_VISTA_H - 125) {
        m.y = SANCTUARY_VISTA_H - 4 + Math.random() * 14;
        m.x = BOARD_LEFT + 90 + Math.random() * (BOARD_W - 180);
      }
    }

    // Update particles & floating banners
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const pt = s.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        s.particles.splice(i, 1);
        continue;
      }
      if (pt.ring) {
        pt.size += 78 * dt;
      } else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 240 * dt;
      }
    }

    for (let i = s.banners.length - 1; i >= 0; i--) {
      const b = s.banners[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        s.banners.splice(i, 1);
        continue;
      }
      b.y -= 28 * dt;
    }

    if (s.shakeTimer > 0) {
      s.shakeTimer = Math.max(0, s.shakeTimer - dt);
    }

    // Move all road vehicles and swamp platforms smoothly edge-to-edge across the entire viewport!
    // Exact WORLD_SPAN wrapping preserves clean off-screen spawns & uniform spacing with zero pop-in.
    const speedScale = assistOnRef.current ? 0.85 : 1.0;
    for (const lane of s.lanes) {
      const laneDx = lane.baseSpeed * lane.dir * speedScale * dt;
      for (const ent of lane.entities) {
        ent.x += laneDx;
        if (lane.dir === 1 && ent.x > LOGICAL_W + WRAP_PAD) {
          ent.x -= WORLD_SPAN;
        } else if (lane.dir === -1 && ent.x < -WRAP_PAD) {
          ent.x += WORLD_SPAN;
        }
      }
    }

    // Advance walking / idle SpriteRenderer animations smoothly for BOTH mainPlayer and Okomo!
    for (const ch of [s.mainPlayer, s.okomo]) {
      if (ch.walkAnimTimer > 0) {
        ch.walkAnimTimer = Math.max(0, ch.walkAnimTimer - dt);
      }
      const isWalking = ch.hopping || ch.walkAnimTimer > 0;
      const desiredAction = isWalking ? 'walk' : 'idle';
      if (ch.animState.currentAction !== desiredAction) {
        ch.animState = {
          currentAction: desiredAction,
          currentFrame: 0,
          timer: 0,
        };
      }
      const renderer =
        ch.id === 'player' ? playerSpriteRef.current : okomoSpriteRef.current;
      if (renderer) {
        ch.animState = renderer.getNextState(ch.animState, dt);
      }
    }

    // Smooth Vertical Camera Tracking (keeps active character + stretch + waiting partner framed!)
    const maxCamY = Math.max(0, WORLD_H - LOGICAL_H);
    let targetCamY = s.camY;
    if (s.outcome === 'WIN') {
      // Showcase full Cascadas de Iladyi waterfall vista above the celebrating duo!
      targetCamY = 0;
    } else {
      const stretch = STRETCHES[s.stretchIndex];
      const fromY = rowToWorldCenterY(stretch.fromBankRow);
      const toY = rowToWorldCenterY(stretch.toBankRow);
      if (s.activeCharacter === 'okomo') {
        // Frame both Okomo and Traveler's waiting tile on toBankRow comfortably!
        const stretchMidY = (fromY + toY) * 0.5;
        const blendedY = stretchMidY * 0.65 + s.okomo.y * 0.35;
        targetCamY = blendedY - LOGICAL_H * 0.54;
      } else {
        // Look comfortably ahead (north) of Traveler while keeping the current bank visible
        targetCamY = s.mainPlayer.y - LOGICAL_H * 0.62;
      }
      // Make sure the top sanctuary waterfall vista peeks in gracefully on final stretch
      if (stretch.isFinal) {
        targetCamY = Math.min(targetCamY, toY - 230);
      }
    }
    targetCamY = Math.max(0, Math.min(maxCamY, targetCamY));
    s.camY += (targetCamY - s.camY) * (1 - Math.exp(-5.4 * dt));

    if (s.outcome !== 'PLAYING') {
      if (s.outcome === 'WIN' && Math.random() < 0.24) {
        spawnBurst(
          BOARD_LEFT + 80 + Math.random() * (BOARD_W - 160),
          SANCTUARY_VISTA_H - 40 + Math.random() * 130,
          4,
          ['#fbbf24', '#10b981', '#38bdf8', '#f43f5e', '#ffffff'],
          35,
          125,
          4,
          8,
        );
      }
      return;
    }

    if (s.okomoShoutTimer > 0) {
      s.okomoShoutTimer = Math.max(0, s.okomoShoutTimer - dt);
    }

    if (s.respawnFreezeTimer > 0) {
      s.respawnFreezeTimer = Math.max(0, s.respawnFreezeTimer - dt);
      return;
    }

    // Consume fresh swipe into 160ms input buffer
    if (swipeRef.current) {
      if (performance.now() - swipeRef.current.at <= 160) {
        queuedDirRef.current = swipeRef.current;
      }
      swipeRef.current = null;
    }
    if (
      queuedDirRef.current &&
      performance.now() - queuedDirRef.current.at > 160
    ) {
      queuedDirRef.current = null;
    }

    const actor = s.activeCharacter === 'player' ? s.mainPlayer : s.okomo;

    if (!actor.hopping && queuedDirRef.current) {
      const nextDir = queuedDirRef.current.dir;
      queuedDirRef.current = null;
      tryStartHop(nextDir);
    }

    // Advance hop interpolation
    if (actor.hopping) {
      actor.hopTimer += dt;
      const frac = Math.min(1, actor.hopTimer / actor.hopDuration);
      actor.x = actor.hopFromX + (actor.hopToX - actor.hopFromX) * frac;
      actor.y = actor.hopFromY + (actor.hopToY - actor.hopFromY) * frac;

      if (frac >= 1) {
        actor.hopping = false;
        actor.row = actor.hopToRow;
        actor.col = xToNearestCol(actor.x);
        actor.y = rowToWorldCenterY(actor.row);

        const stretch = STRETCHES[s.stretchIndex];
        const landedKind = ROW_KINDS[actor.row];

        if (actor.row > s.highestRowReached) {
          s.highestRowReached = actor.row;
          syncHud();
        }

        // Splash ripple ring when landing safely onto a water log/lily pad!
        if (landedKind === 'water') {
          spawnBurst(
            actor.x,
            actor.y + 8,
            5,
            ['#67e8f9', '#a5f3fc', '#ffffff'],
            20,
            65,
            2,
            4,
            true,
          );
          gameAudio.playFootstepWood();
        } else {
          gameAudio.playFootstepStone();
        }

        // --- CHECK TURN-SWITCH & REUNION TRANSITIONS ---
        if (
          s.activeCharacter === 'player' &&
          actor.row === stretch.toBankRow
        ) {
          // Traveler reached the next safe bank / median / sanctuary!
          // Lock Traveler's exact column and switch control to Okomo!
          s.targetCol = actor.col;
          actor.x = colToCenterX(actor.col);
          s.activeCharacter = 'okomo';
          s.okomoShoutTimer = OKOMO_SHOUT_DURATION;
          gameAudio.playConfirmSelect();
          speakOkomoLlevame();
          spawnBurst(
            actor.x,
            actor.y,
            16,
            ['#fde047', '#34d399', '#ffffff'],
            45,
            130,
            3,
            6,
          );
          syncHud();
          return;
        }

        if (
          s.activeCharacter === 'okomo' &&
          actor.row === stretch.toBankRow &&
          Math.abs(actor.x - colToCenterX(s.targetCol)) <= TILE_W * 0.55
        ) {
          // Okomo reunited with Traveler at the EXACT waiting column!
          actor.col = s.targetCol;
          actor.x = colToCenterX(s.targetCol);
          s.checkpointRow = stretch.toBankRow;
          s.checkpointCol = s.targetCol;
          s.okomoShoutTimer = 0;

          if (stretch.isFinal) {
            // GRAND VICTORY AT CASCADAS DE ILADYI!
            s.outcome = 'WIN';
            gameAudio.playVictoryFanfare();
            gameAudio.playLevelUpStinger();
            spawnBurst(
              actor.x,
              actor.y,
              42,
              ['#fbbf24', '#10b981', '#38bdf8', '#fde047', '#ffffff'],
              75,
              240,
              4,
              9,
            );
            addBanner(
              uiLangRef.current === 'en'
                ? 'CASCADAS DE ILADYI!'
                : '¡CASCADAS DE ILADYI!',
              actor.x,
              actor.y - 34,
              '#fde047',
            );
            if (!s.winAwarded) {
              s.winAwarded = true;
              onWinRef.current(winBonusPoints);
            }
            syncHud();
            return;
          }

          // Advance seamlessly to the next northward stretch!
          const reachedCheckpoint = ROW_KINDS[stretch.toBankRow] === 'checkpoint';
          s.stretchIndex += 1;
          s.activeCharacter = 'player';

          if (reachedCheckpoint) {
            gameAudio.playPowerupChime();
            gameAudio.playCoinPickup();
            spawnBurst(
              actor.x,
              actor.y,
              30,
              ['#fbbf24', '#34d399', '#38bdf8', '#ffffff'],
              60,
              190,
              4,
              8,
            );
            const cpText =
              uiLangRef.current === 'en'
                ? stretch.checkpointLabelEn || 'CHECKPOINT SAVED!'
                : stretch.checkpointLabelEs || '¡PUNTO DE CONTROL!';
            addBanner(cpText, actor.x, actor.y - 30, '#fde047');
          } else {
            gameAudio.playCoinPickup();
            spawnBurst(
              actor.x,
              actor.y,
              20,
              ['#fde047', '#10b981', '#ffffff', '#fbbf24'],
              50,
              150,
              3.5,
              7,
            );
            addBanner(
              uiLangRef.current === 'en' ? 'REUNITED!' : '¡JUNTOS!',
              actor.x,
              actor.y - 26,
              '#34d399',
            );
          }

          syncHud();
          return;
        }
      }
    }

    // --- COLLISION & WATER PLATFORM CARRYING FOR ACTIVE CHARACTER ---
    const currentLane = s.lanes.find((l) => l.row === actor.row);
    if (!currentLane) return;

    if (currentLane.kind === 'road') {
      const hitHalfW = assistOnRef.current ? 14 : 18;
      for (const veh of currentLane.entities) {
        const vehHalfW = veh.width * 0.41;
        if (Math.abs(actor.x - veh.x) < vehHalfW + hitHalfW) {
          triggerHazardHit('crash', actor.x, actor.y);
          return;
        }
      }
    } else if (currentLane.kind === 'water' && !actor.hopping) {
      let ridingEntity: LaneEntity | null = null;
      const footPad = assistOnRef.current ? 16 : 12;
      for (const plat of currentLane.entities) {
        const platHalfW = plat.width / 2 + footPad;
        if (Math.abs(actor.x - plat.x) <= platHalfW) {
          ridingEntity = plat;
          break;
        }
      }

      if (ridingEntity) {
        const carryDx = currentLane.baseSpeed * currentLane.dir * speedScale * dt;
        actor.x += carryDx;
        actor.col = xToNearestCol(actor.x);

        if (actor.x < BOARD_LEFT - 8 || actor.x > BOARD_RIGHT + 8) {
          triggerHazardHit(
            'splash',
            Math.max(BOARD_LEFT + 12, Math.min(BOARD_RIGHT - 12, actor.x)),
            actor.y,
          );
          return;
        }
      } else {
        triggerHazardHit('splash', actor.x, actor.y);
        return;
      }
    }
  };

  // -------------------------------------------------------------------------
  // REALISTIC 16-BIT MALABO COASTAL CITY, PARK FIXTURES & OPEN-WATER RENDERER
  // -------------------------------------------------------------------------

  // Vintage Malabo colonial wrought-iron streetlamp (compactly sized strictly within safe bank height!)
  const drawStreetLamp = (
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    animTime: number,
  ) => {
    const glow = 0.22 + 0.06 * Math.sin(animTime * 4.0 + x * 0.04);
    ctx.save();
    // Warm amber light pool confined cleanly to the sidewalk/park bank
    const radGrad = ctx.createRadialGradient(x, baseY - 14, 2, x, baseY - 14, 24);
    radGrad.addColorStop(0, `rgba(254, 240, 138, ${glow + 0.2})`);
    radGrad.addColorStop(0.55, `rgba(245, 158, 11, ${glow})`);
    radGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = radGrad;
    ctx.beginPath();
    ctx.arc(x, baseY - 14, 24, 0, Math.PI * 2);
    ctx.fill();

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fillRect(x - 5, baseY + 1, 10, 3);

    // Fluted cast-iron base & post
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(x - 4, baseY - 3, 8, 5);
    ctx.fillRect(x - 2, baseY - 25, 4, 23);
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(x - 1, baseY - 24, 1, 21);

    // Colonial glass lantern crown
    ctx.fillStyle = '#374151';
    ctx.fillRect(x - 5, baseY - 33, 10, 9);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(x - 3, baseY - 31, 6, 5);
    ctx.fillStyle = '#111827';
    ctx.fillRect(x - 6, baseY - 35, 12, 2);
    ctx.fillRect(x - 2, baseY - 37, 4, 2);
    ctx.restore();
  };

  // Realistic 16-bit Malabo wooden-and-wrought-iron city park bench (strictly inside bank row!)
  const drawParkBench = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
  ) => {
    ctx.save();
    // Contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.fillRect(x - 22, y + 11, 44, 4);

    // Cast-iron legs & side armrests
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(x - 20, y - 5, 3, 17);
    ctx.fillRect(x + 17, y - 5, 3, 17);

    // Warm tropical hardwood backrest slats
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x - 19, y - 7, 38, 4);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(x - 19, y - 6, 38, 2);

    ctx.fillStyle = '#78350f';
    ctx.fillRect(x - 19, y - 2, 38, 4);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(x - 19, y - 1, 38, 2);

    // Seat slats
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x - 21, y + 4, 42, 5);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(x - 20, y + 5, 40, 2);

    // Iron armrest caps
    ctx.fillStyle = '#374151';
    ctx.fillRect(x - 22, y + 1, 4, 5);
    ctx.fillRect(x + 18, y + 1, 4, 5);
    ctx.restore();
  };

  // Stone-bordered urban rectangular planter bed with neatly trimmed shrubs/hibiscus or compact city shade tree
  // Strictly bounded within its land bank height so foliage NEVER touches road asphalt or water!
  const drawCityPlanterBox = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    withTree: boolean,
    flowerColor = '#f43f5e',
  ) => {
    ctx.save();
    // Subtle outer curb shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(x + 2, y + 2, w, h);

    // Cut limestone rectangular planter wall
    ctx.fillStyle = '#9c9689';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#d6d1c4';
    ctx.fillRect(x, y, w, 3);
    ctx.fillRect(x, y, 3, h);
    ctx.fillStyle = '#6b655a';
    ctx.fillRect(x, y + h - 3, w, 3);
    ctx.fillRect(x + w - 3, y, 3, h);

    // Rich dark garden mulch bed inside
    ctx.fillStyle = '#3b2618';
    ctx.fillRect(x + 4, y + 4, w - 8, h - 8);

    // Neatly manicured dark-emerald ornamental hedge row inside planter
    const hedgeY = y + 6;
    const hedgeH = h - 12;
    ctx.fillStyle = '#1b4326';
    ctx.fillRect(x + 6, hedgeY, w - 12, hedgeH);
    ctx.fillStyle = '#2d6a3e';
    ctx.fillRect(x + 7, hedgeY + 1, w - 14, Math.max(4, hedgeH - 4));
    ctx.fillStyle = '#409152';
    for (let sx = x + 9; sx < x + w - 12; sx += 10) {
      ctx.fillRect(sx, hedgeY + 2, 6, 4);
    }

    // Small trimmed tropical hibiscus blossoms
    ctx.fillStyle = flowerColor;
    ctx.fillRect(x + 10, hedgeY + 3, 4, 4);
    ctx.fillRect(x + w - 16, hedgeY + hedgeH - 7, 4, 4);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(x + 11, hedgeY + 4, 2, 2);
    ctx.fillRect(x + w - 15, hedgeY + hedgeH - 6, 2, 2);

    // Compact city-pruned shade tree anchored strictly inside the planter island (never overflows row!)
    if (withTree) {
      const ceibaImg = assetsRef.current['env_bioko_ceiba_tree'];
      const ceibaRatio =
        (getConfig('assetEnvBiokoCeibaAspectRatio') as number) || 772 / 948;
      const treeH = 38; // Strictly fits inside 66px bank row with generous top & bottom margin!
      const treeW = Math.round(treeH * ceibaRatio);
      const tx = Math.round(x + w / 2 - treeW / 2);
      const ty = Math.round(y + h - 5 - treeH);
      if (ceibaImg && ceibaImg.complete && ceibaImg.naturalWidth > 0) {
        ctx.drawImage(ceibaImg, tx, ty, treeW, treeH);
      }
    }
    ctx.restore();
  };

  // Cast-iron street storm-drain grate recessed along road curb gutter
  const drawStormDrain = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
  ) => {
    ctx.save();
    ctx.fillStyle = '#18181b';
    ctx.fillRect(x, y, 22, 6);
    ctx.fillStyle = '#52525b';
    ctx.fillRect(x + 1, y + 1, 20, 1);
    for (let gx = x + 3; gx <= x + 17; gx += 4) {
      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(gx, y + 2, 2, 3);
    }
    ctx.restore();
  };

  // Sidewalk safety bollard marking outer promenade limits cleanly
  const drawBollard = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
  ) => {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.fillRect(x - 3, y + 2, 8, 3);
    ctx.fillStyle = '#27272a';
    ctx.fillRect(x - 3, y - 10, 6, 13);
    ctx.fillStyle = '#71717a';
    ctx.fillRect(x - 2, y - 9, 2, 11);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(x - 3, y - 7, 6, 2);
    ctx.restore();
  };

  // Subtle carved Malabo park / district plaque (fits strictly inside bank row)
  const drawDistrictPlaque = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    label: string,
  ) => {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x - 42, y + 5, 84, 4);
    ctx.fillStyle = '#44403c';
    ctx.fillRect(x - 3, y - 6, 6, 13);
    ctx.fillStyle = '#292524';
    ctx.fillRect(x - 44, y - 19, 88, 15);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x - 42, y - 17, 84, 11);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 41.5, y - 16.5, 83, 10);
    ctx.fillStyle = '#fffbeb';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y - 11);
    ctx.restore();
  };

  // Riverfront stone balustrade segment (for outer non-walkable river edges, keeping playable dock wide open!)
  const drawRiverBalustrade = (
    ctx: CanvasRenderingContext2D,
    xStart: number,
    xEnd: number,
    y: number,
  ) => {
    const w = Math.max(0, xEnd - xStart);
    if (w <= 0) return;
    ctx.save();
    ctx.fillStyle = '#27272a';
    ctx.fillRect(xStart, y, w, 3);
    ctx.fillStyle = '#52525b';
    ctx.fillRect(xStart, y + 1, w, 1);
    // Spaced stone pillars
    for (let px = xStart + 6; px < xEnd - 6; px += 28) {
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(px, y - 2, 6, 7);
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(px + 1, y - 1, 4, 2);
    }
    ctx.restore();
  };

  const drawWorldTerrain = (
    ctx: CanvasRenderingContext2D,
    camY: number,
    animTime: number,
  ) => {
    const tiles = tilesRef.current;
    ctx.imageSmoothingEnabled = false;

    // 1. Subtle dark Malabo waterfront base fill below Row 0 (bottom padding band)
    const bottomY = rowToWorldTopY(0) + TILE_H;
    if (bottomY < camY + LOGICAL_H + 24) {
      ctx.fillStyle = '#2a4a26';
      ctx.fillRect(0, bottomY, LOGICAL_W, BOTTOM_PAD + 40);
      // Extension of manicured park grass below starting promenade
      for (let tx = BOARD_LEFT - TILE_W * 2; tx < LOGICAL_W; tx += TILE_W) {
        if (tiles) {
          ctx.drawImage(
            tiles.median1,
            0,
            14,
            TILE_W,
            34,
            tx,
            bottomY,
            TILE_W,
            BOTTOM_PAD,
          );
        }
      }
    }

    // 2. GRAND TOP DESTINATION VISTA: CASCADAS DE ILADYI (bg_bioko_cascades_goal!)
    // Lush sacred Ceiba trees & tropical flora frame ONLY the natural waterfall sanctuary at the very top!
    if (camY < SANCTUARY_VISTA_H + 100) {
      const cascadesImg = assetsRef.current['bg_bioko_cascades_goal'];
      const cascadesRatio =
        (getConfig('assetBgBiokoCascadesAspectRatio') as number) || 1376 / 768;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, LOGICAL_W, SANCTUARY_VISTA_H + 6);
      ctx.clip();

      if (cascadesImg && cascadesImg.complete && cascadesImg.naturalWidth > 0) {
        const drawW = LOGICAL_W;
        const drawH = Math.round(drawW / cascadesRatio);
        const offsetY = Math.round(SANCTUARY_VISTA_H - drawH * 0.88);
        ctx.drawImage(cascadesImg, 0, offsetY, drawW, drawH);
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, SANCTUARY_VISTA_H);
        g.addColorStop(0, '#0f3d2e');
        g.addColorStop(0.55, '#0e7490');
        g.addColorStop(1, '#10b981');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, LOGICAL_W, SANCTUARY_VISTA_H);
      }

      // Animated shimmering turquoise cascade water streaks on top of the waterfall
      const shimmerShift = (animTime * 46) % 24;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.34)';
      for (let sx = BOARD_LEFT + 440; sx <= BOARD_LEFT + 720; sx += 26) {
        const sy = 56 + ((sx * 7 + shimmerShift) % 160);
        ctx.fillRect(sx, Math.round(sy), 4, 24);
      }

      // Sparkling emerald pool ripples right above the basalt overlook rail
      ctx.fillStyle = 'rgba(167, 243, 208, 0.38)';
      for (let rx = BOARD_LEFT + 140; rx < BOARD_RIGHT - 140; rx += 74) {
        const waveX = rx + Math.sin(animTime * 2.5 + rx * 0.03) * 12;
        ctx.fillRect(Math.round(waveX), SANCTUARY_VISTA_H - 22, 28, 3);
        ctx.fillRect(Math.round(waveX + 18), SANCTUARY_VISTA_H - 12, 20, 2);
      }

      // Grand sacred Ceiba trees & tropical flora framing ONLY the sanctuary waterfall cliffs
      const ceibaImg = assetsRef.current['env_bioko_ceiba_tree'];
      const floraImg = assetsRef.current['env_bioko_flora_cluster'];
      const ceibaRatio =
        (getConfig('assetEnvBiokoCeibaAspectRatio') as number) || 772 / 948;
      const floraRatio =
        (getConfig('assetEnvBiokoFloraAspectRatio') as number) || 732 / 696;
      const ceibaH = 148;
      const ceibaW = Math.round(ceibaH * ceibaRatio);
      const floraH = 98;
      const floraW = Math.round(floraH * floraRatio);

      if (ceibaImg && ceibaImg.complete && ceibaImg.naturalWidth > 0) {
        ctx.drawImage(ceibaImg, 8, SANCTUARY_VISTA_H - ceibaH - 8, ceibaW, ceibaH);
        ctx.drawImage(
          ceibaImg,
          LOGICAL_W - ceibaW - 8,
          SANCTUARY_VISTA_H - ceibaH - 8,
          ceibaW,
          ceibaH,
        );
      }
      if (floraImg && floraImg.complete && floraImg.naturalWidth > 0) {
        ctx.drawImage(floraImg, 78, SANCTUARY_VISTA_H - floraH + 4, floraW, floraH);
        ctx.drawImage(
          floraImg,
          LOGICAL_W - floraW - 78,
          SANCTUARY_VISTA_H - floraH + 4,
          floraW,
          floraH,
        );
      }

      // Subtle sanctuary crest banner perched above the waterfall pool
      const badgeW = 290;
      const badgeX = Math.round(LOGICAL_W / 2 - badgeW / 2);
      const badgeY = SANCTUARY_VISTA_H - 64;
      ctx.fillStyle = 'rgba(12, 34, 27, 0.78)';
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, badgeW, 30, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.font = '900 13px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✦ CASCADAS DE ILADYI • BIOKO ✦', LOGICAL_W / 2, badgeY + 15);

      ctx.restore();
    }

    // 3. VISIBLE TERRAIN ROWS (0 .. 27) — ALL EXTENDING CLEANLY EDGE-TO-EDGE (0 .. LOGICAL_W)!
    for (let row = 0; row < TOTAL_ROWS; row++) {
      const wy = rowToWorldTopY(row);
      if (wy + TILE_H < camY - 24 || wy > camY + LOGICAL_H + 24) continue;

      const kind = ROW_KINDS[row];
      const stage = rowStage(row);

      let tileCanvas: HTMLCanvasElement | null = null;
      if (tiles) {
        if (kind === 'start_bank') tileCanvas = tiles.startBank;
        else if (kind === 'road') tileCanvas = tiles.road;
        else if (kind === 'checkpoint') tileCanvas = tiles.checkpoint;
        else if (kind === 'sanctuary') tileCanvas = tiles.sanctuary;
        else if (kind === 'median') {
          tileCanvas =
            row === 4
              ? tiles.median1
              : row === 12
                ? tiles.median2
                : tiles.median3;
        } else {
          tileCanvas =
            stage === 1
              ? tiles.water1
              : stage === 2
                ? tiles.water2
                : tiles.water3;
        }
      }

      // Stamp tile edge-to-edge across the ENTIRE canvas width (0 .. LOGICAL_W) aligned to the grid!
      for (let tx = BOARD_LEFT - TILE_W * 2; tx < LOGICAL_W; tx += TILE_W) {
        if (tileCanvas) {
          ctx.drawImage(tileCanvas, tx, wy, TILE_W, TILE_H);
        } else {
          ctx.fillStyle =
            kind === 'water'
              ? '#0f5257'
              : kind === 'road'
                ? '#29292d'
                : '#3b6d39';
          ctx.fillRect(tx, wy, TILE_W, TILE_H);
        }
      }

      // --- ROAD CORRIDOR DETAILS (Edge-to-Edge Asphalt, Curbs, Storm Drains & Crosswalks; ZERO Trees!) ---
      if (kind === 'road') {
        const northKind = row + 1 < TOTAL_ROWS ? ROW_KINDS[row + 1] : 'sanctuary';
        const southKind = row - 1 >= 0 ? ROW_KINDS[row - 1] : 'start_bank';

        // Painted weathered zebra crosswalk stripes at 3 realistic pedestrian avenues (cols 4, 8, 12)
        ctx.fillStyle = 'rgba(241, 245, 249, 0.22)';
        for (const crossCol of [4, 8, 12]) {
          const cx0 = BOARD_LEFT + crossCol * TILE_W + 10;
          for (let sy = wy + 6; sy < wy + TILE_H - 8; sy += 12) {
            ctx.fillRect(cx0, sy, TILE_W - 20, 6);
          }
        }

        // Edge-to-edge street gutters, curb drop shadows, storm drains & painted lane dividers
        if (northKind !== 'road') {
          ctx.fillStyle = '#18181b';
          ctx.fillRect(0, wy, LOGICAL_W, 3);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
          ctx.fillRect(0, wy + 3, LOGICAL_W, 5);
          // Periodic cast-iron storm-drain grates along north gutter
          for (let gx = 48; gx < LOGICAL_W - 60; gx += 220) {
            drawStormDrain(ctx, gx, wy + 1);
          }
        } else {
          // Continuous edge-to-edge painted lane divider between adjacent road lanes
          const isDoubleYellow = row === 19;
          if (isDoubleYellow) {
            ctx.fillStyle = '#eab308';
            ctx.fillRect(0, wy - 2, LOGICAL_W, 2);
            ctx.fillRect(0, wy + 2, LOGICAL_W, 2);
          } else {
            ctx.fillStyle = 'rgba(248, 250, 252, 0.62)';
            for (let dx = 14; dx < LOGICAL_W; dx += 58) {
              ctx.fillRect(dx, wy - 1, 28, 3);
            }
          }
        }

        if (southKind !== 'road') {
          ctx.fillStyle = '#1c1c20';
          ctx.fillRect(0, wy + TILE_H - 3, LOGICAL_W, 3);
          // Periodic cast-iron storm-drain grates along south gutter
          for (let gx = 156; gx < LOGICAL_W - 60; gx += 220) {
            drawStormDrain(ctx, gx, wy + TILE_H - 7);
          }
        }
      }

      // --- OPEN WATER RIVER DETAILS (Edge-to-Edge Flowing Water; ZERO Trees or Side Borders!) ---
      if (kind === 'water') {
        const lane = simRef.current.lanes.find((l) => l.row === row);
        const dir = lane?.dir ?? 1;
        const speed = lane?.baseSpeed ?? 90;
        const northKind = row + 1 < TOTAL_ROWS ? ROW_KINDS[row + 1] : 'sanctuary';
        const southKind = row - 1 >= 0 ? ROW_KINDS[row - 1] : 'start_bank';

        // Alternating gentle depth band shade edge-to-edge
        if (row % 2 === 0) {
          ctx.fillStyle = 'rgba(0, 12, 18, 0.13)';
          ctx.fillRect(0, wy, LOGICAL_W, TILE_H);
        }

        // Animated sunlit pixel water ripples flowing smoothly edge-to-edge (0 .. LOGICAL_W)
        const rippleCycle = 104;
        const offset =
          (((animTime * speed * 0.42 * dir) % rippleCycle) + rippleCycle) %
          rippleCycle;
        ctx.fillStyle =
          stage === 3
            ? 'rgba(186, 230, 253, 0.28)'
            : 'rgba(94, 234, 212, 0.24)';
        for (let gx = -rippleCycle + offset; gx < LOGICAL_W; gx += rippleCycle) {
          ctx.fillRect(Math.round(gx), wy + 16, 22, 2);
          ctx.fillRect(Math.round(gx + 38), wy + 44, 16, 2);
        }

        // Subtle stone seawall shadow & lapping river foam along north/south waterfront boundaries
        if (northKind !== 'water') {
          ctx.fillStyle = 'rgba(5, 22, 24, 0.42)';
          ctx.fillRect(0, wy, LOGICAL_W, 6);
          const foamShift = Math.sin(animTime * 4 + row) * 1.8;
          ctx.fillStyle = 'rgba(207, 250, 254, 0.3)';
          ctx.fillRect(0, Math.round(wy + 6 + foamShift * 0.4), LOGICAL_W, 2);
        }

        if (southKind !== 'water') {
          ctx.fillStyle = 'rgba(5, 22, 24, 0.36)';
          ctx.fillRect(0, wy + TILE_H - 5, LOGICAL_W, 5);
          ctx.fillStyle = 'rgba(207, 250, 254, 0.24)';
          ctx.fillRect(0, wy + TILE_H - 7, LOGICAL_W, 2);
        }

        // Subtle current-direction chevrons inside open water channel
        ctx.save();
        const fastTier = (lane?.speedRank ?? 0) >= 6;
        ctx.fillStyle = fastTier
          ? 'rgba(253, 224, 71, 0.34)'
          : 'rgba(153, 246, 228, 0.22)';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const chev =
          dir === 1 ? (fastTier ? '»»' : '»') : fastTier ? '««' : '«';
        ctx.fillText(chev, BOARD_LEFT + 14, wy + TILE_H / 2);
        ctx.fillText(chev, BOARD_RIGHT - 14, wy + TILE_H / 2);
        ctx.restore();
      }

      // --- REALISTIC MALABO CITY-PARK MEDIAN FIXTURES (Rows 4, 12, 22 — Strictly on Land!) ---
      if (kind === 'median') {
        const flowerColor =
          row === 4 ? '#f43f5e' : row === 12 ? '#fb923c' : '#ec4899';

        // Crisp concrete walkway curb cuts & wooden river-dock steps aligned with crosswalks (cols 4, 8, 12)
        for (const crossCol of [4, 8, 12]) {
          const cx0 = BOARD_LEFT + crossCol * TILE_W + 8;
          // Stone park path slabs bridging sidewalk to riverfront dock
          ctx.fillStyle = '#c9c3b6';
          ctx.fillRect(cx0, wy + 12, TILE_W - 16, 40);
          ctx.fillStyle = '#a6a092';
          ctx.fillRect(cx0, wy + 24, TILE_W - 16, 2);
          ctx.fillRect(cx0, wy + 38, TILE_W - 16, 2);
          // Warm wooden river-dock step along seawall edge
          ctx.fillStyle = '#78350f';
          ctx.fillRect(cx0 - 2, wy + 1, TILE_W - 12, 9);
          ctx.fillStyle = '#b45309';
          for (let px = cx0; px < cx0 + TILE_W - 16; px += 8) {
            ctx.fillRect(px, wy + 2, 6, 7);
          }
        }

        // Riverfront stone balustrade strictly along outer non-playable sections (keeps playable waterfront open!)
        drawRiverBalustrade(ctx, 4, BOARD_LEFT - 14, wy + 3);
        drawRiverBalustrade(ctx, BOARD_RIGHT + 14, LOGICAL_W - 4, wy + 3);

        // Outer left & right urban park bays: stone planter beds with trimmed shrubs/compact trees + park bench + streetlamp
        drawCityPlanterBox(ctx, 8, wy + 14, 46, 34, true, flowerColor);
        drawParkBench(ctx, 78, wy + 32);
        drawStreetLamp(ctx, BOARD_LEFT - 6, wy + 52, animTime);
        drawBollard(ctx, BOARD_LEFT - 6, wy + 60);

        drawCityPlanterBox(
          ctx,
          BOARD_RIGHT + 14,
          wy + 14,
          52,
          34,
          false,
          flowerColor,
        );
        drawStreetLamp(ctx, BOARD_RIGHT + 8, wy + 52, animTime);
        drawBollard(ctx, BOARD_RIGHT + 8, wy + 60);
      }

      // --- START PROMENADE, CHECKPOINT PLAZAS & SANCTUARY URBAN/ARCHITECTURAL FIXTURES ---
      if (kind === 'start_bank' || kind === 'checkpoint' || kind === 'sanctuary') {
        const cacaoImg = assetsRef.current['item_cacao_basket'];
        const cacaoRatio =
          (getConfig('assetCacaoAspectRatio') as number) || 722 / 670;
        const basketH = 34;
        const basketW = Math.round(basketH * cacaoRatio);

        // Sidewalk safety bollards & colonial wrought-iron streetlamps flanking the walkable plaza
        drawStreetLamp(ctx, BOARD_LEFT - 6, wy + TILE_H - 14, animTime);
        drawStreetLamp(ctx, BOARD_RIGHT + 8, wy + TILE_H - 14, animTime);

        if (kind === 'start_bank' || kind === 'checkpoint') {
          drawBollard(ctx, BOARD_LEFT - 6, wy + 10);
          drawBollard(ctx, BOARD_RIGHT + 8, wy + 10);

          // Stone-bordered urban planter beds & wooden park benches in the outer promenade bays!
          drawCityPlanterBox(ctx, 8, wy + 16, 46, 34, true, '#f43f5e');
          drawParkBench(ctx, 78, wy + 32);
          drawCityPlanterBox(ctx, BOARD_RIGHT + 16, wy + 16, 46, 34, false, '#fb923c');
        }

        if (kind === 'checkpoint') {
          // Riverfront stone balustrade along outer water-facing south edge
          drawRiverBalustrade(ctx, 4, BOARD_LEFT - 14, wy + TILE_H - 6);
          drawRiverBalustrade(ctx, BOARD_RIGHT + 14, LOGICAL_W - 4, wy + TILE_H - 6);
        }

        // Harvested golden cacao baskets on Malabo Start & Cacao Grove Checkpoint (non-blocking outer corners)
        if (kind === 'start_bank' || row === 8) {
          if (cacaoImg && cacaoImg.complete && cacaoImg.naturalWidth > 0) {
            ctx.drawImage(
              cacaoImg,
              BOARD_LEFT + 12,
              wy + TILE_H - basketH - 10,
              basketW,
              basketH,
            );
            ctx.drawImage(
              cacaoImg,
              BOARD_RIGHT - 12 - basketW,
              wy + TILE_H - basketH - 10,
              basketW,
              basketH,
            );
          }
        }

        // Authentic carved district plaques
        if (kind === 'start_bank') {
          drawDistrictPlaque(ctx, BOARD_LEFT + 108, wy + TILE_H - 14, 'MALABO COAST');
        } else if (row === 8) {
          drawDistrictPlaque(ctx, BOARD_LEFT + 108, wy + TILE_H - 14, 'CACAO GROVE');
        } else if (row === 17) {
          drawDistrictPlaque(ctx, BOARD_LEFT + 108, wy + TILE_H - 14, 'BASALT VIEW');
        } else if (kind === 'sanctuary') {
          drawDistrictPlaque(ctx, BOARD_LEFT + 108, wy + TILE_H - 14, 'ILADYI FALLS');
        }
      }
    }
  };

  const drawLaneEntity = (
    ctx: CanvasRenderingContext2D,
    ent: LaneEntity,
    animTime: number,
  ) => {
    const img = assetsRef.current[ent.assetKey];
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (ent.assetKey === 'swamp_floating_log') {
      const bobY = Math.sin(animTime * 3.2 + ent.x * 0.02) * 1.6;

      // Trailing animated foam wake behind moving log!
      const tailX = ent.dir === 1 ? ent.x - ent.width / 2 - 4 : ent.x + ent.width / 2 + 4;
      const wakeDir = -ent.dir;
      const wakePulse = Math.sin(animTime * 8 + ent.x * 0.05);
      ctx.fillStyle = 'rgba(207, 250, 254, 0.34)';
      ctx.fillRect(Math.round(tailX + wakeDir * 6 - 5), Math.round(ent.y - 10 + bobY), 10, 3);
      ctx.fillRect(Math.round(tailX + wakeDir * 15 - 4), Math.round(ent.y + 4 + bobY + wakePulse), 8, 3);
      ctx.fillStyle = 'rgba(153, 246, 228, 0.24)';
      ctx.fillRect(Math.round(tailX + wakeDir * 26 - 3), Math.round(ent.y - 3 + bobY), 6, 2);

      // Deep submerged shadow under log
      ctx.fillStyle = 'rgba(0, 18, 22, 0.48)';
      ctx.beginPath();
      ctx.roundRect(
        Math.round(ent.x - ent.width / 2),
        Math.round(ent.y - ent.height * 0.34 + 6 + bobY),
        Math.round(ent.width),
        Math.round(ent.height * 0.72),
        12,
      );
      ctx.fill();

      if (img && img.complete && img.naturalWidth > 0) {
        const logRatio =
          (getConfig('assetSwampLogAspectRatio') as number) || 729 / 374;
        const segH = 58;
        const segW = Math.round(segH * logRatio);
        const segments = ent.padCount ?? 2;
        const stepX = (ent.width - segW * 0.76) / Math.max(1, segments - 1);
        const startX = ent.x - ent.width / 2 + segW * 0.38;

        for (let i = 0; i < segments; i++) {
          const sx = segments === 1 ? ent.x : startX + i * stepX;
          ctx.save();
          ctx.translate(Math.round(sx), Math.round(ent.y + bobY));
          ctx.rotate(0.24); // Aligns natural mahogany log horizontally with zero distortion
          ctx.drawImage(
            img,
            Math.round(-segW / 2),
            Math.round(-segH / 2),
            segW,
            segH,
          );
          ctx.restore();
        }
      } else {
        ctx.fillStyle = '#5c2d16';
        ctx.beginPath();
        ctx.roundRect(
          Math.round(ent.x - ent.width / 2),
          Math.round(ent.y - 20 + bobY),
          Math.round(ent.width),
          40,
          10,
        );
        ctx.fill();
        ctx.fillStyle = '#854d0e';
        ctx.fillRect(
          Math.round(ent.x - ent.width / 2 + 8),
          Math.round(ent.y - 12 + bobY),
          Math.round(ent.width - 16),
          10,
        );
      }
      ctx.restore();
      return;
    }

    if (ent.assetKey === 'swamp_lily_pad') {
      const pads = ent.padCount ?? 2;
      const lilyRatio =
        (getConfig('assetSwampLilyPadAspectRatio') as number) || 660 / 651;
      const padH = 56;
      const padW = Math.round(padH * lilyRatio);
      const spacing = ent.width / pads;
      const leftEdge = ent.x - ent.width / 2 + spacing / 2;

      // Trailing water wake behind lily pad cluster
      const tailX = ent.dir === 1 ? ent.x - ent.width / 2 - 4 : ent.x + ent.width / 2 + 4;
      const wakeDir = -ent.dir;
      ctx.fillStyle = 'rgba(207, 250, 254, 0.3)';
      ctx.fillRect(Math.round(tailX + wakeDir * 8 - 4), Math.round(ent.y - 7), 8, 2);
      ctx.fillRect(Math.round(tailX + wakeDir * 16 - 3), Math.round(ent.y + 6), 6, 2);

      for (let i = 0; i < pads; i++) {
        const px = leftEdge + i * spacing;
        const bobY = Math.sin(animTime * 3.6 + i * 1.1 + ent.x * 0.015) * 1.8;

        ctx.fillStyle = 'rgba(0, 22, 24, 0.4)';
        ctx.beginPath();
        ctx.ellipse(
          px,
          ent.y + 5 + bobY,
          Math.max(1, padW * 0.48),
          Math.max(1, padH * 0.44),
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();

        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(
            img,
            Math.round(px - padW / 2),
            Math.round(ent.y - padH / 2 + bobY),
            padW,
            padH,
          );
        } else {
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(px, ent.y + bobY, 24, 0.25, Math.PI * 2 - 0.25);
          ctx.lineTo(px, ent.y + bobY);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }

    // --- ROAD VEHICLES (Malabo Taxi, Cacao Cargo Truck, Island Minibus) ---
    // Grounded contact shadow strictly centered inside the asphalt lane
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(
      Math.round(ent.x),
      Math.round(ent.y + ent.height * 0.35),
      Math.max(1, ent.width * 0.46),
      9,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Soft warm headlight beam along the asphalt lane in direction of travel
    const frontX = ent.dir === 1 ? ent.x + ent.width * 0.44 : ent.x - ent.width * 0.44;
    const beamLen = 36;
    const beamGrad = ctx.createLinearGradient(
      frontX,
      ent.y,
      frontX + ent.dir * beamLen,
      ent.y,
    );
    beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.24)');
    beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(frontX, ent.y - 9);
    ctx.lineTo(frontX + ent.dir * beamLen, ent.y - 19);
    ctx.lineTo(frontX + ent.dir * beamLen, ent.y + 19);
    ctx.lineTo(frontX, ent.y + 9);
    ctx.closePath();
    ctx.fill();

    const movingRight = ent.dir === 1;
    const needsFlip =
      (movingRight && ent.baseFacing === 'left') ||
      (!movingRight && ent.baseFacing === 'right');

    // Strictly centered vertically on the asphalt lane
    ctx.translate(Math.round(ent.x), Math.round(ent.y - 1));
    if (needsFlip) {
      ctx.scale(-1, 1);
    }

    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(
        img,
        Math.round(-ent.width / 2),
        Math.round(-ent.height / 2),
        Math.round(ent.width),
        Math.round(ent.height),
      );
    } else {
      ctx.fillStyle =
        ent.assetKey === 'vehicle_malabo_taxi'
          ? '#38bdf8'
          : ent.assetKey === 'vehicle_cacao_truck'
            ? '#c2410c'
            : '#facc15';
      ctx.fillRect(
        Math.round(-ent.width / 2),
        Math.round(-ent.height * 0.38),
        Math.round(ent.width),
        Math.round(ent.height * 0.76),
      );
    }

    ctx.restore();
  };

  const drawGridCharacter = (
    ctx: CanvasRenderingContext2D,
    char: GridCharacter,
    isActive: boolean,
    isWaitingTarget: boolean,
    offsetX: number,
    animTime: number,
  ) => {
    const isWaterStep =
      ROW_KINDS[char.row] === 'water' ||
      (char.hopping && ROW_KINDS[char.hopToRow] === 'water');
    // Grounded stride lift on streets/parks (7px) & nimble log-to-log step on water (14px)
    const hopArc = char.hopping
      ? Math.sin((char.hopTimer / char.hopDuration) * Math.PI) *
        (isWaterStep ? 14 : 7)
      : 0;
    const cx = Math.round(char.x + offsetX);
    const cy = Math.round(char.y);

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // 1. Waiting Partner Pulsing Golden Beacon Ring
    if (isWaitingTarget) {
      const pulse = 0.55 + 0.45 * Math.sin(animTime * 7.5);
      ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(
        cx,
        cy + 14,
        Math.max(1, 28 + pulse * 5),
        Math.max(1, 11 + pulse * 2),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();

      const bob = Math.sin(animTime * 7) * 3;
      const tagY = cy - 50 + bob;
      ctx.fillStyle = 'rgba(6, 78, 59, 0.94)';
      ctx.beginPath();
      ctx.roundRect(cx - 32, tagY - 11, 64, 18, 6);
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(uiLangRef.current === 'en' ? 'JOIN ▼' : 'AQUÍ ▼', cx, tagY - 2);
    }

    // 2. Active Character Selection Halo
    if (isActive) {
      const pulse = 0.6 + 0.4 * Math.sin(animTime * 8);
      ctx.strokeStyle =
        char.id === 'player'
          ? `rgba(251, 191, 36, ${pulse})`
          : `rgba(52, 211, 153, ${pulse})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(
        cx,
        cy + 14,
        Math.max(1, 24 + pulse * 3),
        Math.max(1, 9 + pulse * 1.5),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }

    // Crisp Ground Shadow
    const shScale = Math.max(0.5, 1 - hopArc / 48);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy + 15,
      Math.max(1, 18 * shScale),
      Math.max(1, 6.5 * shScale),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // 16-bit Multi-Frame SpriteRenderer Rendering (Full WALK cycle for both Player & Okomo; grounded Frame-0 IDLE, ZERO spinning!)
    const renderer =
      char.id === 'player' ? playerSpriteRef.current : okomoSpriteRef.current;
    const isWalkingAction = char.animState.currentAction === 'walk';
    const activeAssetKey =
      char.id === 'player'
        ? isWalkingAction
          ? 'player_traveler_walk'
          : 'player_traveler_idle'
        : isWalkingAction
          ? 'npc_okomo_guinea_walk'
          : 'npc_okomo_guinea_idle';
    const activeImg = assetsRef.current[activeAssetKey];
    const drawSize = 74;
    const breathY = isWalkingAction ? 0 : Math.sin(animTime * 2.6) * 1.0;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(cx, Math.round(cy + 17 - hopArc + breathY));
    if (!char.facingRight) {
      ctx.scale(-1, 1);
    }

    if (
      renderer &&
      activeImg &&
      activeImg.complete &&
      activeImg.naturalWidth > 0
    ) {
      renderer.draw(
        ctx,
        char.animState,
        Math.round(-drawSize / 2),
        Math.round(-drawSize * 0.92),
        drawSize,
        drawSize,
        assetsRef.current,
      );
    } else {
      ctx.fillStyle = char.id === 'player' ? '#0284c7' : '#d97706';
      ctx.fillRect(-13, -38, 26, 30);
      ctx.fillStyle = char.id === 'player' ? '#fed7aa' : '#572708';
      ctx.fillRect(-10, -54, 20, 16);
    }
    ctx.restore();

    // Active Turn Floating Arrow Badge
    if (isActive) {
      const bob = Math.sin(animTime * 9) * 3;
      const badgeY = cy - 50 - hopArc + bob;
      ctx.fillStyle = char.id === 'player' ? '#f59e0b' : '#10b981';
      ctx.beginPath();
      ctx.roundRect(cx - 28, badgeY - 10, 56, 17, 6);
      ctx.fill();
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#1c1917';
      ctx.font = '900 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label =
        char.id === 'player'
          ? uiLangRef.current === 'en'
            ? 'YOU ▼'
            : 'TÚ ▼'
          : 'OKOMO ▼';
      ctx.fillText(label, cx, badgeY - 1);
    }

    ctx.restore();
  };

  const drawOkomoLlevameBubble = (
    ctx: CanvasRenderingContext2D,
    okomo: GridCharacter,
    camY: number,
    shoutTimer: number,
    showEnglishGloss: boolean,
  ) => {
    if (shoutTimer <= 0) return;

    const elapsed = OKOMO_SHOUT_DURATION - shoutTimer;
    let scale = 1;
    if (elapsed < 0.12) {
      const u = elapsed / 0.12;
      scale = 0.35 + 0.78 * (1 - Math.pow(1 - u, 3));
    } else if (elapsed < 0.2) {
      const u = (elapsed - 0.12) / 0.08;
      scale = 1.13 - 0.13 * u;
    }

    const alpha = shoutTimer < 0.25 ? Math.max(0, shoutTimer / 0.25) : 1;
    const bob = Math.sin(elapsed * 10) * 2;
    const boxW = showEnglishGloss ? 198 : 186;
    const boxH = showEnglishGloss ? 50 : 34;

    // Screen-space anchor so bubble is ALWAYS 100% legible inside the viewport!
    const screenX = okomo.x;
    const screenY = okomo.y - camY - 64 + bob;
    const anchorX = Math.max(
      BOARD_LEFT + boxW / 2 + 10,
      Math.min(BOARD_RIGHT - boxW / 2 - 10, Math.round(screenX)),
    );
    const anchorY = Math.max(
      82 + boxH,
      Math.min(LOGICAL_H - 28, Math.round(screenY)),
    );

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(anchorX, anchorY);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
    ctx.beginPath();
    ctx.roundRect(-boxW / 2 + 3, -boxH + 3, boxW, boxH, 10);
    ctx.fill();

    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH, boxW, boxH, 10);
    ctx.fill();

    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-boxW / 2 + 3, -boxH + 3, boxW - 6, boxH - 6, 7);
    ctx.stroke();

    // Pointer tail
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.moveTo(-9, -2);
    ctx.lineTo(0, 11);
    ctx.lineTo(9, -2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-9, -1);
    ctx.lineTo(0, 11);
    ctx.lineTo(9, -1);
    ctx.stroke();

    ctx.fillStyle = '#fffbeb';
    ctx.fillRect(-8, -4, 16, 4);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#065f46';
    ctx.font = '900 16px "Cinzel", Georgia, serif';
    ctx.fillText(
      '¡Llévame contigo!',
      0,
      showEnglishGloss ? -boxH + 18 : -boxH / 2 + 1,
    );

    if (showEnglishGloss) {
      ctx.fillStyle = '#57534e';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('Take me with you!', 0, -boxH + 36);
    }

    ctx.restore();
  };

  // Slim Vertical Expedition Progress Tracker on the Far Right Margin (0px gameplay overlap!)
  const drawExpeditionTracker = (
    ctx: CanvasRenderingContext2D,
    duoRow: number,
    animTime: number,
  ) => {
    const tr = TRANSLATIONS[uiLangRef.current];
    const railX = LOGICAL_W - 50;
    const railTop = 122;
    const railBot = LOGICAL_H - 76;
    const railH = railBot - railTop;

    ctx.save();
    // Carved translucent dark stone pill rail
    ctx.fillStyle = 'rgba(12, 24, 19, 0.86)';
    ctx.beginPath();
    ctx.roundRect(railX - 36, railTop - 26, 72, railH + 52, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Background track
    ctx.fillStyle = '#1c2b25';
    ctx.beginPath();
    ctx.roundRect(railX - 4, railTop, 8, railH, 4);
    ctx.fill();

    // Live emerald-to-gold climb fill
    const progress = Math.max(0, Math.min(1, duoRow / TOP_ROW));
    const fillH = Math.max(4, railH * progress);
    const grad = ctx.createLinearGradient(0, railBot, 0, railTop);
    grad.addColorStop(0, '#10b981');
    grad.addColorStop(0.55, '#34d399');
    grad.addColorStop(1, '#fbbf24');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(railX - 4, railBot - fillH, 8, fillH, 4);
    ctx.fill();

    // 4 Expedition Landmarks: Malabo (0), Cacao Grove (8), Basalt View (17), Iladyi Falls (27)
    const milestones = [
      {row: 0, label: tr.swampLandmarkMalabo},
      {row: 8, label: tr.swampLandmarkCacao},
      {row: 17, label: tr.swampLandmarkBasalt},
      {row: 27, label: tr.swampLandmarkIladyi},
    ];

    for (const ms of milestones) {
      const frac = ms.row / TOP_ROW;
      const my = railBot - frac * railH;
      const reached = duoRow >= ms.row;

      ctx.fillStyle = reached ? '#fbbf24' : '#334155';
      ctx.beginPath();
      ctx.arc(railX, my, ms.row === 27 ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = reached ? '#fffbeb' : '#64748b';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Tiny crisp landmark label right underneath or above dot
      ctx.fillStyle = reached ? '#fef08a' : '#cbd5e1';
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        ms.label,
        railX,
        ms.row === 27 ? my - 14 : ms.row === 0 ? my + 14 : my - 11,
      );
    }

    // Pulsing Live Explorer Marker
    const markerY = railBot - progress * railH;
    const pulse = 1 + 0.2 * Math.sin(animTime * 6);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.beginPath();
    ctx.arc(railX, markerY, Math.max(1, 10 * pulse), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(railX, markerY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  };

  // -------------------------------------------------------------------------
  // DRAW FRAME
  // -------------------------------------------------------------------------
  const draw = (ctx: CanvasRenderingContext2D) => {
    prepareCanvas(ctx, LOGICAL_W, LOGICAL_H);
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.imageSmoothingEnabled = false;

    const s = simRef.current;

    ctx.save();
    let shakeX = 0;
    let shakeY = 0;
    if (s.shakeTimer > 0) {
      const mag = s.shakeMag * (s.shakeTimer / 0.34);
      shakeX = Math.round((Math.random() - 0.5) * mag * 2);
      shakeY = Math.round((Math.random() - 0.5) * mag * 2);
    }

    // Apply smooth vertical scrolling camera transform
    ctx.save();
    ctx.translate(shakeX, Math.round(-s.camY) + shakeY);

    // 1. Rich 16-bit Equatorial Guinea Terrain, Waterfall Vista, Ceiba Trees & Props
    drawWorldTerrain(ctx, s.camY, s.animTime);

    // 2. Render Moving Water Platforms FIRST (underneath characters!)
    for (const lane of s.lanes) {
      if (lane.kind !== 'water') continue;
      const ly = rowToWorldCenterY(lane.row);
      if (ly < s.camY - 90 || ly > s.camY + LOGICAL_H + 90) continue;
      for (const ent of lane.entities) {
        drawLaneEntity(ctx, ent, s.animTime);
      }
    }

    // 3. Render Road Vehicles & Characters Y-sorted naturally
    for (const lane of s.lanes) {
      if (lane.kind !== 'road') continue;
      const ly = rowToWorldCenterY(lane.row);
      if (ly < s.camY - 90 || ly > s.camY + LOGICAL_H + 90) continue;
      for (const ent of lane.entities) {
        drawLaneEntity(ctx, ent, s.animTime);
      }
    }

    const sharingTile =
      s.mainPlayer.row === s.okomo.row &&
      Math.abs(s.mainPlayer.x - s.okomo.x) < 28;
    const playerOffsetX = sharingTile ? 14 : 0;
    const okomoOffsetX = sharingTile ? -14 : 0;

    const drawOrder = [
      {char: s.mainPlayer, offsetX: playerOffsetX},
      {char: s.okomo, offsetX: okomoOffsetX},
    ].sort((a, b) => a.char.y - b.char.y);

    for (const item of drawOrder) {
      const isPlayer = item.char.id === 'player';
      const isActive =
        s.outcome === 'PLAYING' && s.activeCharacter === item.char.id;
      const isWaitingTarget =
        isPlayer && s.outcome === 'PLAYING' && s.activeCharacter === 'okomo';

      drawGridCharacter(
        ctx,
        item.char,
        isActive,
        isWaitingTarget,
        item.offsetX,
        s.animTime,
      );
    }

    // 4. Rising Cascadas de Iladyi Waterfall Mist Particles
    if (s.camY < SANCTUARY_VISTA_H + 140) {
      for (const m of s.mistDrops) {
        ctx.save();
        ctx.globalAlpha = m.alpha;
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(m.x, m.y, Math.max(1, m.size), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 5. Soft Golden Rainforest Fireflies / Sun Motes along Canopy Borders
    for (const ff of s.fireflies) {
      const fy = ff.y + Math.sin(s.animTime * ff.speed + ff.phase) * ff.driftY;
      if (fy < s.camY - 20 || fy > s.camY + LOGICAL_H + 20) continue;
      const fx = ff.x + Math.cos(s.animTime * ff.speed * 0.8 + ff.phase) * ff.driftX;
      const glow = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(s.animTime * 3.5 + ff.phase));

      ctx.save();
      ctx.globalAlpha = glow * 0.4;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(fx, fy, Math.max(1, ff.size * 2.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = glow;
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(Math.round(fx - 1), Math.round(fy - 1), 3, 3);
      ctx.restore();
    }

    // 6. Action Particles (water rings, splashes, crashes, dust puffs, reunite sparkles)
    for (const pt of s.particles) {
      const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (pt.ring) {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(
          pt.x,
          pt.y + 6,
          Math.max(1, pt.size),
          Math.max(1, pt.size * 0.45),
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.fillRect(
          Math.round(pt.x - pt.size / 2),
          Math.round(pt.y - pt.size / 2),
          Math.max(1, Math.round(pt.size)),
          Math.max(1, Math.round(pt.size)),
        );
      }
      ctx.restore();
    }

    // 7. Floating Event Banners ("REUNITED!", "CHECKPOINT: CACAO GROVE!", "SPLASH!")
    for (const b of s.banners) {
      const alpha = Math.max(0, 1 - b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '900 18px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#1c1917';
      ctx.strokeText(b.text, Math.round(b.x), Math.round(b.y));
      ctx.fillStyle = b.color;
      ctx.fillText(b.text, Math.round(b.x), Math.round(b.y));
      ctx.restore();
    }

    ctx.restore(); // End world camera transform

    // 8. Screen-Space Okomo Speech Bubble ("¡Llévame contigo!")
    if (s.okomoShoutTimer > 0 && s.outcome === 'PLAYING') {
      drawOkomoLlevameBubble(
        ctx,
        s.okomo,
        s.camY,
        s.okomoShoutTimer,
        uiLangRef.current === 'en',
      );
    }

    // 9. Slim Vertical Expedition Progress Tracker on Far Right Rainforest Margin
    const liveDuoRow =
      s.outcome === 'WIN'
        ? TOP_ROW
        : Math.max(s.checkpointRow, (s.mainPlayer.row + s.okomo.row) * 0.5);
    drawExpeditionTracker(ctx, liveDuoRow, s.animTime);

    ctx.restore();
  };

  // Ref-cached 60fps Game Loop (empty dependency array!)
  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  useEffect(() => {
    let raf = 0;
    const loop = (time: number) => {
      stepperRef.current?.(time, (dt) => updateRef.current(dt));
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawRef.current(ctx);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const phaseCue = hud.isFinalStretch
    ? hud.activeCharacter === 'player'
      ? t.swampCuePlayerFinal
      : t.swampCueOkomoFinal
    : hud.stretchKind === 'road'
      ? hud.activeCharacter === 'player'
        ? t.swampCuePlayerRoad
        : t.swampCueOkomoRoad
      : hud.activeCharacter === 'player'
        ? t.swampCuePlayerSwamp
        : t.swampCueOkomoSwamp;

  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-stone-950 select-none touch-none overflow-hidden">
      {/* SLIM TOP MINIGAME HUD STRIP (0px overflow on 360px portrait & short landscape!) */}
      <div className="absolute top-1 left-2 right-2 z-30 pointer-events-none flex flex-col gap-1 max-w-6xl mx-auto">
        <div className="w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 bg-stone-900/92 border border-emerald-500/60 rounded-xl px-2 sm:px-3 py-1 shadow-lg backdrop-blur-sm">
          {/* Left: Equatorial Guinea Flag, Stage Badge & Shared Hearts */}
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 bg-stone-950/90 px-2 py-0.5 rounded-lg border border-amber-500/40 whitespace-nowrap">
              <CountryFlag country="malabo" className="w-5 h-3.5 shrink-0" />
              <span className="text-[10px] sm:text-xs font-black text-amber-300">
                {t.swampStageLabel(hud.stage)}
              </span>
            </div>

            <div className="flex items-center gap-0.5 bg-stone-950 px-1.5 py-0.5 rounded-lg border border-red-500/40 whitespace-nowrap">
              {Array.from({length: hud.maxLives}).map((_, idx) => (
                <Heart
                  key={idx}
                  size={12}
                  className={
                    idx < hud.lives
                      ? 'text-red-500 fill-red-500'
                      : 'text-stone-700 fill-stone-800'
                  }
                />
              ))}
            </div>
          </div>

          {/* Center: Active Turn Switcher + Objective Cue */}
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <div
              className={`flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] sm:text-xs font-black tracking-wide whitespace-nowrap ${
                hud.activeCharacter === 'player'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-emerald-500/25 border-emerald-400 text-emerald-200 animate-pulse'
              }`}>
              <span>{hud.activeCharacter === 'player' ? '🧭' : '🌿'}</span>
              <span>
                {hud.activeCharacter === 'player'
                  ? t.swampGuidingPlayer
                  : t.swampGuidingOkomo}
              </span>
            </div>

            <div className="hidden lg:flex items-center text-xs font-semibold text-amber-100/95 truncate max-w-xs">
              <span>{phaseCue}</span>
            </div>
          </div>

          {/* Right: Climb Percentage + Back to Malabo */}
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 shrink-0">
            <div className="flex items-center gap-1 bg-stone-950 px-2 py-0.5 rounded-lg border border-emerald-500/40 text-emerald-300 text-[10px] sm:text-xs font-black whitespace-nowrap">
              <span>🌊</span>
              <span>{hud.progressPct}%</span>
            </div>

            <button
              type="button"
              onClick={onExitToMalabo}
              className="pointer-events-auto shrink-0 bg-stone-800 hover:bg-stone-700 border border-stone-600 text-stone-100 text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 transition">
              <ArrowLeft size={12} />
              <span className="max-[460px]:hidden">{t.swampBackMalaboBtn}</span>
            </button>
          </div>
        </div>

        {/* Compact non-blocking control & phase hint pills */}
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="lg:hidden bg-stone-900/85 border border-emerald-700/60 text-emerald-100 text-[10px] font-semibold px-2 py-0.5 rounded-full truncate max-w-[65%]">
            {phaseCue}
          </div>
          <div className="bg-stone-900/75 border border-stone-700/80 text-amber-200/90 text-[10px] sm:text-[11px] font-semibold px-2.5 py-0.5 rounded-full ml-auto whitespace-nowrap">
            {showTouchControls ? t.swampControlTouch : t.swampControlDesktop}
          </div>
        </div>
      </div>

      {/* CONTINUOUS VERTICAL BIOKO CROSSING CANVAS (Pure 4-way Swipe Surface on Touch!) */}
      <div className="flex-1 w-full min-h-0 relative flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={LOGICAL_W}
          height={LOGICAL_H}
          style={{
            aspectRatio: `${LOGICAL_W} / ${LOGICAL_H}`,
            width: `min(100%, calc(100vh * ${LOGICAL_W} / ${LOGICAL_H}))`,
            imageRendering: 'pixelated',
          }}
          className="h-auto max-w-full max-h-full touch-none"
        />
      </div>

      {/* END-OF-RUN OVERLAY (WIN OR FAIL — Short-Landscape Compact Safe!) */}
      {hud.outcome !== 'PLAYING' && (
        <MenuOverlay
          tone={hud.outcome === 'WIN' ? 'victory' : 'danger'}
          zIndex={38}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto bg-stone-900/95 border-2 border-emerald-500 rounded-2xl p-5 [@media(max-height:450px)]:p-3 shadow-2xl flex flex-col items-center text-center gap-3 [@media(max-height:450px)]:gap-1.5 text-stone-100">
            <div className="text-3xl [@media(max-height:450px)]:hidden">
              {hud.outcome === 'WIN' ? '🌊' : '💦'}
            </div>

            <h2 className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-amber-300 font-serif leading-tight">
              {hud.outcome === 'WIN' ? t.swampWinTitle : t.swampFailTitle}
            </h2>

            <p className="text-xs sm:text-sm text-stone-200 leading-snug">
              {hud.outcome === 'WIN' ? t.swampWinSubtitle : t.swampFailDesc}
            </p>

            {/* Run Progress Stat */}
            <div className="w-full bg-stone-950/85 border border-stone-700 rounded-xl p-2 flex items-center justify-center gap-3 text-xs">
              <span className="text-emerald-300 font-bold">
                {t.swampStageProgressStat(hud.stage, 3, hud.progressPct)}
              </span>
            </div>

            {/* Bilingual Cultural Insight & Bonus on Win */}
            {hud.outcome === 'WIN' && (
              <>
                <div className="inline-flex items-center gap-1.5 bg-amber-500/20 border border-amber-400 text-amber-300 font-black px-3 py-1 rounded-full text-xs sm:text-sm">
                  <Trophy size={15} />
                  <span>{t.trailPointsEarned(winBonusPoints)}</span>
                </div>

                <div className="w-full bg-stone-950/90 border border-emerald-700/60 rounded-xl p-2.5 text-left space-y-1 [@media(max-height:450px)]:hidden">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
                    <Sparkles size={13} />
                    <span>Cascadas de Iladyi • Bioko, Guinea Ecuatorial</span>
                  </div>
                  <p className="text-xs text-amber-100 font-serif">
                    "{t.swampWinCulturalEs}"
                  </p>
                  <p className="text-[11px] text-stone-300 italic">
                    ({t.swampWinCulturalEn})
                  </p>
                </div>
              </>
            )}

            {/* Action Buttons (Side-by-side on short landscape!) */}
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={resetRun}
                autoFocus
                className="w-full min-h-[48px] bg-amber-500 hover:bg-amber-400 text-stone-950 font-black py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-2 transition active:scale-95 shadow-lg">
                <RotateCw size={17} />
                <span>
                  {hud.outcome === 'WIN'
                    ? t.swampPlayAgainBtn
                    : t.swampTryAgainBtn}
                </span>
              </button>
              <button
                type="button"
                onClick={onExitToMalabo}
                className="w-full min-h-[48px] bg-stone-800 hover:bg-stone-700 border border-stone-600 text-white font-bold py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-2 transition active:scale-95">
                <ArrowLeft size={17} />
                <span>{t.swampBackMalaboBtn}</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}
    </div>
  );
};
