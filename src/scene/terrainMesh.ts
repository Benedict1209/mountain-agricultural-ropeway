import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { params } from '../config/parameters';
import { siteWorldRotation } from './frame';
import { mountainHeight, pathPoint, onTerraceFlat, terraceStep } from '../simulation/terrain';
import { fbm2D, mulberry32, smoothstep } from '../simulation/math';
import type { MaterialSet } from './materials';
import { signTexture } from './textures';

const M = params.mountain;

const v3 = (x: number, y: number, z: number): THREE.Vector3 =>
  new THREE.Vector3(x, z, -y);

/* Land-cover colours, linear space. The detail map is near-neutral so these
 * read as the surface rather than being multiplied into mud. */
const C_GRASS = new THREE.Color(0.26, 0.37, 0.13);
const C_GRASS_DRY = new THREE.Color(0.42, 0.38, 0.18);
const C_GRASS_DARK = new THREE.Color(0.17, 0.25, 0.1);
const C_SOIL = new THREE.Color(0.34, 0.25, 0.15);
const C_ROCK = new THREE.Color(0.4, 0.38, 0.34);
const C_TERRACE = new THREE.Color(0.27, 0.33, 0.15);
const C_WORN = new THREE.Color(0.44, 0.39, 0.29);
const C_FAR = new THREE.Color(0.66, 0.76, 0.82);

/** Flats of the terrace staircase (0.62 of a step above the riser foot). */
const FLAT_LEVELS = [0.223, 0.583, 0.943, 1.303, 1.663, 2.023, 2.383];
const RISER_LEVELS = [0.4, 0.76, 1.12, 1.48, 1.84, 2.2, 2.56];
const FIELD_A0 = 2.15;
const FIELD_A1 = 4.62;

function blend(out: THREE.Color, a: THREE.Color, b: THREE.Color, t: number): void {
  out.copy(a).lerp(b, Math.min(1, Math.max(0, t)));
}

/* -------------------------------------------------------------------------- */
/* Height-field helpers                                                       */
/* -------------------------------------------------------------------------- */

const pointAt = (angle: number, r: number): { x: number; y: number } => ({
  x: M.centreX + Math.cos(angle) * r * M.baseRadiusX,
  y: M.centreY + Math.sin(angle) * r * M.baseRadiusY,
});

const heightAt = (angle: number, r: number): number => {
  const p = pointAt(angle, r);
  return mountainHeight(p.x, p.y);
};

/** Radius (normalised) where the slope crosses a contour height. */
function contourRadius(
  angle: number,
  level: number,
): { r: number; x: number; y: number; h: number } | null {
  let rPrev = 1.16;
  let hPrev = heightAt(angle, rPrev);
  for (let i = 1; i <= 120; i++) {
    const r = 1.16 - (i / 120) * 0.96;
    const h = heightAt(angle, r);
    if (hPrev >= level && h <= level) {
      const t = (hPrev - level) / Math.max(1e-5, hPrev - h);
      const rr = rPrev + (r - rPrev) * t;
      const p = pointAt(angle, rr);
      return { r: rr, x: p.x, y: p.y, h: level };
    }
    rPrev = r;
    hPrev = h;
  }
  return null;
}

const PATH_SAMPLES: Array<{ x: number; y: number }> = (() => {
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= 48; i++) {
    const p = pathPoint(i / 48);
    out.push({ x: p.x, y: p.y });
  }
  return out;
})();

const nearPath = (x: number, y: number, radius: number): boolean => {
  for (const p of PATH_SAMPLES) {
    if (Math.hypot(x - p.x, y - p.y) < radius) return true;
  }
  return false;
};

const nearBench = (x: number, y: number, scale = 1.12): boolean =>
  Math.hypot(
    (x - M.benchCentreX) / M.benchRadiusX,
    (y - M.benchCentreY) / M.benchRadiusY,
  ) < scale;

/** Local steepness of the height field (rise over run). */
function slopeAt(x: number, y: number, e = 0.09): number {
  const gx = (mountainHeight(x + e, y) - mountainHeight(x - e, y)) / (2 * e);
  const gy = (mountainHeight(x, y + e) - mountainHeight(x, y - e)) / (2 * e);
  return Math.hypot(gx, gy);
}

