import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Brush,
  Camera,
  Check,
  Columns2,
  Eraser,
  Eye,
  EyeOff,
  Grid2x2,
  Layers,
  Maximize2,
  MousePointerClick,
  Move,
  RotateCcw,
  RotateCw,
  Share2,
  ShoppingBag,
  Sparkles,
  Sun,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  GraniteProduct,
  PreviewEnvironment,
  PreviewSurface,
} from '../../types/granite';
import { formatCurrency, getStoneTextureDataUrl } from '../../utils/stoneTexture';
import {
  CUSTOM_SURFACE_PRESETS,
  ForegroundObjectRule,
  getSurfaceMask,
  QuadPoints,
  ROOM_SCENES,
  SurfaceMaskRegion,
} from '../../utils/roomScenes';
import { StoneImage } from '../common/StoneImage';
import {
  buildSegmentationResultFromSceneMap,
  getCachedSceneSurfaceMap,
  runFloorSegmentationPipeline,
  runTapSurfaceSelection,
} from '../../ai/floorPipeline';
import { FloorSegmentationResult, SurfaceTargetCategory } from '../../ai/types';
import {
  ThreeRoomVisualizer,
  ThreeRoomVisualizerHandle,
} from './ThreeRoomVisualizer';

const ENVIRONMENTS: PreviewEnvironment[] = [
  'Staircase',
  'Hall',
  'Living Room',
  'Kitchen',
  'Bathroom',
  'Bedroom',
  'Office',
  'Commercial Shop',
  'Showroom',
  'Custom Space',
];

const SURFACES: PreviewSurface[] = [
  'Floor',
  'Kitchen Countertop',
  'Kitchen Wall',
  'Bathroom Wall',
  'Bathroom Floor',
  'Staircase',
  'Selected Wall Areas',
  'Customizable Surfaces',
];

const RECOMMENDED_SQFT: Record<PreviewSurface, number> = {
  Floor: 320,
  'Kitchen Countertop': 65,
  'Kitchen Wall': 90,
  'Bathroom Wall': 140,
  'Bathroom Floor': 85,
  Staircase: 160,
  'Selected Wall Areas': 120,
  'Customizable Surfaces': 200,
};

type SlabFormat = 'jumbo' | 'large' | 'classic';

interface RoomPreviewStudioProps {
  compact?: boolean;
  onAddToCartSuccess?: (message: string) => void;
}

function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
  sx2: number,
  sy2: number,
  dx0: number,
  dy0: number,
  dx1: number,
  dy1: number,
  dx2: number,
  dy2: number
) {
  const cx = (dx0 + dx1 + dx2) / 3;
  const cy = (dy0 + dy1 + dy2) / 3;
  const pad = 0.75;
  const expand = (x: number, y: number): [number, number] => {
    const vx = x - cx;
    const vy = y - cy;
    const len = Math.hypot(vx, vy) || 1;
    return [x + (vx / len) * pad, y + (vy / len) * pad];
  };
  const [ex0, ey0] = expand(dx0, dy0);
  const [ex1, ey1] = expand(dx1, dy1);
  const [ex2, ey2] = expand(dx2, dy2);

  const du1 = sx1 - sx0;
  const dv1 = sy1 - sy0;
  const du2 = sx2 - sx0;
  const dv2 = sy2 - sy0;
  const det = du1 * dv2 - dv1 * du2;
  if (Math.abs(det) < 1e-6) return;

  const a = (dv2 * (dx1 - dx0) - dv1 * (dx2 - dx0)) / det;
  const b = (dv2 * (dy1 - dy0) - dv1 * (dy2 - dy0)) / det;
  const c = (-du2 * (dx1 - dx0) + du1 * (dx2 - dx0)) / det;
  const d = (-du2 * (dy1 - dy0) + du1 * (dy2 - dy0)) / det;
  const e = dx0 - a * sx0 - c * sy0;
  const f = dy0 - b * sx0 - d * sy0;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ex0, ey0);
  ctx.lineTo(ex1, ey1);
  ctx.lineTo(ex2, ey2);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

