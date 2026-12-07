// tslint:disable
/* eslint-disable */
import {RegionId} from './dialogueData';

/**
 * High-tier 16-bit / 32-bit retro digital character rendering.
 * Prioritizes high-resolution pixel art image assets (spritesheets / static frames).
 * Enforces imageSmoothingEnabled = false for pixel-crisp retro aesthetic.
 * Strictly ZERO spinning, ZERO rotation angles, ZERO neck snapping.
 * Idle breathing is a subtle 1-pixel vertical sine wave.
 */

export const MENTOR_SPRITE_DRAW_HEIGHT = 116;
export const SPRITE_FEET_ANCHOR_RATIO = 0.94;

/**
 * Returns the visual top Y coordinate of a mentor's rendered sprite given their
 * entity box (y, h), accounting for the feet-anchored 116px sprite height.
 */
export function getMentorSpriteTopY(y: number, h: number): number {
  return y + h - MENTOR_SPRITE_DRAW_HEIGHT * SPRITE_FEET_ANCHOR_RATIO;
}

// Draw an image frame centered on ground coordinate (0, 0)
function drawSpriteFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  destWidth: number,
  destHeight: number,
  facingRight: boolean,
  offsetY: number,
) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (!facingRight) {
    ctx.scale(-1, 1);
  }

  // Draw with feet anchored right above ground shadow
  const dx = -destWidth / 2;
  const dy = -destHeight * SPRITE_FEET_ANCHOR_RATIO + offsetY;

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, destWidth, destHeight);
  ctx.restore();
}

/**
 * Ground shadow anchored at feet
 */
function drawGroundShadow(ctx: CanvasRenderingContext2D, radiusX = 30, radiusY = 9) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, -3, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.fill();
  ctx.restore();
}