/* -------------------------------------------------------------------------- */
/* Terrain                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Mountain surface on a polar grid. UVs are world-scaled so the detail map
 * tiles at a constant 2.4 m and never stretches over the slope.
 */
function buildMountain(mats: MaterialSet): THREE.Mesh {
  const NR = 148;
  const NA = 224;
  const SPAN = 1.34;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const tmp = new THREE.Color();
  const tmp2 = new THREE.Color();

  const ring = (i: number): number => Math.pow(i / NR, 1.42) * SPAN;

  for (let i = 0; i <= NR; i++) {
    const rho = ring(i);
    for (let j = 0; j <= NA; j++) {
      const a = (j / NA) * Math.PI * 2;
      const x = M.centreX + Math.cos(a) * rho * M.baseRadiusX;
      const y = M.centreY + Math.sin(a) * rho * M.baseRadiusY;
      const h = mountainHeight(x, y);
      positions.push(x, h, -y);
      // World-scaled planar UVs. Steep faces are triplanar-blended in the
      // shader below instead of being smeared by the planar projection.
      uvs.push(x / 2.4, y / 2.4);

      const e = 0.07;
      const gx = (mountainHeight(x + e, y) - mountainHeight(x - e, y)) / (2 * e);
      const gy = (mountainHeight(x, y + e) - mountainHeight(x, y - e)) / (2 * e);
      const slope = Math.hypot(gx, gy);

      // Field patchwork: large muted patches, not high-frequency mottling.
      const patch = fbm2D(x * 0.42 + 3.7, y * 0.42 + 8.2, 3, 17);
      blend(tmp, C_GRASS, C_GRASS_DRY, smoothstep(0.38, 0.72, patch));
      const patch2 = fbm2D(x * 0.9 + 1.3, y * 0.9 + 5.1, 2, 43);
      blend(tmp, tmp, C_GRASS_DARK, smoothstep(0.55, 0.85, patch2) * 0.45);

      // Steep ground exposes soil, then rock. The hill is steep, so only the
      // true cut faces and outcrops should lose their cover.
      if (slope > 1.55) blend(tmp, tmp, C_SOIL, Math.min(0.5, (slope - 1.55) / 1.6));
      if (slope > 2.2) blend(tmp, tmp, C_ROCK, Math.min(0.7, (slope - 2.2) / 1.3));


      // Worked terraces: planted flat, earth riser. Steep cut faces are left
      // as bare ground rather than painted with crop bands.
      const inField = onTerraceFlat(x, y) && slope < 0.95;
      const frac = (h % terraceStep) / terraceStep;
      if (inField) {
        blend(tmp, tmp, C_TERRACE, 0.38);
        if (frac < 0.3) blend(tmp, tmp, C_SOIL, 0.4);
      } else if (
        rho < 1.02 &&
        a > FIELD_A0 &&
        a < FIELD_A1 + 0.35 &&
        frac < 0.28 &&
        slope < 0.95
      ) {
        blend(tmp, tmp, C_SOIL, 0.18);
      }

      // Dry grass fringe at the toe and a gravel wash by the path.
      if (rho > 0.94) blend(tmp, tmp, C_GRASS_DRY, Math.min(1, (rho - 0.94) * 3.2));
      if (nearPath(x, y, 0.62)) blend(tmp, tmp, C_WORN, 0.55);

      // Slight darkening under the summit shoulder for form.
      tmp.multiplyScalar(0.96 + 0.08 * Math.cos(a - 0.7) * (1 - rho));
      colors.push(tmp.r, tmp.g, tmp.b);
      void tmp2;
    }
  }

  const stride = NA + 1;
  for (let i = 0; i < NR; i++) {
    for (let j = 0; j < NA; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = mats.terrain.clone();
  mat.map = mats.terrain.map ? mats.terrain.map.clone() : null;
  if (mat.map) {
    mat.map.repeat.set(1, 1);
    mat.map.needsUpdate = true;
  }
  // Triplanar detail: steep cut faces and risers sample the detail map from the
  // side projections so they never smear into vertical streaks, while flat
  // ground keeps the plain planar sample.
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vTriPos;\nvarying vec3 vTriNormal;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvTriPos = position;\nvTriNormal = normalize( mat3( modelMatrix ) * objectNormal );',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vTriPos;\nvarying vec3 vTriNormal;',
      )
      .replace(
        '#include <map_fragment>',
        [
          '#ifdef USE_MAP',
          '  vec4 triC = texture2D( map, vTriPos.xy / 2.4 );',
          '  vec4 triSideA = texture2D( map, vec2( vTriPos.x + vTriPos.z * 0.7, vTriPos.y ) / 2.4 );',
          '  vec4 triSideB = texture2D( map, vec2( vTriPos.z - vTriPos.x * 0.7, vTriPos.y ) / 2.4 );',
          '  vec3 triW = abs( normalize( vTriNormal ) );',
          '  triW = pow( triW, vec3( 4.0 ) );',
          '  triW /= ( triW.x + triW.y + triW.z );',
          '  vec4 sampledDiffuseColor = triC * triW.z + triSideA * triW.x + triSideB * triW.y;',
          '  diffuseColor *= sampledDiffuseColor;',
          '#endif',
        ].join('\n'),
      );
  };
  mat.customProgramCacheKey = () => 'mountain-triplanar-v1';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  mesh.name = 'mountain';
  return mesh;
}

