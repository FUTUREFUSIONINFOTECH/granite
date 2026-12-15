import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  Check,
  Columns2,
  Eye,
  Grid2x2,
  Layers,
  Maximize2,
  Move,
  RotateCw,
  Share2,
  ShoppingBag,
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
  ForegroundObjectRule,
  getSurfaceMask,
  QuadPoints,
  ROOM_SCENES,
  SurfaceMaskRegion,
} from '../../utils/roomScenes';
import { StoneImage } from '../common/StoneImage';

const ENVIRONMENTS: PreviewEnvironment[] = [
  'Living Room',
  'Hall',
  'Bedroom',
  'Kitchen',
  'Bathroom',
  'Staircase',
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

  const [environment, setEnvironment] = useState<PreviewEnvironment>('Hall');
  const [surface, setSurface] = useState<PreviewSurface>('Floor');
  const [slabFormat, setSlabFormat] = useState<SlabFormat>('large');
  const [lighting, setLighting] = useState<'Daylight' | 'Warm Evening' | 'Gallery Spot'>('Daylight');
  const [viewAngle, setViewAngle] = useState<'Wide' | 'Eye Level' | 'Elevated'>('Wide');
  const [zoom, setZoom] = useState(1);
  const [groutVisible, setGroutVisible] = useState(true);
  const [slabScale, setSlabScale] = useState(1);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  const [customPhotoUrl, setCustomPhotoUrl] = useState<string | null>(null);
  const [customQuad, setCustomQuad] = useState<QuadPoints>([
    [0.1, 0.6],
    [0.9, 0.6],
    [0.98, 0.98],
    [0.02, 0.98],
  ]);
  const [draggingPinIdx, setDraggingPinIdx] = useState<number | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [customSqFt, setCustomSqFt] = useState<number>(320);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fullscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const illumCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const roomBufferCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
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

  const renderSceneToCanvas = (targetCanvas: HTMLCanvasElement) => {
    if (!selectedProduct) return;
    const targetCtx = targetCanvas.getContext('2d');
    if (!targetCtx) return;

    const W = targetCanvas.width;
    const H = targetCanvas.height;

    // Composite at 1:1 identity coordinates first so getImageData/putImageData foreground rules align 100% under any zoom/viewAngle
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

    const getSmoothIllumMap = (): HTMLCanvasElement | null => {
      if (!roomImg || !roomImg.complete || roomImg.naturalWidth === 0) return null;
      const cacheKey = `${roomUrl}_${W}x${H}`;
      const existing = illumCacheRef.current.get(cacheKey);
      if (existing) return existing;

      const lCanvas = document.createElement('canvas');
      lCanvas.width = W;
      lCanvas.height = H;
      const lCtx = lCanvas.getContext('2d');
      if (!lCtx) return null;

      lCtx.fillStyle = '#FFFFFF';
      lCtx.fillRect(0, 0, W, H);
      lCtx.filter = 'grayscale(100%) blur(22px) brightness(1.16) contrast(1.10)';
      lCtx.drawImage(roomImg, 0, 0, W, H);
      lCtx.filter = 'none';
      illumCacheRef.current.set(cacheKey, lCanvas);
      return lCanvas;
    };

    // Build seamless cropped slab grid buffer (removes outer 8% studio border)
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

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cellW;
          const y = r * cellH;
          if (stoneImg && stoneImg.complete && stoneImg.naturalWidth > 0) {
            const sw = stoneImg.naturalWidth;
            const sh = stoneImg.naturalHeight;
            const cropX = sw * 0.08;
            const cropY = sh * 0.08;
            const cropW = sw * 0.84;
            const cropH = sh * 0.84;

            bCtx.save();
            bCtx.translate(x + cellW / 2, y + cellH / 2);
            if (c % 2 === 1) bCtx.scale(-1, 1);
            if (r % 2 === 1) bCtx.scale(1, -1);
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
            bCtx.restore();
          } else {
            bCtx.fillStyle = prod.procedural.baseColor;
            bCtx.fillRect(x, y, cellW, cellH);
          }

          if (groutVisible && !(slabFormat === 'jumbo' && cols === 1 && rows === 1)) {
            bCtx.strokeStyle =
              prod.colorFamily === 'Black'
                ? 'rgba(255,255,255,0.10)'
                : 'rgba(22,22,20,0.15)';
            bCtx.lineWidth = 0.9;
            bCtx.strokeRect(x, y, cellW, cellH);
          }
        }
      }
      return buf;
    };

    const paintQuadFace = (
      prod: GraniteProduct,
      polygons: [number, number][][],
      quad: QuadPoints,
      orientation: 'horizontal' | 'vertical',
      repeats: [number, number],
      shadeTint = 0
    ) => {
      const [tl, tr, br, bl] = quad;
      const stoneBuf = buildTiledStoneCanvas(prod, repeats[0], repeats[1]);

      ctx.save();
      ctx.beginPath();
      polygons.forEach((poly) => {
        poly.forEach(([nx, ny], idx) => {
          if (idx === 0) ctx.moveTo(nx * W, ny * H);
          else ctx.lineTo(nx * W, ny * H);
        });
        ctx.closePath();
      });
      ctx.clip();

      const gridU = 14;
      const gridV = 14;
      const bufSize = stoneBuf.width;

      const evalQuad = (u: number, v: number): [number, number] => {
        const perspV = orientation === 'horizontal' ? Math.pow(v, 1.55) : v;
        const topX = tl[0] + (tr[0] - tl[0]) * u;
        const topY = tl[1] + (tr[1] - tl[1]) * u;
        const botX = bl[0] + (br[0] - bl[0]) * u;
        const botY = bl[1] + (br[1] - bl[1]) * u;
        return [(topX + (botX - topX) * perspV) * W, (topY + (botY - topY) * perspV) * H];
      };

      for (let iv = 0; iv < gridV; iv++) {
        const v0 = iv / gridV;
        const v1 = (iv + 1) / gridV;
        for (let iu = 0; iu < gridU; iu++) {
          const u0 = iu / gridU;
          const u1 = (iu + 1) / gridU;

          const [x00, y00] = evalQuad(u0, v0);
          const [x10, y10] = evalQuad(u1, v0);
          const [x11, y11] = evalQuad(u1, v1);
          const [x01, y01] = evalQuad(u0, v1);

          const sx0 = u0 * bufSize;
          const sx1 = u1 * bufSize;
          const sy0 = v0 * bufSize;
          const sy1 = v1 * bufSize;

          drawTexturedTriangle(ctx, stoneBuf, sx0, sy0, sx1, sy0, sx1, sy1, x00, y00, x10, y10, x11, y11);
          drawTexturedTriangle(ctx, stoneBuf, sx0, sy0, sx1, sy1, sx0, sy1, x00, y00, x11, y11, x01, y01);
        }
      }

      const illumMap = getSmoothIllumMap();
      if (illumMap) {
        ctx.globalCompositeOperation = 'multiply';
        ctx.globalAlpha = prod.colorFamily === 'Black' ? 0.25 : 0.36;
        ctx.drawImage(illumMap, 0, 0, W, H);
      }

      if (shadeTint > 0) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.fillStyle = `rgba(14,13,12,${shadeTint})`;
        ctx.fillRect(0, 0, W, H);
      }

      if (prod.finish === 'Polished') {
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 1;
        const sheen = ctx.createLinearGradient(0, H * 0.45, W, H);
        sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
        sheen.addColorStop(0.5, 'rgba(255,255,255,0.01)');
        sheen.addColorStop(0.65, 'rgba(255,255,255,0.12)');
        sheen.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.restore();
    };

    const restoreForegroundRule = (rule: ForegroundObjectRule, roomBuf: HTMLCanvasElement) => {
      const xs = rule.polygon.map((p) => p[0] * W);
      const ys = rule.polygon.map((p) => p[1] * H);
      const minX = Math.max(0, Math.floor(Math.min(...xs)));
      const maxX = Math.min(W, Math.ceil(Math.max(...xs)));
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
      ctx.save();
      ctx.beginPath();
      ctx.rect(clipLeftX, 0, clipRightX - clipLeftX, H);
      ctx.clip();

      paintQuadFace(prod, mask.polygons, mask.perspectiveQuad, mask.orientation, mask.defaultRepeats);

      if (mask.secondaryFace) {
        paintQuadFace(
          prod,
          [mask.secondaryFace.polygon],
          mask.secondaryFace.perspectiveQuad,
          'vertical',
          mask.secondaryFace.repeats || [2, 2],
          mask.secondaryFace.cornerShadow ? 0.06 : 0.04
        );
        if (mask.secondaryFace.bevelEdge) {
          const [[x1, y1], [x2, y2]] = mask.secondaryFace.bevelEdge;
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 2;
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
      }

      if (environment === 'Staircase' && surface === 'Staircase') {
        ctx.save();
        ctx.beginPath();
        mask.polygons.forEach((poly) => {
          poly.forEach(([nx, ny], idx) => {
            if (idx === 0) ctx.moveTo(nx * W, ny * H);
            else ctx.lineTo(nx * W, ny * H);
          });
          ctx.closePath();
        });
        ctx.clip();
        ctx.globalCompositeOperation = 'multiply';
        for (let step = 0; step < 12; step++) {
          const sy = H * (0.28 + step * 0.052);
          const grad = ctx.createLinearGradient(0, sy, 0, sy + 14);
          grad.addColorStop(0, 'rgba(0,0,0,0.22)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, sy, W, 14);
        }
        ctx.restore();
      }

      ctx.restore();

      const roomBuf = getRoomBuffer();
      if (mask.foregroundRules && roomBuf) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(clipLeftX, 0, clipRightX - clipLeftX, H);
        ctx.clip();
        mask.foregroundRules.forEach((rule) => restoreForegroundRule(rule, roomBuf));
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

    const mask = getSurfaceMask(environment, surface, customQuad);
    const splitX = (splitPercent / 100) * W;

    if (compareMode) {
      drawProjectiveSurface(selectedProduct, mask, 0, splitX);
      drawProjectiveSurface(comparedProduct, mask, splitX, W);
    } else if (beforeAfterMode) {
      drawProjectiveSurface(selectedProduct, mask, 0, splitX);
    } else {
      drawProjectiveSurface(selectedProduct, mask, 0, W);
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

    if (environment === 'Custom Space') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      customQuad.forEach(([nx, ny], idx) => {
        if (idx === 0) ctx.moveTo(nx * W, ny * H);
        else ctx.lineTo(nx * W, ny * H);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);

      customQuad.forEach(([nx, ny]) => {
        ctx.fillStyle = '#8C6239';
        ctx.beginPath();
        ctx.arc(nx * W, ny * H, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
      ctx.restore();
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
    if (canvasRef.current) renderSceneToCanvas(canvasRef.current);
    if (fullscreenOpen && fullscreenCanvasRef.current) {
      renderSceneToCanvas(fullscreenCanvasRef.current);
    }
  });

  const toSceneNormalizedCoords = (clientX: number, clientY: number): [number, number] | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const rx = (clientX - rect.left) / rect.width;
    const ry = (clientY - rect.top) / rect.height;
    const angleShiftNorm =
      (viewAngle === 'Elevated' ? -18 : viewAngle === 'Eye Level' ? 12 : 0) / canvas.height;
    const nx = (rx - 0.5) / zoom + 0.5;
    const ny = (ry - 0.5 - angleShiftNorm) / zoom + 0.5;
    return [nx, ny];
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (environment !== 'Custom Space') return;
    const coords = toSceneNormalizedCoords(e.clientX, e.clientY);
    if (!coords) return;
    const [nx, ny] = coords;
    let closestIdx: number | null = null;
    let minDist = 0.06 / zoom;
    customQuad.forEach(([px, py], i) => {
      const d = Math.hypot(px - nx, py - ny);
      if (d < minDist) {
        minDist = d;
        closestIdx = i;
      }
    });
    if (closestIdx !== null) {
      setDraggingPinIdx(closestIdx);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingPinIdx === null) return;
    const coords = toSceneNormalizedCoords(e.clientX, e.clientY);
    if (!coords) return;
    const nx = Math.max(0.01, Math.min(0.99, coords[0]));
    const ny = Math.max(0.05, Math.min(0.99, coords[1]));
    setCustomQuad((prev) => prev.map((pt, i) => (i === draggingPinIdx ? [nx, ny] : pt)) as QuadPoints);
  };

  const handleCanvasPointerUp = () => {
    setDraggingPinIdx(null);
  };

  const handleSelectEnvironment = (env: PreviewEnvironment) => {
    setEnvironment(env);
    const defaultSurf = ROOM_SCENES[env].defaultSurface;
    setSurface(defaultSurf);
    setCustomSqFt(RECOMMENDED_SQFT[defaultSurf]);
  };

  const handleSelectSurface = (surf: PreviewSurface) => {
    setSurface(surf);
    setCustomSqFt(RECOMMENDED_SQFT[surf]);
  };

  const handleCapturePng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `granite-zone-${environment.toLowerCase().replace(/\s+/g, '-')}-${selectedProduct?.sku || 'granite'}.png`;
    a.click();
    showFeedback('High-definition room snapshot downloaded as PNG.');
  };

  const handleSaveDesign = () => {
    if (!selectedProduct) return;
    const thumbnail = canvasRef.current?.toDataURL('image/jpeg', 0.72);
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
        setCustomPhotoUrl(reader.result);
        setEnvironment('Custom Space');
        setSurface('Customizable Surfaces');
        showFeedback('Your home photo is loaded. Drag the 4 bronze pins to align your surface!');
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

        {/* Mobile Touch Canvas Viewport with Floating Action Pills */}
        <div className="relative bg-[var(--sc-hero)] rounded-2xl overflow-hidden border border-[var(--sc-border)] shadow-xs">
          <canvas
            ref={canvasRef}
            width={1200}
            height={675}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerLeave={handleCanvasPointerUp}
            className={`w-full h-auto block aspect-[16/9] ${
              environment === 'Custom Space' ? 'cursor-crosshair' : ''
            }`}
          />

          {/* Floating Canvas Controls (Top-Right) */}
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
            <button
              onClick={() => setFullscreenOpen(true)}
              aria-label="Fullscreen HD Preview"
              className="w-9 h-9 rounded-xl bg-black/60 backdrop-blur-sm text-white flex items-center justify-center"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleSaveDesign}
              aria-label="Save Design"
              className="w-9 h-9 rounded-xl bg-black/60 backdrop-blur-sm text-white flex items-center justify-center"
            >
              <Bookmark className="w-4 h-4" />
            </button>
            <button
              onClick={handleCapturePng}
              aria-label="Download PNG"
              className="w-9 h-9 rounded-xl bg-black/60 backdrop-blur-sm text-white flex items-center justify-center"
            >
              <Camera className="w-4 h-4" />
            </button>
          </div>

          {environment === 'Custom Space' && (
            <div className="absolute top-2.5 left-2.5 bg-black/75 text-white text-[10px] px-2.5 py-1 rounded-lg flex items-center gap-1 pointer-events-none">
              <Move className="w-3 h-3 text-[var(--sc-accent-light)]" />
              <span>Drag 4 bronze pins</span>
            </div>
          )}

          {(compareMode || beforeAfterMode) && (
            <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center gap-2.5 bg-black/70 backdrop-blur-sm px-3 py-1.5 rounded-xl text-white">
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
              <canvas
                ref={fullscreenCanvasRef}
                width={1440}
                height={810}
                className="max-w-full max-h-full rounded-xl aspect-[16/9]"
              />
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
          <div className="relative bg-[var(--sc-hero)] rounded-2xl overflow-hidden border border-[var(--sc-border)]">
            <canvas
              ref={canvasRef}
              width={1200}
              height={675}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerLeave={handleCanvasPointerUp}
              className={`w-full h-auto block aspect-[16/9] ${
                environment === 'Custom Space' ? 'cursor-crosshair' : ''
              }`}
            />

            <button
              onClick={() => setFullscreenOpen(true)}
              aria-label="Open Fullscreen Clear Preview"
              className="absolute top-3 right-3 p-2 bg-black/60 hover:bg-black/80 text-white rounded-lg backdrop-blur-xs transition-colors"
            >
              <Maximize2 className="w-4 h-4" />
            </button>

            {environment === 'Custom Space' && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-black/75 text-white text-[11px] px-3 py-1 rounded-lg flex items-center gap-1.5 pointer-events-none">
                <Move className="w-3 h-3 text-[var(--sc-accent-light)]" />
                <span>Drag the 4 bronze corner pins to fit your photo surface</span>
              </div>
            )}

            {(compareMode || beforeAfterMode) && (
              <div className="absolute bottom-3 left-4 right-4 flex items-center gap-3 bg-black/65 backdrop-blur-sm px-3 py-2 rounded-lg text-white">
                <span className="text-[11px] font-medium whitespace-nowrap shrink-0">
                  {compareMode ? 'Compare Split' : 'Granite / Original Room'}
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
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6">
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
            <canvas
              ref={fullscreenCanvasRef}
              width={1440}
              height={810}
              className="max-w-full max-h-full rounded-xl shadow-2xl aspect-[16/9]"
            />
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
