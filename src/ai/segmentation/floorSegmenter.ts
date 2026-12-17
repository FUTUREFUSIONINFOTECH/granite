import {
  ADE20K_FLOOR_CLASS_ID,
  ADE20K_INTERIOR_OBJECT_LABELS,
  ADE20K_RUG_CLASS_ID,
  ADE20K_STAIRS_CLASS_IDS,
  FLOOR_SEGMENTATION_MODEL,
} from '../model/modelRegistry';
import {
  DetectedSemanticObject,
  LetterboxTransform,
  SemanticSurfaceMap,
  SurfaceTargetCategory,
} from '../types';

export interface RawSegmentationMask {
  maskWidth: number;
  maskHeight: number;
  probabilityMap: Uint8Array;
  binaryMask: Uint8Array;
  detectedExclusions: DetectedSemanticObject[];
  meanConfidence: number;
}

const WALL_CLASS_IDS = new Set([0]);
const COUNTER_CLASS_IDS = new Set([45, 70, 73]); // counter, countertop, kitchen island
const STAIRS_CLASS_SET = new Set<number>(ADE20K_STAIRS_CLASS_IDS);

/**
 * Decodes raw NCHW [1, 150, 512, 512] ADE20K logits once into a multi-surface
 * architectural map (floor, stairs, wall, countertop, rug) so switching targets or
 * tapping directly on a surface in the photo is instantaneous without re-running ONNX.
 */
export function decodeAde20kSceneSurfaces(
  logits: Float32Array,
  transform: LetterboxTransform,
  photoKey: string,
  backendUsed: 'webgpu' | 'wasm' | 'webgl',
  inferenceMs: number
): SemanticSurfaceMap {
  const S = transform.modelSize;
  const numClasses = FLOOR_SEGMENTATION_MODEL.numClasses;
  const hw = S * S;
  const outW = transform.scaledWidth;
  const outH = transform.scaledHeight;
  const total = outW * outH;

  const classMap = new Uint8Array(total);
  const floorProb = new Uint8Array(total);
  const rugProb = new Uint8Array(total);
  const stairsProb = new Uint8Array(total);
  const wallProb = new Uint8Array(total);
  const counterProb = new Uint8Array(total);
  const classPixelCounts = new Int32Array(numClasses);

  for (let y = 0; y < outH; y++) {
    const sy = transform.offsetY + y;
    for (let x = 0; x < outW; x++) {
      const sx = transform.offsetX + x;
      const modelIdx = sy * S + sx;
      const outIdx = y * outW + x;

      let bestClass = 0;
      let maxLogit = -Infinity;
      for (let c = 0; c < numClasses; c++) {
        const val = logits[c * hw + modelIdx];
        if (val > maxLogit) {
          maxLogit = val;
          bestClass = c;
        }
      }
      classMap[outIdx] = bestClass;
      classPixelCounts[bestClass]++;

      let expSum = 0;
      let floorExp = 0;
      let rugExp = 0;
      let stairsExp = 0;
      let wallExp = 0;
      let counterExp = 0;

      for (let c = 0; c < numClasses; c++) {
        const diff = logits[c * hw + modelIdx] - maxLogit;
        if (diff > -11) {
          const e = Math.exp(diff);
          expSum += e;
          if (c === ADE20K_FLOOR_CLASS_ID) floorExp += e;
          else if (c === ADE20K_RUG_CLASS_ID) rugExp += e;
          else if (STAIRS_CLASS_SET.has(c)) stairsExp += e;
          else if (WALL_CLASS_IDS.has(c)) wallExp += e;
          else if (COUNTER_CLASS_IDS.has(c)) counterExp += e;
        }
      }

      const inv = expSum > 0 ? 255 / expSum : 0;
      floorProb[outIdx] = Math.min(255, Math.round(floorExp * inv));
      rugProb[outIdx] = Math.min(255, Math.round(rugExp * inv));
      stairsProb[outIdx] = Math.min(255, Math.round(stairsExp * inv));
      wallProb[outIdx] = Math.min(255, Math.round(wallExp * inv));
      counterProb[outIdx] = Math.min(255, Math.round(counterExp * inv));
    }
  }

  const totalPx = Math.max(1, total);
  const floorPct = (classPixelCounts[ADE20K_FLOOR_CLASS_ID] / totalPx) * 100;
  const stairsPct =
    ((classPixelCounts[53] + classPixelCounts[59]) / totalPx) * 100;
  const counterPct =
    ((classPixelCounts[45] + classPixelCounts[70] + classPixelCounts[73]) / totalPx) * 100;
  const wallPct = (classPixelCounts[0] / totalPx) * 100;

  let autoDetectedCategory: SurfaceTargetCategory = 'floor';
  if (stairsPct >= 5.5) {
    autoDetectedCategory = 'stairs';
  } else if (floorPct >= 4.5) {
    autoDetectedCategory = 'floor';
  } else if (counterPct >= 4.0) {
    autoDetectedCategory = 'countertop';
  } else if (wallPct >= 8.0) {
    autoDetectedCategory = 'wall';
  }

  const excludedTargetIds = new Set<number>([ADE20K_FLOOR_CLASS_ID]);
  const detectedExclusions: DetectedSemanticObject[] = [];
  for (let c = 0; c < numClasses; c++) {
    if (excludedTargetIds.has(c)) continue;
    const pct = (classPixelCounts[c] / totalPx) * 100;
    const label = ADE20K_INTERIOR_OBJECT_LABELS[c];
    if (label && pct >= 0.8) {
      detectedExclusions.push({
        classId: c,
        label,
        coveragePercent: Number(pct.toFixed(1)),
      });
    }
  }
  detectedExclusions.sort((a, b) => b.coveragePercent - a.coveragePercent);

  return {
    photoKey,
    maskWidth: outW,
    maskHeight: outH,
    imageWidth: transform.imageWidth,
    imageHeight: transform.imageHeight,
    classMap,
    floorProb,
    rugProb,
    stairsProb,
    wallProb,
    counterProb,
    autoDetectedCategory,
    detectedExclusions: detectedExclusions.slice(0, 7),
    backendUsed,
    inferenceMs,
  };
}

