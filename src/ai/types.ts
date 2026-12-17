export type FloorDetectionStage =
  | 'idle'
  | 'preparing-image'
  | 'loading-model'
  | 'detecting-floor'
  | 'estimating-boundaries'
  | 'applying-texture'
  | 'ready'
  | 'error';

export const FLOOR_STAGE_LABELS: Record<FloorDetectionStage, string> = {
  idle: 'Ready to Detect Surface',
  'preparing-image': 'Preparing Image',
  'loading-model': 'Loading AI Model',
  'detecting-floor': 'Detecting Room Surfaces',
  'estimating-boundaries': 'Estimating Surface Perspective',
  'applying-texture': 'Applying Granite Texture',
  ready: 'Preview Ready',
  error: 'Surface Detection Needs Attention',
};

export type NormalizedPoint = [number, number];
export type PerspectiveQuad = [
  NormalizedPoint, // top-left
  NormalizedPoint, // top-right
  NormalizedPoint, // bottom-right
  NormalizedPoint  // bottom-left
];

export type SurfaceTargetCategory = 'floor' | 'stairs' | 'wall' | 'countertop';

export type FloorGeometryType = 'quadrilateral' | 'complex-mask' | 'manual-override';

export interface DetectedSemanticObject {
  classId: number;
  label: string;
  coveragePercent: number;
}

export interface LetterboxTransform {
  modelSize: number;
  imageWidth: number;
  imageHeight: number;
  offsetX: number;
  offsetY: number;
  scaledWidth: number;
  scaledHeight: number;
}

export interface SemanticSurfaceMap {
  photoKey: string;
  maskWidth: number;
  maskHeight: number;
  imageWidth: number;
  imageHeight: number;
  /** Winning ADE20K class ID (0..149) for each pixel in maskWidth x maskHeight space */
  classMap: Uint8Array;
  /** Soft softmax probabilities [0..255] per architectural category */
  floorProb: Uint8Array;
  rugProb: Uint8Array;
  stairsProb: Uint8Array;
  wallProb: Uint8Array;
  counterProb: Uint8Array;
  autoDetectedCategory: SurfaceTargetCategory;
  detectedExclusions: DetectedSemanticObject[];
  backendUsed: 'webgpu' | 'wasm' | 'webgl';
  inferenceMs: number;
}

export interface FloorSegmentationResult {
  photoKey: string;
  targetCategory: SurfaceTargetCategory;
  imageWidth: number;
  imageHeight: number;
  maskWidth: number;
  maskHeight: number;
  /** Soft per-pixel probability [0..255] in maskWidth x maskHeight photo space */
  maskAlpha: Uint8Array;
  /** Crisp binary surface region (0 or 1) after morphological cleanup */
  binaryMask: Uint8Array;
  /** Normalized outer boundary contour points [0..1] */
  contourPoints: NormalizedPoint[];
  /** Estimated 4-corner perspective homography quad [TL, TR, BR, BL] */
  perspectiveQuad: PerspectiveQuad;
  geometryType: FloorGeometryType;
  /** IoU agreement between full surface mask and fitted perspective quadrilateral */
  quadFitIoU: number;
  floorCoveragePercent: number;
  confidenceScore: number;
  detectedExclusions: DetectedSemanticObject[];
  backendUsed: 'webgpu' | 'wasm' | 'webgl';
  inferenceMs: number;
  postProcessMs: number;
  includeRugs: boolean;
  isManuallyAdjusted: boolean;
  warningMessage?: string;
}

export interface ModelLoadProgress {
  loadedBytes: number;
  totalBytes: number;
  percent: number;
  fromCache: boolean;
  source: 'local' | 'cache' | 'cdn';
}

export interface FloorDetectionProgress {
  stage: FloorDetectionStage;
  message: string;
  modelProgress?: ModelLoadProgress;
}

export interface FloorPipelineOptions {
  targetCategory?: SurfaceTargetCategory;
  includeRugs?: boolean;
  includeStairs?: boolean;
  onProgress?: (progress: FloorDetectionProgress) => void;
}