/** Wide site ground, gently rolling outside the site boundary. */
function buildGround(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  const size = params.site.groundExtent;
  const geo = new THREE.PlaneGeometry(size, size, 120, 120);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const colors: number[] = [];
  const tmp = new THREE.Color();
  const tmp2 = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x - 1.0, z);
    let y = 0;
    if (r > 26) {
      const t = smoothstep(26, 80, r);
      const n = fbm2D(x * 0.032 + 3.2, z * 0.032 + 8.1, 3, 61);
      y = (n - 0.47) * 3.0 * t;
    }
    // Distant rolling uplands. The ridges are pushed out to r > 125 m and
    // 19-38 m tall; the shader below tints them so the horizon reads as hazy
    // countryside rising into the sky rather than a pale wall.
    let farTint = 0;
    if (r > 100) {
      const t2 = smoothstep(100, 300, r);
      const ridge = fbm2D(x * 0.0085 + 1.7, z * 0.0085 + 4.3, 4, 73);
      const ridge2 = fbm2D(x * 0.021 + 5.2, z * 0.021 + 2.9, 3, 91);
      const far = smoothstep(0.44, 0.70, ridge) * 0.7 + smoothstep(0.5, 0.74, ridge2) * 0.3;
      y += far * 16.0 * t2;
      farTint = smoothstep(90, 280, r);
    }
    pos.setY(i, y - 0.02);

    const p1 = fbm2D(x * 0.05 + 9.1, z * 0.05 + 2.4, 3, 17);
    const p2 = fbm2D(x * 0.17 + 4.4, z * 0.17 + 7.7, 2, 29);
    blend(tmp, C_GRASS, C_GRASS_DRY, smoothstep(0.42, 0.8, p1) * 0.85);
    blend(tmp2, C_GRASS_DARK, C_GRASS, smoothstep(0.2, 0.8, p2));
    tmp.lerp(tmp2, 0.38);
    // Distant uplands: fade gently toward the sky's horizon tone, the way
    // aerial perspective would, instead of staying lawn-green to the skyline.
    if (farTint > 0) {
      const haze = Math.min(1, Math.max(0, y / 12));
      tmp.lerp(C_FAR, farTint * (0.55 + 0.3 * haze));
    }
    // Worn apron around the lower terminal (kept faint; the apron mesh sits on top).
    const d = Math.hypot(x + 10.8, z - 0.2);
    if (d < 7) blend(tmp, tmp, C_WORN, 0.22 * (1 - d / 7));
    // Do not fight the mountain toe.
    const hill = mountainHeight(x, -z);
    if (hill > 0.02) blend(tmp, tmp, C_SOIL, Math.min(0.45, hill));
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  const mat = mats.terrain.clone();
  mat.map = mats.terrain.map ? mats.terrain.map.clone() : null;
  if (mat.map) {
    mat.map.wrapS = THREE.RepeatWrapping;
    mat.map.wrapT = THREE.RepeatWrapping;
    mat.map.repeat.set(46, 46);
    mat.map.needsUpdate = true;
  }
  // Large-scale field patchwork sampled from the same tiled detail map at two
  // low frequencies: breaks the uniform green without adding a second texture.
  addFieldPatchwork(mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'ground';
  g.add(mesh);
  return g;
}

