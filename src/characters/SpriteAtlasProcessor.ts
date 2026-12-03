import * as THREE from 'three';
import { AnimState } from '../types/game';

export const FRAME_SIZE = 256;
export const COLS = 8;
export const ROWS = 4;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type WarriorAtlasSet = Map<AnimState, THREE.CanvasTexture>;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  return [c, ctx];
}

/**
 * Flood-fills dark navy/slate background from outer border of a dark-background sprite cell,
 * leaving dark interior details (hair, navy trousers, outlines) intact.
 */
function removeDarkBackgroundFloodFill(imgData: ImageData, allowBlueHalo = false): void {
  const { width, height, data } = imgData;
  // Clear 2px edge artifacts from gridlines first
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x < 2 || x >= width - 2 || y < 2 || y >= height - 2) {
        const i = (y * width + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (r < 90 && g < 95 && b < 110) {
          data[i + 3] = 0;
        }
      }
    }
  }

  // Sample average dark background from corners and mid-edges
  const samples = [
    [2, 2],
    [width - 3, 2],
    [2, height - 3],
    [width - 3, height - 3],
    [2, Math.floor(height * 0.5)],
    [width - 3, Math.floor(height * 0.5)],
  ];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let count = 0;
  for (const [cx, cy] of samples) {
    const idx = (cy * width + cx) * 4;
    if (data[idx] < 60 && data[idx + 1] < 65 && data[idx + 2] < 75) {
      bgR += data[idx];
      bgG += data[idx + 1];
      bgB += data[idx + 2];
      count++;
    }
  }
  if (count > 0) {
    bgR = Math.round(bgR / count);
    bgG = Math.round(bgG / count);
    bgB = Math.round(bgB / count);
  } else {
    bgR = 25;
    bgG = 28;
    bgB = 37;
  }
  const bgLum = (bgR + bgG + bgB) / 3;

  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const isBgPixel = (x: number, y: number): boolean => {
    const i = (y * width + x) * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = (r + g + b) / 3;
    const dist = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
    // Match slate-navy background without eating jet-black hair (maxC < 20 or warm) or bright rims
    return dist < 34 && sat < 22 && Math.abs(lum - bgLum) < 16 && b >= r - 2 && maxC >= 20;
  };

  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const p = y * width + x;
    if (visited[p]) return;
    if (!isBgPixel(x, y)) return;
    visited[p] = 1;
    queue[tail++] = p;
  };

  for (let x = 0; x < width; x++) {
    push(x, 0);
    push(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    push(0, y);
    push(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    data[p * 4 + 3] = 0;
    const x = p % width;
    const y = (p - x) / width;
    if (x > 0) push(x - 1, y);
    if (x < width - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < height - 1) push(x, y + 1);
  }

  // Soft 1px edge feathering only on slate-blue background fringe pixels
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      const i = p * 4;
      if (data[i + 3] === 0) continue;
      const adjTransparent =
        data[((y - 1) * width + x) * 4 + 3] === 0 ||
        data[((y + 1) * width + x) * 4 + 3] === 0 ||
        data[(y * width + (x - 1)) * 4 + 3] === 0 ||
        data[(y * width + (x + 1)) * 4 + 3] === 0;
      if (adjTransparent) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const maxC = Math.max(r, g, b);
        const sat = maxC - Math.min(r, g, b);
        const dist = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
        if (dist < 42 && b >= r - 1 && maxC >= 22 && maxC < 65 && sat < 24) {
          data[i + 3] = Math.round(data[i + 3] * 0.45);
        }
      }
      // Smoothly feather outer dark-blue lightning halo and cell boundary without touching dark hair
      if (allowBlueHalo) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const maxC = Math.max(r, g, b);
        if (b >= r + 14) {
          if (r < 38 && g < 78 && b < 130) {
            const glowAlpha = Math.max(0, Math.min(255, Math.round((b - 50) * 3.2)));
            data[i + 3] = Math.min(data[i + 3], glowAlpha);
          }
          const edgeDist = Math.min(x, width - 1 - x, y, height - 1 - y);
          if (edgeDist < 10 && maxC < 215) {
            data[i + 3] = Math.round(data[i + 3] * (edgeDist / 10));
          }
        }
      }
    }
  }
}

