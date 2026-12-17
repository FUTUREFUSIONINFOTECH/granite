import { FLOOR_SEGMENTATION_MODEL } from '../model/modelRegistry';
import { LetterboxTransform } from '../types';

/**
 * Pure platform-neutral RGBA -> NCHW float32 preprocessing (usable on Web & React Native).
 * Expects RGBA pixel buffer already letterbox-resized to modelSize x modelSize.
 */
export function rgbaToNormalizedNchw(
  rgba: Uint8ClampedArray | Uint8Array,
  modelSize = FLOOR_SEGMENTATION_MODEL.inputSize,
  mean: [number, number, number] = FLOOR_SEGMENTATION_MODEL.mean,
  std: [number, number, number] = FLOOR_SEGMENTATION_MODEL.std
): Float32Array {
  const hw = modelSize * modelSize;
  const tensor = new Float32Array(3 * hw);

  for (let i = 0; i < hw; i++) {
    const p = i * 4;
    const r = rgba[p] / 255;
    const g = rgba[p + 1] / 255;
    const b = rgba[p + 2] / 255;
    tensor[i] = (r - mean[0]) / std[0];
    tensor[hw + i] = (g - mean[1]) / std[1];
    tensor[2 * hw + i] = (b - mean[2]) / std[2];
  }

  return tensor;
}

export function computeLetterboxTransform(
  imageWidth: number,
  imageHeight: number,
  modelSize = FLOOR_SEGMENTATION_MODEL.inputSize
): LetterboxTransform {
  const safeW = Math.max(1, imageWidth);
  const safeH = Math.max(1, imageHeight);
  const scale = Math.min(modelSize / safeW, modelSize / safeH);
  const scaledWidth = Math.max(1, Math.round(safeW * scale));
  const scaledHeight = Math.max(1, Math.round(safeH * scale));
  const offsetX = Math.floor((modelSize - scaledWidth) / 2);
  const offsetY = Math.floor((modelSize - scaledHeight) / 2);

  return {
    modelSize,
    imageWidth: safeW,
    imageHeight: safeH,
    offsetX,
    offsetY,
    scaledWidth,
    scaledHeight,
  };
}

export interface PreparedModelInput {
  tensorData: Float32Array;
  transform: LetterboxTransform;
}

/**
 * Web Canvas adapter: letterbox-resizes an HTMLImageElement or HTMLCanvasElement
 * into the model's 512x512 RGB normalized NCHW tensor while respecting aspect ratio.
 */
export function prepareImageForSegmentation(
  source: HTMLImageElement | HTMLCanvasElement
): PreparedModelInput {
  const imgW =
    source instanceof HTMLImageElement
      ? source.naturalWidth || source.width
      : source.width;
  const imgH =
    source instanceof HTMLImageElement
      ? source.naturalHeight || source.height
      : source.height;

  const modelSize = FLOOR_SEGMENTATION_MODEL.inputSize;
  const transform = computeLetterboxTransform(imgW, imgH, modelSize);

  const canvas = document.createElement('canvas');
  canvas.width = modelSize;
  canvas.height = modelSize;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Unable to acquire 2D canvas context for image preprocessing.');
  }

  // Fill letterbox padding with neutral ImageNet mid-grey so border pixels don't skew edges
  ctx.fillStyle = '#7C756D';
  ctx.fillRect(0, 0, modelSize, modelSize);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    source,
    transform.offsetX,
    transform.offsetY,
    transform.scaledWidth,
    transform.scaledHeight
  );

  const imgData = ctx.getImageData(0, 0, modelSize, modelSize);
  const tensorData = rgbaToNormalizedNchw(imgData.data, modelSize);

  return { tensorData, transform };
}