/**
 * Large-scale field patchwork on the open ground. Vertex colour alone cannot
 * carry patches smaller than the 5.8 m grid, so the colour attribute is
 * modulated in the shader by a second, low-frequency sample of the detail map.
 */
function addFieldPatchwork(material: THREE.MeshStandardMaterial): void {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPatchPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPatchPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPatchPos;')
      .replace(
        '#include <color_fragment>',
        [
          '#include <color_fragment>',
          '  float patchA = texture2D( map, vPatchPos.xz * 0.0042 + vec2( 0.31, 0.17 ) ).g;',
          '  float patchB = texture2D( map, vPatchPos.xz * 0.011 + vec2( 0.73, 0.52 ) ).r;',
          '  float dry = smoothstep( 0.42, 0.68, patchA );',
          '  float deep = smoothstep( 0.46, 0.72, patchB );',
          '  vec3 patchCol = mix( vec3( 0.66, 0.78, 0.46 ), vec3( 1.55, 1.36, 0.72 ), dry );',
          '  patchCol *= mix( vec3( 1.18, 1.06, 0.84 ), vec3( 0.66, 0.84, 0.92 ), deep );',
          '  diffuseColor.rgb *= mix( vec3( 1.0 ), patchCol, 0.78 );',
        ].join('\n'),
      );
  };
  material.customProgramCacheKey = () => 'ground-patchwork-v1';
}

/**
 * Compacted earth apron under the lower terminal: an irregular, noise-shaped
 * worn patch that feathers back into grass, rather than a clean disc.
 */
function buildApron(mats: MaterialSet): THREE.Mesh {
  const R = 4.15;
  const geo = new THREE.CircleGeometry(R, 128);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const colors: number[] = [];
  const tmp = new THREE.Color();
  const worn = new THREE.Color(0.46, 0.42, 0.34);
  const compact = new THREE.Color(0.35, 0.32, 0.27);
  const gravelTone = new THREE.Color(0.55, 0.53, 0.48);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getY(i);
    const d = Math.hypot(x, z) / R;
    if (d > 0.001) {
      const a = Math.atan2(z, x);
      const jitter = 1 + 0.085 * Math.sin(a * 5 + 1.3) + 0.055 * Math.sin(a * 9 - 0.7);
      pos.setX(i, x * jitter);
      pos.setY(i, z * jitter);
    }
    const n = fbm2D(x * 0.55 + 3.1, z * 0.55 + 7.4, 3, 41);
    blend(tmp, worn, compact, smoothstep(0.28, 0.76, n));
    const under = 1 - smoothstep(0.34, 0.62, d);
    blend(tmp, tmp, gravelTone, under * 0.55);
    blend(tmp, tmp, C_GRASS, smoothstep(0.7, 1.02, d) * 0.9);
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.rotateX(-Math.PI / 2);

  const mat = mats.terrain.clone();
  mat.map = mats.terrain.map ? mats.terrain.map.clone() : null;
  if (mat.map) {
    mat.map.wrapS = THREE.RepeatWrapping;
    mat.map.wrapT = THREE.RepeatWrapping;
    mat.map.repeat.set(7, 7);
    mat.map.needsUpdate = true;
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(-10.8, -0.006, 0.2);
  mesh.receiveShadow = true;
  mesh.name = 'lower-apron';
  return mesh;
}

/** Gravel maintenance path laid on the terrain surface. */
function buildPath(mats: MaterialSet): THREE.Mesh | null {
  const N = 90;
  const halfWidth = 0.32;
  const positions: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];
  let running = 0;

  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = pathPoint(t);
    const p2 = pathPoint(Math.min(1, t + 1 / N));
    const p0 = pathPoint(Math.max(0, t - 1 / N));
    const tx = p2.x - p0.x;
    const ty = p2.y - p0.y;
    const l = Math.hypot(tx, ty) || 1;
    const nx = -ty / l;
    const ny = tx / l;
    const offset = halfWidth * (1 + 0.1 * Math.sin(t * 19));
    for (const s of [-1, 1]) {
      const x = p.x + nx * offset * s;
      const y = p.y + ny * offset * s;
      const h = Math.max(0, mountainHeight(x, y)) + 0.018;
      positions.push(x, h, -y);
      uvs.push(s < 0 ? 0 : 1, running);
    }
    running += Math.hypot(p2.x - p.x, p2.y - p.y);
  }

  for (let i = 0; i < N; i++) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }

  if (positions.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = mats.gravel.clone();
  mat.map = mat.map ? mat.map.clone() : null;
  if (mat.map) {
    mat.map.repeat.set(1, 8);
    mat.map.needsUpdate = true;
  }
  mat.color.setHex(0xb9b3a6);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'maintenance-path';
  return mesh;
}

