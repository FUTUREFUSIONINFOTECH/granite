import { estimateFloorBoundariesAndPerspective } from './geometry/boundaryEstimator';
import { prepareImageForSegmentation } from './preprocessing/imagePreprocessor';
import { runFloorSegmentationInference } from './runtime/onnxWebRuntime';
import {
  decodeAde20kSceneSurfaces,
  extractSurfaceMaskFromSceneMap,
  tapSelectConnectedSurface,
} from './segmentation/floorSegmenter';
import { postProcessFloorMask } from './segmentation/maskPostProcessor';
import {
  FloorPipelineOptions,
  FloorSegmentationResult,
  SemanticSurfaceMap,
  SurfaceTargetCategory,
} from './types';

const sceneMapCache = new Map<string, SemanticSurfaceMap>();

export function getCachedSceneSurfaceMap(photoKey: string): SemanticSurfaceMap | null {
  return sceneMapCache.get(photoKey) || null;
}

export function buildSegmentationResultFromSceneMap(
  sceneMap: SemanticSurfaceMap,
  targetCategory: SurfaceTargetCategory,
  includeRugs = false
): FloorSegmentationResult {
  const tPost0 = performance.now();
  const decoded = extractSurfaceMaskFromSceneMap(sceneMap, targetCategory, includeRugs);
  const cleaned = postProcessFloorMask(
    decoded.binaryMask,
    decoded.probabilityMap,
    decoded.maskWidth,
    decoded.maskHeight
  );
  const geometry = estimateFloorBoundariesAndPerspective(
    cleaned.binaryMask,
    decoded.maskWidth,
    decoded.maskHeight
  );
  const tPost1 = performance.now();

  return {
    photoKey: sceneMap.photoKey,
    targetCategory,
    imageWidth: sceneMap.imageWidth,
    imageHeight: sceneMap.imageHeight,
    maskWidth: decoded.maskWidth,
    maskHeight: decoded.maskHeight,
    maskAlpha: cleaned.softAlpha,
    binaryMask: cleaned.binaryMask,
    contourPoints: geometry.contourPoints,
    perspectiveQuad: geometry.perspectiveQuad,
    geometryType: geometry.geometryType,
    quadFitIoU: geometry.quadFitIoU,
    floorCoveragePercent: geometry.floorCoveragePercent,
    confidenceScore: Number(decoded.meanConfidence.toFixed(2)),
    detectedExclusions: decoded.detectedExclusions,
    backendUsed: sceneMap.backendUsed,
    inferenceMs: sceneMap.inferenceMs,
    postProcessMs: Math.round(tPost1 - tPost0),
    includeRugs,
    isManuallyAdjusted: false,
    warningMessage: geometry.warningMessage,
  };
}

export async function runFloorSegmentationPipeline(
  source: HTMLImageElement | HTMLCanvasElement,
  photoKey: string,
  options?: FloorPipelineOptions
): Promise<{
  sceneMap: SemanticSurfaceMap;
  result: FloorSegmentationResult;
}> {
  const includeRugs = Boolean(options?.includeRugs);
  let sceneMap = sceneMapCache.get(photoKey) || null;

  if (!sceneMap) {
    options?.onProgress?.({
      stage: 'preparing-image',
      message: 'Preparing room photo...',
    });

    const prepared = prepareImageForSegmentation(source);
    const { transform } = prepared;

    options?.onProgress?.({
      stage: 'loading-model',
      message: 'Loading AI room model...',
    });

    const inference = await runFloorSegmentationInference(prepared.tensorData, (modelProgress) => {
      options?.onProgress?.({
        stage: 'loading-model',
        message: `Loading AI room model (${modelProgress.percent}%)...`,
        modelProgress,
      });
    });

    options?.onProgress?.({
      stage: 'detecting-floor',
      message: 'Analyzing floor, stairs, walls & counters...',
    });

    sceneMap = decodeAde20kSceneSurfaces(
      inference.logits,
      transform,
      photoKey,
      inference.backend,
      inference.inferenceMs
    );
    sceneMapCache.set(photoKey, sceneMap);
  }

  options?.onProgress?.({
    stage: 'estimating-boundaries',
    message: 'Fitting perspective surface...',
  });

  const targetCategory: SurfaceTargetCategory =
    options?.targetCategory ||
    (options?.includeStairs ? 'stairs' : sceneMap.autoDetectedCategory);

  const result = buildSegmentationResultFromSceneMap(sceneMap, targetCategory, includeRugs);

  options?.onProgress?.({
    stage: 'ready',
    message: 'Surface ready.',
  });

  return { sceneMap, result };
}

/**
 * Interactive Tap-to-Select: Lets customers click/tap directly on ANY floor,
 * wall, staircase, or countertop in their uploaded photo and turns that exact
 * connected surface into a clean granite preview mask.
 */
export function runTapSurfaceSelection(
  source: HTMLImageElement | HTMLCanvasElement,
  photoKey: string,
  tapXNorm: number,
  tapYNorm: number
): FloorSegmentationResult | null {
  const sceneMap = sceneMapCache.get(photoKey) || null;
  const imgW =
    source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const imgH =
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;

  const w = sceneMap ? sceneMap.maskWidth : Math.min(512, Math.max(128, imgW));
  const h = sceneMap
    ? sceneMap.maskHeight
    : Math.max(96, Math.round((w * imgH) / Math.max(1, imgW)));

  const tmpCanvas = document.createElement('canvas');
  tmpCanvas.width = w;
  tmpCanvas.height = h;
  const ctx = tmpCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, w, h);
  const rgba = ctx.getImageData(0, 0, w, h).data;

  const t0 = performance.now();
  const tapped = tapSelectConnectedSurface(sceneMap, rgba, w, h, tapXNorm, tapYNorm);
  const cleaned = postProcessFloorMask(tapped.binaryMask, tapped.probabilityMap, w, h);
  const geometry = estimateFloorBoundariesAndPerspective(cleaned.binaryMask, w, h);
  const t1 = performance.now();

  return {
    photoKey,
    targetCategory: tapped.detectedCategory,
    imageWidth: imgW,
    imageHeight: imgH,
    maskWidth: w,
    maskHeight: h,
    maskAlpha: cleaned.softAlpha,
    binaryMask: cleaned.binaryMask,
    contourPoints: geometry.contourPoints,
    perspectiveQuad: geometry.perspectiveQuad,
    geometryType: 'complex-mask',
    quadFitIoU: geometry.quadFitIoU,
    floorCoveragePercent: geometry.floorCoveragePercent,
    confidenceScore: 0.9,
    detectedExclusions: sceneMap?.detectedExclusions || [],
    backendUsed: sceneMap?.backendUsed || 'wasm',
    inferenceMs: 0,
    postProcessMs: Math.round(t1 - t0),
    includeRugs: false,
    isManuallyAdjusted: false,
  };
}
