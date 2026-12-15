import { GraniteProduct } from '../types/granite';

const textureCache = new Map<string, string>();

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function getStoneTextureDataUrl(product: GraniteProduct, size = 320): string {
  const key = `${product.id}_${product.finish}_${size}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  let hash = 0;
  for (let i = 0; i < product.id.length; i++) {
    hash = (hash * 31 + product.id.charCodeAt(i)) % 100000;
  }
  const rand = seededRandom(hash + 137);

  const { baseColor, secondaryColor, accentColor, veinStyle } = product.procedural;
  const baseRgb = hexToRgb(baseColor);
  const secRgb = hexToRgb(secondaryColor);
  const accRgb = hexToRgb(accentColor);

  // Base mineral wash
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, baseColor);
  grad.addColorStop(0.5, `rgb(${Math.round((baseRgb.r * 3 + secRgb.r) / 4)}, ${Math.round((baseRgb.g * 3 + secRgb.g) / 4)}, ${Math.round((baseRgb.b * 3 + secRgb.b) / 4)})`);
  grad.addColorStop(1, baseColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle mineral clouding
  for (let i = 0; i < 40; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * (size * 0.22);
    const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
    const useAccent = rand() > 0.7;
    const c = useAccent ? accRgb : secRgb;
    cloud.addColorStop(0, `rgba(${c.r}, ${c.g}, ${c.b}, ${0.07 + rand() * 0.08})`);
    cloud.addColorStop(1, `rgba(${c.r}, ${c.g}, ${c.b}, 0)`);
    ctx.fillStyle = cloud;
    ctx.fillRect(0, 0, size, size);
  }

  if (veinStyle === 'flowing' || veinStyle === 'banded') {
    const veinCount = veinStyle === 'banded' ? 22 : 14;
    for (let v = 0; v < veinCount; v++) {
      ctx.beginPath();
      let x = -20;
      let y = rand() * size;
      ctx.moveTo(x, y);
      const slope = (rand() - 0.35) * 0.7;
      for (let step = 0; step <= 14; step++) {
        x = (step / 14) * (size + 40) - 20;
        y += slope * (size / 14) + (rand() - 0.5) * 18;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle =
        v % 3 === 0
          ? `rgba(${accRgb.r}, ${accRgb.g}, ${accRgb.b}, ${0.22 + rand() * 0.25})`
          : `rgba(${secRgb.r}, ${secRgb.g}, ${secRgb.b}, ${0.28 + rand() * 0.3})`;
      ctx.lineWidth = 0.8 + rand() * 3.4;
      ctx.stroke();
    }
  }

  // Natural granite crystalline mineral grains
  const grainCount = veinStyle === 'crystalline' ? 1600 : veinStyle === 'flecked' ? 1200 : 950;
  for (let i = 0; i < grainCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const grainSize =
      veinStyle === 'crystalline' ? 1.5 + rand() * 5.2 : 0.8 + rand() * 2.6;
    const roll = rand();
    if (roll < 0.5) {
      ctx.fillStyle = `rgba(${secRgb.r}, ${secRgb.g}, ${secRgb.b}, ${0.22 + rand() * 0.55})`;
    } else if (roll < 0.85) {
      ctx.fillStyle = `rgba(${accRgb.r}, ${accRgb.g}, ${accRgb.b}, ${0.25 + rand() * 0.6})`;
    } else {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.12 + rand() * 0.32})`;
    }

    if (veinStyle === 'crystalline' && rand() > 0.45) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * Math.PI);
      ctx.fillRect(-grainSize / 2, -grainSize / 2, grainSize, grainSize * (0.6 + rand() * 0.7));
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, grainSize * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Finish specular / matte character
  if (product.finish === 'Polished') {
    const sheen = ctx.createLinearGradient(0, 0, size, size);
    sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(0.55, 'rgba(255,255,255,0.08)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);
  } else if (product.finish === 'Flamed' || product.finish === 'Leather') {
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    for (let i = 0; i < 300; i++) {
      ctx.fillRect(rand() * size, rand() * size, 2, 1);
    }
  }

  const url = canvas.toDataURL('image/jpeg', 0.88);
  textureCache.set(key, url);
  return url;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