/* -------------------------------------------------------------------------- */
/* Terraces, crops, rocks, trees                                              */
/* -------------------------------------------------------------------------- */

/** Stone retaining courses on the terrace risers of the approach flank. */
function buildTerraceWalls(mats: MaterialSet, rnd: () => number): THREE.InstancedMesh {
  const angles: number[] = [];
  for (let a = FIELD_A0; a <= FIELD_A1; a += 0.024) angles.push(a);

  const geo = new THREE.BoxGeometry(0.54, 0.3, 0.16);
  const mesh = new THREE.InstancedMesh(geo, mats.rock, RISER_LEVELS.length * angles.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  let placed = 0;

  for (const level of RISER_LEVELS) {
    for (const a of angles) {
      const c = contourRadius(a, level);
      if (!c || c.r < 0.3) continue;
      if (nearPath(c.x, c.y, 0.44)) continue;
      if (nearBench(c.x, c.y, 1.1)) continue;

      const tx = -Math.sin(a) * M.baseRadiusX;
      const ty = Math.cos(a) * M.baseRadiusY;
      q.setFromAxisAngle(up, Math.atan2(ty, tx));
      p.set(c.x, level - 0.1 + (rnd() - 0.5) * 0.02, -c.y);
      s.set(0.85 + rnd() * 0.4, 0.85 + rnd() * 0.35, 0.9 + rnd() * 0.4);
      m.compose(p, q, s);
      mesh.setMatrixAt(placed, m);
      const shade = 0.62 + rnd() * 0.22;
      col.setRGB(shade, shade * 0.96, shade * 0.88);
      mesh.setColorAt(placed, col);
      placed++;
    }
  }

  mesh.count = placed;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  mesh.name = 'terrace-walls';
  return mesh;
}

/**
 * Planted contour bands. Each terrace flat carries a narrow worked-soil ribbon
 * with four crop rows, so the agriculture reads at overview distance as well as
 * close up.
 */
function buildCropBeds(mats: MaterialSet): THREE.Mesh | null {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const mat = mats.cropBed.clone();
  mat.map = mats.cropBed.map ? mats.cropBed.map.clone() : null;
  if (mat.map) {
    mat.map.repeat.set(1, 1);
    mat.map.needsUpdate = true;
  }
  let cursor = 0;

  for (const level of FLAT_LEVELS) {
    let hasPrev = false;
    let prev = { x: 0, y: 0 };
    let running = 0;
    const dr = 0.135 / M.baseRadiusX;

    for (let a = FIELD_A0; a <= FIELD_A1; a += 0.02) {
      const c = contourRadius(a, level);
      if (!c || nearPath(c.x, c.y, 0.5) || nearBench(c.x, c.y, 1.06)) {
        hasPrev = false;
        continue;
      }
      if (slopeAt(c.x, c.y) > 0.95) {
        hasPrev = false;
        continue;
      }

      const inner = pointAt(a, c.r - dr);
      const outer = pointAt(a, c.r + dr);
      const hi = Math.max(0, mountainHeight(inner.x, inner.y));
      const ho = Math.max(0, mountainHeight(outer.x, outer.y));
      if (Math.abs(hi - level) > 0.14 || Math.abs(ho - level) > 0.14) {
        hasPrev = false;
        continue;
      }

      if (!hasPrev) {
        positions.push(inner.x, hi + 0.03, -inner.y, outer.x, ho + 0.03, -outer.y);
        uvs.push(0, 0, 1, 0);
        cursor += 2;
        hasPrev = true;
        running = 0;
        prev = { x: inner.x, y: inner.y };
        continue;
      }

      running += Math.hypot(inner.x - prev.x, inner.y - prev.y);
      positions.push(inner.x, hi + 0.03, -inner.y, outer.x, ho + 0.03, -outer.y);
      uvs.push(0, running / 0.85, 1, running / 0.85);
      indices.push(cursor - 2, cursor, cursor - 1, cursor - 1, cursor, cursor + 1);
      cursor += 2;
      prev = { x: inner.x, y: inner.y };
    }
  }

  if (positions.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'crop-beds';
  return mesh;
}

/** Leafy crop clumps standing in the beds, plus small fruit. */
function buildCrops(mats: MaterialSet, rnd: () => number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'crop-field';

  const leafParts: THREE.BufferGeometry[] = [];
  for (const [dx, dy, dz, r] of [
    [0, 0, 0, 0.1],
    [0.085, 0, -0.05, 0.072],
    [-0.07, 0.005, 0.06, 0.066],
    [0.015, 0.04, 0.08, 0.058],
  ] as const) {
    const g = new THREE.IcosahedronGeometry(r, 0);
    g.scale(1, 0.6, 1);
    g.translate(dx, dy, dz);
    leafParts.push(g);
  }
  const leafGeo = mergeGeometries(leafParts) ?? new THREE.IcosahedronGeometry(0.09, 0);
  leafParts.forEach((g) => g.dispose());

  const maxCrops = 1400;
  const leafMat = mats.crop.clone();
  leafMat.color.setHex(0xffffff);
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, maxCrops);
  const fruitGeo = new THREE.OctahedronGeometry(0.042, 0);
  const fruitMat = mats.cropAlt.clone();
  fruitMat.color.setHex(0xffffff);
  const fruit = new THREE.InstancedMesh(fruitGeo, fruitMat, 300);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  const greens = [0x4c6a2a, 0x5b7a32, 0x3f5c25, 0x688037, 0x55702e];

  let placed = 0;
  let fruits = 0;

  for (const level of FLAT_LEVELS) {
    for (let a = FIELD_A0 + 0.01; a <= FIELD_A1; a += 0.022) {
      const c = contourRadius(a, level);
      if (!c || c.r < 0.32) continue;
      if (nearPath(c.x, c.y, 0.5)) continue;
      if (nearBench(c.x, c.y, 1.06)) continue;
      if (slopeAt(c.x, c.y) > 0.9) continue;

      for (const offset of [-0.075, 0.045]) {
        if (placed >= maxCrops) break;
        if (rnd() < 0.25) continue;
        const rr = c.r + offset / M.baseRadiusX;
        const pp = pointAt(a + (rnd() - 0.5) * 0.012, rr);
        const h = mountainHeight(pp.x, pp.y);
        if (Math.abs(h - level) > 0.12) continue;
        if (nearPath(pp.x, pp.y, 0.45)) continue;

        p.set(pp.x, h + 0.06, -pp.y);
        const sc = 1.0 + rnd() * 0.55;
        s.set(sc, sc * (0.9 + rnd() * 0.35), sc);
        q.setFromAxisAngle(up, rnd() * Math.PI * 2);
        m.compose(p, q, s);
        leaves.setMatrixAt(placed, m);
        col.setHex(greens[(placed * 3 + 1) % greens.length]);
        col.offsetHSL(0, 0, (rnd() - 0.5) * 0.08);
        leaves.setColorAt(placed, col);
        placed++;

        if (fruits < fruit.count && rnd() > 0.86) {
          p.set(pp.x + (rnd() - 0.5) * 0.07, h + 0.14, -pp.y + (rnd() - 0.5) * 0.07);
          s.setScalar(0.75 + rnd() * 0.5);
          m.compose(p, q, s);
          fruit.setMatrixAt(fruits, m);
          col.setHex(rnd() > 0.5 ? 0xc4622a : 0xa83a2e);
          fruit.setColorAt(fruits, col);
          fruits++;
        }
      }
    }
  }

  leaves.count = placed;
  leaves.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  leaves.castShadow = false;
  leaves.receiveShadow = true;
  leaves.name = 'crops';

  fruit.count = fruits;
  fruit.instanceMatrix.needsUpdate = true;
  if (fruit.instanceColor) fruit.instanceColor.needsUpdate = true;
  fruit.castShadow = false;
  fruit.name = 'crop-fruit';

  group.add(leaves, fruit);
  return group;
}

/** Loose rock and outcrops, biased to the steep lateral flank. */
function buildRocks(mats: MaterialSet, rnd: () => number): THREE.InstancedMesh {
  const count = 170;
  const geo = new THREE.DodecahedronGeometry(0.17, 0);
  const mesh = new THREE.InstancedMesh(geo, mats.rock, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const col = new THREE.Color();
  let placed = 0;
  let guard = 0;

  while (placed < count && guard < 60000) {
    guard++;
    const a = rnd() * Math.PI * 2;
    const rho = (rnd() < 0.62 ? 0.5 + rnd() * 0.68 : rnd() * 0.68) * 1.0;
    const x = M.centreX + Math.cos(a) * rho * M.baseRadiusX;
    const y = M.centreY + Math.sin(a) * rho * M.baseRadiusY;
    const h = mountainHeight(x, y);
    if (h < 0.06) continue;
    const e = 0.09;
    const gx = (mountainHeight(x + e, y) - mountainHeight(x - e, y)) / (2 * e);
    const gy = (mountainHeight(x, y + e) - mountainHeight(x, y - e)) / (2 * e);
    const slope = Math.hypot(gx, gy);
    if (slope < 0.55 && rnd() > 0.1) continue;
    if (nearPath(x, y, 0.34)) continue;
    if (onTerraceFlat(x, y) && rnd() > 0.15) continue;
    const big = rnd() > 0.96;
    const sc = big ? 0.6 + rnd() * 0.5 : 0.16 + rnd() * 0.24;
    p.set(x, h + sc * 0.05, -y);
    s.set(sc, sc * (0.5 + rnd() * 0.35), sc * (0.75 + rnd() * 0.45));
    q.setFromEuler(new THREE.Euler(rnd() * 0.5, rnd() * Math.PI * 2, rnd() * 0.5));
    m.compose(p, q, s);
    mesh.setMatrixAt(placed, m);
    const shade = 0.6 + rnd() * 0.2;
    col.setRGB(shade, shade * 0.97, shade * 0.9);
    mesh.setColorAt(placed, col);
    placed++;
  }

  mesh.count = placed;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.name = 'rocks';
  return mesh;
}

/** Low-poly broadleaf trees around the site boundary for scale. */
function buildTrees(mats: MaterialSet, rnd: () => number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'boundary-trees';
  const treeCount = 18;

  // Canopy built in normalised tree units: overlapping lobes give a broad
  // irregular crown instead of the single-ball "lollipop" reading.
  const foliageParts: THREE.BufferGeometry[] = [];
  for (const [dx, dy, dz, r] of [
    [0, 0.62, 0, 0.5],
    [0.4, 0.55, -0.2, 0.37],
    [-0.36, 0.58, 0.22, 0.35],
    [0.08, 0.92, 0.05, 0.36],
    [-0.16, 0.82, -0.3, 0.3],
    [0.26, 1.06, -0.06, 0.24],
    [-0.05, 0.4, -0.34, 0.27],
  ] as const) {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.scale(1, 0.8, 1);
    g.translate(dx, dy, dz);
    // Leaf-clump noise: nudge vertices so lobes read as foliage, not spheres.
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i);
      const py = p.getY(i);
      const pz = p.getZ(i);
      const n = Math.sin(px * 17.3 + py * 9.7) * Math.cos(pz * 13.1 - py * 6.3);
      const k = 1 + n * 0.1;
      p.setXYZ(i, dx + (px - dx) * k, dy + (py - dy) * k, dz + (pz - dz) * k);
    }
    g.computeVertexNormals();
    foliageParts.push(g);
  }
  const foliageGeo = mergeGeometries(foliageParts) ?? new THREE.IcosahedronGeometry(0.4, 0);
  foliageParts.forEach((g) => g.dispose());

  const foliageMat = mats.crop.clone();
  foliageMat.color.setHex(0xffffff);
  const foliage = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
  const trunkGeo = new THREE.CylinderGeometry(0.085, 0.16, 1.0, 8);
  trunkGeo.translate(0, 0.5, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, mats.timber, treeCount);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const col = new THREE.Color();
  let placed = 0;
  let guard = 0;

  while (placed < treeCount && guard < 5000) {
    guard++;
    const a = rnd() * Math.PI * 2;
    const radius = 21 + rnd() * 9;
    const x = 1.2 + Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    // Keep the operating corridor and the lower apron clear.
    if (x > -17 && x < 9 && Math.abs(y) < 5.5) continue;
    if (Math.hypot(x + 10.8, y - 0.2) < 8) continue;
    if (Math.hypot(x - 5, y) < 11) continue;
    const h = Math.max(0, mountainHeight(x, y));
    if (h > 0.1) continue;
    const height = 2.4 + rnd() * 1.9;
    const spread = 1.25 + rnd() * 0.75;

    p.set(x, h + height * 0.02, -y);
    s.set(spread * 1.25, height * 1.02, spread * 1.25);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2);
    m.compose(p, q, s);
    foliage.setMatrixAt(placed, m);
    col.setHSL(0.235 + rnd() * 0.045, 0.32 + rnd() * 0.1, 0.17 + rnd() * 0.06);
    foliage.setColorAt(placed, col);

    p.set(x, h, -y);
    s.set(1, height * 0.55, 1);
    m.compose(p, q, s);
    trunks.setMatrixAt(placed, m);
    placed++;
  }

  foliage.count = placed;
  foliage.instanceMatrix.needsUpdate = true;
  if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true;
  foliage.castShadow = true;
  foliage.receiveShadow = true;
  trunks.count = placed;
  trunks.instanceMatrix.needsUpdate = true;
  trunks.castShadow = true;
  group.add(trunks, foliage);
  return group;
}

