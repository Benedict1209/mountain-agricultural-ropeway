import { params } from '../config/parameters';
import { clamp01, fbm2D, lerp, smoothstep } from './math';

const M = params.mountain;

export const terraceStep = 0.36;
export const terraceLevels = [0.42, 0.9, 1.38, 1.86, 2.34];

const PATH_SAMPLES = 48;

/** Horizontal path trace, independent of the height field. */
function pathTrace(t: number): { x: number; y: number } {
  const ang = lerp(-2.55, -0.55, t);
  const r = lerp(3.05, 1.25, t);
  const x = M.centreX + Math.cos(ang) * M.baseRadiusX * (r / M.baseRadiusX);
  const y = M.centreY + Math.sin(ang) * M.baseRadiusY * (r / M.baseRadiusY);
  return { x, y };
}

const pathCache: Array<{ x: number; y: number }> = (() => {
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= PATH_SAMPLES; i++) out.push(pathTrace(i / PATH_SAMPLES));
  return out;
})();

/**
 * Winding maintenance / porter path up the agricultural flank. Returns a point
 * on the terrain surface so the path always sits on the ground.
 */
export function pathPoint(t: number): { x: number; y: number; z: number } {
  const p = pathTrace(t);
  return { x: p.x, y: p.y, z: mountainHeight(p.x, p.y) };
}