// -------------------------------------------------------------
// PLAYER TRAVELER
// -------------------------------------------------------------
export function drawTraveler(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isMoving: boolean,
  facingRight: boolean,
  animTime: number,
  assets?: Record<string, HTMLImageElement | null>,
) {
  ctx.save();
  ctx.translate(Math.round(x + w / 2), Math.round(y + h));

  // Ground shadow
  drawGroundShadow(ctx, 28, 8);

  // Check if asset images are available
  const walkImg = assets?.player_traveler_walk;
  const idleImg = assets?.player_traveler_idle || assets?.player_traveler;

  const destW = 112;
  const destH = 112;

  if (isMoving && walkImg && walkImg.complete && walkImg.naturalWidth > 0) {
    // 16-frame sideways walk cycle from generated spritesheet (512x512 per frame)
    const frameIdx = Math.floor(animTime * 10) % 16;
    const sx = frameIdx * 512;
    drawSpriteFrame(ctx, walkImg, sx, 0, 512, 512, destW, destH, facingRight, 0);
    ctx.restore();
    return;
  }

  if (idleImg && idleImg.complete && idleImg.naturalWidth > 0) {
    // Front/three-quarter facing idle frame (Frame 0 strictly, ZERO spinning!)
    // Subtle 1-pixel breathing cycle
    const breathY = Math.sin(animTime * 2.4) * 1.2;
    drawSpriteFrame(ctx, idleImg, 0, 0, 512, 512, destW, destH, facingRight, breathY);
    ctx.restore();
    return;
  }

  // --- 16-BIT RETRO PIXEL ART FALLBACK (Layered pixel shading & drapery) ---
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (!facingRight) ctx.scale(-1, 1);

  const breathY = isMoving ? 0 : Math.sin(animTime * 2.4) * 1.0;
  const stride = isMoving ? Math.sin(animTime * 10) * 5 : 0;

  // Legs & Boots
  ctx.fillStyle = '#1c1917'; // Outline
  ctx.fillRect(-14 - stride * 0.4, -28, 11, 20);
  ctx.fillRect(3 + stride * 0.4, -28, 11, 20);

  ctx.fillStyle = '#44403c'; // Cargo pants base
  ctx.fillRect(-13 - stride * 0.4, -27, 9, 18);
  ctx.fillRect(4 + stride * 0.4, -27, 9, 18);
  ctx.fillStyle = '#57534e'; // Highlight
  ctx.fillRect(-13 - stride * 0.4, -27, 3, 16);
  ctx.fillRect(4 + stride * 0.4, -27, 3, 16);

  // Boots
  ctx.fillStyle = '#78350f'; // Leather boot
  ctx.fillRect(-15 - stride * 0.5, -10, 13, 9);
  ctx.fillRect(2 + stride * 0.5, -10, 13, 9);
  ctx.fillStyle = '#451a03'; // Sole
  ctx.fillRect(-15 - stride * 0.5, -3, 14, 3);
  ctx.fillRect(2 + stride * 0.5, -3, 14, 3);

  // Torso & Vest (Explorer Navy Blue & Cream Tee)
  const torsoY = Math.round(-64 + breathY);
  ctx.fillStyle = '#0f172a'; // Outline
  ctx.fillRect(-18, torsoY - 2, 36, 38);

  ctx.fillStyle = '#0369a1'; // Deep vest blue
  ctx.fillRect(-17, torsoY - 1, 34, 35);
  ctx.fillStyle = '#0284c7'; // Vest midtone
  ctx.fillRect(-15, torsoY + 2, 30, 30);
  ctx.fillStyle = '#38bdf8'; // Vest shoulder highlight
  ctx.fillRect(-14, torsoY + 1, 28, 4);

  // Inner Tee
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-6, torsoY + 4, 12, 22);
  ctx.fillStyle = '#cbd5e1'; // Shadow fold
  ctx.fillRect(-2, torsoY + 14, 8, 12);

  // Satchel Strap & Buckle
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-14, torsoY + 4, 5, 26);
  ctx.fillStyle = '#fbbf24'; // Brass buckle
  ctx.fillRect(-15, torsoY + 18, 7, 5);

  // Satchel pouch
  ctx.fillStyle = '#854d0e';
  ctx.fillRect(10, torsoY + 18, 12, 14);
  ctx.fillStyle = '#a16207';
  ctx.fillRect(11, torsoY + 19, 10, 5);

  // Head & Explorer Cap
  const headY = Math.round(-82 + breathY);
  // Neck
  ctx.fillStyle = '#fbcfe8';
  ctx.fillRect(-4, headY + 10, 8, 8);

  // Face
  ctx.fillStyle = '#1c1917'; // Face border
  ctx.fillRect(-11, headY - 1, 22, 20);
  ctx.fillStyle = '#fed7aa'; // Warm skin base
  ctx.fillRect(-10, headY, 20, 18);
  ctx.fillStyle = '#ffedd5'; // Highlight
  ctx.fillRect(-8, headY + 1, 16, 6);

  // Eyes with catchlights
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(-6, headY + 5, 3, 4);
  ctx.fillRect(3, headY + 5, 3, 4);
  ctx.fillStyle = '#ffffff'; // Catchlight
  ctx.fillRect(-6, headY + 5, 1, 1);
  ctx.fillRect(3, headY + 5, 1, 1);

  // Friendly smile
  ctx.fillStyle = '#9a3412';
  ctx.fillRect(-3, headY + 13, 6, 2);

  // Hair & Amber Explorer Cap
  ctx.fillStyle = '#573318'; // Brown hair
  ctx.fillRect(-12, headY - 3, 24, 7);
  ctx.fillStyle = '#d97706'; // Amber cap base
  ctx.fillRect(-12, headY - 8, 24, 8);
  ctx.fillStyle = '#f59e0b'; // Cap crown
  ctx.fillRect(-10, headY - 11, 20, 5);
  ctx.fillStyle = '#b45309'; // Visor shade
  ctx.fillRect(-14, headY - 3, 28, 4);

  ctx.restore();
  ctx.restore();
}

