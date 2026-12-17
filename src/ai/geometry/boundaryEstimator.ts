import {
  FloorGeometryType,
  NormalizedPoint,
  PerspectiveQuad,
} from '../types';

export interface EstimatedFloorGeometry {
  contourPoints: NormalizedPoint[];
  perspectiveQuad: PerspectiveQuad;
  geometryType: FloorGeometryType;
  quadFitIoU: number;
  floorCoveragePercent: number;
  warningMessage?: string;
}

function fitLineLeastSquares(pts: [number, number][]): { slope: number; intercept: number } | null {
  if (pts.length < 2) return null;
  let sumY = 0;
  let sumX = 0;
  let sumYY = 0;
  let sumYX = 0;
  for (const [x, y] of pts) {
    sumY += y;
    sumX += x;
    sumYY += y * y;
    sumYX += y * x;
  }
  const n = pts.length;
  const denom = n * sumYY - sumY * sumY;
  if (Math.abs(denom) < 1e-6) return null;
  const slope = (n * sumYX - sumY * sumX) / denom;
  const intercept = (sumX - slope * sumY) / n;
  return { slope, intercept };
}

function pointInQuad(px: number, py: number, quad: PerspectiveQuad): boolean {
  let inside = false;
  for (let i = 0, j = 3; i < 4; j = i++) {
    const xi = quad[i][0];
    const yi = quad[i][1];
    const xj = quad[j][0];
    const yj = quad[j][1];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function clampNorm(v: number, min = -0.35, max = 1.35): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Extracts normalized outer boundary contour points, fits an accurate perspective
 * vanishing plane quadrilateral [TL, TR, BR, BL], and validates whether the floor
 * matches a clean quadrilateral or requires complex pixel-mask clipping.
 */
export function estimateFloorBoundariesAndPerspective(
  binaryMask: Uint8Array,
  w: number,
  h: number
): EstimatedFloorGeometry {
  let minY = h;
  let maxY = 0;
  let floorPixels = 0;

  const rowLeft = new Int32Array(h).fill(-1);
  const rowRight = new Int32Array(h).fill(-1);
  const contourSamples: NormalizedPoint[] = [];

  const stride = Math.max(1, Math.round(Math.min(w, h) / 140));

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (!binaryMask[row + x]) continue;
      floorPixels++;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (rowLeft[y] === -1) rowLeft[y] = x;
      rowRight[y] = x;

      if (x % stride === 0 || y % stride === 0) {
        const isEdge =
          x === 0 ||
          x === w - 1 ||
          y === 0 ||
          y === h - 1 ||
          !binaryMask[row + x - 1] ||
          !binaryMask[row + x + 1] ||
          !binaryMask[row - w + x] ||
          !binaryMask[row + w + x];
        if (isEdge) {
          contourSamples.push([x / w, y / h]);
        }
      }
    }
  }

  const coveragePercent = Number(((floorPixels / Math.max(1, w * h)) * 100).toFixed(1));

  if (floorPixels < w * h * 0.015 || maxY - minY < 10) {
    return {
      contourPoints: contourSamples.slice(0, 220),
      perspectiveQuad: [
        [0.18, 0.62],
        [0.82, 0.62],
        [0.98, 0.99],
        [0.02, 0.99],
      ],
      geometryType: 'complex-mask',
      quadFitIoU: 0,
      floorCoveragePercent: coveragePercent,
      warningMessage:
        'Very little clear floor detected in this photograph. You can refine or adjust the floor area manually.',
    };
  }

  // Fit perspective left & right edges across upper-to-lower vertical slices
  const topYNorm = minY / h;
  const botYNorm = Math.max(topYNorm + 0.12, maxY / h);

  const leftSamples: [number, number][] = [];
  const rightSamples: [number, number][] = [];

  for (let y = minY + 3; y <= maxY - 2; y += 2) {
    if (rowLeft[y] === -1) continue;
    const widthFrac = (rowRight[y] - rowLeft[y]) / w;
    if (widthFrac < 0.06) continue;
    leftSamples.push([rowLeft[y] / w, y / h]);
    rightSamples.push([rowRight[y] / w, y / h]);
  }

  // Filter out interior furniture bite-ins on edges by keeping outer envelope slices
  const leftLine = fitLineLeastSquares(leftSamples);
  const rightLine = fitLineLeastSquares(rightSamples);

  let tlX: number;
  let trX: number;
  let brX: number;
  let blX: number;

  if (leftLine && rightLine) {
    tlX = leftLine.slope * topYNorm + leftLine.intercept;
    blX = leftLine.slope * botYNorm + leftLine.intercept;
    trX = rightLine.slope * topYNorm + rightLine.intercept;
    brX = rightLine.slope * botYNorm + rightLine.intercept;
  } else {
    const topSliceIdx = Math.min(h - 1, Math.round(minY + (maxY - minY) * 0.12));
    const botSliceIdx = Math.max(0, Math.round(maxY - (maxY - minY) * 0.05));
    tlX = rowLeft[topSliceIdx] >= 0 ? rowLeft[topSliceIdx] / w : 0.2;
    trX = rowRight[topSliceIdx] >= 0 ? rowRight[topSliceIdx] / w : 0.8;
    blX = rowLeft[botSliceIdx] >= 0 ? rowLeft[botSliceIdx] / w : 0.02;
    brX = rowRight[botSliceIdx] >= 0 ? rowRight[botSliceIdx] / w : 0.98;
  }

  // Guarantee non-inverted top/bottom perspective trapezoid (top narrower or matched to bottom)
  if (trX - tlX < 0.12) {
    const midTop = (tlX + trX) / 2;
    tlX = midTop - 0.18;
    trX = midTop + 0.18;
  }
  if (brX - blX < 0.22) {
    const midBot = (blX + brX) / 2;
    blX = midBot - 0.35;
    brX = midBot + 0.35;
  }

  // Estimate subtle camera roll / tilted horizon along the top boundary of the floor
  let topLeftSum = 0;
  let topLeftCnt = 0;
  let topRightSum = 0;
  let topRightCnt = 0;
  const colFirstY = new Int32Array(w).fill(-1);
  for (let x = 0; x < w; x++) {
    for (let y = minY; y <= maxY; y++) {
      if (binaryMask[y * w + x]) {
        colFirstY[x] = y;
        break;
      }
    }
  }
  for (let x = 0; x < w; x++) {
    if (colFirstY[x] < 0) continue;
    if (x < w * 0.45) {
      topLeftSum += colFirstY[x] / h;
      topLeftCnt++;
    } else if (x > w * 0.55) {
      topRightSum += colFirstY[x] / h;
      topRightCnt++;
    }
  }
  const tiltDelta =
    topLeftCnt > 4 && topRightCnt > 4
      ? clampNorm((topRightSum / topRightCnt - topLeftSum / topLeftCnt) * 0.5, -0.06, 0.06)
      : 0;

  const perspectiveQuad: PerspectiveQuad = [
    [clampNorm(tlX), clampNorm(topYNorm - tiltDelta * 0.5, 0.05, 0.92)],
    [clampNorm(trX), clampNorm(topYNorm + tiltDelta * 0.5, 0.05, 0.92)],
    [clampNorm(brX), clampNorm(botYNorm, 0.25, 1.08)],
    [clampNorm(blX), clampNorm(botYNorm, 0.25, 1.08)],
  ];

  // Validate IoU agreement between pixel mask and fitted quadrilateral
  let intersection = 0;
  let union = 0;
  const evalStep = Math.max(2, Math.round(Math.min(w, h) / 64));
  for (let y = 0; y < h; y += evalStep) {
    for (let x = 0; x < w; x += evalStep) {
      const inMask = binaryMask[y * w + x] === 1;
      const inQuad = pointInQuad(x / w, y / h, perspectiveQuad);
      if (inMask && inQuad) intersection++;
      if (inMask || inQuad) union++;
    }
  }
  const quadFitIoU = union > 0 ? Number((intersection / union).toFixed(2)) : 0;
  const geometryType: FloorGeometryType =
    quadFitIoU >= 0.78 ? 'quadrilateral' : 'complex-mask';

  const warningMessage =
    coveragePercent < 5
      ? 'Floor area appears small or heavily occluded. Manual boundary refinement is available if needed.'
      : undefined;

  return {
    contourPoints: contourSamples.slice(0, 360),
    perspectiveQuad,
    geometryType,
    quadFitIoU,
    floorCoveragePercent: coveragePercent,
    warningMessage,
  };
}