/** Site sign beside the lower terminal, facing the approach. */
function buildSiteSign(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'site-sign';
  const x = -14.6;
  const y = 3.1;
  g.position.set(x, 0, -y);
  g.rotation.y = 0.78;

  // Posts.
  for (const dx of [-0.62, 0.62]) {
    g.add(boxAt(0.07, 1.5, 0.07, mats.steelDark, dx, 0.75, -0.04));
    g.add(boxAt(0.2, 0.06, 0.2, mats.concrete, dx, 0.03, -0.04));
  }

  // Board and printed face.
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.66, 0.05), mats.steelDark);
  board.position.set(0, 1.28, -0.02);
  board.castShadow = true;
  g.add(board);

  const faceMat = new THREE.MeshStandardMaterial({
    map: signTexture(),
    roughness: 0.62,
    metalness: 0.08,
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 0.6), faceMat);
  face.position.set(0, 1.28, 0.012);
  g.add(face);

  return g;
}

const boxAt = (
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

/* -------------------------------------------------------------------------- */

export interface TerrainBundle {
  group: THREE.Group;
  mountain: THREE.Mesh;
  dispose: () => void;
}

export function buildTerrain(mats: MaterialSet): TerrainBundle {
  const rnd = mulberry32(20261216);
  const group = new THREE.Group();
  group.name = 'terrain';
  group.rotation.copy(siteWorldRotation);

  const mountain = buildMountain(mats);
  const ground = buildGround(mats);
  const path = buildPath(mats);
  const walls = buildTerraceWalls(mats, rnd);
  const beds = buildCropBeds(mats);
  const crops = buildCrops(mats, rnd);
  const rocks = buildRocks(mats, rnd);
  const trees = buildTrees(mats, rnd);
  const sign = buildSiteSign(mats);

  // Compacted earth apron around the lower terminal.
  const apron = buildApron(mats);

  group.add(ground, apron, mountain, walls, rocks, crops, trees, sign);
  if (beds) group.add(beds);
  if (path) group.add(path);

  const dispose = (): void => {
    mountain.geometry.dispose();
    (mountain.material as THREE.Material).dispose();
    group.traverse((o) => {
      if (o instanceof THREE.Mesh && o !== mountain) {
        o.geometry.dispose();
      }
    });
    crops.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
  };

  return { group, mountain, dispose };
}

export { v3 };