function findOpaqueBounds(imgData: ImageData, alphaThreshold = 25): Rect | null {
  const { width, height, data } = imgData;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

function makeAtlasTexture(canvas: HTMLCanvasElement, maxAnisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function extractCellToCanvas(
  srcImg: HTMLImageElement,
  rect: Rect,
  stripDarkBg: boolean,
  allowBlueHalo = false,
): { canvas: HTMLCanvasElement; bounds: Rect | null } {
  const [cellCanvas, cellCtx] = createCanvas(rect.w, rect.h);
  cellCtx.clearRect(0, 0, rect.w, rect.h);
  cellCtx.drawImage(srcImg, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);

  const imgData = cellCtx.getImageData(0, 0, rect.w, rect.h);
  if (stripDarkBg) {
    removeDarkBackgroundFloodFill(imgData, allowBlueHalo);
    cellCtx.putImageData(imgData, 0, 0);
  }
  const bounds = findOpaqueBounds(imgData, 28);
  return { canvas: cellCanvas, bounds };
}

function drawAlignedFrame(
  targetCtx: CanvasRenderingContext2D,
  col: number,
  row: number,
  cellCanvas: HTMLCanvasElement,
  bounds: Rect,
  scale: number,
  footOffsetY = 0,
  flipX = false,
): void {
  const cellOriginX = col * FRAME_SIZE;
  const cellOriginY = row * FRAME_SIZE;
  const drawW = bounds.w * scale;
  const drawH = bounds.h * scale;
  const destX = cellOriginX + (FRAME_SIZE - drawW) * 0.5;
  const baselineY = cellOriginY + FRAME_SIZE - 14 - footOffsetY;
  const destY = baselineY - drawH;

  targetCtx.save();
  targetCtx.beginPath();
  targetCtx.rect(cellOriginX, cellOriginY, FRAME_SIZE, FRAME_SIZE);
  targetCtx.clip();
  if (flipX) {
    const centerX = cellOriginX + FRAME_SIZE * 0.5;
    targetCtx.translate(centerX, 0);
    targetCtx.scale(-1, 1);
    targetCtx.translate(-centerX, 0);
  }
  targetCtx.drawImage(
    cellCanvas,
    bounds.x,
    bounds.y,
    bounds.w,
    bounds.h,
    destX,
    destY,
    drawW,
    drawH,
  );
  targetCtx.restore();
}

export async function buildWarriorAtlasSet(maxAnisotropy = 4): Promise<WarriorAtlasSet> {
  const [sheetWalkRun, sheetCombat] = await Promise.all([
    loadImage('/assets/aistudio/Armored_Boy_Warrior_Animation_Sprite_Sheet_bedc3115.png'),
    loadImage('/assets/aistudio/Heroic_Warrior_Animation_Atlas_8d472006.png'),
  ]);

  const atlases: WarriorAtlasSet = new Map();

  // Exact measured coordinates on Sheet 1 (1536x1024, transparent alpha)
  const s1ColBounds = [
    [92, 260],
    [260, 426],
    [426, 594],
    [594, 762],
    [762, 934],
    [934, 1112],
    [1112, 1294],
    [1294, 1480],
  ];
  const walkRowsY = [
    [46, 168],
    [171, 289],
    [294, 414],
    [416, 530],
  ];
  // Note: On Sheet 1's RUN section, row 1 (RIGHT) was illustrated facing left; mirror row 1 horizontally.
  const runRowsY = [
    [575, 690],
    [695, 803],
    [806, 912],
    [916, 1016],
  ];

  // Extract WALK & RUN and compute unified target character scale (~182px height in 256x256)
  const TARGET_CHAR_H = 182;

  const buildSheet1State = (rowsY: number[][], mirrorRightRow = false) => {
    const [atlasCanvas, atlasCtx] = createCanvas(COLS * FRAME_SIZE, ROWS * FRAME_SIZE);
    const firstCells: Array<{ canvas: HTMLCanvasElement; bounds: Rect; scale: number }> = [];

    for (let r = 0; r < ROWS; r++) {
      const [y0, y1] = rowsY[r];
      const flipRow = mirrorRightRow && r === 1;
      for (let c = 0; c < COLS; c++) {
        const [x0, x1] = s1ColBounds[c];
        const { canvas, bounds } = extractCellToCanvas(
          sheetWalkRun,
          { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
          false,
        );
        if (!bounds) continue;
        const scale = Math.min((FRAME_SIZE - 28) / bounds.w, TARGET_CHAR_H / bounds.h);
        drawAlignedFrame(atlasCtx, c, r, canvas, bounds, scale, 0, flipRow);
        if (c === 0) firstCells[r] = { canvas, bounds, scale };
      }
    }
    return { atlasCanvas, firstCells };
  };

  const walkBuilt = buildSheet1State(walkRowsY, false);
  const runBuilt = buildSheet1State(runRowsY, true);
  atlases.set(AnimState.WALK, makeAtlasTexture(walkBuilt.atlasCanvas, maxAnisotropy));
  atlases.set(AnimState.RUN, makeAtlasTexture(runBuilt.atlasCanvas, maxAnisotropy));

  // Derive IDLE (4 gentle breathing frames per direction from Walk frame 0)
  {
    const [idleCanvas, idleCtx] = createCanvas(COLS * FRAME_SIZE, ROWS * FRAME_SIZE);
    const breathScales = [1.0, 1.014, 1.022, 1.012];
    for (let r = 0; r < ROWS; r++) {
      const base = walkBuilt.firstCells[r];
      if (!base) continue;
      for (let c = 0; c < 4; c++) {
        drawAlignedFrame(
          idleCtx,
          c,
          r,
          base.canvas,
          base.bounds,
          base.scale * breathScales[c],
          0,
        );
      }
    }
    atlases.set(AnimState.IDLE, makeAtlasTexture(idleCanvas, maxAnisotropy));
  }

  // Exact divider-free coordinates on Sheet 2 (vertical dividers at 259, 436, 608, 784, 965, 1149, 1333, 1519)
  const s2AttackCols = [
    [84, 256],
    [262, 434],
    [440, 606],
    [611, 782],
    [788, 963],
    [969, 1146],
    [1153, 1330],
    [1337, 1516],
  ];
  const attackRowsY = [
    [36, 121],
    [127, 206],
    [212, 291],
    [296, 367],
  ];
  const heavyRowsY = [
    [406, 475],
    [480, 547],
    [552, 620],
    [626, 693],
  ];

  const buildSheet2Combat = (rowsY: number[][], colsX: number[][], allowBlueHalo = false) => {
    const [atlasCanvas, atlasCtx] = createCanvas(COLS * FRAME_SIZE, ROWS * FRAME_SIZE);
    const extractedCells: Array<Array<{ canvas: HTMLCanvasElement; bounds: Rect; scale: number }>> =
      [];

    for (let r = 0; r < ROWS; r++) {
      extractedCells[r] = [];
      const [y0, y1] = rowsY[r];
      // Compute base character height from frame 0 in this row so wide slashes don't shrink warrior
      const [x0f, x1f] = colsX[0];
      const f0 = extractCellToCanvas(
        sheetCombat,
        { x: x0f, y: y0, w: x1f - x0f, h: y1 - y0 },
        true,
        allowBlueHalo,
      );
      const baseScale = f0.bounds ? TARGET_CHAR_H / Math.max(46, f0.bounds.h) : 2.8;

      for (let c = 0; c < COLS; c++) {
        const [x0, x1] = colsX[c];
        const { canvas, bounds } = extractCellToCanvas(
          sheetCombat,
          { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
          true,
          allowBlueHalo,
        );
        if (!bounds) continue;
        const maxFitScale = Math.min((FRAME_SIZE - 12) / bounds.w, (FRAME_SIZE - 18) / bounds.h);
        const scale = Math.min(baseScale, maxFitScale);
        drawAlignedFrame(atlasCtx, c, r, canvas, bounds, scale, 0);
        extractedCells[r][c] = { canvas, bounds, scale };
      }
    }
    return { atlasCanvas, extractedCells };
  };

  const attackBuilt = buildSheet2Combat(attackRowsY, s2AttackCols);
  const heavyBuilt = buildSheet2Combat(heavyRowsY, s2AttackCols);
  atlases.set(AnimState.ATTACK, makeAtlasTexture(attackBuilt.atlasCanvas, maxAnisotropy));
  atlases.set(AnimState.HEAVY_ATTACK, makeAtlasTexture(heavyBuilt.atlasCanvas, maxAnisotropy));

  // JUMP (bottom-left of Sheet 2, preserves vertical air arc and avoids dividers)
  const jumpColsX = [
    [82, 167],
    [174, 256],
    [264, 346],
    [357, 434],
    [446, 522],
    [534, 610],
    [612, 694],
    [696, 766],
  ];
  const jumpRowsY = [
    [732, 799],
    [804, 865],
    [870, 932],
    [938, 1001],
  ];

  const [jumpCanvas, jumpCtx] = createCanvas(COLS * FRAME_SIZE, ROWS * FRAME_SIZE);
  const jumpCells: Array<Array<{ canvas: HTMLCanvasElement; bounds: Rect; scale: number; lift: number }>> =
    [];

  for (let r = 0; r < ROWS; r++) {
    jumpCells[r] = [];
    const [y0, y1] = jumpRowsY[r];
    const rowResults = jumpColsX.map(([x0, x1]) =>
      extractCellToCanvas(sheetCombat, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, true),
    );
    const f0 = rowResults[0];
    const rowGroundY = f0.bounds ? f0.bounds.y + f0.bounds.h : (y1 - y0) * 0.92;
    const baseScale = f0.bounds ? TARGET_CHAR_H / Math.max(44, f0.bounds.h) : 2.9;

    for (let c = 0; c < COLS; c++) {
      const { canvas, bounds } = rowResults[c];
      if (!bounds) continue;
      const rawLift = Math.max(0, rowGroundY - (bounds.y + bounds.h));
      const liftPx = Math.min(54, rawLift * baseScale * 1.15);
      const scale = Math.min(baseScale, (FRAME_SIZE - 24) / bounds.w, (FRAME_SIZE - 24 - liftPx) / bounds.h);
      drawAlignedFrame(jumpCtx, c, r, canvas, bounds, scale, liftPx);
      jumpCells[r][c] = { canvas, bounds, scale, lift: liftPx };
    }
  }
  atlases.set(AnimState.JUMP, makeAtlasTexture(jumpCanvas, maxAnisotropy));

  // SPECIAL ATTACK (bottom-right of Sheet 2 with blue lightning dragon)
  const specialColsX = [
    [854, 916],
    [920, 1002],
    [1006, 1084],
    [1088, 1164],
    [1164, 1354],
    [1196, 1372],
    [1376, 1446],
    [1448, 1516],
  ];
  const specialBuilt = buildSheet2Combat(jumpRowsY, specialColsX, true);
  atlases.set(AnimState.SPECIAL_ATTACK, makeAtlasTexture(specialBuilt.atlasCanvas, maxAnisotropy));

  // Derive JUMP_ATTACK (airborne leap + glowing golden-cyan crescent slash arc)
  {
    const [jaCanvas, jaCtx] = createCanvas(COLS * FRAME_SIZE, ROWS * FRAME_SIZE);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const jCell = jumpCells[r][Math.min(c, jumpCells[r].length - 1)];
        const aCell = attackBuilt.extractedCells[r]?.[Math.min(c, 5)];
        if (c >= 2 && c <= 5 && aCell) {
          const lift = c === 3 || c === 4 ? 42 : 24;
          const scale = Math.min(aCell.scale, (FRAME_SIZE - 20 - lift) / aCell.bounds.h);
          drawAlignedFrame(jaCtx, c, r, aCell.canvas, aCell.bounds, scale, lift);
          // Paint subtle golden-blue air slash crescent
          const cx = c * FRAME_SIZE + FRAME_SIZE * 0.5;
          const cy = r * FRAME_SIZE + FRAME_SIZE * 0.55 - lift;
          jaCtx.save();
          jaCtx.strokeStyle = c === 4 ? 'rgba(110, 220, 255, 0.85)' : 'rgba(255, 210, 90, 0.78)';
          jaCtx.lineWidth = 6;
          jaCtx.beginPath();
          jaCtx.arc(cx, cy, 68, -0.35 * Math.PI, 0.45 * Math.PI);
          jaCtx.stroke();
          jaCtx.restore();
        } else if (jCell) {
          drawAlignedFrame(jaCtx, c, r, jCell.canvas, jCell.bounds, jCell.scale, jCell.lift);
        }
      }
    }
    atlases.set(AnimState.JUMP_ATTACK, makeAtlasTexture(jaCanvas, maxAnisotropy));
  }

  // Derive HIT (4 frames: recoil tint + slight backward tilt)
  {
    const [hitCanvas, hitCtx] = createCanvas(COLS * FRAME_SIZE, ROWS * FRAME_SIZE);
    for (let r = 0; r < ROWS; r++) {
      const base = walkBuilt.firstCells[r];
      if (!base) continue;
      for (let c = 0; c < 4; c++) {
        const cx = c * FRAME_SIZE + FRAME_SIZE * 0.5;
        const cy = r * FRAME_SIZE + FRAME_SIZE - 14;
        hitCtx.save();
        hitCtx.translate(cx, cy);
        hitCtx.rotate(c === 1 || c === 2 ? -0.14 : -0.05);
        hitCtx.translate(-cx, -cy);
        drawAlignedFrame(hitCtx, c, r, base.canvas, base.bounds, base.scale, 0);
        if (c === 1) {
          hitCtx.globalCompositeOperation = 'source-atop';
          hitCtx.fillStyle = 'rgba(255, 70, 60, 0.42)';
          hitCtx.fillRect(c * FRAME_SIZE, r * FRAME_SIZE, FRAME_SIZE, FRAME_SIZE);
        }
        hitCtx.restore();
      }
    }
    atlases.set(AnimState.HIT, makeAtlasTexture(hitCanvas, maxAnisotropy));
  }

  // Derive DEATH (6 frames: progressive topple to ground & fade)
  {
    const [deathCanvas, deathCtx] = createCanvas(COLS * FRAME_SIZE, ROWS * FRAME_SIZE);
    const angles = [0.1, 0.4, 0.85, 1.32, 1.48, 1.52];
    const alphas = [1, 1, 0.95, 0.85, 0.65, 0.35];
    for (let r = 0; r < ROWS; r++) {
      const base = walkBuilt.firstCells[r];
      if (!base) continue;
      for (let c = 0; c < 6; c++) {
        const cx = c * FRAME_SIZE + FRAME_SIZE * 0.5;
        const cy = r * FRAME_SIZE + FRAME_SIZE - 20;
        deathCtx.save();
        deathCtx.globalAlpha = alphas[c];
        deathCtx.translate(cx, cy);
        deathCtx.rotate(r === 3 ? -angles[c] : angles[c]);
        deathCtx.translate(-cx, -cy);
        drawAlignedFrame(deathCtx, c, r, base.canvas, base.bounds, base.scale, 0);
        deathCtx.restore();
      }
    }
    atlases.set(AnimState.DEATH, makeAtlasTexture(deathCanvas, maxAnisotropy));
  }

  return atlases;
}
