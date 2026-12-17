import { FLOOR_SEGMENTATION_MODEL } from './modelRegistry';
import { ModelLoadProgress } from '../types';

let inMemoryModelPromise: Promise<ArrayBuffer> | null = null;

function isLikelyHtmlOrInvalidOnnx(buf: ArrayBuffer): boolean {
  if (buf.byteLength < 1024 * 1024) return true;
  const head = new Uint8Array(buf, 0, Math.min(32, buf.byteLength));
  // Detect accidental HTML SPA 404 fallback ("<!DOC" or "<html")
  const textHead = String.fromCharCode(...head).toLowerCase();
  if (textHead.includes('<!doc') || textHead.includes('<html')) {
    return true;
  }
  return false;
}

async function fetchWithProgress(
  url: string,
  source: 'local' | 'cdn',
  expectedTotalBytes: number,
  onProgress?: (p: ModelLoadProgress) => void
): Promise<ArrayBuffer> {
  const response = await fetch(url, { mode: 'cors' });
  if (!response.ok) {
    throw new Error(`Model fetch returned HTTP ${response.status} from ${url}`);
  }
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html')) {
    throw new Error(`Unexpected HTML response instead of ONNX binary from ${url}`);
  }

  const headerLen = Number(response.headers.get('content-length') || 0);
  const totalBytes = headerLen > 100000 ? headerLen : expectedTotalBytes;

  if (!response.body || typeof response.body.getReader !== 'function') {
    const buf = await response.arrayBuffer();
    if (isLikelyHtmlOrInvalidOnnx(buf)) {
      throw new Error(`Invalid ONNX payload from ${url}`);
    }
    onProgress?.({
      loadedBytes: buf.byteLength,
      totalBytes: buf.byteLength,
      percent: 100,
      fromCache: false,
      source,
    });
    return buf;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loadedBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loadedBytes += value.byteLength;
      const percent = Math.min(99, Math.round((loadedBytes / Math.max(totalBytes, 1)) * 100));
      onProgress?.({
        loadedBytes,
        totalBytes: Math.max(totalBytes, loadedBytes),
        percent,
        fromCache: false,
        source,
      });
    }
  }

  const merged = new Uint8Array(loadedBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  if (isLikelyHtmlOrInvalidOnnx(merged.buffer)) {
    throw new Error(`Downloaded payload from ${url} is not a valid ONNX model`);
  }

  onProgress?.({
    loadedBytes: merged.byteLength,
    totalBytes: merged.byteLength,
    percent: 100,
    fromCache: false,
    source,
  });

  return merged.buffer;
}

async function readFromCacheStorage(cacheKey: string): Promise<ArrayBuffer | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(FLOOR_SEGMENTATION_MODEL.cacheName);
    const hit = await cache.match(cacheKey);
    if (!hit) return null;
    const buf = await hit.arrayBuffer();
    if (isLikelyHtmlOrInvalidOnnx(buf)) {
      await cache.delete(cacheKey);
      return null;
    }
    return buf;
  } catch {
    return null;
  }
}

async function writeToCacheStorage(cacheKey: string, buffer: ArrayBuffer): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(FLOOR_SEGMENTATION_MODEL.cacheName);
    const res = new Response(buffer, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(buffer.byteLength),
      },
    });
    await cache.put(cacheKey, res);
  } catch {
    // CacheStorage quota or private browsing; non-fatal because in-memory promise caches the session
  }
}

export async function loadFloorSegmentationModelBuffer(
  onProgress?: (p: ModelLoadProgress) => void
): Promise<ArrayBuffer> {
  if (inMemoryModelPromise) {
    const buf = await inMemoryModelPromise;
    onProgress?.({
      loadedBytes: buf.byteLength,
      totalBytes: buf.byteLength,
      percent: 100,
      fromCache: true,
      source: 'cache',
    });
    return buf;
  }

  inMemoryModelPromise = (async () => {
    const spec = FLOOR_SEGMENTATION_MODEL;
    const cacheKey = spec.localModelPath;

    // 1. Check browser Cache API first for instant offline/repeat startup
    const cached = await readFromCacheStorage(cacheKey);
    if (cached) {
      onProgress?.({
        loadedBytes: cached.byteLength,
        totalBytes: cached.byteLength,
        percent: 100,
        fromCache: true,
        source: 'cache',
      });
      return cached;
    }

    // 2. Try same-origin ./models/pp-mobileseg-base.onnx (works on localhost & GitHub Pages /granite/)
    try {
      const localBuf = await fetchWithProgress(
        spec.localModelPath,
        'local',
        spec.expectedByteSize,
        onProgress
      );
      await writeToCacheStorage(cacheKey, localBuf);
      return localBuf;
    } catch (localErr) {
      console.warn('[AI Floor Detection] Local model unavailable, trying HuggingFace CDN:', localErr);
    }

    // 3. Fallback to official Apache-2.0 HuggingFace CDN with caching
    const cdnBuf = await fetchWithProgress(
      spec.fallbackCdnUrl,
      'cdn',
      spec.expectedByteSize,
      onProgress
    );
    await writeToCacheStorage(cacheKey, cdnBuf);
    return cdnBuf;
  })().catch((err) => {
    inMemoryModelPromise = null;
    throw err;
  });

  return inMemoryModelPromise;
}

export async function clearCachedFloorModel(): Promise<void> {
  inMemoryModelPromise = null;
  if (typeof caches !== 'undefined') {
    try {
      await caches.delete(FLOOR_SEGMENTATION_MODEL.cacheName);
    } catch {
      // ignore
    }
  }
}
