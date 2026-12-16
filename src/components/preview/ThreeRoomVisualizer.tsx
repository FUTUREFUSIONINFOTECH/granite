import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  GraniteProduct,
  PreviewEnvironment,
  PreviewSurface,
} from '../../types/granite';
import { getStoneTextureDataUrl } from '../../utils/stoneTexture';

export type SlabLayingFormat = 'jumbo' | 'large' | 'classic';
export type LightingPreset = 'Daylight' | 'Warm Evening' | 'Gallery Spot';
export type CameraPreset = 'Wide' | 'Eye Level' | 'Elevated';
type SurfaceRole = 'floor' | 'stair' | 'wall' | 'countertop';

export interface ThreeRoomVisualizerHandle {
  captureDataUrl: (mime?: 'image/png' | 'image/jpeg', quality?: number) => string | null;
  resetCamera: () => void;
}

export interface ThreeRoomVisualizerProps {
  environment: Exclude<PreviewEnvironment, 'Custom Space'>;
  surface: PreviewSurface;
  product: GraniteProduct;
  compareMode: boolean;
  comparedProduct: GraniteProduct;
  beforeAfterMode: boolean;
  splitPercent: number;
  slabFormat: SlabLayingFormat;
  slabScale: number;
  groutVisible: boolean;
  lighting: LightingPreset;
  viewAngle: CameraPreset;
  zoom: number;
  compact?: boolean;
  className?: string;
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/**
 * Scales BoxGeometry UVs to physical world meters so 1 UV unit = 1 meter
 * across every stair tread, riser, floor, countertop, and feature wall.
 */
function applyMetricBoxUVs(
  geometry: THREE.BoxGeometry,
  w: number,
  h: number,
  d: number
): THREE.BoxGeometry {
  const uv = geometry.attributes.uv;
  const norm = geometry.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (ny > 0.5) {
      uv.setXY(i, u * w, v * d);
    } else if (nx > 0.5) {
      uv.setXY(i, u * d, v * h);
    } else {
      uv.setXY(i, u * w, v * h);
    }
  }
  uv.needsUpdate = true;
  return geometry;
}

function createBox(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  metricUV = false
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (metricUV) applyMetricBoxUVs(geo, w, h, d);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.defaultMaterial = material;
  return mesh;
}

function getTargetRolesForSurface(
  env: Exclude<PreviewEnvironment, 'Custom Space'>,
  surface: PreviewSurface
): Set<SurfaceRole> {
  if (surface === 'Staircase') {
    return new Set<SurfaceRole>(['stair']);
  }
  if (surface === 'Kitchen Countertop') {
    return new Set<SurfaceRole>(['countertop']);
  }
  if (
    surface === 'Selected Wall Areas' ||
    surface === 'Kitchen Wall' ||
    surface === 'Bathroom Wall'
  ) {
    return new Set<SurfaceRole>(['wall']);
  }
  if (surface === 'Customizable Surfaces') {
    if (env === 'Kitchen') return new Set<SurfaceRole>(['countertop']);
    if (env === 'Staircase') return new Set<SurfaceRole>(['stair']);
    return new Set<SurfaceRole>(['floor']);
  }
  return new Set<SurfaceRole>(['floor']);
}

interface CameraPresetTransform {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
}

function getCameraTransform(
  env: Exclude<PreviewEnvironment, 'Custom Space'>,
  preset: CameraPreset
): CameraPresetTransform {
  switch (env) {
    case 'Staircase':
      if (preset === 'Eye Level') {
        return { pos: [1.55, 1.55, 4.65], target: [0.3, 1.02, 0.25], fov: 43 };
      }
      if (preset === 'Elevated') {
        return { pos: [2.45, 3.25, 4.5], target: [0.2, 0.95, 0.15], fov: 45 };
      }
      return { pos: [2.1, 2.05, 4.9], target: [0.25, 1.02, 0.25], fov: 44 };

    case 'Kitchen':
      if (preset === 'Eye Level') {
        return { pos: [0.0, 1.5, 4.45], target: [0.0, 0.95, 0.1], fov: 43 };
      }
      if (preset === 'Elevated') {
        return { pos: [2.6, 2.95, 4.6], target: [0.0, 0.85, -0.2], fov: 45 };
      }
      return { pos: [2.35, 1.85, 4.75], target: [-0.15, 0.9, -0.35], fov: 44 };

    case 'Bathroom':
      if (preset === 'Eye Level') {
        return { pos: [0.4, 1.48, 4.4], target: [-0.25, 0.85, -0.6], fov: 45 };
      }
      if (preset === 'Elevated') {
        return { pos: [2.1, 2.9, 4.35], target: [-0.2, 0.75, -0.7], fov: 46 };
      }
      return { pos: [1.6, 1.8, 4.7], target: [-0.2, 0.82, -0.65], fov: 45 };

    case 'Bedroom':
      if (preset === 'Eye Level') {
        return { pos: [1.35, 1.45, 4.55], target: [0.0, 0.75, -0.4], fov: 45 };
      }
      if (preset === 'Elevated') {
        return { pos: [2.5, 2.95, 4.45], target: [0.0, 0.7, -0.5], fov: 46 };
      }
      return { pos: [2.15, 1.8, 4.75], target: [0.0, 0.75, -0.45], fov: 45 };

    case 'Hall':
    case 'Living Room':
      if (preset === 'Eye Level') {
        return { pos: [-0.35, 1.5, 5.2], target: [0.0, 0.95, -0.8], fov: 46 };
      }
      if (preset === 'Elevated') {
        return { pos: [-1.8, 3.2, 5.2], target: [0.15, 0.8, -0.6], fov: 47 };
      }
      return { pos: [-1.25, 1.9, 5.45], target: [0.15, 0.95, -0.7], fov: 46 };

    case 'Office':
    case 'Commercial Shop':
    case 'Showroom':
    default:
      if (preset === 'Eye Level') {
        return { pos: [0.25, 1.48, 4.8], target: [0.0, 0.9, -0.5], fov: 45 };
      }
      if (preset === 'Elevated') {
        return { pos: [2.3, 2.95, 4.7], target: [0.0, 0.85, -0.5], fov: 46 };
      }
      return { pos: [1.95, 1.85, 5.0], target: [0.0, 0.85, -0.45], fov: 45 };
  }
}

function createGardenBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#D7E8F4');
    sky.addColorStop(0.54, '#EEF4EE');
    sky.addColorStop(0.58, '#8BA879');
    sky.addColorStop(1, '#556B47');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 512, 512);

    // Sunlit soft architectural garden canopy bokeh
    const foliageColors = ['#6D8C58', '#83A16A', '#4E6640', '#A3BA85'];
    for (let i = 0; i < 42; i++) {
      const fx = ((i * 89) % 512);
      const fy = 220 + ((i * 53) % 210);
      const fr = 28 + ((i * 19) % 44);
      ctx.fillStyle = foliageColors[i % foliageColors.length];
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createWoodCanvasTexture(baseHex: string, grainHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 3) {
      ctx.fillStyle = grainHex;
      ctx.globalAlpha = 0.04 + ((y * 7) % 10) * 0.008;
      ctx.fillRect(0, y, 512, 1.5);
    }
    ctx.globalAlpha = 0.08;
    for (let p = 0; p < 512; p += 128) {
      ctx.fillStyle = '#2B1D12';
      ctx.fillRect(0, p, 512, 1.5);
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createRugCanvasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#D6CBB9';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(92,80,66,0.09)' : 'rgba(255,255,255,0.12)';
      ctx.fillRect(0, y, 256, 2);
    }
    for (let x = 0; x < 256; x += 6) {
      ctx.fillStyle = 'rgba(110,98,82,0.06)';
      ctx.fillRect(x, 0, 2, 256);
    }
    ctx.strokeStyle = 'rgba(120,104,88,0.22)';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 236, 236);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createArtCanvasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#EDE8DF';
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = '#C9B99F';
    ctx.beginPath();
    ctx.arc(135, 145, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8B6D4E';
    ctx.fillRect(42, 185, 172, 74);
    ctx.fillStyle = '#3D3730';
    ctx.fillRect(58, 96, 86, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildGraniteMaterialSet(
  product: GraniteProduct,
  stoneImg: HTMLImageElement | undefined,
  slabFormat: SlabLayingFormat,
  slabScale: number,
  groutVisible: boolean,
  maxAnisotropy: number
): {
  material: THREE.MeshPhysicalMaterial;
  dispose: () => void;
} {
  const size = 1024;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rCtx = roughCanvas.getContext('2d');

  const gridCount = slabFormat === 'jumbo' ? 1 : slabFormat === 'large' ? 2 : 4;
  // Physical world span covered by one 1024x1024 repeat so tile patterns & joints read crisply in 3D
  const spanMeters = (slabFormat === 'jumbo' ? 1.65 : 1.62) / slabScale;

  if (aCtx) {
    const cellW = size / gridCount;
    for (let r = 0; r < gridCount; r++) {
      for (let c = 0; c < gridCount; c++) {
        const x = c * cellW;
        const y = r * cellW;
        if (stoneImg && stoneImg.complete && stoneImg.naturalWidth > 0) {
          const sw = stoneImg.naturalWidth;
          const sh = stoneImg.naturalHeight;
          const isJumbo = gridCount === 1;
          const cropRatio = isJumbo ? 0.88 : 0.72;
          const seed = (r * 7 + c * 13) % 6;
          const maxJ = 0.88 - cropRatio;
          const jx = isJumbo ? 0 : ((seed % 3) / 2) * maxJ;
          const jy = isJumbo ? 0 : Math.floor(seed / 3) * maxJ;

          aCtx.save();
          aCtx.translate(x + cellW / 2, y + cellW / 2);
          if (!isJumbo && (r + c * 2) % 3 === 1) {
            aCtx.rotate(Math.PI);
          }
          // Crisp photographic clarity so stone color, veins & crystals stay rich under 3D tone mapping
          aCtx.filter = 'contrast(1.22) saturate(1.26) brightness(0.92)';
          aCtx.drawImage(
            stoneImg,
            sw * (0.06 + jx),
            sh * (0.06 + jy),
            sw * cropRatio,
            sh * cropRatio,
            -cellW / 2 - 0.5,
            -cellW / 2 - 0.5,
            cellW + 1,
            cellW + 1
          );
          aCtx.filter = 'none';
          aCtx.restore();

          if (!isJumbo) {
            const delta = ((r * 3 + c * 5) % 4) - 1.5;
            aCtx.fillStyle =
              delta > 0
                ? `rgba(255,255,255,${(delta * 0.022).toFixed(3)})`
                : `rgba(0,0,0,${(Math.abs(delta) * 0.024).toFixed(3)})`;
            aCtx.fillRect(x, y, cellW, cellW);
          }
        } else {
          // Synchronous procedural crystal fallback while image decodes
          aCtx.fillStyle = product.procedural.baseColor;
          aCtx.fillRect(x, y, cellW, cellW);
          for (let k = 0; k < 220; k++) {
            const px = x + ((k * 73 + r * 31) % Math.max(1, Math.floor(cellW)));
            const py = y + ((k * 47 + c * 29) % Math.max(1, Math.floor(cellW)));
            const pr = 1.5 + (k % 5);
            aCtx.fillStyle = k % 3 === 0 ? product.procedural.accentColor : product.procedural.secondaryColor;
            aCtx.globalAlpha = 0.45;
            aCtx.fillRect(px, py, pr, pr);
          }
          aCtx.globalAlpha = 1;
        }

        if (groutVisible) {
          if (gridCount > 1) {
            // Crisp beveled stone tile edges + visible mortar seam
            const seamW = gridCount === 2 ? 6 : 7;
            aCtx.strokeStyle =
              product.colorFamily === 'Black'
                ? 'rgba(182,188,196,0.74)'
                : 'rgba(18,16,14,0.78)';
            aCtx.lineWidth = seamW;
            aCtx.strokeRect(x, y, cellW, cellW);

            // Subtle top-left bevel highlight & bottom-right shadow inside tile edge
            aCtx.strokeStyle = 'rgba(255,255,255,0.22)';
            aCtx.lineWidth = 1.5;
            aCtx.beginPath();
            aCtx.moveTo(x + seamW * 0.6, y + cellW - seamW * 0.6);
            aCtx.lineTo(x + seamW * 0.6, y + seamW * 0.6);
            aCtx.lineTo(x + cellW - seamW * 0.6, y + seamW * 0.6);
            aCtx.stroke();

            aCtx.strokeStyle = 'rgba(0,0,0,0.32)';
            aCtx.beginPath();
            aCtx.moveTo(x + cellW - seamW * 0.6, y + seamW * 0.6);
            aCtx.lineTo(x + cellW - seamW * 0.6, y + cellW - seamW * 0.6);
            aCtx.lineTo(x + seamW * 0.6, y + cellW - seamW * 0.6);
            aCtx.stroke();
          } else {
            // Subtle bookmatched jumbo slab joint line
            aCtx.strokeStyle =
              product.colorFamily === 'Black'
                ? 'rgba(182,188,196,0.35)'
                : 'rgba(22,20,18,0.38)';
            aCtx.lineWidth = 3;
            aCtx.strokeRect(x, y, cellW, cellW);
          }
        }
      }
    }
  }

  if (bCtx) {
    bCtx.fillStyle = '#929292';
    bCtx.fillRect(0, 0, 512, 512);
    const grainAmt =
      product.finish === 'Flamed'
        ? 46
        : product.finish === 'Leather' || product.finish === 'Brushed'
        ? 28
        : product.finish === 'Honed'
        ? 16
        : 7;
    const imgData = bCtx.getImageData(0, 0, 512, 512);
    const px = imgData.data;
    for (let i = 0; i < px.length; i += 4) {
      const pIdx = i >> 2;
      const hash = Math.sin(pIdx * 12.9898) * 43758.5453;
      const noise = (hash - Math.floor(hash) - 0.5) * grainAmt;
      const val = Math.max(0, Math.min(255, 148 + noise));
      px[i] = val;
      px[i + 1] = val;
      px[i + 2] = val;
      px[i + 3] = 255;
    }
    bCtx.putImageData(imgData, 0, 0);

    if (groutVisible) {
      const bCell = 512 / gridCount;
      bCtx.strokeStyle = '#121212';
      bCtx.lineWidth = gridCount > 1 ? 5 : 2;
      for (let r = 0; r < gridCount; r++) {
        for (let c = 0; c < gridCount; c++) {
          bCtx.strokeRect(c * bCell, r * bCell, bCell, bCell);
        }
      }
    }
  }

  if (rCtx) {
    // Tile faces retain material gloss/satin; mortar seams are completely matte (255)
    rCtx.fillStyle = '#d4d4d4';
    rCtx.fillRect(0, 0, 512, 512);
    if (groutVisible) {
      const rCell = 512 / gridCount;
      rCtx.strokeStyle = '#ffffff';
      rCtx.lineWidth = gridCount > 1 ? 6 : 2;
      for (let r = 0; r < gridCount; r++) {
        for (let c = 0; c < gridCount; c++) {
          rCtx.strokeRect(c * rCell, r * rCell, rCell, rCell);
        }
      }
    }
  }

  const albedoTex = new THREE.CanvasTexture(albedoCanvas);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.wrapS = THREE.RepeatWrapping;
  albedoTex.wrapT = THREE.RepeatWrapping;
  albedoTex.repeat.set(1 / spanMeters, 1 / spanMeters);
  albedoTex.anisotropy = maxAnisotropy;
  albedoTex.needsUpdate = true;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(1 / spanMeters, 1 / spanMeters);
  bumpTex.anisotropy = maxAnisotropy;
  bumpTex.needsUpdate = true;

  const roughnessTex = new THREE.CanvasTexture(roughCanvas);
  roughnessTex.wrapS = THREE.RepeatWrapping;
  roughnessTex.wrapT = THREE.RepeatWrapping;
  roughnessTex.repeat.set(1 / spanMeters, 1 / spanMeters);
  roughnessTex.anisotropy = maxAnisotropy;
  roughnessTex.needsUpdate = true;

  const isPolished = product.finish === 'Polished';
  const isHoned = product.finish === 'Honed';
  const isFlamed = product.finish === 'Flamed';

  const roughness = isPolished ? 0.24 : isHoned ? 0.5 : isFlamed ? 0.84 : 0.62;
  const clearcoat = isPolished ? 0.34 : isHoned ? 0.08 : isFlamed ? 0.0 : 0.04;
  const clearcoatRoughness = isPolished ? 0.14 : isHoned ? 0.36 : 0.46;
  const bumpScale = isPolished ? 0.014 : isHoned ? 0.022 : isFlamed ? 0.042 : 0.03;
  const envMapIntensity =
    product.colorFamily === 'Black'
      ? isPolished
        ? 0.38
        : 0.22
      : isPolished
      ? 0.28
      : 0.16;

  const material = new THREE.MeshPhysicalMaterial({
    map: albedoTex,
    bumpMap: bumpTex,
    bumpScale,
    roughnessMap: roughnessTex,
    roughness,
    metalness: 0.02,
    clearcoat,
    clearcoatRoughness,
    reflectivity: isPolished ? 0.52 : 0.3,
    envMapIntensity,
  });

  return {
    material,
    dispose: () => {
      albedoTex.dispose();
      bumpTex.dispose();
      roughnessTex.dispose();
      material.dispose();
    },
  };
}

export const ThreeRoomVisualizer = forwardRef<ThreeRoomVisualizerHandle, ThreeRoomVisualizerProps>(
  (
    {
      environment,
      surface,
      product,
      compareMode,
      comparedProduct,
      beforeAfterMode,
      splitPercent,
      slabFormat,
      slabScale,
      groutVisible,
      lighting,
      viewAngle,
      zoom,
      compact = false,
      className = '',
    },
    ref
  ) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [imageVersion, setImageVersion] = useState(0);

    const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const propsRef = useRef({
      environment,
      surface,
      product,
      compareMode,
      comparedProduct,
      beforeAfterMode,
      splitPercent,
      slabFormat,
      slabScale,
      groutVisible,
      lighting,
      viewAngle,
      zoom,
    });
    propsRef.current = {
      environment,
      surface,
      product,
      compareMode,
      comparedProduct,
      beforeAfterMode,
      splitPercent,
      slabFormat,
      slabScale,
      groutVisible,
      lighting,
      viewAngle,
      zoom,
    };

    const threeRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      isSoftwareGl: boolean;
      roomGroup: THREE.Group;
      targetMeshes: THREE.Mesh[];
      keyLight: THREE.DirectionalLight;
      hemiLight: THREE.HemisphereLight;
      fillLight: THREE.PointLight;
      spotLight: THREE.SpotLight;
      primaryStone: ReturnType<typeof buildGraniteMaterialSet> | null;
      compareStone: ReturnType<typeof buildGraniteMaterialSet> | null;
      sceneDisposables: (() => void)[];
      animatingCamera: boolean;
      desiredPos: THREE.Vector3;
      desiredTarget: THREE.Vector3;
      desiredFov: number;
      requestRender: () => void;
    } | null>(null);

    // Preload real stone images cleanly
    useEffect(() => {
      [product, comparedProduct].forEach((prod) => {
        if (!prod) return;
        const src = prod.imageUrl || getStoneTextureDataUrl(prod, 512);
        if (!src || imageCacheRef.current.has(src)) return;
        const img = new Image();
        const isExternal =
          /^https?:\/\//i.test(src) &&
          typeof window !== 'undefined' &&
          !src.startsWith(window.location.origin);
        if (isExternal) img.crossOrigin = 'anonymous';
        img.onload = () => {
          imageCacheRef.current.set(src, img);
          setImageVersion((v) => v + 1);
        };
        img.src = src;
      });
    }, [product, comparedProduct]);

    const getCachedStoneImg = (prod: GraniteProduct): HTMLImageElement | undefined => {
      const src = prod.imageUrl || getStoneTextureDataUrl(prod, 512);
      return imageCacheRef.current.get(src);
    };

    // Initialize WebGL renderer, Studio RoomEnvironment, Lighting & OrbitControls once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.94;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#EAE5DC');
      scene.fog = new THREE.Fog('#EAE5DC', 14, 34);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      scene.environmentIntensity = 0.28;
      pmrem.dispose();

      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 180);
      renderer.setSize(w, h, false);

      const initialCam = getCameraTransform(propsRef.current.environment, propsRef.current.viewAngle);
      const camera = new THREE.PerspectiveCamera(initialCam.fov / propsRef.current.zoom, w / h, 0.1, 60);
      camera.position.set(...initialCam.pos);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...initialCam.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.enablePan = !compact;
      controls.minDistance = 1.6;
      controls.maxDistance = 10.5;
      controls.minPolarAngle = 0.25;
      controls.maxPolarAngle = Math.PI / 2 - 0.03;
      controls.update();

      // Balanced architectural 3-point + skylight studio lighting rig (prevents granite washout)
      const hemiLight = new THREE.HemisphereLight(0xeef5ff, 0x8f7d68, 0.48);
      hemiLight.position.set(0, 12, 0);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.28);
      keyLight.position.set(-5.5, 8.5, 5.5);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(isSoftwareGl ? 512 : 1536, isSoftwareGl ? 512 : 1536);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 26;
      keyLight.shadow.camera.left = -7;
      keyLight.shadow.camera.right = 7;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.025;
      scene.add(keyLight);

      const fillLight = new THREE.PointLight(0xffdfb8, 0.55, 16, 1.5);
      fillLight.position.set(2.5, 2.8, 2.2);
      scene.add(fillLight);

      const spotLight = new THREE.SpotLight(0xfff0d6, 0, 18, Math.PI / 4, 0.5, 1.4);
      spotLight.position.set(0.5, 5.2, 2.0);
      scene.add(spotLight);
      scene.add(spotLight.target);

      const roomGroup = new THREE.Group();
      scene.add(roomGroup);

      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let lastTime = performance.now();
      let disposed = false;

      const renderCurrentFrame = () => {
        const state = threeRef.current;
        if (!state) return;
        const p = propsRef.current;
        const roles = getTargetRolesForSurface(p.environment, p.surface);
        const sizeVec = new THREE.Vector2();
        renderer.getSize(sizeVec);

        const applyRolesMaterial = (useCompare: boolean, forceDefault: boolean) => {
          state.targetMeshes.forEach((mesh) => {
            const role = mesh.userData.surfaceRole as SurfaceRole | undefined;
            if (!role || !roles.has(role)) {
              mesh.material = mesh.userData.defaultMaterial;
              return;
            }
            if (forceDefault) {
              mesh.material = mesh.userData.defaultMaterial;
            } else if (useCompare && state.compareStone) {
              mesh.material = state.compareStone.material;
            } else if (state.primaryStone) {
              mesh.material = state.primaryStone.material;
            }
          });
        };

        if (p.compareMode || p.beforeAfterMode) {
          const splitPx = Math.round((p.splitPercent / 100) * sizeVec.x);
          renderer.setScissorTest(true);
          renderer.setViewport(0, 0, sizeVec.x, sizeVec.y);

          // Left half: Selected Granite
          renderer.setScissor(0, 0, Math.max(1, splitPx), sizeVec.y);
          applyRolesMaterial(false, false);
          renderer.render(scene, camera);

          // Right half: Compared Granite or Original Surface
          renderer.setScissor(splitPx, 0, Math.max(1, sizeVec.x - splitPx), sizeVec.y);
          applyRolesMaterial(p.compareMode, p.beforeAfterMode && !p.compareMode);
          renderer.render(scene, camera);

          renderer.setScissorTest(false);
          applyRolesMaterial(false, false);
        } else {
          applyRolesMaterial(false, false);
          renderer.setScissorTest(false);
          renderer.setViewport(0, 0, sizeVec.x, sizeVec.y);
          renderer.render(scene, camera);
        }
      };

      const afterDraw = (cb: () => void) => {
        try {
          const gl = renderer.getContext() as WebGL2RenderingContext;
          if (!gl.fenceSync) {
            frameId = window.setTimeout(cb, 80);
            return;
          }
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (status === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 6);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 75);
            }
          };
          frameId = window.setTimeout(poll, 6);
        } catch {
          frameId = window.setTimeout(cb, 80);
        }
      };

      const requestRender = () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          const now = performance.now();
          const delta = Math.min((now - lastTime) / 1000, 0.08);
          lastTime = now;

          const state = threeRef.current;
          let needsAnotherFrame = false;

          if (state && state.animatingCamera) {
            const lambda = 7.0;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, state.desiredPos.x, lambda, delta);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, state.desiredPos.y, lambda, delta);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, state.desiredPos.z, lambda, delta);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, state.desiredTarget.x, lambda, delta);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, state.desiredTarget.y, lambda, delta);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, state.desiredTarget.z, lambda, delta);
            const nextFov = THREE.MathUtils.damp(camera.fov, state.desiredFov, lambda, delta);
            if (Math.abs(nextFov - camera.fov) > 0.01) {
              camera.fov = nextFov;
              camera.updateProjectionMatrix();
            }

            const distPos = camera.position.distanceTo(state.desiredPos);
            const distTgt = controls.target.distanceTo(state.desiredTarget);
            if (distPos < 0.01 && distTgt < 0.01 && Math.abs(camera.fov - state.desiredFov) < 0.05) {
              camera.position.copy(state.desiredPos);
              controls.target.copy(state.desiredTarget);
              camera.fov = state.desiredFov;
              camera.updateProjectionMatrix();
              state.animatingCamera = false;
            } else {
              needsAnotherFrame = true;
            }
          }

          const didDamp = controls.update();
          if (didDamp && controls.enableDamping) {
            needsAnotherFrame = true;
          }

          renderCurrentFrame();

          const done = () => {
            renderBusy = false;
            if (renderDirty || needsAnotherFrame) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      };

      const onControlStart = () => {
        if (threeRef.current) {
          threeRef.current.animatingCamera = false;
        }
      };
      const onControlChange = () => requestRender();
      controls.addEventListener('start', onControlStart);
      controls.addEventListener('change', onControlChange);

      threeRef.current = {
        renderer,
        scene,
        camera,
        controls,
        isSoftwareGl,
        roomGroup,
        targetMeshes: [],
        keyLight,
        hemiLight,
        fillLight,
        spotLight,
        primaryStone: null,
        compareStone: null,
        sceneDisposables: [],
        animatingCamera: false,
        desiredPos: new THREE.Vector3(...initialCam.pos),
        desiredTarget: new THREE.Vector3(...initialCam.target),
        desiredFov: initialCam.fov / propsRef.current.zoom,
        requestRender,
      };

      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry || disposed) return;
        const cw = Math.max(Math.round(entry.contentRect.width), 100);
        const ch = Math.max(Math.round(entry.contentRect.height), 100);
        camera.aspect = cw / ch;
        camera.updateProjectionMatrix();
        renderer.setSize(cw, ch, false);
        requestRender();
      });
      ro.observe(container);

      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        ro.disconnect();
        controls.removeEventListener('start', onControlStart);
        controls.removeEventListener('change', onControlChange);
        controls.dispose();

        const st = threeRef.current;
        if (st) {
          st.primaryStone?.dispose();
          st.compareStone?.dispose();
          st.sceneDisposables.forEach((fn) => fn());
        }
        envTex.dispose();
        renderer.dispose();
        threeRef.current = null;
      };
    }, [compact]);

    // Build / rebuild 3D architectural environment geometry when `environment` changes
    useEffect(() => {
      const st = threeRef.current;
      if (!st) return;

      st.sceneDisposables.forEach((fn) => fn());
      st.sceneDisposables = [];
      while (st.roomGroup.children.length > 0) {
        st.roomGroup.remove(st.roomGroup.children[0]);
      }
      st.targetMeshes = [];

      const { roomGroup, isSoftwareGl } = st;
      const trackDisposable = <T extends { dispose: () => void }>(item: T): T => {
        st.sceneDisposables.push(() => item.dispose());
        return item;
      };

      const woodTex = trackDisposable(createWoodCanvasTexture('#BA8E62', '#8B623D'));
      woodTex.anisotropy = st.renderer.capabilities.getMaxAnisotropy();
      const oakMat = trackDisposable(
        new THREE.MeshStandardMaterial({
          map: woodTex,
          roughness: 0.48,
          metalness: 0.02,
        })
      );
      const darkWalnutMat = trackDisposable(
        new THREE.MeshStandardMaterial({
          map: woodTex,
          color: 0x7a5c43,
          roughness: 0.44,
          metalness: 0.04,
        })
      );
      const plasterWallMat = trackDisposable(
        new THREE.MeshStandardMaterial({ color: 0xf1ede5, roughness: 0.86, metalness: 0.0 })
      );
      const accentPlasterMat = trackDisposable(
        new THREE.MeshStandardMaterial({ color: 0xe4ded2, roughness: 0.84, metalness: 0.0 })
      );
      const baseTerrazzoMat = trackDisposable(
        new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.42, metalness: 0.02 })
      );
      const blackSteelMat = trackDisposable(
        new THREE.MeshStandardMaterial({ color: 0x202224, roughness: 0.32, metalness: 0.82 })
      );
      const brushedSteelMat = trackDisposable(
        new THREE.MeshStandardMaterial({ color: 0xbac0c5, roughness: 0.22, metalness: 0.92 })
      );
      const brassMat = trackDisposable(
        new THREE.MeshStandardMaterial({ color: 0xc59f5c, roughness: 0.28, metalness: 0.88 })
      );
      const glassMat = trackDisposable(
        new THREE.MeshPhysicalMaterial({
          color: 0xdff2f5,
          roughness: 0.06,
          metalness: 0.0,
          transmission: isSoftwareGl ? 0 : 0.86,
          transparent: isSoftwareGl,
          opacity: isSoftwareGl ? 0.34 : 1.0,
          ior: 1.5,
          thickness: 0.08,
          depthWrite: !isSoftwareGl,
        })
      );
      const rugTex = trackDisposable(createRugCanvasTexture());
      const rugMat = trackDisposable(
        new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.94, metalness: 0.0 })
      );
      const ceramicMat = trackDisposable(
        new THREE.MeshStandardMaterial({ color: 0xf7f5f0, roughness: 0.2, metalness: 0.04 })
      );
      const foliageMat = trackDisposable(
        new THREE.MeshStandardMaterial({ color: 0x45633a, roughness: 0.68, metalness: 0.0 })
      );
      const gardenTex = trackDisposable(createGardenBackdropTexture());
      const gardenBackdropMat = trackDisposable(
        new THREE.MeshBasicMaterial({ map: gardenTex })
      );
      const warmGlowMat = trackDisposable(
        new THREE.MeshStandardMaterial({
          color: 0xfff3d8,
          emissive: 0xffd28e,
          emissiveIntensity: 1.25,
          roughness: 0.3,
        })
      );
      const artTex = trackDisposable(createArtCanvasTexture());
      const artMat = trackDisposable(
        new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.78 })
      );

      const addTargetedMesh = (
        w: number,
        h: number,
        d: number,
        pos: [number, number, number],
        role: SurfaceRole,
        defaultMat: THREE.Material,
        cast = true
      ): THREE.Mesh => {
        const mesh = createBox(w, h, d, defaultMat, true);
        mesh.position.set(...pos);
        mesh.castShadow = cast;
        mesh.receiveShadow = true;
        mesh.userData.surfaceRole = role;
        roomGroup.add(mesh);
        st.targetMeshes.push(mesh);
        st.sceneDisposables.push(() => mesh.geometry.dispose());
        return mesh;
      };

      const addStaticBox = (
        w: number,
        h: number,
        d: number,
        pos: [number, number, number],
        mat: THREE.Material,
        cast = true
      ): THREE.Mesh => {
        const mesh = createBox(w, h, d, mat, false);
        mesh.position.set(...pos);
        mesh.castShadow = cast;
        mesh.receiveShadow = true;
        roomGroup.add(mesh);
        st.sceneDisposables.push(() => mesh.geometry.dispose());
        return mesh;
      };

      const addGardenWindowWall = (
        x: number,
        yCenter: number,
        zCenter: number,
        lengthZ: number,
        heightY: number,
        rotY = Math.PI / 2
      ) => {
        const winGroup = new THREE.Group();
        winGroup.position.set(x, yCenter, zCenter);
        winGroup.rotation.y = rotY;

        // Exterior garden backdrop slightly behind window
        const bgGeo = trackDisposable(new THREE.PlaneGeometry(lengthZ + 1.2, heightY + 0.6));
        const bgMesh = new THREE.Mesh(bgGeo, gardenBackdropMat);
        bgMesh.position.set(0, 0, -0.45);
        winGroup.add(bgMesh);

        // Glass pane
        const gGeo = trackDisposable(new THREE.PlaneGeometry(lengthZ, heightY));
        const gMesh = new THREE.Mesh(gGeo, glassMat);
        gMesh.renderOrder = 4;
        winGroup.add(gMesh);

        // Black steel mullions
        const cols = 4;
        for (let c = 0; c <= cols; c++) {
          const mx = -lengthZ / 2 + (c / cols) * lengthZ;
          const mGeo = trackDisposable(new THREE.BoxGeometry(0.055, heightY, 0.07));
          const m = new THREE.Mesh(mGeo, blackSteelMat);
          m.position.set(mx, 0, 0);
          m.castShadow = true;
          winGroup.add(m);
        }
        const rows = 3;
        for (let r = 0; r <= rows; r++) {
          const my = -heightY / 2 + (r / rows) * heightY;
          const hGeo = trackDisposable(new THREE.BoxGeometry(lengthZ, 0.05, 0.07));
          const hBar = new THREE.Mesh(hGeo, blackSteelMat);
          hBar.position.set(0, my, 0);
          hBar.castShadow = true;
          winGroup.add(hBar);
        }
        roomGroup.add(winGroup);
      };

      const addPlantPot = (x: number, yBase: number, z: number, scale = 1) => {
        const plant = new THREE.Group();
        plant.position.set(x, yBase, z);
        plant.scale.setScalar(scale);

        const potGeo = trackDisposable(new THREE.CylinderGeometry(0.24, 0.17, 0.44, 24));
        const pot = new THREE.Mesh(potGeo, ceramicMat);
        pot.position.y = 0.22;
        pot.castShadow = true;
        pot.receiveShadow = true;
        plant.add(pot);

        const stemGeo = trackDisposable(new THREE.CylinderGeometry(0.025, 0.032, 0.9, 10));
        const stem = new THREE.Mesh(stemGeo, darkWalnutMat);
        stem.position.y = 0.72;
        stem.castShadow = true;
        plant.add(stem);

        const leafGeo = trackDisposable(new THREE.SphereGeometry(0.16, 12, 10));
        const offsets: [number, number, number, number][] = [
          [0, 1.24, 0, 1.1],
          [0.18, 1.08, 0.12, 0.85],
          [-0.19, 1.12, 0.08, 0.88],
          [0.08, 0.98, -0.18, 0.82],
          [-0.12, 0.96, -0.15, 0.78],
        ];
        offsets.forEach(([lx, ly, lz, ls]) => {
          const leaf = new THREE.Mesh(leafGeo, foliageMat);
          leaf.position.set(lx, ly, lz);
          leaf.scale.set(ls, ls * 0.65, ls);
          leaf.castShadow = true;
          plant.add(leaf);
        });

        roomGroup.add(plant);
      };

      if (environment === 'Staircase') {
        // Lower foyer floor + subfloor
        addTargetedMesh(11.0, 0.12, 10.5, [0, -0.06, 0], 'floor', baseTerrazzoMat, false);

        // Right & back sunlit architectural plaster walls
        addStaticBox(0.2, 5.5, 10.5, [5.6, 2.75, 0], plasterWallMat, false);
        addStaticBox(11.5, 5.5, 0.2, [0, 2.75, -4.4], plasterWallMat, false);

        // Feature stair wall (supports 'Selected Wall Areas')
        addTargetedMesh(4.4, 5.2, 0.16, [0.4, 2.6, -2.5], 'wall', accentPlasterMat, true);

        // Left double-height black steel garden window wall (casts natural cross-light across granite treads)
        addGardenWindowWall(-4.2, 2.65, 0.3, 8.8, 5.2, Math.PI / 2);

        // Build 12 architectural 3D steps with overhanging bullnose tread, vertical riser, and crisp nosing bevel
        const numSteps = 12;
        const stepRise = 0.185;
        const stepRun = 0.32;
        const treadWidth = 1.62;
        const startX = 0.85;
        const startZ = 2.05;

        for (let i = 0; i < numSteps; i++) {
          const yTop = (i + 1) * stepRise;
          const zCenter = startZ - i * stepRun;

          // Recessed vertical riser
          addTargetedMesh(
            treadWidth - 0.02,
            stepRise,
            0.04,
            [startX, yTop - stepRise / 2, zCenter + stepRun / 2 - 0.02],
            'stair',
            oakMat,
            true
          );

          // Overhanging tread slab (+2.8cm bullnose overhang)
          addTargetedMesh(
            treadWidth,
            0.045,
            stepRun + 0.032,
            [startX, yTop - 0.022, zCenter],
            'stair',
            oakMat,
            true
          );

          // Architectural stepped plaster stringer support below each tread
          addStaticBox(
            treadWidth - 0.1,
            yTop - stepRise + 0.02,
            stepRun,
            [startX, (yTop - stepRise) / 2, zCenter],
            plasterWallMat,
            true
          );
        }

        // Upper architectural mezzanine landing
        const topY = numSteps * stepRise;
        const topZ = startZ - numSteps * stepRun - 0.9;
        addTargetedMesh(4.6, 0.16, 2.2, [0.1, topY - 0.08, topZ], 'stair', oakMat, true);

        // Frameless glass balustrade + oak handrail + stainless steel standoffs
        const railLength = Math.hypot(numSteps * stepRun, numSteps * stepRise);
        const railPitch = Math.atan2(numSteps * stepRise, numSteps * stepRun);
        const railMidY = (numSteps * stepRise) / 2 + 0.56;
        const railMidZ = startZ - (numSteps * stepRun) / 2 + 0.08;

        const glassBalustradeGeo = trackDisposable(new THREE.BoxGeometry(0.022, 0.96, railLength));
        const glassBalustrade = new THREE.Mesh(glassBalustradeGeo, glassMat);
        glassBalustrade.position.set(startX - treadWidth / 2 + 0.03, railMidY, railMidZ);
        glassBalustrade.rotation.x = railPitch;
        glassBalustrade.renderOrder = 6;
        roomGroup.add(glassBalustrade);

        const handrailGeo = trackDisposable(new THREE.BoxGeometry(0.065, 0.055, railLength + 0.14));
        const handrail = new THREE.Mesh(handrailGeo, oakMat);
        handrail.position.set(startX - treadWidth / 2 + 0.03, railMidY + 0.49, railMidZ);
        handrail.rotation.x = railPitch;
        handrail.castShadow = true;
        roomGroup.add(handrail);

        // Brushed stainless steel glass standoffs along step sides
        for (let s = 0; s < numSteps; s += 2) {
          const sy = (s + 0.7) * stepRise + 0.12;
          const sz = startZ - s * stepRun;
          const pinGeo = trackDisposable(new THREE.CylinderGeometry(0.02, 0.02, 0.07, 12));
          const pin = new THREE.Mesh(pinGeo, brushedSteelMat);
          pin.rotation.z = Math.PI / 2;
          pin.position.set(startX - treadWidth / 2 + 0.02, sy, sz);
          roomGroup.add(pin);
        }

        // Foreground rug, lounge bench & indoor planter on left for architectural scale
        addStaticBox(2.2, 0.018, 2.8, [-2.2, 0.009, 0.65], rugMat, false);
        // Sculpted oak bench seat + 2 architectural slab legs
        addStaticBox(1.5, 0.07, 0.52, [-2.2, 0.45, -0.5], oakMat, true);
        addStaticBox(0.1, 0.42, 0.48, [-2.85, 0.21, -0.5], oakMat, true);
        addStaticBox(0.1, 0.42, 0.48, [-1.55, 0.21, -0.5], oakMat, true);
        addPlantPot(-1.1, 0, -1.85, 1.05);
      } else if (environment === 'Kitchen') {
        addTargetedMesh(10.5, 0.12, 9.5, [0, -0.06, 0], 'floor', baseTerrazzoMat, false);
        addStaticBox(10.5, 4.2, 0.2, [0, 2.1, -3.5], plasterWallMat, false);
        addStaticBox(0.2, 4.2, 9.5, [-4.8, 2.1, 0], plasterWallMat, false);
        addGardenWindowWall(4.4, 2.1, 0, 8.8, 4.0, -Math.PI / 2);

        // Rear lower & upper cabinetry + backlit stone backsplash ('wall' role)
        addStaticBox(5.6, 0.9, 0.7, [-0.5, 0.45, -3.05], darkWalnutMat, true);
        addStaticBox(5.6, 0.05, 0.72, [-0.5, 0.925, -3.05], ceramicMat, true);
        addTargetedMesh(5.5, 1.05, 0.06, [-0.5, 1.48, -3.37], 'wall', accentPlasterMat, true);
        addStaticBox(5.6, 1.1, 0.42, [-0.5, 2.55, -3.19], darkWalnutMat, true);

        // Architectural Waterfall Kitchen Island ('countertop' role)
        // Island oak cabinetry core
        addStaticBox(2.84, 0.88, 1.06, [0, 0.44, 0.1], darkWalnutMat, true);
        // Horizontal Island Top Slab
        addTargetedMesh(3.04, 0.055, 1.24, [0, 0.91, 0.1], 'countertop', ceramicMat, true);
        // Mitered Waterfall Left & Right Panels
        addTargetedMesh(0.055, 0.91, 1.24, [-1.49, 0.455, 0.1], 'countertop', ceramicMat, true);
        addTargetedMesh(0.055, 0.91, 1.24, [1.49, 0.455, 0.1], 'countertop', ceramicMat, true);

        // Recessed undermount sink + matte black arched faucet
        addStaticBox(0.76, 0.015, 0.48, [-0.35, 0.935, 0.1], brushedSteelMat, false);
        const faucetStemGeo = trackDisposable(new THREE.CylinderGeometry(0.018, 0.022, 0.34, 12));
        const faucetStem = new THREE.Mesh(faucetStemGeo, blackSteelMat);
        faucetStem.position.set(-0.35, 1.11, -0.18);
        faucetStem.castShadow = true;
        roomGroup.add(faucetStem);
        const faucetSpoutGeo = trackDisposable(new THREE.TorusGeometry(0.1, 0.015, 10, 18, Math.PI));
        const faucetSpout = new THREE.Mesh(faucetSpoutGeo, blackSteelMat);
        faucetSpout.position.set(-0.35, 1.26, -0.08);
        faucetSpout.rotation.y = Math.PI / 2;
        roomGroup.add(faucetSpout);

        // 3 Bar stools along island foreground
        [-0.95, 0, 0.95].forEach((sx) => {
          addStaticBox(0.42, 0.06, 0.38, [sx, 0.65, 0.95], oakMat, true);
          addStaticBox(0.03, 0.64, 0.03, [sx - 0.17, 0.32, 0.8], blackSteelMat, true);
          addStaticBox(0.03, 0.64, 0.03, [sx + 0.17, 0.32, 0.8], blackSteelMat, true);
          addStaticBox(0.03, 0.64, 0.03, [sx - 0.17, 0.32, 1.1], blackSteelMat, true);
          addStaticBox(0.03, 0.64, 0.03, [sx + 0.17, 0.32, 1.1], blackSteelMat, true);
        });

        // Warm pendant globe lights over island
        [-0.75, 0.75].forEach((px) => {
          addStaticBox(0.015, 1.2, 0.015, [px, 2.75, 0.1], blackSteelMat, false);
          const globeGeo = trackDisposable(new THREE.SphereGeometry(0.11, 16, 14));
          const globe = new THREE.Mesh(globeGeo, warmGlowMat);
          globe.position.set(px, 2.12, 0.1);
          roomGroup.add(globe);
        });
      } else if (environment === 'Bathroom') {
        addTargetedMesh(9.0, 0.12, 8.5, [0, -0.06, 0], 'floor', baseTerrazzoMat, false);
        addStaticBox(9.0, 4.0, 0.2, [0, 2.0, -3.2], plasterWallMat, false);
        // Feature vanity/shower stone wall ('wall' role)
        addTargetedMesh(0.14, 3.8, 7.6, [-3.6, 1.9, -0.1], 'wall', accentPlasterMat, true);
        addGardenWindowWall(3.8, 2.0, -0.4, 7.2, 3.8, -Math.PI / 2);

        // Floating oak double vanity + vessel sinks + backlit round mirror
        addStaticBox(0.62, 0.56, 2.3, [-3.18, 0.72, -0.35], darkWalnutMat, true);
        addStaticBox(0.65, 0.05, 2.34, [-3.18, 1.02, -0.35], ceramicMat, true);
        [-0.95, 0.25].forEach((sz) => {
          const basinGeo = trackDisposable(new THREE.CylinderGeometry(0.24, 0.2, 0.13, 24));
          const basin = new THREE.Mesh(basinGeo, ceramicMat);
          basin.position.set(-3.14, 1.11, sz);
          basin.castShadow = true;
          roomGroup.add(basin);
        });
        const mirrorGeo = trackDisposable(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 32));
        const mirror = new THREE.Mesh(mirrorGeo, warmGlowMat);
        mirror.rotation.z = Math.PI / 2;
        mirror.position.set(-3.5, 1.95, -0.35);
        roomGroup.add(mirror);

        // Freestanding soaking tub
        const tubOuterGeo = trackDisposable(new THREE.CylinderGeometry(0.68, 0.56, 0.58, 32));
        const tubOuter = new THREE.Mesh(tubOuterGeo, ceramicMat);
        tubOuter.scale.set(1.38, 1, 0.84);
        tubOuter.position.set(0.35, 0.29, -1.35);
        tubOuter.castShadow = true;
        tubOuter.receiveShadow = true;
        roomGroup.add(tubOuter);

        // Walk-in frameless glass shower partition + linen bath mat
        const showerGlassGeo = trackDisposable(new THREE.BoxGeometry(0.03, 2.4, 1.7));
        const showerGlass = new THREE.Mesh(showerGlassGeo, glassMat);
        showerGlass.position.set(-1.35, 1.2, -2.25);
        showerGlass.renderOrder = 5;
        roomGroup.add(showerGlass);
        addStaticBox(0.04, 2.4, 0.05, [-1.35, 1.2, -1.4], brassMat, true);
        addStaticBox(1.5, 0.02, 0.9, [-1.75, 0.01, -0.25], rugMat, false);
        addPlantPot(2.2, 0, -2.15, 0.92);
      } else if (environment === 'Bedroom') {
        addTargetedMesh(10.0, 0.12, 9.5, [0, -0.06, 0], 'floor', oakMat, false);
        addTargetedMesh(9.8, 4.0, 0.16, [0, 2.0, -3.4], 'wall', plasterWallMat, true);
        addStaticBox(0.2, 4.0, 9.5, [-4.5, 2.0, 0], plasterWallMat, false);
        addGardenWindowWall(4.2, 2.0, -0.2, 8.2, 3.8, -Math.PI / 2);

        // Woven area rug under bed
        addStaticBox(3.4, 0.018, 3.2, [0, 0.009, -0.85], rugMat, false);

        // Platform upholstered bed + tufted headboard + layered bedding + pillows
        addStaticBox(2.2, 0.22, 2.35, [0, 0.11, -1.65], darkWalnutMat, true);
        addStaticBox(2.05, 0.28, 2.2, [0, 0.36, -1.65], ceramicMat, true);
        addStaticBox(2.45, 1.15, 0.16, [0, 0.68, -2.9], accentPlasterMat, true);
        addStaticBox(2.06, 0.14, 1.35, [0, 0.45, -1.2], rugMat, true);
        [-0.48, 0.48].forEach((px) => {
          addStaticBox(0.72, 0.14, 0.42, [px, 0.56, -2.5], ceramicMat, true);
        });

        // Twin oak nightstands + glowing warm globe lamps
        [-1.62, 1.62].forEach((nx) => {
          addStaticBox(0.62, 0.42, 0.48, [nx, 0.24, -2.6], darkWalnutMat, true);
          const lampGeo = trackDisposable(new THREE.SphereGeometry(0.11, 16, 14));
          const lamp = new THREE.Mesh(lampGeo, warmGlowMat);
          lamp.position.set(nx, 0.57, -2.6);
          roomGroup.add(lamp);
        });
        addPlantPot(2.7, 0, -2.4, 0.95);
      } else {
        // Hall / Living Room / Office / Commercial Shop / Showroom
        addTargetedMesh(11.0, 0.12, 10.5, [0, -0.06, 0], 'floor', baseTerrazzoMat, false);
        addStaticBox(11.0, 4.8, 0.2, [0, 2.4, -3.9], plasterWallMat, false);
        addTargetedMesh(0.16, 4.8, 9.5, [-4.35, 2.4, 0], 'wall', accentPlasterMat, true);
        addGardenWindowWall(4.35, 2.4, -0.2, 9.2, 4.6, -Math.PI / 2);

        // Exposed oak ceiling beams
        [-2.2, -0.2, 1.8].forEach((bz) => {
          addStaticBox(8.6, 0.18, 0.22, [0, 4.55, bz], oakMat, true);
        });

        // Left framed architectural artwork + console table or Showroom display monoliths
        addStaticBox(0.06, 1.45, 1.15, [-4.22, 2.05, -0.5], artMat, true);
        addStaticBox(0.54, 0.07, 1.85, [-3.75, 0.78, -0.5], oakMat, true);
        addStaticBox(0.5, 0.74, 0.1, [-3.75, 0.37, -1.32], oakMat, true);
        addStaticBox(0.5, 0.74, 0.1, [-3.75, 0.37, 0.32], oakMat, true);

        // Woven center rug
        addStaticBox(3.4, 0.018, 2.5, [0.45, 0.009, -0.45], rugMat, false);

        if (environment === 'Commercial Shop' || environment === 'Showroom' || environment === 'Office') {
          // Monolithic Reception / Executive Stone Desk ('countertop' role!)
          addStaticBox(2.4, 0.88, 0.78, [0.35, 0.44, -0.7], darkWalnutMat, true);
          addTargetedMesh(2.56, 0.07, 0.92, [0.35, 0.915, -0.7], 'countertop', ceramicMat, true);
          addTargetedMesh(0.07, 0.92, 0.92, [-0.89, 0.46, -0.7], 'countertop', ceramicMat, true);
        } else {
          // Modern lounge sofa + stone coffee table
          addStaticBox(2.3, 0.36, 0.95, [0.65, 0.2, -1.6], rugMat, true);
          addStaticBox(2.3, 0.55, 0.2, [0.65, 0.55, -2.0], rugMat, true);
          addTargetedMesh(1.3, 0.06, 0.75, [0.65, 0.34, -0.35], 'countertop', oakMat, true);
          addStaticBox(0.8, 0.28, 0.5, [0.65, 0.14, -0.35], blackSteelMat, true);
        }

        // Vase & table lamp on console
        const vaseGeo = trackDisposable(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 18));
        const vase = new THREE.Mesh(vaseGeo, ceramicMat);
        vase.position.set(-3.72, 0.98, -0.88);
        vase.castShadow = true;
        roomGroup.add(vase);

        const lampShadeGeo = trackDisposable(new THREE.CylinderGeometry(0.14, 0.17, 0.22, 18));
        const lampShade = new THREE.Mesh(lampShadeGeo, warmGlowMat);
        lampShade.position.set(-3.72, 1.06, 0.05);
        roomGroup.add(lampShade);

        addPlantPot(2.85, 0, -2.4, 1.1);
      }

      // Snap/animate camera to new room view
      const camPreset = getCameraTransform(environment, propsRef.current.viewAngle);
      st.desiredPos.set(...camPreset.pos);
      st.desiredTarget.set(...camPreset.target);
      st.desiredFov = camPreset.fov / propsRef.current.zoom;
      st.camera.position.copy(st.desiredPos);
      st.controls.target.copy(st.desiredTarget);
      st.camera.fov = st.desiredFov;
      st.camera.updateProjectionMatrix();
      st.controls.update();
      st.animatingCamera = false;
      st.requestRender();
    }, [environment]);

    // Smoothly transition camera preset / zoom changes
    useEffect(() => {
      const st = threeRef.current;
      if (!st) return;
      const preset = getCameraTransform(environment, viewAngle);
      st.desiredPos.set(...preset.pos);
      st.desiredTarget.set(...preset.target);
      st.desiredFov = preset.fov / zoom;
      st.animatingCamera = true;
      st.requestRender();
    }, [viewAngle, zoom]);

    // Update lighting rig preset cleanly
    useEffect(() => {
      const st = threeRef.current;
      if (!st) return;
      if (lighting === 'Warm Evening') {
        st.keyLight.color.setHex(0xffc98c);
        st.keyLight.intensity = 0.88;
        st.hemiLight.color.setHex(0x6b7794);
        st.hemiLight.groundColor.setHex(0x705136);
        st.hemiLight.intensity = 0.36;
        st.fillLight.color.setHex(0xffb86c);
        st.fillLight.intensity = 1.45;
        st.spotLight.intensity = 0.45;
        st.renderer.toneMappingExposure = 0.92;
      } else if (lighting === 'Gallery Spot') {
        st.keyLight.color.setHex(0xffffff);
        st.keyLight.intensity = 0.55;
        st.hemiLight.color.setHex(0xa8b4c4);
        st.hemiLight.groundColor.setHex(0x4f4944);
        st.hemiLight.intensity = 0.28;
        st.fillLight.intensity = 0.35;
        st.spotLight.intensity = 2.8;
        st.renderer.toneMappingExposure = 0.95;
      } else {
        st.keyLight.color.setHex(0xfff5e4);
        st.keyLight.intensity = 1.28;
        st.hemiLight.color.setHex(0xeef5ff);
        st.hemiLight.groundColor.setHex(0x8f7d68);
        st.hemiLight.intensity = 0.48;
        st.fillLight.color.setHex(0xffdfb8);
        st.fillLight.intensity = 0.55;
        st.spotLight.intensity = 0;
        st.renderer.toneMappingExposure = 0.94;
      }
      st.requestRender();
    }, [lighting]);

    // Rebuild PBR Granite materials whenever selected slab, format, scale, grout, or image load changes
    useEffect(() => {
      const st = threeRef.current;
      if (!st) return;
      const maxAniso = st.renderer.capabilities.getMaxAnisotropy();

      st.primaryStone?.dispose();
      st.primaryStone = buildGraniteMaterialSet(
        product,
        getCachedStoneImg(product),
        slabFormat,
        slabScale,
        groutVisible,
        maxAniso
      );

      st.compareStone?.dispose();
      st.compareStone = compareMode
        ? buildGraniteMaterialSet(
            comparedProduct,
            getCachedStoneImg(comparedProduct),
            slabFormat,
            slabScale,
            groutVisible,
            maxAniso
          )
        : null;

      st.requestRender();
    }, [
      product,
      comparedProduct,
      compareMode,
      slabFormat,
      slabScale,
      groutVisible,
      environment,
      surface,
      imageVersion,
    ]);

    // Re-render cleanly when compare split or before/after changes
    useEffect(() => {
      threeRef.current?.requestRender();
    }, [beforeAfterMode, splitPercent]);

    useImperativeHandle(ref, () => ({
      captureDataUrl: (mime = 'image/png', quality = 0.92) => {
        const st = threeRef.current;
        if (!st) return null;
        const p = propsRef.current;
        const roles = getTargetRolesForSurface(p.environment, p.surface);
        const sizeVec = new THREE.Vector2();
        st.renderer.getSize(sizeVec);

        const setRoleMat = (useCompare: boolean, forceDefault: boolean) => {
          st.targetMeshes.forEach((mesh) => {
            const role = mesh.userData.surfaceRole as SurfaceRole | undefined;
            if (!role || !roles.has(role)) {
              mesh.material = mesh.userData.defaultMaterial;
              return;
            }
            if (forceDefault) {
              mesh.material = mesh.userData.defaultMaterial;
            } else if (useCompare && st.compareStone) {
              mesh.material = st.compareStone.material;
            } else if (st.primaryStone) {
              mesh.material = st.primaryStone.material;
            }
          });
        };

        if (p.compareMode || p.beforeAfterMode) {
          const splitPx = Math.round((p.splitPercent / 100) * sizeVec.x);
          st.renderer.setScissorTest(true);
          st.renderer.setViewport(0, 0, sizeVec.x, sizeVec.y);
          st.renderer.setScissor(0, 0, Math.max(1, splitPx), sizeVec.y);
          setRoleMat(false, false);
          st.renderer.render(st.scene, st.camera);
          st.renderer.setScissor(splitPx, 0, Math.max(1, sizeVec.x - splitPx), sizeVec.y);
          setRoleMat(p.compareMode, p.beforeAfterMode && !p.compareMode);
          st.renderer.render(st.scene, st.camera);
          st.renderer.setScissorTest(false);
          setRoleMat(false, false);
        } else {
          setRoleMat(false, false);
          st.renderer.setScissorTest(false);
          st.renderer.setViewport(0, 0, sizeVec.x, sizeVec.y);
          st.renderer.render(st.scene, st.camera);
        }
        return st.renderer.domElement.toDataURL(mime, quality);
      },
      resetCamera: () => {
        const st = threeRef.current;
        if (!st) return;
        const preset = getCameraTransform(propsRef.current.environment, propsRef.current.viewAngle);
        st.desiredPos.set(...preset.pos);
        st.desiredTarget.set(...preset.target);
        st.desiredFov = preset.fov / propsRef.current.zoom;
        st.animatingCamera = true;
        st.requestRender();
      },
    }));

    return (
      <div
        ref={mountRef}
        className={`w-full h-full select-none touch-none cursor-grab active:cursor-grabbing ${className}`}
        aria-label={`Interactive 3D architectural view of ${product.name} in ${environment}`}
      />
    );
  }
);

ThreeRoomVisualizer.displayName = 'ThreeRoomVisualizer';
