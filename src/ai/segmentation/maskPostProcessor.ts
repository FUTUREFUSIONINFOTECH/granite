export interface CleanedFloorMask {
  binaryMask: Uint8Array;
  softAlpha: Uint8Array;
  floorPixelCount: number;
}

function erode3x3(src: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (
        src[idx] &&
        src[idx - 1] &&
        src[idx + 1] &&
        src[idx - w] &&
        src[idx + w] &&
        src[idx - w - 1] &&
        src[idx - w + 1] &&
        src[idx + w - 1] &&
        src[idx + w + 1]
      ) {
        out[idx] = 1;
      }
    }
  }
  return out;
}

function dilate3x3(src: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (
        src[idx] ||
        src[idx - 1] ||
        src[idx + 1] ||
        src[idx - w] ||
        src[idx + w] ||
        src[idx - w - 1] ||
        src[idx - w + 1] ||
        src[idx + w - 1] ||
        src[idx + w + 1]
      ) {
        out[idx] = 1;
      }
    }
  }
  return out;
}

/**
 * 8-connected components labeling (iterative typed queue) keeping the primary
 * floor region plus large island-separated floor areas while removing speckles.
 */
function keepRelevantFloorComponents(binary: Uint8Array, w: number, h: number): Uint8Array {
  const total = w * h;
  const labels = new Int32Array(total);
  const queue = new Int32Array(total);
  const compSizes: number[] = [0];
  const compSumY: number[] = [0];
  let currentLabel = 0;

  const dx = [-1, 0, 1, -1, 1, -1, 0, 1];
  const dy = [-1, -1, -1, 0, 0, 1, 1, 1];

  for (let i = 0; i < total; i++) {
    if (!binary[i] || labels[i] !== 0) continue;
    currentLabel++;
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    labels[i] = currentLabel;
    let size = 0;
    let sumY = 0;

    while (head < tail) {
      const idx = queue[head++];
      size++;
      const cy = Math.floor(idx / w);
      const cx = idx - cy * w;
      sumY += cy;

      for (let d = 0; d < 8; d++) {
        const nx = cx + dx[d];
        const ny = cy + dy[d];
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const nIdx = ny * w + nx;
        if (binary[nIdx] && labels[nIdx] === 0) {
          labels[nIdx] = currentLabel;
          queue[tail++] = nIdx;
        }
      }
    }

    compSizes[currentLabel] = size;
    compSumY[currentLabel] = sumY / Math.max(1, size);
  }

  if (currentLabel === 0) {
    return new Uint8Array(total);
  }

  // Find dominant floor region (prefer largest area in lower portion of room photo)
  let bestLabel = 1;
  let bestScore = -1;
  let maxArea = 0;
  for (let l = 1; l <= currentLabel; l++) {
    if (compSizes[l] > maxArea) maxArea = compSizes[l];
    const verticalBias = 0.75 + 0.5 * (compSumY[l] / Math.max(1, h));
    const score = compSizes[l] * verticalBias;
    if (score > bestScore) {
      bestScore = score;
      bestLabel = l;
    }
  }

  const keep = new Uint8Array(currentLabel + 1);
  const minSecondaryPixels = Math.max(total * 0.014, compSizes[bestLabel] * 0.11);
  for (let l = 1; l <= currentLabel; l++) {
    if (l === bestLabel) {
      keep[l] = 1;
    } else if (compSizes[l] >= minSecondaryPixels && compSumY[l] >= h * 0.36) {
      // Keep significant floor splits (e.g. around a kitchen island or dining table)
      keep[l] = 1;
    }
  }

  const cleaned = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const lbl = labels[i];
    if (lbl > 0 && keep[lbl]) {
      cleaned[i] = 1;
    }
  }
  return cleaned;
}

/**
 * Fills small internal specular/noise pinholes inside the floor without filling
 * real furniture cutouts (rugs, sofas, chairs, coffee tables).
 */