/**
 * Extracts a binary + probability mask for a chosen architectural surface category
 * directly from the cached multi-surface map.
 */
export function extractSurfaceMaskFromSceneMap(
  scene: SemanticSurfaceMap,
  targetCategory: SurfaceTargetCategory,
  includeRugs = false
): RawSegmentationMask {
  const total = scene.maskWidth * scene.maskHeight;
  const probabilityMap = new Uint8Array(total);
  const binaryMask = new Uint8Array(total);

  let confSum = 0;
  let confCount = 0;

  for (let i = 0; i < total; i++) {
    const cls = scene.classMap[i];
    let prob = 0;
    let isWinner = false;

    if (targetCategory === 'stairs') {
      prob = Math.min(255, scene.stairsProb[i] + Math.round(scene.floorProb[i] * 0.2));
      isWinner = STAIRS_CLASS_SET.has(cls) && prob >= 60;
    } else if (targetCategory === 'wall') {
      prob = scene.wallProb[i];
      isWinner = WALL_CLASS_IDS.has(cls);
    } else if (targetCategory === 'countertop') {
      prob = scene.counterProb[i];
      isWinner = COUNTER_CLASS_IDS.has(cls);
    } else {
      prob = includeRugs
        ? Math.min(255, scene.floorProb[i] + scene.rugProb[i])
        : scene.floorProb[i];
      isWinner = cls === ADE20K_FLOOR_CLASS_ID || (includeRugs && cls === ADE20K_RUG_CLASS_ID);
    }

    const effective = isWinner ? Math.max(prob, 145) : prob;
    probabilityMap[i] = effective;

    if (isWinner || prob >= 108) {
      binaryMask[i] = 1;
      confSum += effective / 255;
      confCount++;
    }
  }

  return {
    maskWidth: scene.maskWidth,
    maskHeight: scene.maskHeight,
    probabilityMap,
    binaryMask,
    detectedExclusions: scene.detectedExclusions,
    meanConfidence: confCount > 0 ? confSum / confCount : 0,
  };
}

/**
 * Smart Tap-to-Select: When a user clicks/taps anywhere on their uploaded photo,
 * detects the connected architectural region at that spot using AI semantic labels
 * + edge-aware RGB region growing so floors, walls, stairs, or countertops can be
 * targeted in one click without ugly corner pins.
 */
