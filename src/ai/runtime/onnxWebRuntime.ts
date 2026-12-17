import * as ort from 'onnxruntime-web';
import { FLOOR_SEGMENTATION_MODEL } from '../model/modelRegistry';
import { loadFloorSegmentationModelBuffer } from '../model/modelLoader';
import { ModelLoadProgress } from '../types';

export type WebInferenceBackend = 'webgpu' | 'wasm';

interface CachedOrtSession {
  session: ort.InferenceSession;
  backend: WebInferenceBackend;
}

let sessionPromise: Promise<CachedOrtSession> | null = null;
let wasmConfigured = false;

function configureOrtEnvironment(): void {
  if (wasmConfigured) return;
  wasmConfigured = true;

  // Serve runtime binaries from relative ./ort-wasm/ so both root hosting & GitHub Pages (/granite/) work
  ort.env.wasm.wasmPaths = './ort-wasm/';
  ort.env.wasm.simd = true;
  ort.env.wasm.numThreads =
    typeof globalThis !== 'undefined' && globalThis.crossOriginIsolated
      ? Math.min(4, navigator.hardwareConcurrency || 2)
      : 1;
  ort.env.logLevel = 'error';
}

async function createSessionWithPreferredProvider(
  modelBuffer: ArrayBuffer
): Promise<CachedOrtSession> {
  configureOrtEnvironment();

  const hasWebGpu =
    typeof navigator !== 'undefined' &&
    'gpu' in navigator &&
    Boolean((navigator as Navigator & { gpu?: unknown }).gpu);

  if (hasWebGpu) {
    try {
      const adapter = await (
        navigator as Navigator & { gpu: { requestAdapter: () => Promise<unknown> } }
      ).gpu.requestAdapter();
      if (adapter) {
        const session = await ort.InferenceSession.create(modelBuffer, {
          executionProviders: ['webgpu'],
          graphOptimizationLevel: 'all',
        });
        return { session, backend: 'webgpu' };
      }
    } catch (gpuErr) {
      console.warn('[AI Floor Detection] WebGPU unavailable, falling back to WASM SIMD:', gpuErr);
    }
  }

  try {
    const session = await ort.InferenceSession.create(modelBuffer, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
    });
    return { session, backend: 'wasm' };
  } catch (localWasmErr) {
    // Secondary CDN runtime fallback in case local ./ort-wasm/ is blocked on a custom host
    ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
    try {
      const session = await ort.InferenceSession.create(modelBuffer, {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
      });
      return { session, backend: 'wasm' };
    } catch {
      throw localWasmErr;
    }
  }
}

export async function getFloorSegmentationSession(
  onModelProgress?: (p: ModelLoadProgress) => void
): Promise<CachedOrtSession> {
  if (sessionPromise) {
    return sessionPromise;
  }

  sessionPromise = (async () => {
    const buffer = await loadFloorSegmentationModelBuffer(onModelProgress);
    return createSessionWithPreferredProvider(buffer);
  })().catch((err) => {
    sessionPromise = null;
    throw err;
  });

  return sessionPromise;
}

export async function runFloorSegmentationInference(
  nchwTensorData: Float32Array,
  onModelProgress?: (p: ModelLoadProgress) => void
): Promise<{
  logits: Float32Array;
  backend: WebInferenceBackend;
  inferenceMs: number;
}> {
  const { session, backend } = await getFloorSegmentationSession(onModelProgress);
  const spec = FLOOR_SEGMENTATION_MODEL;
  const inputName = session.inputNames[0] || spec.inputName;
  const outputName = session.outputNames[0] || spec.outputName;

  const inputTensor = new ort.Tensor('float32', nchwTensorData, [
    1,
    3,
    spec.inputSize,
    spec.inputSize,
  ]);

  const t0 = performance.now();
  const outputs = await session.run({ [inputName]: inputTensor });
  const t1 = performance.now();

  const outTensor = outputs[outputName];
  if (!outTensor || !(outTensor.data instanceof Float32Array)) {
    throw new Error('ONNX segmentation model did not return Float32 logits.');
  }

  const logits = outTensor.data;
  inputTensor.dispose?.();

  return {
    logits,
    backend,
    inferenceMs: Math.round(t1 - t0),
  };
}