// -------------------------------------------------------------
// OKOMO (MALABO, EQUATORIAL GUINEA)
// -------------------------------------------------------------
export function drawOkomo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isMoving: boolean,
  animTime: number,
  assets?: Record<string, HTMLImageElement | null>,
  facingRight = true,
) {
  ctx.save();
  ctx.translate(Math.round(x + w / 2), Math.round(y + h));

  // Ground shadow
  drawGroundShadow(ctx, 32, 9);

  const okomoImg = assets?.npc_okomo_guinea_idle || assets?.npc_okomo_guinea;
  const destW = MENTOR_SPRITE_DRAW_HEIGHT;
  const destH = MENTOR_SPRITE_DRAW_HEIGHT;

  if (okomoImg && okomoImg.complete && okomoImg.naturalWidth > 0) {
    // Stable Frame 0 strictly (ZERO spinning!)
    // Subtle 1-pixel breathing cycle
    const breathY = Math.sin(animTime * 2.0) * 1.2;
    drawSpriteFrame(
      ctx,
      okomoImg,
      0,
      0,
      512,
      512,
      destW,
      destH,
      facingRight,
      breathY,
    );
    ctx.restore();
    return;
  }

  // --- 16-BIT RETRO PIXEL ART FALLBACK FOR OKOMO ---
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (!facingRight) {
    ctx.scale(-1, 1);
  }
  const breathY = Math.sin(animTime * 2.0) * 1.0;

  // Cream Linen Trousers & Sandals
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(-15, -34, 12, 28);
  ctx.fillRect(3, -34, 12, 28);

  ctx.fillStyle = '#f5f5f4'; // Off-white linen
  ctx.fillRect(-14, -33, 10, 26);
  ctx.fillRect(4, -33, 10, 26);
  ctx.fillStyle = '#e2e8f0'; // Fold shading
  ctx.fillRect(-10, -30, 4, 22);
  ctx.fillRect(8, -30, 4, 22);

  // Leather loafers
  ctx.fillStyle = '#3e2312';
  ctx.fillRect(-16, -8, 13, 8);
  ctx.fillRect(3, -8, 13, 8);
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(-16, -2, 14, 2);
  ctx.fillRect(3, -2, 14, 2);

  // Torso: Vibrant Coastal Batik Wax-Print Shirt (Gold, Emerald, Crimson)
  const torsoY = Math.round(-68 + breathY);
  ctx.fillStyle = '#1c1917'; // Border
  ctx.fillRect(-22, torsoY - 2, 44, 38);

  ctx.fillStyle = '#d97706'; // Gold/Amber shirt base
  ctx.fillRect(-21, torsoY - 1, 42, 36);
  ctx.fillStyle = '#f59e0b'; // Gold highlight
  ctx.fillRect(-19, torsoY + 2, 38, 10);

  // Emerald wax-print horizontal bands
  ctx.fillStyle = '#059669';
  ctx.fillRect(-21, torsoY + 12, 42, 6);
  ctx.fillRect(-21, torsoY + 26, 42, 4);

  // Crimson chevron patterns
  ctx.fillStyle = '#b91c1c';
  for (let px = -18; px <= 14; px += 6) {
    ctx.fillRect(px, torsoY + 13, 3, 4);
    ctx.fillRect(px + 1, torsoY + 27, 2, 2);
  }

  // Open V-neck collar & White undershirt
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-5, torsoY + 1, 10, 8);
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(-1, torsoY + 1, 2, 8);

  // Hands & Skin (Deep rich Afro-Hispanic complexion)
  ctx.fillStyle = '#3e2312';
  ctx.fillRect(-25, torsoY + 6, 6, 22); // Left arm
  ctx.fillRect(-26, torsoY + 26, 7, 7); // Left hand
  ctx.fillRect(19, torsoY + 6, 6, 18); // Right arm
  ctx.fillRect(19, torsoY + 22, 7, 7); // Right hand raised in greeting

  // Head & Dignified Features
  const headY = Math.round(-84 + breathY);
  ctx.fillStyle = '#1c1917'; // Neck & head border
  ctx.fillRect(-5, headY + 10, 10, 8);
  ctx.fillRect(-11, headY - 1, 22, 20);

  ctx.fillStyle = '#451a03'; // Rich brown skin base
  ctx.fillRect(-10, headY, 20, 18);
  ctx.fillStyle = '#572708'; // Highlight on forehead/cheeks
  ctx.fillRect(-8, headY + 2, 16, 6);

  // Cropped black hair
  ctx.fillStyle = '#171717';
  ctx.fillRect(-12, headY - 5, 24, 7);
  ctx.fillRect(-10, headY - 8, 20, 5);

  // Trimmed beard & mustache
  ctx.fillStyle = '#262626';
  ctx.fillRect(-8, headY + 12, 16, 7);
  ctx.fillStyle = '#451a03';
  ctx.fillRect(-4, headY + 14, 8, 3);

  // Eyes with catchlights
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-6, headY + 5, 4, 3);
  ctx.fillRect(2, headY + 5, 4, 3);
  ctx.fillStyle = '#171717';
  ctx.fillRect(-5, headY + 5, 2, 3);
  ctx.fillRect(3, headY + 5, 2, 3);

  // Warm smile
  ctx.fillStyle = '#fde047';
  ctx.fillRect(-3, headY + 14, 6, 1.5);

  ctx.restore();
  ctx.restore();
}