export function tapSelectConnectedSurface(
  scene: SemanticSurfaceMap | null,
  imageRgba: Uint8ClampedArray,
  w: number,
  h: number,
  tapXNorm: number,
  tapYNorm: number
): {
  binaryMask: Uint8Array;
  probabilityMap: Uint8Array;
  detectedCategory: SurfaceTargetCategory;
} {
  const total = w * h;
  const binaryMask = new Uint8Array(total);
  const probabilityMap = new Uint8Array(total);

  const sx = Math.max(0, Math.min(w - 1, Math.round(tapXNorm * w)));
  const sy = Math.max(0, Math.min(h - 1, Math.round(tapYNorm * h)));
  const seedIdx = sy * w + sx;

  let detectedCategory: SurfaceTargetCategory = 'floor';
  const seedSemanticClass = scene ? scene.classMap[seedIdx] : -1;

  if (scene) {
    if (STAIRS_CLASS_SET.has(seedSemanticClass)) detectedCategory = 'stairs';
    else if (WALL_CLASS_IDS.has(seedSemanticClass)) detectedCategory = 'wall';
    else if (COUNTER_CLASS_IDS.has(seedSemanticClass)) detectedCategory = 'countertop';
    else detectedCategory = 'floor';
  }

  // Average 3x3 seed color for robust tolerance against grain/lighting noise
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let cnt = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = Math.max(0, Math.min(w - 1, sx + dx));
      const ny = Math.max(0, Math.min(h - 1, sy + dy));
      const p = (ny * w + nx) * 4;
      sumR += imageRgba[p];
      sumG += imageRgba[p + 1];
      sumB += imageRgba[p + 2];
      cnt++;
    }
  }
  const seedR = sumR / cnt;
  const seedG = sumG / cnt;
  const seedB = sumB / cnt;

  const semanticKnown =
    scene !== null &&
    (seedSemanticClass === ADE20K_FLOOR_CLASS_ID ||
      WALL_CLASS_IDS.has(seedSemanticClass) ||
      STAIRS_CLASS_SET.has(seedSemanticClass) ||
      COUNTER_CLASS_IDS.has(seedSemanticClass));

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  queue[tail++] = seedIdx;
  visited[seedIdx] = 1;

  const dxArr = [-1, 1, 0, 0];
  const dyArr = [0, 0, -1, 1];
  const colorTol = semanticKnown ? 78 : 54;
  const stepEdgeTol = 26;

  while (head < tail) {
    const idx = queue[head++];
    binaryMask[idx] = 1;
    probabilityMap[idx] = 235;

    const cy = Math.floor(idx / w);
    const cx = idx - cy * w;
    const cp = idx * 4;
    const cr = imageRgba[cp];
    const cg = imageRgba[cp + 1];
    const cb = imageRgba[cp + 2];

    for (let d = 0; d < 4; d++) {
      const nx = cx + dxArr[d];
      const ny = cy + dyArr[d];
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
      const nIdx = ny * w + nx;
      if (visited[nIdx]) continue;
      visited[nIdx] = 1;

      const np = nIdx * 4;
      const nr = imageRgba[np];
      const ng = imageRgba[np + 1];
      const nb = imageRgba[np + 2];

      const stepDiff =
        Math.abs(nr - cr) + Math.abs(ng - cg) + Math.abs(nb - cb);
      const seedDiff =
        Math.abs(nr - seedR) + Math.abs(ng - seedG) + Math.abs(nb - seedB);

      if (semanticKnown && scene) {
        const nCls = scene.classMap[nIdx];
        const sameGroup =
          (detectedCategory === 'floor' && nCls === ADE20K_FLOOR_CLASS_ID) ||
          (detectedCategory === 'wall' && WALL_CLASS_IDS.has(nCls)) ||
          (detectedCategory === 'stairs' && STAIRS_CLASS_SET.has(nCls)) ||
          (detectedCategory === 'countertop' && COUNTER_CLASS_IDS.has(nCls));
        if (sameGroup || (seedDiff < colorTol * 0.7 && stepDiff < stepEdgeTol * 3)) {
          queue[tail++] = nIdx;
        }
      } else if (seedDiff < colorTol * 3 && stepDiff < stepEdgeTol * 3) {
        queue[tail++] = nIdx;
      }
    }
  }

  return {
    binaryMask,
    probabilityMap,
    detectedCategory,
  };
}

/**
 * Legacy helper wrapper kept for compatibility.
 */
export function decodeAde20kFloorLogits(
  logits: Float32Array,
  transform: LetterboxTransform,
  options?: { includeRugs?: boolean; includeStairs?: boolean }
): RawSegmentationMask {
  const sceneMap = decodeAde20kSceneSurfaces(
    logits,
    transform,
    'legacy',
    'wasm',
    0
  );
  return extractSurfaceMaskFromSceneMap(
    sceneMap,
    options?.includeStairs ? 'stairs' : 'floor',
    Boolean(options?.includeRugs)
  );
}