function fillSmallInternalHoles(binary: Uint8Array, w: number, h: number): Uint8Array {
  const total = w * h;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const out = new Uint8Array(binary);
  const maxHoleSize = Math.floor(total * 0.0035);

  const dx = [-1, 1, 0, 0];
  const dy = [0, 0, -1, 1];

  for (let i = 0; i < total; i++) {
    if (out[i] !== 0 || visited[i]) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    visited[i] = 1;
    let touchesBorder = false;

    while (head < tail) {
      const idx = queue[head++];
      const cy = Math.floor(idx / w);
      const cx = idx - cy * w;
      if (cx === 0 || cx === w - 1 || cy === 0 || cy === h - 1) {
        touchesBorder = true;
      }
      for (let d = 0; d < 4; d++) {
        const nx = cx + dx[d];
        const ny = cy + dy[d];
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const nIdx = ny * w + nx;
        if (out[nIdx] === 0 && !visited[nIdx]) {
          visited[nIdx] = 1;
          queue[tail++] = nIdx;
        }
      }
    }

    if (!touchesBorder && tail <= maxHoleSize) {
      for (let k = 0; k < tail; k++) {
        out[queue[k]] = 1;
      }
    }
  }

  return out;
}

/**
 * Smooths mask boundaries by separable 5-tap Gaussian blur blended with soft probability map.
 */
function smoothMaskEdges(
  binary: Uint8Array,
  probMap: Uint8Array,
  w: number,
  h: number
): Uint8Array {
  const tmp = new Float32Array(w * h);
  const blurred = new Float32Array(w * h);
  const kernel = [0.06, 0.24, 0.4, 0.24, 0.06];

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -2; k <= 2; k++) {
        const sx = x + k < 0 ? 0 : x + k >= w ? w - 1 : x + k;
        acc += binary[row + sx] * kernel[k + 2];
      }
      tmp[row + x] = acc;
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -2; k <= 2; k++) {
        const sy = y + k < 0 ? 0 : y + k >= h ? h - 1 : y + k;
        acc += tmp[sy * w + x] * kernel[k + 2];
      }
      blurred[y * w + x] = acc;
    }
  }

  const softAlpha = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!binary[i] && blurred[i] < 0.14) {
      softAlpha[i] = 0;
      continue;
    }
    const probNorm = probMap[i] / 255;
    const combined = binary[i]
      ? Math.max(blurred[i], 0.65 + probNorm * 0.35)
      : blurred[i] * 0.85;
    // Crisp smoothstep to avoid fuzzy halos while eliminating stair-steps
    const t = Math.max(0, Math.min(1, (combined - 0.18) / 0.62));
    const smooth = t * t * (3 - 2 * t);
    softAlpha[i] = Math.round(smooth * 255);
  }

  return softAlpha;
}

export function postProcessFloorMask(
  rawBinary: Uint8Array,
  probMap: Uint8Array,
  w: number,
  h: number
): CleanedFloorMask {
  // 1. Morphological open (erode -> dilate) to break isolated thin noise
  const eroded = erode3x3(rawBinary, w, h);
  const opened = dilate3x3(eroded, w, h);

  // If aggressive opening removed almost everything on a super narrow hallway, fall back gently
  let nonzeroCount = 0;
  for (let i = 0; i < opened.length; i++) nonzeroCount += opened[i];
  const baseForComponents = nonzeroCount > w * h * 0.01 ? opened : rawBinary;

  // 2. Keep dominant connected floor region(s)
  const mainComponents = keepRelevantFloorComponents(baseForComponents, w, h);

  // 3. Close small specular floor holes without filling furniture cutouts
  const holeClosed = fillSmallInternalHoles(mainComponents, w, h);

  // 4. Smooth boundary transitions for clean edge blending
  const softAlpha = smoothMaskEdges(holeClosed, probMap, w, h);

  let floorPixelCount = 0;
  for (let i = 0; i < holeClosed.length; i++) {
    floorPixelCount += holeClosed[i];
  }

  return {
    binaryMask: holeClosed,
    softAlpha,
    floorPixelCount,
  };
}