// -------------------------------------------------------------
// XIMENA (ANTIGUA, GUATEMALA)
// -------------------------------------------------------------
export function drawXimena(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isMoving: boolean,
  animTime: number,
  assets?: Record<string, HTMLImageElement | null>,
) {
  ctx.save();
  ctx.translate(Math.round(x + w / 2), Math.round(y + h));

  // Ground shadow
  drawGroundShadow(ctx, 30, 8);

  const ximenaImg = assets?.npc_ximena_guatemala_idle || assets?.npc_ximena_guatemala;
  const destW = 116;
  const destH = 116;

  if (ximenaImg && ximenaImg.complete && ximenaImg.naturalWidth > 0) {
    // Front-facing Frame 0 strictly (ZERO spinning!)
    // Subtle 1-pixel breathing cycle
    const breathY = Math.sin(animTime * 2.2) * 1.2;
    drawSpriteFrame(ctx, ximenaImg, 0, 0, 512, 512, destW, destH, true, breathY);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const breathY = Math.sin(animTime * 2.2) * 1.0;

  // Mayan Corte Wrap Skirt (Deep indigo base with woven jaspe lines)
  const skirtY = -38;
  ctx.fillStyle = '#0f172a'; // Border
  ctx.fillRect(-19, skirtY - 1, 38, 34);

  ctx.fillStyle = '#1e1b4b'; // Deep dark indigo
  ctx.fillRect(-18, skirtY, 36, 32);

  // Jaspe woven stripes
  ctx.fillStyle = '#38bdf8'; // Sky blue jaspe
  ctx.fillRect(-18, skirtY + 8, 36, 2);
  ctx.fillRect(-18, skirtY + 16, 36, 2);
  ctx.fillRect(-18, skirtY + 24, 36, 2);

  // Golden hem embroidery
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-18, skirtY + 30, 36, 3);

  // Traditional sandals
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-12, -4, 8, 4);
  ctx.fillRect(4, -4, 8, 4);

  // Crimson & Gold Faja (Waist sash)
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-16, skirtY - 5, 32, 6);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(-16, skirtY - 3, 32, 2);

  // Intricate Mayan Huipil (Jade green with magenta yoke & gold diamonds)
  const torsoY = Math.round(-66 + breathY);
  ctx.fillStyle = '#064e3b'; // Border
  ctx.fillRect(-22, torsoY - 2, 44, 36);

  ctx.fillStyle = '#059669'; // Jade green huipil base
  ctx.fillRect(-21, torsoY - 1, 42, 34);
  ctx.fillStyle = '#10b981'; // Highlights
  ctx.fillRect(-19, torsoY + 2, 38, 8);

  // Vibrant magenta chest yoke
  ctx.fillStyle = '#db2777';
  ctx.fillRect(-15, torsoY + 1, 30, 15);
  ctx.fillStyle = '#ec4899';
  ctx.fillRect(-13, torsoY + 3, 26, 4);

  // Golden diamond embroidery rows
  ctx.fillStyle = '#fef08a';
  for (let px = -12; px <= 10; px += 4) {
    ctx.fillRect(px, torsoY + 9, 2, 3);
  }

  // Turquoise geometric zig-zag border
  ctx.fillStyle = '#06b6d4';
  ctx.fillRect(-18, torsoY + 20, 36, 3);

  // Long cascading braids with intertwined colorful woven ribbons
  ctx.fillStyle = '#18181b'; // Black hair braids
  ctx.fillRect(-24, torsoY - 4, 6, 36);
  ctx.fillRect(18, torsoY - 4, 6, 36);

  // Woven ribbons in braids (Magenta, Gold, Emerald)
  ctx.fillStyle = '#ec4899';
  ctx.fillRect(-24, torsoY + 4, 6, 3);
  ctx.fillRect(18, torsoY + 4, 6, 3);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-24, torsoY + 12, 6, 3);
  ctx.fillRect(18, torsoY + 12, 6, 3);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(-24, torsoY + 20, 6, 3);
  ctx.fillRect(18, torsoY + 20, 6, 3);

  // Mayan skin tone hands holding woven textile
  ctx.fillStyle = '#8d5524';
  ctx.fillRect(-18, torsoY + 22, 6, 6);
  ctx.fillRect(12, torsoY + 22, 6, 6);

  // Handwoven textile roll held proudly
  ctx.fillStyle = '#ec4899';
  ctx.fillRect(-12, torsoY + 20, 24, 9);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-12, torsoY + 23, 24, 3);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(-12, torsoY + 26, 24, 3);

  // Head, Facial Features & Tocoyal Headdress
  const headY = Math.round(-82 + breathY);
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(-4, headY + 10, 8, 8); // Neck
  ctx.fillRect(-11, headY - 1, 22, 20); // Head border

  ctx.fillStyle = '#8d5524'; // Mayan skin base
  ctx.fillRect(-10, headY, 20, 18);
  ctx.fillStyle = '#a16207'; // Cheeks/forehead
  ctx.fillRect(-8, headY + 1, 16, 6);

  // Eyes with catchlights
  ctx.fillStyle = '#18181b';
  ctx.fillRect(-6, headY + 5, 3, 4);
  ctx.fillRect(3, headY + 5, 3, 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-6, headY + 5, 1, 1);
  ctx.fillRect(3, headY + 5, 1, 1);

  // Warm smile
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(-3, headY + 13, 6, 2);

  // Black hair crown
  ctx.fillStyle = '#18181b';
  ctx.fillRect(-12, headY - 4, 24, 7);

  // Traditional Tocoyal Headdress (Woven headband with magenta & gold)
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-12, headY - 8, 24, 5);
  ctx.fillStyle = '#db2777';
  ctx.fillRect(-9, headY - 8, 5, 5);
  ctx.fillRect(4, headY - 8, 5, 5);

  ctx.restore();
  ctx.restore();
}