function pathDistance(x: number, y: number): number {
  let best = 1e9;
  for (const p of pathCache) {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Procedural mountain height at engineering (x,y).
 *
 * Deterministic and pure so the same function drives the render mesh, the
 * clearance probes and the tests. It is an irregular dome with a ridge system,
 * a secondary shoulder, stepped agricultural terraces on the approach flank,
 * a cut bench carrying the upper terminal, and a crest behind the station.
 */
export function mountainHeight(x: number, y: number): number {
  const dx = (x - M.centreX) / M.baseRadiusX;
  const dy = (y - M.centreY) / M.baseRadiusY;
  const r = Math.hypot(dx, dy);
  const SKIRT = 1.24;
  if (r > SKIRT) return 0;

  const ang = Math.atan2(dy, dx);

  // Irregular natural footprint so the base is not a circle.
  const edge =
    1.0 +
    0.1 * (fbm2D(Math.cos(ang) * 1.4 + 4.2, Math.sin(ang) * 1.4 + 8.7, 3, 71) - 0.5) * 2 +
    0.045 * Math.sin(ang * 3.0 + 0.9) +
    0.03 * Math.sin(ang * 5.0 - 2.1);
  const rn = r / edge;
  if (rn >= 1.18) return 0;

  const q = clamp01(1 - rn);
  let h = M.height * Math.pow(q, 0.62);

  // Ridges: break the conical silhouette.
  const ridge =
    (fbm2D(x * 1.15 + 3.1, y * 1.15 + 6.4, 4, 23) - 0.5) * 0.42 * Math.sqrt(q);
  h += ridge;

  // Secondary shoulder on the +y flank.
  const shoulder =
    0.9 * Math.exp(-(((x - 5.4) ** 2) / 1.5 + ((y - 1.15) ** 2) / 0.65));
  h += shoulder * smoothstep(0.15, 0.7, q);

  // Crest behind the bench so the summit still reads as a hill.
  const crest = 0.95 * Math.exp(-(((x - 6.35) ** 2) / 1.25 + ((y - 0.1) ** 2) / 1.9));
  h += crest * smoothstep(0.35, 0.8, q);

  // ---- Agricultural terraces on the approach (lower x) flank ------------
  const frontness = smoothstep(0.15, 0.9, clamp01(-dx * 0.55 + 0.45));
  const sideness = smoothstep(0.05, 0.7, clamp01(-dy * 0.45 + 0.55));
  const terraceMask =
    frontness * sideness * smoothstep(0.98, 0.45, rn) * smoothstep(0.1, 0.35, q);
  if (terraceMask > 0.002) {
    const terr = Math.floor(h / terraceStep) * terraceStep + terraceStep * 0.62;
    h = lerp(h, terr, terraceMask * 0.88);
  }

  // ---- Upper terminal bench --------------------------------------------
  // A graded cut, not a sheer cylinder: the blend reaches well beyond the deck
  // so the hillside rises to the platform instead of dropping off a cliff.
  const benchD = Math.hypot(
    (x - M.benchCentreX) / M.benchRadiusX,
    (y - M.benchCentreY) / M.benchRadiusY,
  );
  const benchMask = smoothstep(1.16, 0.82, benchD) * smoothstep(0.02, 0.24, q) * (1 - 0.9 * terraceMask);
  if (benchMask > 0.002) {
    h = lerp(h, M.benchElevation, benchMask);
  }

  // ---- Shallow path corridor -------------------------------------------
  const pd = pathDistance(x, y);
  if (pd < 0.62) {
    h -= 0.04 * (1 - smoothstep(0.2, 0.62, pd));
  }

  // ---- Blend the toe into the surrounding ground -----------------------
  const blend = smoothstep(1.16, 0.9, rn);
  h *= blend;

  // Natural surface undulation outside the terraces.
  const rough = (fbm2D(x * 3.1 + 11.2, y * 3.1 + 4.4, 3, 9) - 0.5) * 0.05;
  h += rough * (1 - terraceMask) * blend;

  return Math.max(0, h);
}

export function surfaceHeight(x: number, y: number): number {
  return Math.max(0, mountainHeight(x, y));
}

export function terrainNormal(
  x: number,
  y: number,
  eps = 0.05,
): { x: number; y: number; z: number } {
  const hL = mountainHeight(x - eps, y);
  const hR = mountainHeight(x + eps, y);
  const hD = mountainHeight(x, y - eps);
  const hU = mountainHeight(x, y + eps);
  const nx = (hL - hR) / (2 * eps);
  const ny = (hD - hU) / (2 * eps);
  const l = Math.hypot(nx, ny, 1);
  return { x: nx / l, y: ny / l, z: 1 / l };
}

/** True where the vertex sample sits on a terrace flat (for crop placement). */
export function onTerraceFlat(x: number, y: number): boolean {
  const dx = (x - M.centreX) / M.baseRadiusX;
  const dy = (y - M.centreY) / M.baseRadiusY;
  const r = Math.hypot(dx, dy);
  if (r > 1.05 || r < 0.28) return false;
  const ang = Math.atan2(dy, dx);
  if (ang < 2.1 && ang > -0.35) return false; // only the approach flank
  const h = mountainHeight(x, y);
  const frac = (h % terraceStep) / terraceStep;
  return frac > 0.45 && frac < 0.92;
}

/** Terrain-only footprint test, used to keep the station legs on solid ground. */
export function insideMountain(x: number, y: number): boolean {
  return mountainHeight(x, y) > 0.25;
}

export interface MountainMetrics {
  nominalDesignHeightM: number;
  sampledMaxHeightM: number;
  sampledMaxAt: { x: number; y: number };
  baseRadiusX: number;
  baseRadiusY: number;
  footprintXM: number;
  footprintYM: number;
  benchElevationM: number;
}

let cachedMetrics: MountainMetrics | null = null;

/**
 * Measure the rendered height field instead of quoting a hand-typed tag.
 * The nominal parameter shapes the hill; ridges, shoulder and crest make the
 * sampled maximum higher. Every user-facing mountain dimension is derived
 * from this function so nominal, sampled and technical-tag values agree.
 */
export function mountainMetrics(): MountainMetrics {
  if (cachedMetrics) return cachedMetrics;
  let max = 0;
  let mx: number = M.centreX;
  let my: number = M.centreY;
  const step = 0.05;
  for (let x = M.centreX - M.baseRadiusX * 1.25; x <= M.centreX + M.baseRadiusX * 1.25; x += step) {
    for (let y = M.centreY - M.baseRadiusY * 1.25; y <= M.centreY + M.baseRadiusY * 1.25; y += step) {
      const h = mountainHeight(x, y);
      if (h > max) {
        max = h;
        mx = x;
        my = y;
      }
    }
  }
  cachedMetrics = {
    nominalDesignHeightM: M.height,
    sampledMaxHeightM: max,
    sampledMaxAt: { x: mx, y: my },
    baseRadiusX: M.baseRadiusX,
    baseRadiusY: M.baseRadiusY,
    footprintXM: M.baseRadiusX * 2,
    footprintYM: M.baseRadiusY * 2,
    benchElevationM: M.benchElevation,
  };
  return cachedMetrics;
}

export { lerp };