function clampVal(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function createHomographyEvaluator(quad: QuadPoints, width: number, height: number) {
  const x0 = quad[0][0] * width;
  const y0 = quad[0][1] * height;
  const x1 = quad[1][0] * width;
  const y1 = quad[1][1] * height;
  const x2 = quad[2][0] * width;
  const y2 = quad[2][1] * height;
  const x3 = quad[3][0] * width;
  const y3 = quad[3][1] * height;

  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const sx = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const sy = y0 - y1 + y2 - y3;
  const denom = dx1 * dy2 - dx2 * dy1;

  if (Math.abs(denom) < 1e-4) {
    return (u: number, v: number): [number, number, number] => {
      const topX = x0 + (x1 - x0) * u;
      const topY = y0 + (y1 - y0) * u;
      const botX = x3 + (x2 - x3) * u;
      const botY = y3 + (y2 - y3) * u;
      return [topX + (botX - topX) * v, topY + (botY - topY) * v, 1];
    };
  }

  const g = (sx * dy2 - dx2 * sy) / denom;
  const h = (dx1 * sy - sx * dy1) / denom;
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + h * x3;
  const c = x0;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + h * y3;
  const f = y0;

  return (u: number, v: number): [number, number, number] => {
    const w = g * u + h * v + 1;
    if (Math.abs(w) < 1e-5) {
      return [x0, y0, 0];
    }
    return [(a * u + b * v + c) / w, (d * u + e * v + f) / w, w];
  };
}

export const RoomPreviewStudio: React.FC<RoomPreviewStudioProps> = ({
  compact = false,
  onAddToCartSuccess,
}) => {
  const {
    products,
    previewLaunchProductId,
    setPreviewLaunchProductId,
    savePreviewDesign,
    addToCart,
  } = useStore();

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const [selectedProductId, setSelectedProductId] = useState<string>(
    () => previewLaunchProductId || activeProducts[0]?.id || ''
  );
  const [compareMode, setCompareMode] = useState(false);
  const [compareProductId, setCompareProductId] = useState<string>(
    () => activeProducts[1]?.id || activeProducts[0]?.id || ''
  );
  const [beforeAfterMode, setBeforeAfterMode] = useState(false);
  const [splitPercent, setSplitPercent] = useState(65);

  const [environment, setEnvironment] = useState<PreviewEnvironment>('Staircase');
  const [surface, setSurface] = useState<PreviewSurface>('Staircase');
  const [slabFormat, setSlabFormat] = useState<SlabFormat>('large');
  const [lighting, setLighting] = useState<'Daylight' | 'Warm Evening' | 'Gallery Spot'>('Daylight');
  const [viewAngle, setViewAngle] = useState<'Wide' | 'Eye Level' | 'Elevated'>('Wide');
  const [zoom, setZoom] = useState(1);
  const [groutVisible, setGroutVisible] = useState(true);
  const [slabScale, setSlabScale] = useState(1);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  const [customPhotoUrl, setCustomPhotoUrl] = useState<string | null>(null);
  const [customPreset, setCustomPreset] = useState<'floor' | 'wall' | 'countertop'>('floor');
  const [customQuad, setCustomQuad] = useState<QuadPoints>(CUSTOM_SURFACE_PRESETS.floor);
  const [customTool, setCustomTool] = useState<'tap' | 'paint' | 'erase' | 'pins'>('tap');
  const [brushSize, setBrushSize] = useState(26);
  const [showCustomPins, setShowCustomPins] = useState(false);
  const [autoBlendCustom, setAutoBlendCustom] = useState(true);
  const [draggingPinIdx, setDraggingPinIdx] = useState<number | null>(null);
  const [aiSegResult, setAiSegResult] = useState<FloorSegmentationResult | null>(null);
  const [aiDetecting, setAiDetecting] = useState(false);
  const [aiIncludeRugs, setAiIncludeRugs] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [customSqFt, setCustomSqFt] = useState<number>(160);

  const threeRef = useRef<ThreeRoomVisualizerHandle | null>(null);
  const fullscreenThreeRef = useRef<ThreeRoomVisualizerHandle | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fullscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stoneLayerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskLayerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const aiMaskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const aiMaskKeyRef = useRef<string>('');
  const isBrushingRef = useRef(false);
  const lastBrushPtRef = useRef<[number, number] | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const roomBufferCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const softRoomCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const [renderTick, setRenderTick] = useState(0);

  useEffect(() => {
    if (previewLaunchProductId && activeProducts.some((p) => p.id === previewLaunchProductId)) {
      setSelectedProductId(previewLaunchProductId);
      setPreviewLaunchProductId(null);
    }
  }, [previewLaunchProductId, activeProducts, setPreviewLaunchProductId]);

  const selectedProduct = useMemo(
    () => activeProducts.find((p) => p.id === selectedProductId) || activeProducts[0],
    [activeProducts, selectedProductId]
  );

  const comparedProduct = useMemo(
    () => activeProducts.find((p) => p.id === compareProductId) || activeProducts[1] || selectedProduct,
    [activeProducts, compareProductId, selectedProduct]
  );

  const currentScene = ROOM_SCENES[environment];

  const showFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(null), 3000);
  };

  useEffect(() => {
    const urlsToLoad: string[] = [currentScene.imageUrl];
    if (customPhotoUrl) urlsToLoad.push(customPhotoUrl);

    [selectedProduct, comparedProduct].forEach((prod) => {
      if (!prod) return;
      const src = prod.imageUrl || getStoneTextureDataUrl(prod, 512);
      if (src) urlsToLoad.push(src);
    });

    urlsToLoad.forEach((url) => {
      if (!url || imageCacheRef.current.has(url)) return;
      const img = new Image();
      const isExternal =
        /^https?:\/\//i.test(url) &&
        typeof window !== 'undefined' &&
        !url.startsWith(window.location.origin);
      if (isExternal) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        imageCacheRef.current.set(url, img);
        setRenderTick((t) => t + 1);
      };
      img.onerror = () => {
        setRenderTick((t) => t + 1);
      };
      img.src = url;
    });
  }, [currentScene.imageUrl, customPhotoUrl, selectedProduct, comparedProduct]);

  const surfaceToTargetCategory = (s: PreviewSurface): SurfaceTargetCategory => {
    if (s === 'Staircase') return 'stairs';
    if (s === 'Selected Wall Areas' || s === 'Kitchen Wall' || s === 'Bathroom Wall') {
      return 'wall';
    }
    if (s === 'Kitchen Countertop') return 'countertop';
    return 'floor';
  };

  const applyTargetCategoryFromResult = (
    res: FloorSegmentationResult,
    autoSelectBest: boolean
  ) => {
    setAiSegResult(res);
    aiMaskKeyRef.current = '';
    if (autoSelectBest) {
      if (res.targetCategory === 'stairs') {
        setSurface('Staircase');
        setCustomPreset('floor');
        setCustomSqFt(RECOMMENDED_SQFT.Staircase);
      } else if (res.targetCategory === 'wall') {
        setSurface('Selected Wall Areas');
        setCustomPreset('wall');
        setCustomSqFt(RECOMMENDED_SQFT['Selected Wall Areas']);
      } else if (res.targetCategory === 'countertop') {
        setSurface('Kitchen Countertop');
        setCustomPreset('countertop');
        setCustomSqFt(RECOMMENDED_SQFT['Kitchen Countertop']);
      } else {
        setSurface('Floor');
        setCustomPreset('floor');
        setCustomSqFt(RECOMMENDED_SQFT.Floor);
      }
    }

    if (res.floorCoveragePercent >= 1.5) {
      setCustomQuad(res.perspectiveQuad as QuadPoints);
      setShowCustomPins(false);
    } else {
      // Clear any sparse stray dots so the user gets a clean photo ready for 1-tap selection
      setAiSegResult({
        ...res,
        maskAlpha: new Uint8Array(res.maskAlpha.length),
        floorCoveragePercent: 0,
      });
    }
  };

  const runAiSurfaceDetection = async (
    targetUrl: string,
    opts?: {
      includeRugs?: boolean;
      targetCategory?: SurfaceTargetCategory;
      autoSelectBest?: boolean;
      silent?: boolean;
    }
  ) => {
    if (!targetUrl) return;
    setAiDetecting(true);
    try {
      let img = imageCacheRef.current.get(targetUrl);
      if (!img || !img.complete || img.naturalWidth === 0) {
        img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const loader = new Image();
          if (/^https?:\/\//i.test(targetUrl) && !targetUrl.startsWith(window.location.origin)) {
            loader.crossOrigin = 'anonymous';
          }
          loader.onload = () => {
            imageCacheRef.current.set(targetUrl, loader);
            resolve(loader);
          };
          loader.onerror = () => reject(new Error('Failed to decode photo for AI detection.'));
          loader.src = targetUrl;
        });
      }

      const includeRugs = opts?.includeRugs ?? aiIncludeRugs;
      const { result } = await runFloorSegmentationPipeline(img, targetUrl, {
        includeRugs,
        targetCategory: opts?.autoSelectBest ? undefined : opts?.targetCategory,
      });

      applyTargetCategoryFromResult(result, Boolean(opts?.autoSelectBest));
      setCustomTool('tap');
      setShowCustomPins(false);

      if (!opts?.silent) {
        if (result.floorCoveragePercent >= 1.5) {
          const catLabel =
            result.targetCategory === 'stairs'
              ? 'staircase'
              : result.targetCategory === 'wall'
              ? 'wall'
              : result.targetCategory === 'countertop'
              ? 'countertop'
              : 'floor';
          showFeedback(
            `AI fitted granite onto your ${catLabel} (${result.floorCoveragePercent}%). Tap any surface or brush to refine.`
          );
        } else {
          showFeedback('Tap directly on any floor, wall, stairs, or counter in your photo.');
        }
      }
      setRenderTick((t) => t + 1);
    } catch {
      if (!opts?.silent) {
        showFeedback('Tap any surface on your photo or use Brush to apply granite.');
      }
      setCustomTool('tap');
      setShowCustomPins(false);
    } finally {
      setAiDetecting(false);
    }
  };

  const renderSceneToCanvas = (
    targetCanvas: HTMLCanvasElement,
    options?: { hideCustomGuides?: boolean }
  ) => {
    if (!selectedProduct) return;
    const targetCtx = targetCanvas.getContext('2d');
    if (!targetCtx) return;

    const W = targetCanvas.width;
    const H = targetCanvas.height;

    // Composite at 1:1 identity coordinates first so ImageData sampling & foreground restoration align 100%
    let comp = compositeCanvasRef.current;
    if (!comp) {
      comp = document.createElement('canvas');
      compositeCanvasRef.current = comp;
    }
    if (comp.width !== W || comp.height !== H) {
      comp.width = W;
      comp.height = H;
    }
    const ctx = comp.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const roomUrl =
      environment === 'Custom Space' && customPhotoUrl ? customPhotoUrl : currentScene.imageUrl;
    const roomImg = imageCacheRef.current.get(roomUrl);

    const getStoneImg = (prod: GraniteProduct): HTMLImageElement | undefined => {
      const src = prod.imageUrl || getStoneTextureDataUrl(prod, 512);
      return imageCacheRef.current.get(src);
    };

    const getRoomBuffer = (): HTMLCanvasElement | null => {
      if (!roomImg || !roomImg.complete || roomImg.naturalWidth === 0) return null;
      const key = `${roomUrl}_${W}x${H}`;
      const cached = roomBufferCacheRef.current.get(key);
      if (cached) return cached;
      const buf = document.createElement('canvas');
      buf.width = W;
      buf.height = H;
      const bCtx = buf.getContext('2d');
      if (!bCtx) return null;
      bCtx.drawImage(roomImg, 0, 0, W, H);
      roomBufferCacheRef.current.set(key, buf);
      return buf;
    };

    const getSoftRoomBuffer = (): HTMLCanvasElement | null => {
      if (!roomImg || !roomImg.complete || roomImg.naturalWidth === 0) return null;
      const key = `${roomUrl}_${W}x${H}_soft`;
      const cached = softRoomCacheRef.current.get(key);
      if (cached) return cached;
      const buf = document.createElement('canvas');
      buf.width = W;
      buf.height = H;
      const bCtx = buf.getContext('2d');
      if (!bCtx) return null;
      bCtx.filter = 'blur(2.5px)';
      bCtx.drawImage(roomImg, 0, 0, W, H);
      bCtx.filter = 'none';
      softRoomCacheRef.current.set(key, buf);
      return buf;
    };

    // Build natural tiled granite buffer with varied sub-crops & subtle 180-deg rotation (no kaleidoscope mirror diamonds)
    const buildTiledStoneCanvas = (
      prod: GraniteProduct,
      repeatsU: number,
      repeatsV: number
    ): HTMLCanvasElement => {
      const bufSize = 1024;
      const buf = document.createElement('canvas');
      buf.width = bufSize;
      buf.height = bufSize;
      const bCtx = buf.getContext('2d');
      if (!bCtx) return buf;
      bCtx.imageSmoothingEnabled = true;
      bCtx.imageSmoothingQuality = 'high';

      const stoneImg = getStoneImg(prod);
      const formatFactor = slabFormat === 'jumbo' ? 0.52 : slabFormat === 'large' ? 0.95 : 1.55;
      const cols = Math.max(1, Math.round(repeatsU * slabScale * formatFactor));
      const rows = Math.max(1, Math.round(repeatsV * slabScale * formatFactor));
      const cellW = bufSize / cols;
      const cellH = bufSize / rows;
      const isSingleJumbo = slabFormat === 'jumbo' && cols === 1 && rows === 1;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cellW;
          const y = r * cellH;
          if (stoneImg && stoneImg.complete && stoneImg.naturalWidth > 0) {
            const sw = stoneImg.naturalWidth;
            const sh = stoneImg.naturalHeight;
            // Deterministic varied crop window inside the inner 86% of the slab so tiles look naturally cut
            const seed = (r * 7 + c * 13) % 6;
            const cropScale = isSingleJumbo ? 0.86 : 0.72;
            const maxJitterX = 0.86 - cropScale;
            const maxJitterY = 0.86 - cropScale;
            const jx = isSingleJumbo ? 0 : ((seed % 3) / 2) * maxJitterX;
            const jy = isSingleJumbo ? 0 : (Math.floor(seed / 3) / 1) * maxJitterY;
            const cropX = sw * (0.07 + jx);
            const cropY = sh * (0.07 + jy);
            const cropW = sw * cropScale;
            const cropH = sh * cropScale;

            bCtx.save();
            bCtx.translate(x + cellW / 2, y + cellH / 2);
            if (!isSingleJumbo && (r + c * 2) % 3 === 1) {
              bCtx.rotate(Math.PI);
            }
            bCtx.filter = 'contrast(1.16) saturate(1.18) brightness(0.95)';
            bCtx.drawImage(
              stoneImg,
              cropX,
              cropY,
              cropW,
              cropH,
              -cellW / 2 - 0.5,
              -cellH / 2 - 0.5,
              cellW + 1,
              cellH + 1
            );
            bCtx.filter = 'none';
            bCtx.restore();

            // Subtle natural batch shade variation between adjacent cut tiles
            if (!isSingleJumbo) {
              const shadeDelta = ((r * 3 + c * 5) % 4) - 1.5;
              if (shadeDelta > 0) {
                bCtx.fillStyle = `rgba(255,255,255,${(shadeDelta * 0.015).toFixed(3)})`;
                bCtx.fillRect(x, y, cellW, cellH);
              } else {
                bCtx.fillStyle = `rgba(0,0,0,${(Math.abs(shadeDelta) * 0.018).toFixed(3)})`;
                bCtx.fillRect(x, y, cellW, cellH);
              }
            }
          } else {
            bCtx.fillStyle = prod.procedural.baseColor;
            bCtx.fillRect(x, y, cellW, cellH);
          }

          if (groutVisible && !isSingleJumbo) {
            bCtx.strokeStyle =
              prod.colorFamily === 'Black'
                ? 'rgba(195,200,206,0.38)'
                : 'rgba(20,18,16,0.42)';
            bCtx.lineWidth = 1.25;
            bCtx.strokeRect(x, y, cellW, cellH);

            // Micro bevel highlight along top/left tile edges
            bCtx.strokeStyle = 'rgba(255,255,255,0.10)';
            bCtx.lineWidth = 0.7;
            bCtx.beginPath();
            bCtx.moveTo(x + 1, y + cellH - 1);
            bCtx.lineTo(x + 1, y + 1);
            bCtx.lineTo(x + cellW - 1, y + 1);
            bCtx.stroke();
          }
        }
      }
      return buf;
    };

    const paintQuadFace = (
      prod: GraniteProduct,
      polygons: [number, number][][],
      quad: QuadPoints,
      repeats: [number, number],
      clipLeftX: number,
      clipRightX: number,
      shadeTint = 0,
      surfaceColorFilter?: 'warm-wood'
    ) => {
      const stoneBuf = buildTiledStoneCanvas(prod, repeats[0], repeats[1]);

      let sCanvas = stoneLayerCanvasRef.current;
      if (!sCanvas) {
        sCanvas = document.createElement('canvas');
        stoneLayerCanvasRef.current = sCanvas;
      }
      if (sCanvas.width !== W || sCanvas.height !== H) {
        sCanvas.width = W;
        sCanvas.height = H;
      }
      const sCtx = sCanvas.getContext('2d');
      if (!sCtx) return;

      let mCanvas = maskLayerCanvasRef.current;
      if (!mCanvas) {
        mCanvas = document.createElement('canvas');
        maskLayerCanvasRef.current = mCanvas;
      }
      if (mCanvas.width !== W || mCanvas.height !== H) {
        mCanvas.width = W;
        mCanvas.height = H;
      }
      const mCtx = mCanvas.getContext('2d');
      if (!mCtx) return;

      const activeAiMask =
        environment === 'Custom Space' &&
        aiSegResult &&
        customTool !== 'pins' &&
        aiSegResult.photoKey === roomUrl
          ? aiSegResult
          : null;

      // 1. Render homography-warped stone onto offscreen stone canvas
      sCtx.clearRect(0, 0, W, H);
      sCtx.imageSmoothingEnabled = true;
      sCtx.imageSmoothingQuality = 'high';

      const bufSize = stoneBuf.width;
      const evalHomography = createHomographyEvaluator(quad, W, H);

      if (activeAiMask) {
        // Extended horizon-safe tile grid so AI-segmented floors/walls/stairs extend smoothly without clipped 4-corner borders
        const sub = 8;
        const minIu = -6;
        const maxIu = sub + 5;
        const minIv = -4;
        const maxIv = sub + 3;
        for (let iv = minIv; iv <= maxIv; iv++) {
          const v0 = iv / sub;
          const v1 = (iv + 1) / sub;
          const localV0 = (((iv % sub) + sub) % sub) / sub;
          const localV1 = localV0 + 1 / sub;
          const sy0 = localV0 * bufSize;
          const sy1 = Math.min(bufSize, localV1 * bufSize);
          for (let iu = minIu; iu <= maxIu; iu++) {
            const u0 = iu / sub;
            const u1 = (iu + 1) / sub;
            const p00 = evalHomography(u0, v0);
            const p10 = evalHomography(u1, v0);
            const p11 = evalHomography(u1, v1);
            const p01 = evalHomography(u0, v1);
            if (p00[2] <= 0.08 || p10[2] <= 0.08 || p11[2] <= 0.08 || p01[2] <= 0.08) continue;

            const maxPtX = Math.max(p00[0], p10[0], p11[0], p01[0]);
            const minPtX = Math.min(p00[0], p10[0], p11[0], p01[0]);
            const maxPtY = Math.max(p00[1], p10[1], p11[1], p01[1]);
            const minPtY = Math.min(p00[1], p10[1], p11[1], p01[1]);
            if (maxPtX < -24 || minPtX > W + 24 || maxPtY < -24 || minPtY > H + 24) continue;

            const localU0 = (((iu % sub) + sub) % sub) / sub;
            const localU1 = localU0 + 1 / sub;
            const sx0 = localU0 * bufSize;
            const sx1 = Math.min(bufSize, localU1 * bufSize);

            drawTexturedTriangle(
              sCtx,
              stoneBuf,
              sx0,
              sy0,
              sx1,
              sy0,
              sx1,
              sy1,
              p00[0],
              p00[1],
              p10[0],
              p10[1],
              p11[0],
              p11[1]
            );
            drawTexturedTriangle(
              sCtx,
              stoneBuf,
              sx0,
              sy0,
              sx1,
              sy1,
              sx0,
              sy1,
              p00[0],
              p00[1],
              p11[0],
              p11[1],
              p01[0],
              p01[1]
            );
          }
        }
      } else {
        const gridU = 20;
        const gridV = 20;
        for (let iv = 0; iv < gridV; iv++) {
          const v0 = iv / gridV;
          const v1 = (iv + 1) / gridV;
          for (let iu = 0; iu < gridU; iu++) {
            const u0 = iu / gridU;
            const u1 = (iu + 1) / gridU;

            const p00 = evalHomography(u0, v0);
            const p10 = evalHomography(u1, v0);
            const p11 = evalHomography(u1, v1);
            const p01 = evalHomography(u0, v1);

            const sx0 = u0 * bufSize;
            const sx1 = u1 * bufSize;
            const sy0 = v0 * bufSize;
            const sy1 = v1 * bufSize;

            drawTexturedTriangle(
              sCtx,
              stoneBuf,
              sx0,
              sy0,
              sx1,
              sy0,
              sx1,
              sy1,
              p00[0],
              p00[1],
              p10[0],
              p10[1],
              p11[0],
              p11[1]
            );
            drawTexturedTriangle(
              sCtx,
              stoneBuf,
              sx0,
              sy0,
              sx1,
              sy1,
              sx0,
              sy1,
              p00[0],
              p00[1],
              p11[0],
              p11[1],
              p01[0],
              p01[1]
            );
          }
        }
      }

      if (shadeTint > 0) {
        sCtx.fillStyle = `rgba(14,13,12,${shadeTint})`;
        sCtx.fillRect(0, 0, W, H);
      }

      // 2. Render softly feathered AI pixel mask (or manual polygon mask) onto offscreen mask canvas
      mCtx.clearRect(0, 0, W, H);
      if (activeAiMask) {
        const maskKey = `${activeAiMask.photoKey}_${activeAiMask.targetCategory}_${activeAiMask.includeRugs}_${activeAiMask.maskWidth}x${activeAiMask.maskHeight}`;
        let aiCanvas = aiMaskCanvasRef.current;
        if (!aiCanvas) {
          aiCanvas = document.createElement('canvas');
          aiMaskCanvasRef.current = aiCanvas;
        }
        if (
          aiMaskKeyRef.current !== maskKey ||
          aiCanvas.width !== activeAiMask.maskWidth ||
          aiCanvas.height !== activeAiMask.maskHeight
        ) {
          aiCanvas.width = activeAiMask.maskWidth;
          aiCanvas.height = activeAiMask.maskHeight;
          const aCtx = aiCanvas.getContext('2d');
          if (aCtx) {
            const imgData = aCtx.createImageData(activeAiMask.maskWidth, activeAiMask.maskHeight);
            const px = imgData.data;
            const alphaArr = activeAiMask.maskAlpha;
            for (let i = 0; i < alphaArr.length; i++) {
              const p = i * 4;
              px[p] = 255;
              px[p + 1] = 255;
              px[p + 2] = 255;
              px[p + 3] = alphaArr[i];
            }
            aCtx.putImageData(imgData, 0, 0);
            aiMaskKeyRef.current = maskKey;
          }
        }
        mCtx.save();
        mCtx.imageSmoothingEnabled = true;
        mCtx.imageSmoothingQuality = 'high';
        mCtx.drawImage(aiCanvas, 0, 0, W, H);
        mCtx.restore();
      } else {
        mCtx.save();
        mCtx.filter = 'blur(0.75px)';
        mCtx.fillStyle = '#FFFFFF';
        mCtx.beginPath();
        polygons.forEach((poly) => {
          poly.forEach(([nx, ny], idx) => {
            if (idx === 0) mCtx.moveTo(nx * W, ny * H);
            else mCtx.lineTo(nx * W, ny * H);
          });
          mCtx.closePath();
        });
        mCtx.fill();
        mCtx.filter = 'none';
        mCtx.restore();
      }

      // 3. Compute exact bounding box clamped to active split clip region
      let minX = W;
      let maxX = 0;
      let minY = H;
      let maxY = 0;
      if (activeAiMask) {
        minX = 0;
        maxX = W;
        minY = 0;
        maxY = H;
      } else {
        polygons.forEach((poly) => {
          poly.forEach(([nx, ny]) => {
            const px = nx * W;
            const py = ny * H;
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
          });
        });
      }

      const clampedMinX = Math.max(0, Math.floor(clipLeftX), Math.floor(minX) - 2);
      const clampedMaxX = Math.min(W, Math.ceil(clipRightX), Math.ceil(maxX) + 2);
      const clampedMinY = Math.max(0, Math.floor(minY) - 2);
      const clampedMaxY = Math.min(H, Math.ceil(maxY) + 2);
      const bw = clampedMaxX - clampedMinX;
      const bh = clampedMaxY - clampedMinY;
      if (bw <= 0 || bh <= 0) return;

      const roomBuf = getRoomBuffer();
      const softRoomBuf = getSoftRoomBuffer();

      // Fallback if room photo isn't decoded yet
      if (!roomBuf || !softRoomBuf) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(clipLeftX, 0, clipRightX - clipLeftX, H);
        ctx.clip();
        ctx.beginPath();
        polygons.forEach((poly) => {
          poly.forEach(([nx, ny], idx) => {
            if (idx === 0) ctx.moveTo(nx * W, ny * H);
            else ctx.lineTo(nx * W, ny * H);
          });
          ctx.closePath();
        });
        ctx.clip();
        ctx.drawImage(sCanvas, 0, 0);
        ctx.restore();
        return;
      }

      const rCtx = roomBuf.getContext('2d');
      const srCtx = softRoomBuf.getContext('2d');
      if (!rCtx || !srCtx) return;

      const origData = rCtx.getImageData(clampedMinX, clampedMinY, bw, bh);
      const softData = srCtx.getImageData(clampedMinX, clampedMinY, bw, bh);
      const stoneData = sCtx.getImageData(clampedMinX, clampedMinY, bw, bh);
      const maskData = mCtx.getImageData(clampedMinX, clampedMinY, bw, bh);
      const outData = ctx.getImageData(clampedMinX, clampedMinY, bw, bh);

      const oPx = origData.data;
      const srPx = softData.data;
      const stPx = stoneData.data;
      const mPx = maskData.data;
      const outPx = outData.data;

      // Sample surface luminance & median reference color (for Custom Photo smart object preservation)
      let lumSum = 0;
      let lumCount = 0;
      const customSamples: { r: number; g: number; b: number; lum: number }[] = [];
      const sampleStep = Math.max(3, Math.floor(Math.min(bw, bh) / 28));

      for (let py = 0; py < bh; py += 2) {
        for (let px = 0; px < bw; px += 2) {
          const idx = (py * bw + px) * 4;
          if (mPx[idx + 3] < 160) continue;
          const r = oPx[idx];
          const g = oPx[idx + 1];
          const b = oPx[idx + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;

          if (surfaceColorFilter === 'warm-wood') {
            const warmThresh = lum < 95 ? 5 : 11;
            if (r - b <= warmThresh || lum >= 230) continue;
          }

          lumSum += lum;
          lumCount++;

          if (
            environment === 'Custom Space' &&
            autoBlendCustom &&
            py % sampleStep === 0 &&
            px % sampleStep === 0 &&
            mPx[idx + 3] > 220
          ) {
            customSamples.push({ r, g, b, lum });
          }
        }
      }

      const meanLum = lumCount > 20 ? lumSum / lumCount : 145;
      let refR = 160;
      let refG = 155;
      let refB = 148;
      let refLum = meanLum;

      if (customSamples.length >= 5) {
        customSamples.sort((a, b) => a.lum - b.lum);
        const mid = customSamples[Math.floor(customSamples.length / 2)];
        refR = mid.r;
        refG = mid.g;
        refB = mid.b;
        refLum = mid.lum;
      }

      const isBlackStone = prod.colorFamily === 'Black';
      const minRatio = isBlackStone ? 0.62 : 0.46;
      const maxRatio = isBlackStone ? 1.24 : 1.32;
      const lumGamma = isBlackStone ? 0.78 : 0.88;
      const reflStrength =
        prod.finish === 'Polished' ? 0.42 : prod.finish === 'Honed' ? 0.14 : 0.06;

      // 4. Pixel-level photometric lighting, shadow transfer & specular reflection blend
      for (let i = 0; i < outPx.length; i += 4) {
        const maskAlpha = mPx[i + 3] / 255;
        if (maskAlpha < 0.01) continue;
        const stAlpha = stPx[i + 3] / 255;
        if (stAlpha < 0.01) continue;

        const origR = oPx[i];
        const origG = oPx[i + 1];
        const origB = oPx[i + 2];
        const origLum = 0.299 * origR + 0.587 * origG + 0.114 * origB;

        let blendWeight = maskAlpha * stAlpha;

        if (surfaceColorFilter === 'warm-wood') {
          const warmth = origR - origB;
          const maxC = Math.max(origR, origG, origB);
          const minC = Math.min(origR, origG, origB);
          const sat = maxC - minC;
          const warmThresh = origLum < 95 ? 5 : 11;
          const woodW =
            clampVal((warmth - warmThresh) / 11, 0, 1) *
            clampVal((232 - origLum) / 18, 0, 1) *
            clampVal((sat - 8) / 12, 0, 1);
          blendWeight *= woodW;
        } else if (
          environment === 'Custom Space' &&
          !activeAiMask &&
          autoBlendCustom &&
          customSamples.length >= 5
        ) {
          const lumDrop = Math.max(0, refLum - 58 - origLum);
          const protectDark = clampVal(lumDrop / 28, 0, 0.92);
          const colorDist =
            Math.abs(origR - refR) + Math.abs(origG - refG) + Math.abs(origB - refB);
          const protectChroma =
            colorDist > 92 && Math.abs(origLum - refLum) > 28
              ? clampVal((colorDist - 92) / 56, 0, 0.86)
              : 0;
          blendWeight *= 1 - Math.max(protectDark, protectChroma);
        }

        if (blendWeight < 0.01) continue;

        const softLum = 0.299 * srPx[i] + 0.587 * srPx[i + 1] + 0.114 * srPx[i + 2];
        const envLum = softLum * 0.65 + origLum * 0.35;
        const ratio = clampVal(envLum / Math.max(meanLum, 50), minRatio, maxRatio);
        const lightFactor = Math.pow(ratio, lumGamma);

        let litR = stPx[i] * lightFactor;
        let litG = stPx[i + 1] * lightFactor;
        let litB = stPx[i + 2] * lightFactor;

        // Transfer real outdoor/window specular highlights scaled by finish gloss
        if (origLum > 186) {
          const reflAmt = clampVal((origLum - 186) / 69, 0, 1) * reflStrength;
          litR += (255 - litR) * (origR / 255) * reflAmt;
          litG += (255 - litG) * (origG / 255) * reflAmt;
          litB += (255 - litB) * (origB / 255) * reflAmt;
        }

        const clampedR = litR > 255 ? 255 : litR < 0 ? 0 : litR;
        const clampedG = litG > 255 ? 255 : litG < 0 ? 0 : litG;
        const clampedB = litB > 255 ? 255 : litB < 0 ? 0 : litB;

        const inv = 1 - blendWeight;
        outPx[i] = Math.round(outPx[i] * inv + clampedR * blendWeight);
        outPx[i + 1] = Math.round(outPx[i + 1] * inv + clampedG * blendWeight);
        outPx[i + 2] = Math.round(outPx[i + 2] * inv + clampedB * blendWeight);
      }

      ctx.putImageData(outData, clampedMinX, clampedMinY);
    };

    const restoreForegroundRule = (
      rule: ForegroundObjectRule,
      roomBuf: HTMLCanvasElement,
      clipLeftX: number,
      clipRightX: number
    ) => {
      const xs = rule.polygon.map((p) => p[0] * W);
      const ys = rule.polygon.map((p) => p[1] * H);
      const minX = Math.max(0, Math.floor(clipLeftX), Math.floor(Math.min(...xs)));
      const maxX = Math.min(W, Math.ceil(clipRightX), Math.ceil(Math.max(...xs)));
      const minY = Math.max(0, Math.floor(Math.min(...ys)));
      const maxY = Math.min(H, Math.ceil(Math.max(...ys)));
      const bw = maxX - minX;
      const bh = maxY - minY;
      if (bw <= 0 || bh <= 0) return;

      if (rule.mode === 'solid') {
        ctx.save();
        ctx.beginPath();
        rule.polygon.forEach(([nx, ny], idx) => {
          if (idx === 0) ctx.moveTo(nx * W, ny * H);
          else ctx.lineTo(nx * W, ny * H);
        });
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(roomBuf, 0, 0, W, H);
        ctx.restore();
        return;
      }

      const rCtx = roomBuf.getContext('2d');
      if (!rCtx) return;
      const origData = rCtx.getImageData(minX, minY, bw, bh);
      const curData = ctx.getImageData(minX, minY, bw, bh);
      const oPx = origData.data;
      const cPx = curData.data;
      const thresh = rule.threshold ?? 205;

      const polyPx = rule.polygon.map(([nx, ny]) => [nx * W - minX, ny * H - minY]);
      const pointInPoly = (px: number, py: number) => {
        let inside = false;
        for (let i = 0, j = polyPx.length - 1; i < polyPx.length; j = i++) {
          const xi = polyPx[i][0];
          const yi = polyPx[i][1];
          const xj = polyPx[j][0];
          const yj = polyPx[j][1];
          const intersect =
            yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-6) + xi;
          if (intersect) inside = !inside;
        }
        return inside;
      };

      for (let py = 0; py < bh; py++) {
        for (let px = 0; px < bw; px++) {
          if (!pointInPoly(px, py)) continue;
          const idx = (py * bw + px) * 4;
          const r = oPx[idx];
          const g = oPx[idx + 1];
          const b = oPx[idx + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const sat = maxC - minC;

          let alpha = 0;
          if (rule.mode === 'bright-object') {
            if (lum > thresh) {
              alpha = Math.min(1, (lum - thresh) / 14);
            }
          } else if (rule.mode === 'dark-or-warm-object') {
            if (lum < 118) {
              alpha = Math.min(1, (118 - lum) / 28);
            } else if (sat > 24 && r > b + 20) {
              alpha = Math.min(1, (sat - 24) / 18);
            }
          }

          if (alpha > 0.02) {
            cPx[idx] = Math.round(cPx[idx] * (1 - alpha) + r * alpha);
            cPx[idx + 1] = Math.round(cPx[idx + 1] * (1 - alpha) + g * alpha);
            cPx[idx + 2] = Math.round(cPx[idx + 2] * (1 - alpha) + b * alpha);
          }
        }
      }
      ctx.putImageData(curData, minX, minY);
    };

    const drawProjectiveSurface = (
      prod: GraniteProduct,
      mask: SurfaceMaskRegion,
      clipLeftX: number,
      clipRightX: number
    ) => {
      paintQuadFace(
        prod,
        mask.polygons,
        mask.perspectiveQuad,
        mask.defaultRepeats,
        clipLeftX,
        clipRightX,
        0,
        mask.surfaceColorFilter
      );

      if (mask.secondaryFace) {
        paintQuadFace(
          prod,
          [mask.secondaryFace.polygon],
          mask.secondaryFace.perspectiveQuad,
          mask.secondaryFace.repeats || [2, 2],
          clipLeftX,
          clipRightX,
          mask.secondaryFace.cornerShadow ? 0.08 : 0.05
        );

        ctx.save();
        ctx.beginPath();
        ctx.rect(clipLeftX, 0, clipRightX - clipLeftX, H);
        ctx.clip();

        if (mask.secondaryFace.bevelEdge) {
          const [[x1, y1], [x2, y2]] = mask.secondaryFace.bevelEdge;
          ctx.strokeStyle = 'rgba(255,255,255,0.42)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(x1 * W, y1 * H);
          ctx.lineTo(x2 * W, y2 * H);
          ctx.stroke();
        }
        if (mask.secondaryFace.cornerShadow) {
          const [[x1, y1], [x2, y2]] = mask.secondaryFace.cornerShadow;
          const cx = x1 * W;
          const cg = ctx.createLinearGradient(cx - 10, 0, cx + 10, 0);
          cg.addColorStop(0, 'rgba(0,0,0,0)');
          cg.addColorStop(0.5, 'rgba(0,0,0,0.30)');
          cg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = cg;
          ctx.fillRect(cx - 10, y1 * H, 20, (y2 - y1) * H);
        }
        ctx.restore();
      }

      const roomBuf = getRoomBuffer();
      if (mask.foregroundRules && roomBuf) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(clipLeftX, 0, clipRightX - clipLeftX, H);
        ctx.clip();
        mask.foregroundRules.forEach((rule) =>
          restoreForegroundRule(rule, roomBuf, clipLeftX, clipRightX)
        );
        ctx.restore();
      }
    };

    if (roomImg && roomImg.complete && roomImg.naturalWidth > 0) {
      ctx.drawImage(roomImg, 0, 0, W, H);
    } else {
      ctx.fillStyle = '#EAE6DE';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#57534E';
      ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Loading ${currentScene.label} photography...`, W / 2, H / 2);
    }

    const canPaintCustomSurface =
      environment !== 'Custom Space' ||
      (!aiDetecting &&
        (customTool === 'pins' || (aiSegResult && aiSegResult.photoKey === roomUrl)));

    const mask = getSurfaceMask(environment, surface, customQuad);
    const splitX = (splitPercent / 100) * W;

    if (canPaintCustomSurface) {
      if (compareMode) {
        drawProjectiveSurface(selectedProduct, mask, 0, splitX);
        drawProjectiveSurface(comparedProduct, mask, splitX, W);
      } else if (beforeAfterMode) {
        drawProjectiveSurface(selectedProduct, mask, 0, splitX);
      } else {
        drawProjectiveSurface(selectedProduct, mask, 0, W);
      }
    }

    if (lighting === 'Warm Evening') {
      ctx.fillStyle = 'rgba(218, 152, 84, 0.08)';
      ctx.fillRect(0, 0, W, H);
    } else if (lighting === 'Gallery Spot') {
      const spot = ctx.createRadialGradient(W * 0.5, H * 0.45, 60, W * 0.5, H * 0.5, W * 0.62);
      spot.addColorStop(0, 'rgba(255,255,255,0.04)');
      spot.addColorStop(1, 'rgba(15,15,14,0.22)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, W, H);
    }

    // Blit finished 1:1 scene to visible canvas with zoom & camera perspective shift
    targetCtx.clearRect(0, 0, W, H);
    targetCtx.imageSmoothingEnabled = true;
    targetCtx.imageSmoothingQuality = 'high';
    targetCtx.save();
    const angleShiftY = viewAngle === 'Elevated' ? -18 : viewAngle === 'Eye Level' ? 12 : 0;
    targetCtx.translate(W / 2, H / 2 + angleShiftY);
    targetCtx.scale(zoom, zoom);
    targetCtx.translate(-W / 2, -H / 2);
    targetCtx.drawImage(comp, 0, 0, W, H);

    // Only draw perspective guide pins when user explicitly enables Perspective Angle adjustment mode
    if (
      environment === 'Custom Space' &&
      (customTool === 'pins' || showCustomPins) &&
      !options?.hideCustomGuides
    ) {
      targetCtx.save();
      targetCtx.strokeStyle = 'rgba(255,255,255,0.82)';
      targetCtx.lineWidth = 1.5 / zoom;
      targetCtx.setLineDash([6 / zoom, 4 / zoom]);
      targetCtx.beginPath();
      customQuad.forEach(([nx, ny], idx) => {
        if (idx === 0) targetCtx.moveTo(nx * W, ny * H);
        else targetCtx.lineTo(nx * W, ny * H);
      });
      targetCtx.closePath();
      targetCtx.stroke();
      targetCtx.setLineDash([]);

      customQuad.forEach(([nx, ny]) => {
        targetCtx.fillStyle = '#8C6239';
        targetCtx.beginPath();
        targetCtx.arc(nx * W, ny * H, 7 / zoom, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.strokeStyle = '#FFFFFF';
        targetCtx.lineWidth = 2 / zoom;
        targetCtx.stroke();
      });
      targetCtx.restore();
    }

    targetCtx.restore();

    if (compareMode || beforeAfterMode) {
      const sx = (splitPercent / 100) * W;
      targetCtx.save();
      targetCtx.strokeStyle = '#FFFFFF';
      targetCtx.lineWidth = 2.5;
      targetCtx.beginPath();
      targetCtx.moveTo(sx, 0);
      targetCtx.lineTo(sx, H);
      targetCtx.stroke();

      targetCtx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      const leftLabel = `${selectedProduct.name} · ${surface}`;
      const rightLabel = compareMode ? comparedProduct.name : `Original ${currentScene.label}`;

      const lw = targetCtx.measureText(leftLabel).width + 22;
      targetCtx.fillStyle = 'rgba(22,22,21,0.82)';
      targetCtx.fillRect(16, 16, lw, 30);
      targetCtx.fillStyle = '#FFFFFF';
      targetCtx.fillText(leftLabel, 27, 36);

      const rw = targetCtx.measureText(rightLabel).width + 22;
      targetCtx.fillStyle = 'rgba(22,22,21,0.82)';
      targetCtx.fillRect(W - rw - 16, 16, rw, 30);
      targetCtx.fillStyle = '#FFFFFF';
      targetCtx.fillText(rightLabel, W - rw - 5, 36);
      targetCtx.restore();
    }
  };

  useEffect(() => {
    if (environment !== 'Custom Space') return;
    if (canvasRef.current) renderSceneToCanvas(canvasRef.current);
    if (fullscreenOpen && fullscreenCanvasRef.current) {
      renderSceneToCanvas(fullscreenCanvasRef.current);
    }
  });

  const toSceneNormalizedCoords = (
    clientX: number,
    clientY: number,
    canvasEl: HTMLCanvasElement | null
  ): [number, number] | null => {
    if (!canvasEl) return null;
    const rect = canvasEl.getBoundingClientRect();
    const rx = (clientX - rect.left) / rect.width;
    const ry = (clientY - rect.top) / rect.height;
    const angleShiftNorm =
      (viewAngle === 'Elevated' ? -18 : viewAngle === 'Eye Level' ? 12 : 0) / canvasEl.height;
    const nx = (rx - 0.5) / zoom + 0.5;
    const ny = (ry - 0.5 - angleShiftNorm) / zoom + 0.5;
    return [nx, ny];
  };

  const paintMaskStroke = (nx: number, ny: number, isAdd: boolean) => {
    const roomUrl =
      environment === 'Custom Space' && customPhotoUrl
        ? customPhotoUrl
        : ROOM_SCENES['Custom Space'].imageUrl;
    const img = imageCacheRef.current.get(roomUrl);
    const baseW = aiSegResult?.photoKey === roomUrl ? aiSegResult.maskWidth : 384;
    const baseH =
      aiSegResult?.photoKey === roomUrl
        ? aiSegResult.maskHeight
        : img && img.naturalWidth > 0
        ? Math.max(96, Math.round((384 * img.naturalHeight) / img.naturalWidth))
        : 216;

    const current: FloorSegmentationResult =
      aiSegResult && aiSegResult.photoKey === roomUrl
        ? aiSegResult
        : {
            photoKey: roomUrl,
            targetCategory: surfaceToTargetCategory(surface),
            imageWidth: img?.naturalWidth || 1200,
            imageHeight: img?.naturalHeight || 675,
            maskWidth: baseW,
            maskHeight: baseH,
            maskAlpha: new Uint8Array(baseW * baseH),
            binaryMask: new Uint8Array(baseW * baseH),
            contourPoints: [],
            perspectiveQuad: customQuad,
            geometryType: 'complex-mask',
            quadFitIoU: 1,
            floorCoveragePercent: 0,
            confidenceScore: 1,
            detectedExclusions: [],
            backendUsed: 'wasm',
            inferenceMs: 0,
            postProcessMs: 0,
            includeRugs: aiIncludeRugs,
            isManuallyAdjusted: false,
          };

    const nextAlpha = new Uint8Array(current.maskAlpha);
    const prevPt = lastBrushPtRef.current || [nx, ny];
    const distNorm = Math.hypot(nx - prevPt[0], ny - prevPt[1]);
    const steps = Math.max(1, Math.ceil(distNorm * 90));
    const rPx = Math.max(4, (brushSize / 720) * current.maskWidth);
    const rSq = rPx * rPx;

    for (let s = 0; s <= steps; s++) {
      const t = steps === 0 ? 1 : s / steps;
      const sx = prevPt[0] + (nx - prevPt[0]) * t;
      const sy = prevPt[1] + (ny - prevPt[1]) * t;
      const cx = sx * current.maskWidth;
      const cy = sy * current.maskHeight;

      const minX = Math.max(0, Math.floor(cx - rPx));
      const maxX = Math.min(current.maskWidth - 1, Math.ceil(cx + rPx));
      const minY = Math.max(0, Math.floor(cy - rPx));
      const maxY = Math.min(current.maskHeight - 1, Math.ceil(cy + rPx));

      for (let y = minY; y <= maxY; y++) {
        const dy = y - cy;
        for (let x = minX; x <= maxX; x++) {
          const dx = x - cx;
          const distSq = dx * dx + dy * dy;
          if (distSq > rSq) continue;
          const falloff = Math.min(1, (1 - Math.sqrt(distSq) / rPx) * 2.2);
          const idx = y * current.maskWidth + x;
          if (isAdd) {
            nextAlpha[idx] = Math.max(nextAlpha[idx], Math.round(255 * falloff));
          } else {
            nextAlpha[idx] = Math.min(nextAlpha[idx], Math.round(255 * (1 - falloff)));
          }
        }
      }
    }

    lastBrushPtRef.current = [nx, ny];
    aiMaskKeyRef.current = '';
    setAiSegResult({
      ...current,
      maskAlpha: nextAlpha,
      geometryType: 'complex-mask',
    });
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (environment !== 'Custom Space' || aiDetecting) return;
    const coords = toSceneNormalizedCoords(e.clientX, e.clientY, e.currentTarget);
    if (!coords) return;
    const [nx, ny] = coords;

    if (customTool === 'pins' || showCustomPins) {
      let closestIdx: number | null = null;
      let minDist = 0.075 / zoom;
      customQuad.forEach(([px, py], i) => {
        const d = Math.hypot(px - nx, py - ny);
        if (d < minDist) {
          minDist = d;
          closestIdx = i;
        }
      });
      if (closestIdx !== null) {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setDraggingPinIdx(closestIdx);
      }
      return;
    }

    if (customTool === 'paint' || customTool === 'erase') {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      isBrushingRef.current = true;
      lastBrushPtRef.current = [nx, ny];
      paintMaskStroke(nx, ny, customTool === 'paint');
      return;
    }

    if (customTool === 'tap') {
      const roomUrl = customPhotoUrl || ROOM_SCENES['Custom Space'].imageUrl;
      const img = imageCacheRef.current.get(roomUrl);
      if (!img || !img.complete || img.naturalWidth === 0) return;
      const tappedResult = runTapSurfaceSelection(img, roomUrl, nx, ny);
      if (tappedResult && tappedResult.floorCoveragePercent >= 0.4) {
        applyTargetCategoryFromResult(tappedResult, true);
        setRenderTick((t) => t + 1);
        const label =
          tappedResult.targetCategory === 'stairs'
            ? 'Staircase'
            : tappedResult.targetCategory === 'wall'
            ? 'Wall'
            : tappedResult.targetCategory === 'countertop'
            ? 'Countertop'
            : 'Floor';
        showFeedback(`Selected ${label} at your tap. Switch slabs or use Brush to refine.`);
      } else {
        showFeedback('Try tapping directly on the main floor, wall, stairs, or use Paint brush.');
      }
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const coords = toSceneNormalizedCoords(e.clientX, e.clientY, e.currentTarget);
    if (!coords) return;

    if (draggingPinIdx !== null) {
      const nx = Math.max(0.01, Math.min(0.99, coords[0]));
      const ny = Math.max(0.04, Math.min(0.99, coords[1]));
      setCustomQuad(
        (prev) => prev.map((pt, i) => (i === draggingPinIdx ? [nx, ny] : pt)) as QuadPoints
      );
      return;
    }

    if (isBrushingRef.current && (customTool === 'paint' || customTool === 'erase')) {
      paintMaskStroke(coords[0], coords[1], customTool === 'paint');
    }
  };

  const handleCanvasPointerUp = () => {
    setDraggingPinIdx(null);
    isBrushingRef.current = false;
    lastBrushPtRef.current = null;
  };

  const handleApplyCustomPreset = (preset: 'floor' | 'wall' | 'countertop') => {
    setCustomPreset(preset);
    setCustomTool('tap');
    setShowCustomPins(false);
    const mappedSurface: PreviewSurface =
      preset === 'wall'
        ? 'Selected Wall Areas'
        : preset === 'countertop'
        ? 'Kitchen Countertop'
        : 'Floor';
    setSurface(mappedSurface);
    setCustomSqFt(RECOMMENDED_SQFT[mappedSurface]);

    const targetUrl = customPhotoUrl || ROOM_SCENES['Custom Space'].imageUrl;
    const cachedMap = getCachedSceneSurfaceMap(targetUrl);
    if (cachedMap) {
      const nextResult = buildSegmentationResultFromSceneMap(cachedMap, preset, aiIncludeRugs);
      applyTargetCategoryFromResult(nextResult, false);
      if (nextResult.floorCoveragePercent < 1.5) {
        showFeedback(`No full ${preset} auto-found; tap directly on any ${preset} in the photo.`);
      }
    } else {
      void runAiSurfaceDetection(targetUrl, {
        includeRugs: aiIncludeRugs,
        targetCategory: preset,
        silent: false,
      });
    }
  };

  const handleSelectEnvironment = (env: PreviewEnvironment) => {
    setEnvironment(env);
    const defaultSurf = ROOM_SCENES[env].defaultSurface;
    setSurface(defaultSurf);
    setCustomSqFt(RECOMMENDED_SQFT[defaultSurf]);
    if (env === 'Custom Space') {
      const targetUrl = customPhotoUrl || ROOM_SCENES['Custom Space'].imageUrl;
      setCustomTool('tap');
      setShowCustomPins(false);
      if (!aiSegResult || aiSegResult.photoKey !== targetUrl) {
        void runAiSurfaceDetection(targetUrl, {
          includeRugs: aiIncludeRugs,
          autoSelectBest: true,
          silent: true,
        });
      }
    }
  };

  const handleSelectSurface = (surf: PreviewSurface) => {
    setSurface(surf);
    setCustomSqFt(RECOMMENDED_SQFT[surf]);
    if (environment === 'Custom Space') {
      const category = surfaceToTargetCategory(surf);
      setCustomPreset(category === 'wall' ? 'wall' : category === 'countertop' ? 'countertop' : 'floor');
      setCustomTool('tap');
      setShowCustomPins(false);
      const targetUrl = customPhotoUrl || ROOM_SCENES['Custom Space'].imageUrl;
      const cachedMap = getCachedSceneSurfaceMap(targetUrl);
      if (cachedMap) {
        const nextResult = buildSegmentationResultFromSceneMap(cachedMap, category, aiIncludeRugs);
        applyTargetCategoryFromResult(nextResult, false);
        if (nextResult.floorCoveragePercent < 1.5) {
          showFeedback(`Tap on the ${surf.toLowerCase()} in your photo to preview granite.`);
        }
      } else {
        void runAiSurfaceDetection(targetUrl, {
          includeRugs: aiIncludeRugs,
          targetCategory: category,
          silent: true,
        });
      }
    }
  };

  const renderCleanExportDataUrl = (w: number, h: number, mime: 'image/png' | 'image/jpeg', quality?: number) => {
    const exp = document.createElement('canvas');
    exp.width = w;
    exp.height = h;
    renderSceneToCanvas(exp, { hideCustomGuides: true });
    return exp.toDataURL(mime, quality);
  };

  const captureActivePreviewUrl = (mime: 'image/png' | 'image/jpeg', quality?: number) => {
    if (environment === 'Custom Space') {
      return renderCleanExportDataUrl(
        mime === 'image/png' ? 1440 : 960,
        mime === 'image/png' ? 810 : 540,
        mime,
        quality
      );
    }
    const active3d = fullscreenOpen ? fullscreenThreeRef.current : threeRef.current;
    return active3d?.captureDataUrl(mime, quality) || null;
  };

  const handleCapturePng = () => {
    const url = captureActivePreviewUrl('image/png');
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `granite-zone-${environment.toLowerCase().replace(/\s+/g, '-')}-${selectedProduct?.sku || 'granite'}.png`;
    a.click();
    showFeedback('High-definition room snapshot downloaded as PNG.');
  };

  const handleSaveDesign = () => {
    if (!selectedProduct) return;
    const thumbnail = captureActivePreviewUrl('image/jpeg', 0.78) || undefined;
    savePreviewDesign({
      title: `${environment} · ${surface}`,
      environment,
      surface,
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      comparedProductId: compareMode ? comparedProduct?.id : undefined,
      lighting,
      groutVisible,
      slabScale,
      thumbnailDataUrl: thumbnail,
    });
    showFeedback('Saved to your Favourite Preview Designs.');
  };

  const handleShare = async () => {
    const text = `Granite Zone Room Preview: ${selectedProduct?.name} (${selectedProduct?.finish}) on ${surface} in ${environment}.`;
    try {
      await navigator.clipboard.writeText(text);
      showFeedback('Preview specification copied to clipboard.');
    } catch {
      showFeedback('Preview ready to share.');
    }
  };

  const handleUploadCustomRoom = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const uploadedUrl = reader.result;
        setCustomPhotoUrl(uploadedUrl);
        setEnvironment('Custom Space');
        setCustomPreset('floor');
        setCustomQuad(CUSTOM_SURFACE_PRESETS.floor);
        setSurface('Floor');
        setAiSegResult(null);
        setCustomTool('tap');
        setShowCustomPins(false);
        setAutoBlendCustom(true);
        showFeedback('AI scanning your room photo...');
        void runAiSurfaceDetection(uploadedUrl, {
          includeRugs: aiIncludeRugs,
          autoSelectBest: true,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddSelectedToCart = () => {
    if (!selectedProduct) return;
    const qty = Math.min(customSqFt, selectedProduct.availableSqFt);
    if (qty <= 0) {
      showFeedback('This granite slab is currently out of stock.');
      return;
    }
    const res = addToCart(selectedProduct.id, qty);
    showFeedback(res.message);
    if (res.ok && onAddToCartSuccess) onAddToCartSuccess(res.message);
  };

  if (!selectedProduct) return null;

  if (compact) {
    return (
      <div className="space-y-3">
        {feedbackMsg && (
          <div className="flex items-center gap-2 px-3 py-2 bg-[var(--sc-hero)] text-white text-xs font-medium rounded-xl">
            <Check className="w-4 h-4 text-[var(--sc-accent-light)] shrink-0" />
            <span className="truncate">{feedbackMsg}</span>
          </div>
        )}

        {/* Mobile Touch 3D / Photo Viewport */}
        <div className="relative bg-[var(--sc-hero)] rounded-2xl overflow-hidden border border-[var(--sc-border)] shadow-xs aspect-[16/9]">
          {environment === 'Custom Space' ? (
            <canvas
              ref={canvasRef}
              width={1200}
              height={675}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerLeave={handleCanvasPointerUp}
              className={`w-full h-full block ${
                customTool === 'paint' || customTool === 'erase' || customTool === 'pins'
                  ? 'cursor-crosshair touch-none'
                  : 'cursor-pointer'
              }`}
            />
          ) : (
            !fullscreenOpen && (
              <ThreeRoomVisualizer
                ref={threeRef}
                environment={environment}
                surface={surface}
                product={selectedProduct}
                compareMode={compareMode}
                comparedProduct={comparedProduct}
                beforeAfterMode={beforeAfterMode}
                splitPercent={splitPercent}
                slabFormat={slabFormat}
                slabScale={slabScale}
                groutVisible={groutVisible}
                lighting={lighting}
                viewAngle={viewAngle}
                zoom={zoom}
                compact
              />
            )
          )}

          {environment === 'Custom Space' && aiDetecting && (
            <div className="pointer-events-none absolute inset-0 bg-black/45 flex items-center justify-center">
              <div className="px-3.5 py-2 rounded-xl bg-black/85 text-white text-xs font-medium flex items-center gap-2 border border-white/15">
                <Sparkles className="w-4 h-4 text-[var(--sc-accent-light)] animate-pulse" />
                <span>AI scanning surfaces...</span>
              </div>
            </div>
          )}

          {environment !== 'Custom Space' && (compareMode || beforeAfterMode) && (
            <>
              <div
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow-xs"
                style={{ left: `${splitPercent}%` }}
              />
              <div className="pointer-events-none absolute top-2.5 left-2.5 right-28 flex items-center justify-between gap-2 text-[10px] font-semibold text-white">
                <span className="px-2 py-0.5 rounded bg-black/75 truncate max-w-[48%]">
                  {selectedProduct.name}
                </span>
                <span className="px-2 py-0.5 rounded bg-black/75 truncate max-w-[48%]">
                  {compareMode ? comparedProduct.name : 'Original'}
                </span>
              </div>
            </>
          )}

          {/* Floating Canvas Controls (Top-Right, zero backdrop-blur over WebGL) */}
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
            {environment === 'Custom Space' ? (
              <button
                onClick={() => {
                  const next = customTool === 'pins' ? 'tap' : 'pins';
                  setCustomTool(next);
                  setShowCustomPins(next === 'pins');
                }}
                aria-label="Adjust perspective angle"
                className="h-9 px-2.5 rounded-xl bg-black/75 text-white text-[10px] font-semibold flex items-center gap-1"
              >
                {customTool === 'pins' ? <EyeOff className="w-3.5 h-3.5" /> : <Move className="w-3.5 h-3.5" />}
                <span>{customTool === 'pins' ? 'Done' : 'Angle'}</span>
              </button>
            ) : (
              <button
                onClick={() => threeRef.current?.resetCamera()}
                aria-label="Reset 3D view"
                className="w-9 h-9 rounded-xl bg-black/75 text-white flex items-center justify-center"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setFullscreenOpen(true)}
              aria-label="Fullscreen HD Preview"
              className="w-9 h-9 rounded-xl bg-black/75 text-white flex items-center justify-center"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleSaveDesign}
              aria-label="Save Design"
              className="w-9 h-9 rounded-xl bg-black/75 text-white flex items-center justify-center"
            >
              <Bookmark className="w-4 h-4" />
            </button>
            <button
              onClick={handleCapturePng}
              aria-label="Download PNG"
              className="w-9 h-9 rounded-xl bg-black/75 text-white flex items-center justify-center"
            >
              <Camera className="w-4 h-4" />
            </button>
          </div>

          {environment === 'Custom Space' ? (
            !aiDetecting && (
              <div className="absolute top-2.5 left-2.5 bg-black/75 text-white text-[10px] px-2.5 py-1 rounded-lg flex items-center gap-1 pointer-events-none">
                {customTool === 'tap' && <MousePointerClick className="w-3 h-3 text-[var(--sc-accent-light)]" />}
                {customTool === 'paint' && <Brush className="w-3 h-3 text-[var(--sc-accent-light)]" />}
                {customTool === 'erase' && <Eraser className="w-3 h-3 text-[var(--sc-accent-light)]" />}
                {customTool === 'pins' && <Move className="w-3 h-3 text-[var(--sc-accent-light)]" />}
                <span>
                  {customTool === 'tap'
                    ? 'Tap surface to fill'
                    : customTool === 'paint'
                    ? 'Brush to add granite'
                    : customTool === 'erase'
                    ? 'Brush to erase'
                    : 'Drag 4 pins'}
                </span>
              </div>
            )
          ) : (
            !(compareMode || beforeAfterMode) && (
              <div className="absolute top-2.5 left-2.5 bg-black/75 text-white text-[10px] px-2.5 py-1 rounded-lg flex items-center gap-1 pointer-events-none">
                <RotateCw className="w-3 h-3 text-[var(--sc-accent-light)]" />
                <span>3D · Drag to rotate</span>
              </div>
            )
          )}

          {(compareMode || beforeAfterMode) && (
            <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center gap-2.5 bg-black/80 px-3 py-1.5 rounded-xl text-white">
              <span className="text-[10px] font-medium whitespace-nowrap shrink-0">
                {compareMode ? 'Split' : 'After / Before'}
              </span>
              <input
                type="range"
                min={8}
                max={92}
                value={splitPercent}
                onChange={(e) => setSplitPercent(Number(e.target.value))}
                aria-label="Comparison split slider"
                className="w-full accent-[var(--sc-accent-light)]"
              />
              <span className="text-[10px] font-mono tabular-nums shrink-0">{splitPercent}%</span>
            </div>
          )}
        </div>

        {/* Mobile Quick Tool Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            onClick={() => {
              setBeforeAfterMode(!beforeAfterMode);
              if (!beforeAfterMode) setCompareMode(false);
            }}
            className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 text-[11px] font-semibold rounded-xl whitespace-nowrap shrink-0 ${
              beforeAfterMode && !compareMode
                ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)]'
                : 'bg-[var(--sc-surface)] border border-[var(--sc-border)] text-[var(--sc-ink)]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Before / After</span>
          </button>

          <button
            onClick={() => {
              setCompareMode(!compareMode);
              if (!compareMode) setBeforeAfterMode(false);
            }}
            className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 text-[11px] font-semibold rounded-xl whitespace-nowrap shrink-0 ${
              compareMode
                ? 'bg-[var(--sc-accent)] text-white'
                : 'bg-[var(--sc-surface)] border border-[var(--sc-border)] text-[var(--sc-ink)]'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>Compare 2</span>
          </button>

          <button
            onClick={() => setGroutVisible(!groutVisible)}
            className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 text-[11px] font-semibold rounded-xl whitespace-nowrap shrink-0 ${
              groutVisible
                ? 'bg-stone-800 text-white'
                : 'bg-[var(--sc-surface)] border border-[var(--sc-border)] text-[var(--sc-ink)]'
            }`}
          >
            <Grid2x2 className="w-3.5 h-3.5" />
            <span>Joints</span>
          </button>

          <label className="min-h-[36px] cursor-pointer inline-flex items-center gap-1.5 px-3 text-[11px] font-semibold bg-[var(--sc-surface)] border border-[var(--sc-border)] text-[var(--sc-ink)] rounded-xl whitespace-nowrap shrink-0">
            <Upload className="w-3.5 h-3.5" />
            <span>My Room</span>
            <input type="file" accept="image/*" onChange={handleUploadCustomRoom} className="hidden" />
          </label>

          <button
            onClick={() => setZoom((z) => (z >= 1.6 ? 1 : Number((z + 0.3).toFixed(1))))}
            className="min-h-[36px] inline-flex items-center gap-1 px-3 text-[11px] font-mono font-semibold bg-[var(--sc-surface)] border border-[var(--sc-border)] text-[var(--sc-ink)] rounded-xl whitespace-nowrap shrink-0"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            <span>{zoom.toFixed(1)}x</span>
          </button>
        </div>

        {/* Horizontal Room Photo Strip */}
        <div>
          <div className="flex items-center justify-between mb-1.5 px-0.5">
            <span className="text-[11px] font-semibold text-[var(--sc-ink)]">1. Choose Room</span>
            <span className="text-[11px] text-[var(--sc-ink-muted)]">{currentScene.label}</span>
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {ENVIRONMENTS.map((env) => {
              const cfg = ROOM_SCENES[env];
              const isSelected = environment === env;
              const thumbUrl =
                env === 'Custom Space' && customPhotoUrl ? customPhotoUrl : cfg.imageUrl;
              return (
                <button
                  key={env}
                  onClick={() => handleSelectEnvironment(env)}
                  className={`relative shrink-0 w-24 h-16 rounded-xl overflow-hidden border transition-all ${
                    isSelected
                      ? 'border-[var(--sc-accent)] ring-2 ring-[var(--sc-accent)]/40'
                      : 'border-[var(--sc-border)]'
                  }`}
                >
                  <img
                    src={thumbUrl}
                    alt={cfg.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-end p-1.5">
                    <span className="text-[10px] font-semibold text-white truncate">
                      {cfg.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Surface + Format + Lighting Controls */}
        <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--sc-ink)]">2. Surface &amp; Laying</span>
            <select
              value={surface}
              onChange={(e) => handleSelectSurface(e.target.value as PreviewSurface)}
              className="text-[11px] font-medium text-[var(--sc-accent)] bg-transparent focus:outline-none"
            >
              {SURFACES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {currentScene.supportedSurfaces.map((s) => (
              <button
                key={s}
                onClick={() => handleSelectSurface(s)}
                className={`min-h-[34px] px-3 text-[11px] font-medium rounded-lg whitespace-nowrap shrink-0 ${
                  surface === s
                    ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)]'
                    : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          {environment === 'Custom Space' && (
            <div className="pt-1.5 border-t border-[var(--sc-border)] space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  onClick={() => {
                    setCustomTool('tap');
                    setShowCustomPins(false);
                  }}
                  className={`min-h-[32px] inline-flex items-center justify-center gap-1 text-[10px] font-semibold rounded-lg border ${
                    customTool === 'tap'
                      ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                      : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] border-[var(--sc-border)]'
                  }`}
                >
                  <MousePointerClick className="w-3 h-3" />
                  <span>Tap Area</span>
                </button>
                <button
                  onClick={() => {
                    setCustomTool('paint');
                    setShowCustomPins(false);
                  }}
                  className={`min-h-[32px] inline-flex items-center justify-center gap-1 text-[10px] font-semibold rounded-lg border ${
                    customTool === 'paint'
                      ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                      : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] border-[var(--sc-border)]'
                  }`}
                >
                  <Brush className="w-3 h-3" />
                  <span>Paint</span>
                </button>
                <button
                  onClick={() => {
                    setCustomTool('erase');
                    setShowCustomPins(false);
                  }}
                  className={`min-h-[32px] inline-flex items-center justify-center gap-1 text-[10px] font-semibold rounded-lg border ${
                    customTool === 'erase'
                      ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                      : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] border-[var(--sc-border)]'
                  }`}
                >
                  <Eraser className="w-3 h-3" />
                  <span>Erase</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-1.5">
                <button
                  onClick={() =>
                    void runAiSurfaceDetection(
                      customPhotoUrl || ROOM_SCENES['Custom Space'].imageUrl,
                      { includeRugs: aiIncludeRugs, autoSelectBest: true }
                    )
                  }
                  disabled={aiDetecting}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold rounded-lg bg-[var(--sc-accent)] text-white disabled:opacity-60"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{aiDetecting ? 'Scanning...' : 'AI Auto-Detect'}</span>
                </button>
                <button
                  onClick={() => {
                    const next = !aiIncludeRugs;
                    setAiIncludeRugs(next);
                    void runAiSurfaceDetection(
                      customPhotoUrl || ROOM_SCENES['Custom Space'].imageUrl,
                      { includeRugs: next, targetCategory: surfaceToTargetCategory(surface) }
                    );
                  }}
                  className={`px-2 py-1 text-[10px] font-semibold rounded-lg border ${
                    !aiIncludeRugs
                      ? 'bg-[var(--sc-accent-soft)] text-[var(--sc-accent)] border-[var(--sc-accent)]/40'
                      : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink-muted)] border-[var(--sc-border)]'
                  }`}
                >
                  {aiIncludeRugs ? 'Cover Rugs' : 'Keep Rugs'}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-1.5 pt-1">
            {(
              [
                ['jumbo', 'Jumbo Slab'],
                ['large', '4×4 ft Tile'],
                ['classic', '2×2 ft Tile'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setSlabFormat(key)}
                className={`min-h-[34px] text-[11px] font-medium rounded-lg border ${
                  slabFormat === key
                    ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                    : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] border-[var(--sc-border)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1 bg-[var(--sc-surface-muted)] p-0.5 rounded-lg">
              {(['Daylight', 'Warm Evening', 'Gallery Spot'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setLighting(mode)}
                  className={`px-2 py-1 text-[10px] font-medium rounded-md whitespace-nowrap ${
                    lighting === mode ? 'bg-[var(--sc-surface)] text-[var(--sc-ink)] shadow-xs' : 'text-[var(--sc-ink-muted)]'
                  }`}
                >
                  {mode === 'Warm Evening' ? 'Warm' : mode === 'Gallery Spot' ? 'Spot' : 'Day'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 flex-1 max-w-[140px]">
              <span className="text-[10px] text-[var(--sc-ink-muted)] whitespace-nowrap">Scale</span>
              <input
                type="range"
                min={0.6}
                max={1.8}
                step={0.1}
                value={slabScale}
                onChange={(e) => setSlabScale(Number(e.target.value))}
                className="w-full accent-[var(--sc-accent)]"
              />
            </div>
          </div>
        </div>

        {/* Horizontal Granite Slab Swatch Picker */}
        <div>
          <div className="flex items-center justify-between mb-1.5 px-0.5">
            <span className="text-[11px] font-semibold text-[var(--sc-ink)]">3. Select Granite Slab</span>
            <span className="text-[11px] text-[var(--sc-ink-muted)] tabular-nums">
              {activeProducts.length} stones
            </span>
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {activeProducts.map((prod) => {
              const isSelected = prod.id === selectedProduct.id;
              return (
                <button
                  key={prod.id}
                  onClick={() => setSelectedProductId(prod.id)}
                  className={`shrink-0 w-36 p-2 rounded-xl border text-left transition-all flex items-center gap-2 ${
                    isSelected
                      ? 'border-[var(--sc-accent)] bg-[var(--sc-accent-soft)] ring-1 ring-[var(--sc-accent)]'
                      : 'border-[var(--sc-border)] bg-[var(--sc-surface)]'
                  }`}
                >
                  <StoneImage product={prod} className="w-10 h-10 rounded-lg shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[var(--sc-ink)] truncate">{prod.name}</p>
                    <p className="text-[10px] font-mono text-[var(--sc-accent)] tabular-nums">
                      ₹{prod.pricePerSqFt}/sf
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {compareMode && (
            <div className="mt-2 bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-2.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[var(--sc-accent)] shrink-0">Right side:</span>
              <select
                value={comparedProduct.id}
                onChange={(e) => setCompareProductId(e.target.value)}
                className="flex-1 px-2 py-1 text-xs bg-[var(--sc-surface-muted)] border border-[var(--sc-border)] rounded-lg"
              >
                {activeProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (₹{p.pricePerSqFt}/sf)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Sticky Estimate & Add to Bag Card */}
        <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[var(--sc-ink)]">{selectedProduct.name}</p>
              <p className="text-[11px] text-[var(--sc-ink-muted)]">
                {selectedProduct.finish} · {selectedProduct.thicknessMm}mm
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[var(--sc-ink-muted)]">Sq.ft:</span>
              <input
                type="number"
                min={10}
                max={Math.max(10, selectedProduct.availableSqFt)}
                value={customSqFt}
                onChange={(e) => setCustomSqFt(Math.max(10, Number(e.target.value)))}
                className="w-16 px-2 py-1 text-xs font-mono tabular-nums border border-[var(--sc-border)] rounded-lg text-right"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleAddSelectedToCart}
              disabled={selectedProduct.availableSqFt <= 0}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl disabled:opacity-40"
            >
              <ShoppingBag className="w-4 h-4 text-[var(--sc-accent-light)]" />
              <span>
                {selectedProduct.availableSqFt > 0
                  ? `Add to Bag · ${formatCurrency(customSqFt * selectedProduct.pricePerSqFt)}`
                  : 'Out of Stock'}
              </span>
            </button>
            <button
              onClick={handleShare}
              aria-label="Share design"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-[var(--sc-border)] rounded-xl text-[var(--sc-ink)] bg-[var(--sc-surface)]"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {fullscreenOpen && (
          <div className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between p-4">
            <div className="flex items-center justify-between text-white">
              <div>
                <p className="text-[11px] text-stone-300">
                  {currentScene.label} · {surface}
                </p>
                <h3 className="text-base font-semibold">{selectedProduct.name}</h3>
              </div>
              <button
                onClick={() => setFullscreenOpen(false)}
                className="w-10 h-10 bg-[var(--sc-surface)]/15 rounded-xl flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 flex items-center justify-center my-3 overflow-hidden">
              {environment === 'Custom Space' ? (
                <canvas
                  ref={fullscreenCanvasRef}
                  width={1440}
                  height={810}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerLeave={handleCanvasPointerUp}
                  className={`max-w-full max-h-full rounded-xl aspect-[16/9] ${
                    customTool === 'paint' || customTool === 'erase' || customTool === 'pins'
                      ? 'cursor-crosshair touch-none'
                      : 'cursor-pointer'
                  }`}
                />
              ) : (
                <div className="w-full max-w-4xl aspect-[16/9] rounded-xl overflow-hidden">
                  <ThreeRoomVisualizer
                    ref={fullscreenThreeRef}
                    environment={environment}
                    surface={surface}
                    product={selectedProduct}
                    compareMode={compareMode}
                    comparedProduct={comparedProduct}
                    beforeAfterMode={beforeAfterMode}
                    splitPercent={splitPercent}
                    slabFormat={slabFormat}
                    slabScale={slabScale}
                    groutVisible={groutVisible}
                    lighting={lighting}
                    viewAngle={viewAngle}
                    zoom={zoom}
                    compact
                  />
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {activeProducts.map((prod) => (
                <button
                  key={prod.id}
                  onClick={() => setSelectedProductId(prod.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border shrink-0 ${
                    prod.id === selectedProduct.id
                      ? 'border-[var(--sc-accent-light)] bg-[var(--sc-surface)]/20 text-white'
                      : 'border-white/20 bg-[var(--sc-surface)]/5 text-stone-300'
                  }`}
                >
                  <StoneImage product={prod} className="w-6 h-6 rounded-sm shrink-0" />
                  <span className="text-xs font-medium whitespace-nowrap">{prod.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--sc-border)] pb-5">
        <div>
          <p className="text-xs font-medium tracking-wider text-[var(--sc-accent)] uppercase">
            Architectural Granite Visualizer
          </p>
          <h2 className="mt-1 text-3xl sm:text-4xl font-semibold text-[var(--sc-ink)]">
            Preview Granite Inside Real Home &amp; Commercial Spaces
          </h2>
          <p className="mt-1.5 text-sm text-[var(--sc-ink-muted)] max-w-2xl">
            Switch rooms, align slab layouts, compare two stones side by side, or upload your own space photograph.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[var(--sc-border)] bg-[var(--sc-surface)] text-stone-800 rounded-lg hover:bg-[var(--sc-surface-muted)] transition-colors whitespace-nowrap shrink-0">
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Room Photo</span>
            <input type="file" accept="image/*" onChange={handleUploadCustomRoom} className="hidden" />
          </label>
          <button
            onClick={() => setFullscreenOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[var(--sc-border)] bg-[var(--sc-surface)] text-stone-800 rounded-lg hover:bg-[var(--sc-surface-muted)] transition-colors whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Full-Screen HD</span>
          </button>
          <button
            onClick={handleCapturePng}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[var(--sc-border)] bg-[var(--sc-surface)] text-stone-800 rounded-lg hover:bg-[var(--sc-surface-muted)] transition-colors whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Save PNG</span>
          </button>
          <button
            onClick={handleSaveDesign}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[var(--sc-border)] bg-[var(--sc-surface)] text-stone-800 rounded-lg hover:bg-[var(--sc-surface-muted)] transition-colors whitespace-nowrap shrink-0"
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Save Design</span>
          </button>
          <button
            onClick={handleShare}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[var(--sc-border)] bg-[var(--sc-surface)] text-stone-800 rounded-lg hover:bg-[var(--sc-surface-muted)] transition-colors whitespace-nowrap shrink-0"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
        </div>
      </div>

      {feedbackMsg && (
        <div className="flex items-center gap-2 px-4 py-2.5 bg-[var(--sc-hero)] text-white text-xs font-medium rounded-xl">
          <Check className="w-4 h-4 text-[var(--sc-accent-light)] shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* Architectural Room Selector Strip */}
      <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5">
        <div className="flex items-center justify-between mb-2.5 px-1">
          <span className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[var(--sc-accent)]" />
            <span>Select House / Commercial Environment ({ENVIRONMENTS.length})</span>
          </span>
          <span className="text-[11px] text-[var(--sc-ink-muted)]">
            {currentScene.label} · {surface}
          </span>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {ENVIRONMENTS.map((env) => {
            const cfg = ROOM_SCENES[env];
            const isSelected = environment === env;
            const thumbUrl =
              env === 'Custom Space' && customPhotoUrl ? customPhotoUrl : cfg.imageUrl;
            return (
              <button
                key={env}
                onClick={() => handleSelectEnvironment(env)}
                className={`group shrink-0 w-36 rounded-xl overflow-hidden border text-left transition-all ${
                  isSelected
                    ? 'border-[var(--sc-accent)] ring-1 ring-[var(--sc-accent)]'
                    : 'border-[var(--sc-border)] hover:border-stone-400'
                }`}
              >
                <div className="relative h-20 bg-[var(--sc-surface-muted)] overflow-hidden">
                  <img
                    src={thumbUrl}
                    alt={cfg.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                  {env === 'Custom Space' && (
                    <div className="absolute inset-0 bg-black/35 flex items-center justify-center text-white">
                      <Upload className="w-4 h-4" />
                    </div>
                  )}
                </div>
                <div className="px-2.5 py-1.5 bg-[var(--sc-surface)]">
                  <p
                    className={`text-xs font-semibold truncate ${
                      isSelected ? 'text-[var(--sc-accent)]' : 'text-[var(--sc-ink)]'
                    }`}
                  >
                    {cfg.label}
                  </p>
                  <p className="text-[10px] text-[var(--sc-ink-muted)] truncate">{cfg.defaultSurface}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 min-w-0 space-y-3">
          <div className="relative bg-[var(--sc-hero)] rounded-2xl overflow-hidden border border-[var(--sc-border)] aspect-[16/9]">
            {environment === 'Custom Space' ? (
              <canvas
                ref={canvasRef}
                width={1200}
                height={675}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerLeave={handleCanvasPointerUp}
                className={`w-full h-full block ${
                  customTool === 'paint' || customTool === 'erase' || customTool === 'pins'
                    ? 'cursor-crosshair touch-none'
                    : 'cursor-pointer'
                }`}
              />
            ) : (
              !fullscreenOpen && (
                <ThreeRoomVisualizer
                  ref={threeRef}
                  environment={environment}
                  surface={surface}
                  product={selectedProduct}
                  compareMode={compareMode}
                  comparedProduct={comparedProduct}
                  beforeAfterMode={beforeAfterMode}
                  splitPercent={splitPercent}
                  slabFormat={slabFormat}
                  slabScale={slabScale}
                  groutVisible={groutVisible}
                  lighting={lighting}
                  viewAngle={viewAngle}
                  zoom={zoom}
                />
              )
            )}

            {environment === 'Custom Space' && aiDetecting && (
              <div className="pointer-events-none absolute inset-0 bg-black/45 flex items-center justify-center">
                <div className="px-4 py-2.5 rounded-xl bg-black/85 text-white text-xs font-medium flex items-center gap-2 border border-white/15">
                  <Sparkles className="w-4 h-4 text-[var(--sc-accent-light)] animate-pulse" />
                  <span>AI scanning floor, stairs, walls &amp; counters...</span>
                </div>
              </div>
            )}

            {environment !== 'Custom Space' && (compareMode || beforeAfterMode) && (
              <>
                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow-xs"
                  style={{ left: `${splitPercent}%` }}
                />
                <div className="pointer-events-none absolute top-3 left-3 bg-black/75 text-white text-xs font-semibold px-3 py-1.5 rounded-lg">
                  {selectedProduct.name} · {surface}
                </div>
                <div className="pointer-events-none absolute top-3 right-28 bg-black/75 text-white text-xs font-semibold px-3 py-1.5 rounded-lg">
                  {compareMode ? comparedProduct.name : `Original ${currentScene.label}`}
                </div>
              </>
            )}

            <div className="absolute top-3 right-3 flex items-center gap-2">
              {environment === 'Custom Space' ? (
                <button
                  onClick={() => {
                    const next = customTool === 'pins' ? 'tap' : 'pins';
                    setCustomTool(next);
                    setShowCustomPins(next === 'pins');
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-black/75 hover:bg-black/90 text-white rounded-lg transition-colors"
                >
                  {customTool === 'pins' ? <EyeOff className="w-3.5 h-3.5" /> : <Move className="w-3.5 h-3.5" />}
                  <span>{customTool === 'pins' ? 'Done Angle' : 'Perspective'}</span>
                </button>
              ) : (
                <button
                  onClick={() => threeRef.current?.resetCamera()}
                  aria-label="Reset 3D Camera"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-black/75 hover:bg-black/90 text-white rounded-lg transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset 3D</span>
                </button>
              )}
              <button
                onClick={() => setFullscreenOpen(true)}
                aria-label="Open Fullscreen Clear Preview"
                className="p-2 bg-black/75 hover:bg-black/90 text-white rounded-lg transition-colors"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>

            {environment === 'Custom Space' ? (
              !aiDetecting && (
                <div className="absolute top-3 left-3 bg-black/75 text-white text-[11px] px-3 py-1.5 rounded-lg flex items-center gap-2 pointer-events-none">
                  {customTool === 'tap' && <MousePointerClick className="w-3.5 h-3.5 text-[var(--sc-accent-light)]" />}
                  {customTool === 'paint' && <Brush className="w-3.5 h-3.5 text-[var(--sc-accent-light)]" />}
                  {customTool === 'erase' && <Eraser className="w-3.5 h-3.5 text-[var(--sc-accent-light)]" />}
                  {customTool === 'pins' && <Move className="w-3.5 h-3.5 text-[var(--sc-accent-light)]" />}
                  <span>
                    {customTool === 'tap'
                      ? 'Click or tap directly on any floor, wall, stairs, or counter in your photo'
                      : customTool === 'paint'
                      ? 'Drag on the photo to brush granite onto extra areas'
                      : customTool === 'erase'
                      ? 'Drag over furniture or edges to erase granite'
                      : 'Drag the 4 corner pins to tilt perspective angle'}
                  </span>
                </div>
              )
            ) : (
              !(compareMode || beforeAfterMode) && (
                <div className="absolute top-3 left-3 bg-black/75 text-white text-[11px] px-3 py-1.5 rounded-lg flex items-center gap-2 pointer-events-none">
                  <RotateCw className="w-3.5 h-3.5 text-[var(--sc-accent-light)]" />
                  <span>Interactive 3D · Drag to orbit · Scroll to zoom</span>
                </div>
              )
            )}

            {(compareMode || beforeAfterMode) && (
              <div className="absolute bottom-3 left-4 right-4 flex items-center gap-3 bg-black/80 px-3 py-2 rounded-lg text-white">
                <span className="text-[11px] font-medium whitespace-nowrap shrink-0">
                  {compareMode ? 'Compare Split' : 'Granite / Original'}
                </span>
                <input
                  type="range"
                  min={8}
                  max={92}
                  value={splitPercent}
                  onChange={(e) => setSplitPercent(Number(e.target.value))}
                  aria-label="Comparison split slider"
                  className="w-full accent-[var(--sc-accent)] cursor-ew-resize"
                />
                <span className="text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0">
                  {splitPercent}%
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => {
                  setBeforeAfterMode(!beforeAfterMode);
                  if (!beforeAfterMode) setCompareMode(false);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  beforeAfterMode && !compareMode
                    ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)]'
                    : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] hover:bg-stone-200'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Before / After</span>
              </button>

              <button
                onClick={() => {
                  setCompareMode(!compareMode);
                  if (!compareMode) setBeforeAfterMode(false);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  compareMode
                    ? 'bg-[var(--sc-accent)] text-white'
                    : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] hover:bg-stone-200'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>Compare 2 Granites</span>
              </button>

              <button
                onClick={() => setGroutVisible(!groutVisible)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  groutVisible
                    ? 'bg-stone-800 text-white'
                    : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] hover:bg-stone-200'
                }`}
              >
                <Grid2x2 className="w-3.5 h-3.5" />
                <span>Joint Lines</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-[var(--sc-surface-muted)] p-0.5 rounded-lg">
                {(['Daylight', 'Warm Evening', 'Gallery Spot'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setLighting(mode)}
                    className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      lighting === mode
                        ? 'bg-[var(--sc-surface)] text-[var(--sc-ink)] shadow-xs'
                        : 'text-[var(--sc-ink-muted)] hover:text-[var(--sc-ink)]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <button
                onClick={() =>
                  setViewAngle((v) =>
                    v === 'Wide' ? 'Eye Level' : v === 'Eye Level' ? 'Elevated' : 'Wide'
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] rounded-lg hover:bg-stone-200 whitespace-nowrap shrink-0"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>{viewAngle}</span>
              </button>

              <div className="flex items-center gap-1 bg-[var(--sc-surface-muted)] rounded-lg px-1.5 py-1">
                <button
                  onClick={() => setZoom((z) => Math.max(1, Number((z - 0.2).toFixed(1))))}
                  aria-label="Zoom out"
                  className="p-0.5 text-[var(--sc-ink)] hover:text-[var(--sc-ink)]"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono tabular-nums px-1">{zoom.toFixed(1)}x</span>
                <button
                  onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(1))))}
                  aria-label="Zoom in"
                  className="p-0.5 text-[var(--sc-ink)] hover:text-[var(--sc-ink)]"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[var(--sc-ink-muted)]">
            Architectural visualization of {selectedProduct.name} ({selectedProduct.finish}) inside {currentScene.label}. Natural veining and mineral grain vary by slab batch.
          </p>
        </div>

        <div className="lg:col-span-4 min-w-0 space-y-4">
          <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-4 space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-[var(--sc-accent)]" />
                  <span>Target Surface</span>
                </label>
                <select
                  value={surface}
                  onChange={(e) => handleSelectSurface(e.target.value as PreviewSurface)}
                  aria-label="All Surfaces"
                  className="text-[11px] font-medium text-[var(--sc-accent)] bg-transparent hover:underline focus:outline-none cursor-pointer"
                >
                  {SURFACES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {currentScene.supportedSurfaces.map((s) => (
                  <button
                    key={s}
                    onClick={() => handleSelectSurface(s)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      surface === s
                        ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)]'
                        : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] hover:bg-stone-200'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              {environment === 'Custom Space' && (
                <div className="mt-3 pt-3 border-t border-[var(--sc-border)] space-y-2.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      onClick={() => {
                        setCustomTool('tap');
                        setShowCustomPins(false);
                      }}
                      className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold rounded-lg border transition-colors ${
                        customTool === 'tap'
                          ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                          : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] border-[var(--sc-border)] hover:bg-stone-200'
                      }`}
                    >
                      <MousePointerClick className="w-3.5 h-3.5" />
                      <span>Tap Area</span>
                    </button>
                    <button
                      onClick={() => {
                        setCustomTool('paint');
                        setShowCustomPins(false);
                      }}
                      className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold rounded-lg border transition-colors ${
                        customTool === 'paint'
                          ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                          : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] border-[var(--sc-border)] hover:bg-stone-200'
                      }`}
                    >
                      <Brush className="w-3.5 h-3.5" />
                      <span>Paint</span>
                    </button>
                    <button
                      onClick={() => {
                        setCustomTool('erase');
                        setShowCustomPins(false);
                      }}
                      className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold rounded-lg border transition-colors ${
                        customTool === 'erase'
                          ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                          : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] border-[var(--sc-border)] hover:bg-stone-200'
                      }`}
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      <span>Erase</span>
                    </button>
                  </div>

                  {(customTool === 'paint' || customTool === 'erase') && (
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[var(--sc-ink-muted)] font-medium">Brush Size</span>
                      <input
                        type="range"
                        min={10}
                        max={64}
                        value={brushSize}
                        onChange={(e) => setBrushSize(Number(e.target.value))}
                        className="flex-1 accent-[var(--sc-accent)]"
                      />
                      <span className="font-mono text-[var(--sc-ink-muted)] tabular-nums w-8 text-right">
                        {brushSize}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <button
                      onClick={() =>
                        void runAiSurfaceDetection(
                          customPhotoUrl || ROOM_SCENES['Custom Space'].imageUrl,
                          { includeRugs: aiIncludeRugs, autoSelectBest: true }
                        )
                      }
                      disabled={aiDetecting}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-[var(--sc-accent)] text-white hover:opacity-90 disabled:opacity-60 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{aiDetecting ? 'Scanning Room...' : 'AI Auto-Detect'}</span>
                    </button>
                    <button
                      onClick={() => {
                        const next = !aiIncludeRugs;
                        setAiIncludeRugs(next);
                        void runAiSurfaceDetection(
                          customPhotoUrl || ROOM_SCENES['Custom Space'].imageUrl,
                          {
                            includeRugs: next,
                            targetCategory: surfaceToTargetCategory(surface),
                          }
                        );
                      }}
                      className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors ${
                        !aiIncludeRugs
                          ? 'bg-[var(--sc-accent-soft)] text-[var(--sc-accent)] border-[var(--sc-accent)]/40'
                          : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink-muted)] border-[var(--sc-border)]'
                      }`}
                    >
                      {aiIncludeRugs ? 'Cover Rugs' : 'Keep Rugs'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['floor', 'Floor'],
                        ['wall', 'Wall'],
                        ['countertop', 'Counter'],
                      ] as const
                    ).map(([presetKey, label]) => (
                      <button
                        key={presetKey}
                        onClick={() => handleApplyCustomPreset(presetKey)}
                        className={`py-1.5 text-[11px] font-medium rounded-lg border transition-colors ${
                          customPreset === presetKey
                            ? 'bg-stone-800 text-white border-stone-800'
                            : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] border-[var(--sc-border)] hover:bg-stone-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--sc-ink)] block mb-1.5">
                Slab Laying Format
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['jumbo', 'Jumbo Slab'],
                    ['large', '4×4 ft Tile'],
                    ['classic', '2×2 ft Tile'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setSlabFormat(key)}
                    className={`py-1.5 text-[11px] font-medium rounded-lg border transition-colors ${
                      slabFormat === key
                        ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                        : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] border-[var(--sc-border)] hover:bg-[var(--sc-surface-muted)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-[var(--sc-ink)]">Fine Pattern Scale</span>
                <span className="font-mono text-[var(--sc-ink-muted)] tabular-nums">{slabScale.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.8}
                step={0.1}
                value={slabScale}
                onChange={(e) => setSlabScale(Number(e.target.value))}
                className="w-full accent-[var(--sc-accent)]"
              />
            </div>
          </div>

          <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-800">Select Granite Design</span>
              <span className="text-[11px] text-[var(--sc-ink-muted)] tabular-nums">
                {activeProducts.length} slabs
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
              {activeProducts.map((prod) => {
                const isSelected = prod.id === selectedProduct.id;
                return (
                  <button
                    key={prod.id}
                    onClick={() => setSelectedProductId(prod.id)}
                    className={`group flex items-center gap-2 p-1.5 rounded-lg border text-left transition-colors ${
                      isSelected
                        ? 'border-[var(--sc-accent)] bg-[var(--sc-accent)]/8'
                        : 'border-[var(--sc-border)] hover:border-[var(--sc-border)] bg-[var(--sc-surface)]'
                    }`}
                  >
                    <StoneImage product={prod} className="w-10 h-10 rounded-md shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[var(--sc-ink)] truncate">{prod.name}</p>
                      <p className="text-[11px] text-[var(--sc-ink-muted)] font-mono tabular-nums">
                        ₹{prod.pricePerSqFt}/sf
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {compareMode && (
              <div className="pt-2 border-t border-[var(--sc-border)]">
                <label className="text-[11px] font-medium text-[var(--sc-accent)] block mb-1">
                  Compare With (Right Side):
                </label>
                <select
                  value={comparedProduct.id}
                  onChange={(e) => setCompareProductId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-[var(--sc-surface-muted)] border border-[var(--sc-border)] rounded-lg"
                >
                  {activeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (₹{p.pricePerSqFt}/sq.ft)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[var(--sc-ink-muted)]">
                  {selectedProduct.colorFamily} · {selectedProduct.finish} · {selectedProduct.thicknessMm}mm
                </p>
                <h4 className="text-sm font-semibold text-[var(--sc-ink)] mt-0.5">
                  {selectedProduct.name}
                </h4>
              </div>
              <span className="text-sm font-semibold font-mono tabular-nums text-[var(--sc-ink)]">
                ₹{selectedProduct.pricePerSqFt}/sq.ft
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <label className="text-xs text-[var(--sc-ink-muted)]">Est. Area (sq.ft):</label>
              <input
                type="number"
                min={10}
                max={Math.max(10, selectedProduct.availableSqFt)}
                value={customSqFt}
                onChange={(e) => setCustomSqFt(Math.max(10, Number(e.target.value)))}
                className="w-24 px-2.5 py-1.5 text-xs font-mono tabular-nums border border-[var(--sc-border)] rounded-lg text-right"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-[var(--sc-ink-muted)]">
              <span>Estimated Material Total</span>
              <span className="font-semibold text-[var(--sc-ink)] font-mono tabular-nums">
                {formatCurrency(customSqFt * selectedProduct.pricePerSqFt)}
              </span>
            </div>

            <button
              onClick={handleAddSelectedToCart}
              disabled={selectedProduct.availableSqFt <= 0}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl hover:bg-[var(--sc-primary-hover)] disabled:opacity-40 transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>
                {selectedProduct.availableSqFt > 0 ? 'Add Previewed Slab to Bag' : 'Out of Stock'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {fullscreenOpen && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between p-4 sm:p-6">
          <div className="flex items-center justify-between text-white">
            <div>
              <p className="text-xs text-stone-300">
                {currentScene.label} · {surface} · {selectedProduct.finish}
              </p>
              <h3 className="text-lg font-semibold">{selectedProduct.name}</h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCapturePng}
                className="px-3 py-1.5 text-xs font-medium bg-[var(--sc-surface)]/15 hover:bg-[var(--sc-surface)]/25 rounded-lg"
              >
                Download PNG
              </button>
              <button
                onClick={() => setFullscreenOpen(false)}
                className="p-2 bg-[var(--sc-surface)]/15 hover:bg-[var(--sc-surface)]/25 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 flex items-center justify-center my-4 overflow-hidden">
            {environment === 'Custom Space' ? (
              <canvas
                ref={fullscreenCanvasRef}
                width={1440}
                height={810}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerLeave={handleCanvasPointerUp}
                className={`max-w-full max-h-full rounded-xl shadow-2xl aspect-[16/9] ${
                  customTool === 'paint' || customTool === 'erase' || customTool === 'pins'
                    ? 'cursor-crosshair touch-none'
                    : 'cursor-pointer'
                }`}
              />
            ) : (
              <div className="w-full max-w-6xl aspect-[16/9] rounded-xl overflow-hidden shadow-2xl">
                <ThreeRoomVisualizer
                  ref={fullscreenThreeRef}
                  environment={environment}
                  surface={surface}
                  product={selectedProduct}
                  compareMode={compareMode}
                  comparedProduct={comparedProduct}
                  beforeAfterMode={beforeAfterMode}
                  splitPercent={splitPercent}
                  slabFormat={slabFormat}
                  slabScale={slabScale}
                  groutVisible={groutVisible}
                  lighting={lighting}
                  viewAngle={viewAngle}
                  zoom={zoom}
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1">
            {activeProducts.map((prod) => (
              <button
                key={prod.id}
                onClick={() => setSelectedProductId(prod.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border shrink-0 transition-colors ${
                  prod.id === selectedProduct.id
                    ? 'border-[var(--sc-accent-light)] bg-[var(--sc-surface)]/20 text-white'
                    : 'border-white/20 bg-[var(--sc-surface)]/5 text-stone-300 hover:bg-[var(--sc-surface)]/10'
                }`}
              >
                <StoneImage product={prod} className="w-7 h-7 rounded-sm shrink-0" />
                <span className="text-xs font-medium whitespace-nowrap">{prod.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