// -------------------------------------------------------------
// MATEO (LA PAZ, BOLIVIA)
// -------------------------------------------------------------
export function drawMateo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isMoving: boolean,
  animTime: number,
  assets?: Record<string, HTMLImageElement | null>,
  facingRight = true,
) {
  ctx.save();
  ctx.translate(Math.round(x + w / 2), Math.round(y + h));

  // Ground shadow
  drawGroundShadow(ctx, 32, 9);

  const mateoImg = assets?.npc_mateo_bolivia_idle || assets?.npc_mateo_bolivia;
  const destW = 116;
  const destH = 116;

  if (mateoImg && mateoImg.complete && mateoImg.naturalWidth > 0) {
    // Stable Frame 0 (ZERO spinning!) with subtle 1-pixel breathing cycle
    const breathY = Math.sin(animTime * 2.2) * 1.2;
    drawSpriteFrame(
      ctx,
      mateoImg,
      0,
      0,
      512,
      512,
      destW,
      destH,
      facingRight,
      breathY,
    );
    ctx.restore();
    return;
  }

  // --- 16-BIT RETRO PIXEL ART FALLBACK FOR MATEO ---
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (!facingRight) {
    ctx.scale(-1, 1);
  }
  const breathY = Math.sin(animTime * 2.2) * 1.0;

  // Dark slate trousers & Andean hiking boots
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(-14, -28, 10, 20);
  ctx.fillRect(4, -28, 10, 20);
  ctx.fillStyle = '#334155';
  ctx.fillRect(-13, -27, 8, 18);
  ctx.fillRect(5, -27, 8, 18);

  ctx.fillStyle = '#451a03'; // Sturdy leather boots
  ctx.fillRect(-15, -10, 12, 10);
  ctx.fillRect(3, -10, 12, 10);
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(-15, -2, 13, 2);
  ctx.fillRect(3, -2, 13, 2);

  // Terracotta Alpaca Wool Poncho with Chakana stepped border
  const torsoY = Math.round(-68 + breathY);
  ctx.fillStyle = '#1c1917'; // Border
  ctx.beginPath();
  ctx.moveTo(0, torsoY - 4);
  ctx.lineTo(26, torsoY + 14);
  ctx.lineTo(18, torsoY + 44);
  ctx.lineTo(0, torsoY + 47);
  ctx.lineTo(-18, torsoY + 44);
  ctx.lineTo(-26, torsoY + 14);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#991b1b'; // Terracotta crimson poncho
  ctx.beginPath();
  ctx.moveTo(0, torsoY - 2);
  ctx.lineTo(24, torsoY + 14);
  ctx.lineTo(16, torsoY + 42);
  ctx.lineTo(0, torsoY + 45);
  ctx.lineTo(-16, torsoY + 42);
  ctx.lineTo(-24, torsoY + 14);
  ctx.closePath();
  ctx.fill();

  // Golden alpaca embroidery band
  ctx.fillStyle = '#fde047';
  ctx.fillRect(-14, torsoY + 34, 28, 3);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(-12, torsoY + 37, 24, 2);

  // Ten-string Andean Charango held stably in arms (ZERO rotate)
  ctx.fillStyle = '#78350f'; // Wood soundbox border
  ctx.beginPath();
  ctx.ellipse(3, torsoY + 25, 12, 15, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d97706'; // Soundboard
  ctx.beginPath();
  ctx.ellipse(3, torsoY + 25, 10, 13, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e1b18'; // Soundhole
  ctx.beginPath();
  ctx.arc(3, torsoY + 24, 3, 0, Math.PI * 2);
  ctx.fill();

  // Charango neck
  ctx.fillStyle = '#451a03';
  ctx.fillRect(4, torsoY - 6, 6, 22);
  ctx.fillStyle = '#fef08a'; // Tuning pegs
  ctx.fillRect(2, torsoY - 6, 2, 8);
  ctx.fillRect(10, torsoY - 6, 2, 8);

  // Strings
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.fillRect(6, torsoY - 4, 1, 28);
  ctx.fillRect(8, torsoY - 4, 1, 28);

  // Hands holding charango
  ctx.fillStyle = '#8a4b27'; // Andean skin tone
  ctx.fillRect(-8, torsoY + 20, 6, 6);
  ctx.fillRect(10, torsoY + 22, 6, 6);

  // Head & Andean Chullo Cap (Earflap wool cap with pom-pom)
  const headY = Math.round(-84 + breathY);
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(-4, headY + 10, 8, 8); // Neck
  ctx.fillRect(-11, headY - 1, 22, 20); // Head border

  ctx.fillStyle = '#8a4b27'; // Highland skin
  ctx.fillRect(-10, headY, 20, 18);
  ctx.fillStyle = '#a16207'; // Cheeks
  ctx.fillRect(-8, headY + 2, 16, 6);

  // Eyes with catchlights
  ctx.fillStyle = '#18181b';
  ctx.fillRect(-6, headY + 5, 3, 4);
  ctx.fillRect(3, headY + 5, 3, 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-6, headY + 5, 1, 1);
  ctx.fillRect(3, headY + 5, 1, 1);

  // Smile
  ctx.fillStyle = '#451a03';
  ctx.fillRect(-3, headY + 13, 6, 2);

  // Chullo Cap Dome & Earflaps
  ctx.fillStyle = '#b91c1c'; // Crimson wool base
  ctx.fillRect(-12, headY - 8, 24, 9);
  // Earflaps
  ctx.fillRect(-13, headY - 1, 4, 12);
  ctx.fillRect(9, headY - 1, 4, 12);

  // Sky blue geometric band
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-12, headY - 6, 24, 3);
  ctx.fillStyle = '#fde047';
  for (let px = -11; px <= 9; px += 4) {
    ctx.fillRect(px, headY - 5, 2, 2);
  }

  // Chullo Pom-pom on peak
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-3, headY - 14, 6, 6);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(-1, headY - 12, 2, 2);

  // Braided hanging tassels from earflaps
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-12, headY + 11, 2, 10);
  ctx.fillRect(10, headY + 11, 2, 10);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-13, headY + 21, 4, 4);
  ctx.fillRect(9, headY + 21, 4, 4);

  ctx.restore();
  ctx.restore();
}

