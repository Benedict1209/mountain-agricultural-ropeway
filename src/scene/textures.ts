import * as THREE from 'three';
import { fbm2D, mulberry32 } from '../simulation/math';

const cache = new Map<string, THREE.Texture>();

type RGB = [number, number, number];

const hexToRgb = (hex: string): RGB => {
  const v = parseInt(hex.replace('#', ''), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};

const clamp255 = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v);

/**
 * Procedural surface texture. No external assets are loaded at runtime, so the
 * whole demo works offline from the built bundle.
 */
export function noiseTexture(
  key: string,
  baseHex: string,
  variance: number,
  opts: {
    size?: number;
    frequency?: number;
    octaves?: number;
    grain?: number;
    warm?: number;
  } = {},
): THREE.Texture {
  const cached = cache.get(key);
  if (cached) return cached;

  const size = opts.size ?? 256;
  const frequency = opts.frequency ?? 6;
  const octaves = opts.octaves ?? 4;
  const grain = opts.grain ?? 0.06;
  const warm = opts.warm ?? 0;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const img = ctx.createImageData(size, size);
  const [r0, g0, b0] = hexToRgb(baseHex);
  const rand = mulberry32(0x51ce + key.length * 977);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Tileable noise: blend the sample with its wrapped neighbours.
      const u = x / size;
      const v = y / size;
      const n =
        0.5 * fbm2D(u * frequency, v * frequency, octaves, 31) +
        0.25 * fbm2D((u - 1) * frequency, v * frequency, octaves, 31) +
        0.15 * fbm2D(u * frequency, (v - 1) * frequency, octaves, 31) +
        0.1 * fbm2D((u - 1) * frequency, (v - 1) * frequency, octaves, 31);
      const jitter = (rand() - 0.5) * grain * 255;
      const d = (n - 0.5) * variance * 255 + jitter;
      const i = (y * size + x) * 4;
      img.data[i] = clamp255(r0 + d + warm);
      img.data[i + 1] = clamp255(g0 + d * 0.95);
      img.data[i + 2] = clamp255(b0 + d * 0.85 - warm * 0.4);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

/** Vertical wood grain for crates, planks and the basket. */
export function woodTexture(key: string, baseHex: string): THREE.Texture {
  const cached = cache.get(key);
  if (cached) return cached;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const [r0, g0, b0] = hexToRgb(baseHex);
  const rand = mulberry32(0x9a7 + key.length * 131);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 220; i++) {
    const y = rand() * size;
    const h = 0.6 + rand() * 2.2;
    const shade = (rand() - 0.5) * 46;
    ctx.fillStyle = `rgba(${clamp255(r0 + shade)},${clamp255(g0 + shade * 0.9)},${clamp255(b0 + shade * 0.8)},${0.16 + rand() * 0.4})`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 16) {
      ctx.lineTo(x, y + Math.sin((x / size) * Math.PI * 3 + i) * 1.6);
    }
    ctx.lineWidth = h;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

/** Woven sacking for the produce sacks. */
export function burlapTexture(key: string, baseHex: string): THREE.Texture {
  const cached = cache.get(key);
  if (cached) return cached;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const [r0, g0, b0] = hexToRgb(baseHex);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 3) {
    for (let x = 0; x < size; x += 3) {
      const over = ((x / 3) | 0) % 2 === ((y / 3) | 0) % 2;
      const d = over ? 14 : -12;
      ctx.fillStyle = `rgba(${clamp255(r0 + d)},${clamp255(g0 + d)},${clamp255(b0 + d * 0.8)},0.55)`;
      ctx.fillRect(x, y, 3, 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

/** Rope surface: longitudinal strands plus periodic wrap bands. */
export function ropeTexture(key: string, baseHex: string): THREE.Texture {
  const cached = cache.get(key);
  if (cached) return cached;
  const w = 128;
  const h = 32;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const [r0, g0, b0] = hexToRgb(baseHex);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) {
    const d = ((y / 2) % 2 === 0 ? 1 : -1) * 13;
    ctx.fillStyle = `rgba(${clamp255(r0 + d)},${clamp255(g0 + d)},${clamp255(b0 + d)},0.7)`;
    ctx.fillRect(0, y, w, 1);
  }
  // Wrap band / marker, visible along the running rope.
  ctx.fillStyle = 'rgba(214, 219, 223, 0.5)';
  ctx.fillRect(12, 0, 3, h);
  ctx.fillStyle = 'rgba(20, 23, 26, 0.6)';
  ctx.fillRect(76, 0, 5, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

/**
 * Terraced crop band: dark worked soil with four planted rows running along the
 * band. Used on the contour ribbons so the terraces read as cultivated ground
 * from a distance, not just a contour line.
 */
export function cropRowTexture(): THREE.Texture {
  const cached = cache.get('crop-rows');
  if (cached) return cached;
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const rand = mulberry32(0x1f3a9);

  ctx.fillStyle = '#4c3a28';
  ctx.fillRect(0, 0, w, h);

  // Rows run along v, so they stay parallel to the terrace contour.
  const rows = [10, 42, 74, 106];
  for (const x of rows) {
    const width = 20;
    ctx.fillStyle = '#557a30';
    ctx.fillRect(x, 0, width, h);
    ctx.fillStyle = 'rgba(146, 172, 78, 0.6)';
    for (let y = 0; y < h; y += 5) {
      const jitter = (rand() - 0.5) * 3;
      ctx.fillRect(x + 2 + jitter, y, 4, 3);
      ctx.fillRect(x + width - 7 + jitter, y + 2.5, 3.4, 2.6);
    }
    ctx.fillStyle = 'rgba(30, 38, 16, 0.3)';
    ctx.fillRect(x + width + 1, 0, 2, h);
  }

  // Soil clods between the rows.
  for (let i = 0; i < 900; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const d = (rand() - 0.5) * 46;
    ctx.fillStyle = `rgba(${clamp255(76 + d)},${clamp255(58 + d)},${clamp255(40 + d)},0.5)`;
    ctx.fillRect(x, y, 1.6 + rand() * 2.4, 1.2 + rand() * 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cache.set('crop-rows', tex);
  return tex;
}

/** Painted site sign face for the proof-of-concept plot. */
export function signTexture(): THREE.Texture {
  const cached = cache.get('site-sign');
  if (cached) return cached;
  const w = 1024;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');

  ctx.fillStyle = '#232b31';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#d8a342';
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  ctx.fillStyle = '#d8a342';
  ctx.font = '600 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('CONCEPT VISUALISATION', 58, 92);

  ctx.fillStyle = '#e9eef3';
  ctx.font = '600 52px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Agricultural Goods Ropeway', 58, 176);

  ctx.fillStyle = '#adbac5';
  ctx.font = '400 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Physical Proof-of-Concept Site', 58, 232);

  ctx.fillStyle = '#8d99a4';
  ctx.font = '400 25px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Goods only · not certified · not for passenger use', 58, 306);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set('site-sign', tex);
  return tex;
}

/** Sky gradient used as the scene background and a cheap IBL substitute. */
export function skyTexture(): THREE.Texture {
  const cached = cache.get('sky');
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#7d9dbb');
  g.addColorStop(0.34, '#a9bfd2');
  g.addColorStop(0.62, '#d7dfe4');
  g.addColorStop(0.82, '#e7e2d9');
  g.addColorStop(1.0, '#cfc8bc');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  cache.set('sky', tex);
  return tex;
}

export function disposeTextureCache(): void {
  for (const tex of cache.values()) tex.dispose();
  cache.clear();
}
