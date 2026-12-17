export interface SegmentationModelSpec {
  id: string;
  name: string;
  architecture: string;
  dataset: string;
  license: string;
  upstreamUrl: string;
  onnxRepoUrl: string;
  localModelPath: string;
  fallbackCdnUrl: string;
  cacheName: string;
  expectedByteSize: number;
  sha256: string;
  inputName: string;
  outputName: string;
  inputSize: number;
  numClasses: number;
  mean: [number, number, number];
  std: [number, number, number];
}

/**
 * Verified commercial-permissive (Apache-2.0) lightweight semantic segmentation model
 * trained on ADE20K (150 classes including explicit indoor floor class ID = 3).
 *
 * Input:  float32 NCHW [1, 3, 512, 512], RGB in [0, 1], ImageNet normalized
 * Output: float32 NCHW [1, 150, 512, 512] raw logits
 */
export const FLOOR_SEGMENTATION_MODEL: SegmentationModelSpec = {
  id: 'pp-mobileseg-base-ade20k',
  name: 'PP-MobileSeg-Base (ADE20K)',
  architecture: 'PP-MobileSeg (PaddleSeg)',
  dataset: 'ADE20K (150 Scene Parsing Classes)',
  license: 'Apache-2.0',
  upstreamUrl: 'https://github.com/PaddlePaddle/PaddleSeg',
  onnxRepoUrl: 'https://huggingface.co/srom5/pp-mobileseg-base-ade20k-onnx',
  localModelPath: './models/pp-mobileseg-base.onnx',
  fallbackCdnUrl:
    'https://huggingface.co/srom5/pp-mobileseg-base-ade20k-onnx/resolve/main/pp-mobileseg-base.onnx',
  cacheName: 'granite-zone-ai-models-v1',
  expectedByteSize: 24139151,
  sha256: '7ce5e6dd5ca4496bab5b995dc14b6c5218d48f75c0abbb5c90093473614c033f',
  inputName: 'x',
  outputName: 'save_infer_model/scale_0.tmp_0',
  inputSize: 512,
  numClasses: 150,
  mean: [0.485, 0.456, 0.406],
  std: [0.229, 0.224, 0.225],
};

/**
 * Verified 0-indexed ADE20K class IDs output by pp-mobileseg-base.onnx:
 * - Class 3: floor, flooring
 * - Class 28: rug, carpet, carpeting
 * - Class 53: stairs, steps
 * - Class 59: stairway, staircase
 */
export const ADE20K_FLOOR_CLASS_ID = 3;
export const ADE20K_RUG_CLASS_ID = 28;
export const ADE20K_STAIRS_CLASS_IDS = [53, 59] as const;

export const ADE20K_INTERIOR_OBJECT_LABELS: Record<number, string> = {
  0: 'Wall',
  3: 'Floor',
  5: 'Ceiling',
  7: 'Bed',
  8: 'Window',
  10: 'Cabinet',
  14: 'Door',
  15: 'Table',
  18: 'Curtain',
  19: 'Chair',
  23: 'Sofa',
  24: 'Shelf',
  27: 'Mirror',
  28: 'Rug / Carpet',
  30: 'Armchair',
  33: 'Desk',
  36: 'Lamp',
  37: 'Bathtub',
  45: 'Counter',
  47: 'Sink',
  53: 'Stairs',
  59: 'Stairway',
  64: 'Coffee Table',
  65: 'Toilet',
  70: 'Countertop',
  73: 'Kitchen Island',
  75: 'Swivel Chair',
  125: 'Plant',
};