/**
 * Universal dispatcher to draw the regional mentor.
 */
export function drawMentor(
  ctx: CanvasRenderingContext2D,
  regionId: RegionId,
  x: number,
  y: number,
  w: number,
  h: number,
  isMoving: boolean,
  animTime: number,
  assets?: Record<string, HTMLImageElement | null>,
  facingRight = true,
) {
  if (regionId === 'malabo') {
    drawOkomo(ctx, x, y, w, h, isMoving, animTime, assets, facingRight);
  } else if (regionId === 'antigua') {
    drawXimena(ctx, x, y, w, h, isMoving, animTime, assets);
  } else {
    drawMateo(ctx, x, y, w, h, isMoving, animTime, assets, facingRight);
  }
}

/**
 * Renders a crisp 64x64 or 72x72 character bust portrait for cutscenes and dialogue cards.
 */
export function drawCharacterPortrait(
  ctx: CanvasRenderingContext2D,
  regionId: RegionId,
  size = 64,
  assets?: Record<string, HTMLImageElement | null>,
) {
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = false;

  if (regionId === 'malabo') {
    const img = assets?.npc_okomo_guinea_idle || assets?.npc_okomo_guinea;
    if (img && img.complete && img.naturalWidth > 0) {
      // Crop Okomo's head and shoulders from Frame 0
      ctx.drawImage(img, 176, 35, 160, 160, 0, 0, size, size);
      return;
    }
  } else if (regionId === 'antigua') {
    const img = assets?.npc_ximena_guatemala_idle || assets?.npc_ximena_guatemala;
    if (img && img.complete && img.naturalWidth > 0) {
      // Crop Ximena's head and huipil shoulders from Frame 0
      ctx.drawImage(img, 176, 28, 160, 160, 0, 0, size, size);
      return;
    }
  } else if (regionId === 'lapaz') {
    const img = assets?.npc_mateo_bolivia_idle || assets?.npc_mateo_bolivia;
    if (img && img.complete && img.naturalWidth > 0) {
      // Crop Mateo's head and chullo cap from Frame 0
      ctx.drawImage(img, 176, 20, 160, 160, 0, 0, size, size);
      return;
    }
  }

  // High-fidelity procedural 16-bit pixel portrait fallback for Ximena / pending loads
  ctx.save();
  ctx.translate(size / 2, size * 0.92);

  if (regionId === 'malabo') {
    drawOkomo(ctx, -58, -116, 116, 116, false, 0);
  } else if (regionId === 'antigua') {
    drawXimena(ctx, -58, -116, 116, 116, false, 0);
  } else {
    drawMateo(ctx, -58, -116, 116, 116, false, 0);
  }

  ctx.restore();
}
