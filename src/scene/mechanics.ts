import * as THREE from 'three';
import { params } from '../config/parameters';
import { haulRopeRadius } from '../config/derived';
import { ROPE_W } from './frame';
import type { MaterialSet } from './materials';

/**
 * Reusable procedural builders for the Phase 3B mechanical assemblies.
 *
 * Everything here is ILLUSTRATIVE geometry: proportions, spoke counts and
 * fastener placement are scene assumptions chosen to read as industrial
 * machinery. None of it is a manufacturing drawing or a validated design.
 *
 * Local wheel frame (before orientation): axis along +Y, wheel plane XZ.
 * `wheelQuat` maps +Y onto ROPE_W, +X onto +u (uphill) and +Z onto -v.
 */

const UP = new THREE.Vector3(0, 1, 0);

function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  name?: string,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (name) m.name = name;
  return m;
}

function cyl(
  rTop: number,
  rBot: number,
  h: number,
  seg: number,
  mat: THREE.Material,
  name?: string,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  if (name) m.name = name;
  return m;
}

/** Triangular gusset / stiffener plate extruded along local Z, then placed. */
function gusset(
  legA: number,
  legB: number,
  thickness: number,
  mat: THREE.Material,
  name?: string,
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(legA, 0);
  shape.lineTo(0, legB);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geo.translate(0, 0, -thickness / 2);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  if (name) m.name = name;
  return m;
}

export interface GroovedWheelSpec {
  /** Base name, e.g. 'bull', 'return', 'guide-A1'. */
  name: string;
  pitchRadius: number;
  width: number;
  flangeHeight: number;
  spokeCount: number;
  hubRadius: number;
  rimInnerRadius: number;
  shaftRadius: number;
  /** Axial shaft extent along local Y (metres, signed). */
  shaftFrom: number;
  shaftTo: number;
  spokeThickness: number;
  rimMaterial: 'steel' | 'galv';
  hubMaterial: 'steel' | 'steelDark' | 'painted';
}

export interface BuiltWheel {
  /** Rotating wheel assembly: rim, flanges, spokes, hub, shaft. Local +Y axis. */
  group: THREE.Group;
  rim: THREE.Mesh;
  flanges: THREE.Mesh[];
  spokes: THREE.Mesh[];
  hub: THREE.Group;
  shaft: THREE.Mesh;
  spec: GroovedWheelSpec;
}

export const bullWheelSpec = (): GroovedWheelSpec => ({
  name: 'bull',
  pitchRadius: params.drive.bullPitchRadius,
  width: params.drive.bullWidth,
  flangeHeight: params.drive.bullFlangeHeight,
  spokeCount: params.drive.bullSpokes,
  hubRadius: 0.13,
  rimInnerRadius: 0.44,
  shaftRadius: 0.032,
  shaftFrom: -0.34,
  shaftTo: 0.2,
  spokeThickness: 0.05,
  rimMaterial: 'steel',
  hubMaterial: 'steelDark',
});

export const returnWheelSpec = (): GroovedWheelSpec => ({
  name: 'return',
  pitchRadius: params.returnWheel.pitchRadius,
  width: params.returnWheel.width,
  flangeHeight: params.returnWheel.flangeHeight,
  spokeCount: params.returnWheel.spokes,
  hubRadius: 0.13,
  rimInnerRadius: 0.44,
  shaftRadius: 0.032,
  shaftFrom: -0.2,
  shaftTo: 0.2,
  spokeThickness: 0.05,
  rimMaterial: 'steel',
  hubMaterial: 'steelDark',
});

export const guideWheelSpec = (name: string): GroovedWheelSpec => ({
  name,
  pitchRadius: params.drive.guidePitchRadius,
  width: params.drive.guideWidth,
  flangeHeight: params.drive.guideFlangeHeight,
  spokeCount: params.drive.guideSpokes,
  hubRadius: 0.042,
  rimInnerRadius: 0.1,
  shaftRadius: 0.015,
  shaftFrom: -0.125,
  shaftTo: 0.125,
  spokeThickness: 0.012,
  rimMaterial: 'galv',
  hubMaterial: 'steelDark',
});

/** Closed annular ring plate (lathe profile) with outward normals. */
function ringGeometry(rInner: number, rOuter: number, thickness: number, segments: number): THREE.LatheGeometry {
  const h = thickness / 2;
  const pts: Array<[number, number]> = [
    [rInner, h],
    [rOuter, h],
    [rOuter, -h],
    [rInner, -h],
    [rInner, h],
  ];
  return new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
}

/**
 * Build an industrial grooved/flanged spoked wheel.
 *
 * The rim is a revolved closed cross-section: thick structural rim wall, a
 * circumferential rope groove recessed between two raised retaining flanges,
 * with the groove bottom at `pitchRadius - haulRopeRadius` so a rope centred
 * at `pitchRadius` seats on the groove bottom without intersecting the wheel.
 * Separate bolted flange rings, tapered spokes, a substantial hub, hub bolts
 * and a through shaft are added as individually named parts.
 */
export function buildGroovedWheel(spec: GroovedWheelSpec, mats: MaterialSet): BuiltWheel {
  const g = new THREE.Group();
  g.name = `${spec.name}-wheel`;

  const R = spec.pitchRadius;
  const halfW = spec.width / 2;
  const flangeR = R + spec.flangeHeight;
  const grooveBottom = R - haulRopeRadius;
  // Groove width: rope diameter plus a small illustrative running clearance.
  const gHalf = Math.max(haulRopeRadius * 1.5, spec.width * 0.085);
  const chamfer = Math.min(0.008, spec.flangeHeight * 0.14, spec.width * 0.08);
  const shoulderR = R + spec.flangeHeight * 0.1;
  const rimInner = spec.rimInnerRadius;
  const rimMat = spec.rimMaterial === 'galv' ? mats.galv : mats.steel;
  const hubMat = spec.hubMaterial === 'painted' ? mats.painted : mats.steelDark;
  const segments = R > 0.3 ? 96 : 48;

  // Closed revolved cross-section, ordered top-inner -> top-outer -> outer
  // wall down -> bottom-outer -> bottom-inner -> inner bore up so the lathe
  // normals face outward.
  const profile: Array<[number, number]> = [
    [rimInner, halfW],
    [flangeR - chamfer, halfW],
    [flangeR, halfW - chamfer],
    [flangeR, gHalf],
    [shoulderR, gHalf],
    [grooveBottom, gHalf * 0.5],
    [grooveBottom, -gHalf * 0.5],
    [shoulderR, -gHalf],
    [flangeR, -gHalf],
    [flangeR, -halfW + chamfer],
    [flangeR - chamfer, -halfW],
    [rimInner, -halfW],
    [rimInner, halfW],
  ];
  const rimGeo = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.name = `${spec.name}-rim`;
  rim.castShadow = true;
  rim.receiveShadow = true;
  g.add(rim);

  // Separate bolted retaining flange rings on each outer face. The revolved
  // rim already forms the two raised flanges; these rings make the retaining
  // flanges individually visible, named and inspectable.
  const flangeRings: THREE.Mesh[] = [];
  const ringThickness = Math.min(0.012, spec.width * 0.12);
  const ringInner = flangeR - Math.min(0.07, spec.flangeHeight * 1.05);
  for (const [sign, tag] of [
    [1, 'near'],
    [-1, 'far'],
  ] as const) {
    const ring = new THREE.Mesh(
      ringGeometry(ringInner, flangeR - 0.004, ringThickness, segments),
      mats.galv,
    );
    ring.name = `${spec.name}-flange-${tag}`;
    ring.position.y = sign * (halfW + ringThickness * 0.35);
    ring.castShadow = true;
    ring.receiveShadow = true;
    g.add(ring);
    flangeRings.push(ring);

    // Retaining-ring fasteners around the flange face.
    const boltCount = R > 0.3 ? 12 : 8;
    const boltR = Math.min(0.009, spec.width * 0.08);
    const boltLen = ringThickness * 1.5;
    for (let i = 0; i < boltCount; i++) {
      const a = ((i + 0.5) / boltCount) * Math.PI * 2;
      const bolt = cyl(boltR, boltR, boltLen, 6, mats.steelDark, `${spec.name}-flange-bolt`);
      const br = flangeR - Math.min(0.03, spec.flangeHeight * 0.45);
      bolt.position.set(
        Math.cos(a) * br,
        sign * (halfW + ringThickness * 0.9),
        Math.sin(a) * br,
      );
      g.add(bolt);
    }
  }

  // Tapered cast spokes with open gaps between them.
  const spokes: THREE.Mesh[] = [];
  const spokeR0 = spec.hubRadius * 0.82;
  const spokeR1 = rimInner + 0.012;
  const spokeLen = spokeR1 - spokeR0;
  const wHub = Math.max(spec.pitchRadius * 0.105, 0.014);
  const wRim = wHub * 0.62;
  const spokeShape = new THREE.Shape();
  spokeShape.moveTo(spokeR0, -wHub / 2);
  spokeShape.lineTo(spokeR1, -wRim / 2);
  spokeShape.lineTo(spokeR1, wRim / 2);
  spokeShape.lineTo(spokeR0, wHub / 2);
  spokeShape.closePath();
  const spokeGeo = new THREE.ExtrudeGeometry(spokeShape, {
    depth: spec.spokeThickness,
    bevelEnabled: true,
    bevelSize: Math.min(0.003, spec.spokeThickness * 0.12),
    bevelThickness: Math.min(0.003, spec.spokeThickness * 0.12),
    bevelSegments: 1,
    curveSegments: 1,
  });
  spokeGeo.translate(0, 0, -spec.spokeThickness / 2);
  // Shape X -> local X (radial), extrude Z -> local Y (axial thickness),
  // shape Y -> local -Z (tangential).
  spokeGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < spec.spokeCount; i++) {
    const a = (i / spec.spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, mats.steel);
    spoke.name = `${spec.name}-spoke`;
    spoke.rotation.y = a;
    spoke.castShadow = true;
    spoke.receiveShadow = true;
    g.add(spoke);
    spokes.push(spoke);
  }
  void spokeLen;

  // Substantial hub: barrel, raised central boss, machined end caps, bolts.
  const hub = new THREE.Group();
  hub.name = `${spec.name}-hub`;
  const hubBarrel = cyl(spec.hubRadius, spec.hubRadius, spec.width * 1.05, 28, hubMat, `${spec.name}-hub-barrel`);
  hub.add(hubBarrel);
  const hubBossR = spec.hubRadius * 0.72;
  const hubBossLen = spec.width * 1.35;
  const hubBoss = cyl(hubBossR, hubBossR, hubBossLen, 24, hubMat, `${spec.name}-hub-boss`);
  hub.add(hubBoss);
  const capThickness = Math.max(0.01, spec.width * 0.12);
  for (const sign of [1, -1]) {
    const cap = cyl(
      hubBossR * 0.86,
      hubBossR * 0.86,
      capThickness,
      24,
      mats.galv,
      `${spec.name}-hub-cap`,
    );
    cap.position.y = sign * (hubBossLen / 2 + capThickness / 2);
    hub.add(cap);
    const boltCount = spec.pitchRadius > 0.3 ? 8 : 6;
    for (let i = 0; i < boltCount; i++) {
      const a = (i / boltCount) * Math.PI * 2;
      const bolt = cyl(
        Math.max(0.005, spec.hubRadius * 0.045),
        Math.max(0.005, spec.hubRadius * 0.045),
        0.012,
        6,
        mats.steelDark,
        `${spec.name}-hub-bolt`,
      );
      bolt.position.set(
        Math.cos(a) * hubBossR * 0.62,
        sign * (hubBossLen / 2 + capThickness + 0.004),
        Math.sin(a) * hubBossR * 0.62,
      );
      hub.add(bolt);
    }
  }
  g.add(hub);

  // Through shaft (rotates with the wheel; static bearing housings surround it).
  const shaftLen = spec.shaftTo - spec.shaftFrom;
  const shaft = cyl(spec.shaftRadius, spec.shaftRadius, shaftLen, 20, mats.galv, `${spec.name}-shaft`);
  shaft.position.y = (spec.shaftFrom + spec.shaftTo) / 2;
  g.add(shaft);

  return { group: g, rim, flanges: flangeRings, spokes, hub, shaft, spec };
}

export interface WheelSupportOptions {
  /** Assembly name, e.g. 'support-A1'. */
  name: string;
  /** Inspector label shown for this individual support assembly. */
  label: string;
  wheel: BuiltWheel;
  mats: MaterialSet;
  wheelQuat: THREE.Quaternion;
  /** World elevation of the deck/plinth top the base plates sit on. */
  deckTopWorld: number;
  /** World elevation of the wheel centre. */
  wheelCentreZ: number;
  /** Axial distance of each bearing from the wheel centre plane (|w|). */
  bearingOffset: number;
  /** Bearing housing radius. */
  housingRadius: number;
  /** Lateral half-span of the fixed portal frame (|v| from wheel centre). */
  postLateralOffset: number;
  beamHeight: number;
  beamWidthX: number;
  postSection: number;
  baseSize: number;
  /** Bull wheel: lower bearing is carried by the drive gearbox instead. */
  includeLowerPedestal: boolean;
  /** Include the fixed portal frame + upper bearing (default true). */
  includePortal?: boolean;
}

export interface BuiltSupportAssembly {
  /** Static support group positioned at the wheel centre (identity rotation). */
  group: THREE.Group;
  /** Static parts only (everything except the rotating wheel group). */
  staticGroup: THREE.Group;
  wheel: BuiltWheel;
  bearings: THREE.Object3D[];
  basePlates: THREE.Mesh[];
  fasteners: THREE.Object3D[];
}

/**
 * Build an individual fixed guide-wheel mechanical support assembly.
 *
 * Concept only: a fixed deck base plate, structural bracket / pedestal, a
 * fixed portal yoke straddling the wheel, two bearing housings, a lower
 * support column (except where the drive gearbox carries the lower bearing),
 * gusset reinforcement and anchor/cover fasteners. Nothing here tilts,
 * slides, self-balances or is powered; the support group is static and only
 * the child wheel group rotates.
 *
 * The group origin is the wheel centre in scene coordinates with identity
 * rotation, so static parts are authored in world-vertical axes while the
 * rotating wheel child is oriented by `wheelQuat`.
 */
export function buildWheelSupportAssembly(opts: WheelSupportOptions): BuiltSupportAssembly {
  const {
    wheel,
    mats,
    wheelQuat,
    deckTopWorld,
    wheelCentreZ,
    bearingOffset,
    housingRadius,
    postLateralOffset,
    beamHeight,
    beamWidthX,
    postSection,
    baseSize,
    includeLowerPedestal,
    includePortal = true,
  } = opts;
  const name = opts.name;

  const group = new THREE.Group();
  group.name = name;
  group.userData.label = opts.label;

  const staticGroup = new THREE.Group();
  staticGroup.name = `${name}-static`;
  group.add(staticGroup);

  // Rotating wheel assembly, oriented by `wheelQuat` (ROPE_W for bull/return,
  // ROPE_V for the vertical guide wheels).
  wheel.group.quaternion.copy(wheelQuat);
  group.add(wheel.group);

  const bearings: THREE.Object3D[] = [];
  const basePlates: THREE.Mesh[] = [];
  const fasteners: THREE.Object3D[] = [];

  const deckY = deckTopWorld - wheelCentreZ; // local scene y of deck top
  // Actual wheel axle in scene coordinates, derived from the wheel orientation
  // so the support always follows the wheel it carries: ROPE_W for the
  // horizontal working-plane bull/return wheels (axle nearly vertical), ROPE_V
  // for the vertical guide wheels (horizontal lateral axle).
  const axle = new THREE.Vector3(0, 1, 0).applyQuaternion(wheelQuat);
  const horizontalAxle = Math.abs(axle.y) < 0.5;

  const addBase = (x: number, z: number, label: string, size = baseSize): void => {
    const plate = box(size, 0.022, size, mats.steelDark, x, deckY + 0.024, z, `${label}-base-plate`);
    staticGroup.add(plate);
    basePlates.push(plate);
    // Anchor bolts at the plate corners.
    const inset = size * 0.32;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bolt = cyl(0.011, 0.011, 0.03, 6, mats.galv, `${label}-anchor-bolt`);
        bolt.position.set(x + sx * inset, deckY + 0.047, z + sz * inset);
        staticGroup.add(bolt);
        fasteners.push(bolt);
      }
    }
    // Grout pad under the plate.
    staticGroup.add(
      box(size * 1.08, 0.012, size * 1.08, mats.concrete, x, deckY + 0.006, z, `${label}-grout-pad`),
    );
  };

  const addBearing = (sign: 1 | -1, label: string): void => {
    const cx = sign * bearingOffset * axle.x;
    const cy = sign * bearingOffset * axle.y;
    const cz = sign * bearingOffset * axle.z;
    const housing = new THREE.Group();
    housing.name = `${name}-bearing-${label}`;
    housing.position.set(cx, cy, cz);
    housing.quaternion.copy(wheelQuat);

    const housingLen = Math.max(0.045, housingRadius * 1.15);
    // Plummer-block style housing: cylindrical bore body with a square flange.
    const body = cyl(
      housingRadius,
      housingRadius,
      housingLen,
      18,
      mats.painted,
      `${name}-bearing-body`,
    );
    housing.add(body);
    const flange = box(
      housingRadius * 2.25,
      housingLen * 0.62,
      housingRadius * 2.25,
      mats.steelDark,
      0,
      0,
      0,
      `${name}-bearing-flange`,
    );
    housing.add(flange);
    const cap = cyl(
      housingRadius * 0.72,
      housingRadius * 0.72,
      housingLen * 1.12,
      16,
      mats.galv,
      `${name}-bearing-cap`,
    );
    housing.add(cap);
    // Cap bolts on the outer face.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bolt = cyl(
          Math.max(0.006, housingRadius * 0.13),
          Math.max(0.006, housingRadius * 0.13),
          housingLen * 0.25,
          6,
          mats.steelDark,
          `${name}-bearing-bolt`,
        );
        bolt.position.set(
          sx * housingRadius * 0.72,
          housingLen * 0.5,
          sz * housingRadius * 0.72,
        );
        housing.add(bolt);
        fasteners.push(bolt);
      }
    }
    staticGroup.add(housing);
    bearings.push(housing);
  };

  // Both bearings sit on the actual wheel axle at ±bearingOffset (outside the
  // wheel width on the shaft). Names 'lower' / 'upper' follow the negative /
  // positive axle direction; on a vertical guide wheel's horizontal lateral
  // axle these are the two lateral sides of the wheel.
  addBearing(-1, 'lower');
  addBearing(1, 'upper');
  const lowerX = -bearingOffset * axle.x;
  const lowerY = -bearingOffset * axle.y;
  const upperX = bearingOffset * axle.x;
  const upperY = bearingOffset * axle.y;
  const flangeR = wheel.spec.pitchRadius + wheel.spec.flangeHeight;

  if (horizontalAxle) {
    // Vertical guide wheels (axle ROPE_V, horizontal lateral). The fixed
    // support is kept entirely below the wheel so it can never foul the haul
    // rope wrapping around the vertical wheel or the track rope passing above
    // the lane.
    const beamLen = postLateralOffset * 2 + postSection * 2;
    if (includePortal) {
      const beamTop = -(flangeR + 0.06);
      const beamUnderside = beamTop - beamHeight;
      const beamCentreY = beamTop - beamHeight / 2;
      const beam = box(beamWidthX, beamHeight, beamLen, mats.steelDark, 0, beamCentreY, 0, `${name}-yoke-beam`);
      staticGroup.add(beam);
      for (const sz of [-1, 1]) {
        const endZ = sz * (postLateralOffset + postSection * 0.5);
        const endPlate = box(beamWidthX * 1.2, beamHeight * 1.18, 0.018, mats.steel, 0, beamCentreY, endZ + sz * (postSection * 0.5 + 0.009), `${name}-yoke-end-plate`);
        staticGroup.add(endPlate);
      }
      // Portal end posts down to deck base plates.
      const postH = beamUnderside - deckY - 0.022;
      for (const sz of [-1, 1]) {
        const pz = sz * postLateralOffset;
        if (postH > 0.03) {
          const post = box(postSection, postH, postSection, mats.steelDark, 0, deckY + 0.022 + postH / 2, pz, `${name}-yoke-post`);
          staticGroup.add(post);
        }
        addBase(0, pz, `${name}-post-${sz > 0 ? 'b' : 'a'}`, baseSize);
        if (postH > 0.03) {
          for (const sx of [-1, 1]) {
            const bg = gusset(postSection * 1.3, Math.min(0.11, postH * 0.4), 0.014, mats.steel, `${name}-base-gusset`);
            bg.position.set(sx * (postSection / 2), deckY + 0.022, pz);
            bg.rotation.y = sx > 0 ? 0 : Math.PI;
            staticGroup.add(bg);
          }
        }
      }
      // Bearing pedestal columns from the yoke beam up to each housing.
      for (const [sign, label] of [
        [-1, 'lower'],
        [1, 'upper'],
      ] as const) {
        const bz = sign * bearingOffset * axle.z;
        const pedestalH = Math.max(0.02, -housingRadius - beamTop);
        const ped = box(postSection, pedestalH, postSection, mats.steelDark, 0, beamTop + pedestalH / 2, bz, `${name}-bearing-pedestal-${label}`);
        staticGroup.add(ped);
        staticGroup.add(box(postSection * 1.35, 0.024, postSection * 1.35, mats.steel, 0, -housingRadius - 0.012, bz, `${name}-bearing-saddle`));
      }
      // Central pedestal column under the yoke beam.
      if (includeLowerPedestal) {
        const colH = beamUnderside - deckY - 0.022;
        if (colH > 0.05) {
          const col = box(postSection, colH, postSection, mats.steelDark, 0, deckY + 0.022 + colH / 2, 0, `${name}-pedestal-column`);
          staticGroup.add(col);
          for (const sx of [-1, 1]) {
            const gs = gusset(postSection * 1.4, Math.min(0.14, colH * 0.5), 0.016, mats.steel, `${name}-gusset`);
            gs.position.set(sx * (postSection / 2 - 0.008), deckY + 0.022, 0);
            gs.rotation.y = sx > 0 ? 0 : Math.PI;
            staticGroup.add(gs);
          }
        }
        addBase(0, 0, `${name}-column`, baseSize * 0.78);
      }
    }
  } else {
    // Working-plane bull/return wheels (axle ROPE_W, nearly vertical): the
    // lower bearing sits on a pedestal column and the upper bearing hangs from
    // the fixed portal yoke above the wheel.
    if (includeLowerPedestal) {
      const colTop = lowerY - housingRadius;
      const colH = colTop - deckY;
      if (colH > 0.05) {
        const col = box(postSection, colH, postSection, mats.steelDark, lowerX, deckY + colH / 2, 0, `${name}-pedestal-column`);
        staticGroup.add(col);
        // Column stiffener gussets in the two world planes.
        for (const sz of [-1, 1]) {
          const gs = gusset(postSection * 1.4, Math.min(0.14, colH * 0.5), 0.016, mats.steel, `${name}-gusset`);
          gs.position.set(lowerX, deckY + 0.022, sz * (postSection / 2 - 0.008));
          gs.rotation.y = sz > 0 ? -Math.PI / 2 : Math.PI / 2;
          staticGroup.add(gs);
        }
        // Cap saddle tying the column top to the bearing housing.
        staticGroup.add(
          box(postSection * 1.35, 0.028, postSection * 1.35, mats.steel, lowerX, colTop - 0.014, 0, `${name}-saddle`),
        );
      }
      addBase(lowerX, 0, `${name}-column`, baseSize * 0.78);
    }

    if (includePortal) {
      const beamCentreY = upperY + housingRadius + 0.05 + beamHeight / 2;
      const beamHalfH = beamHeight / 2;
      const postTop = beamCentreY - beamHalfH;
      const postH = postTop - deckY - 0.022;
      const beamLen = postLateralOffset * 2 + postSection * 2;

      // Cross-beam over the wheel.
      const beam = box(beamWidthX, beamHeight, beamLen, mats.steelDark, 0, beamCentreY, 0, `${name}-yoke-beam`);
      staticGroup.add(beam);
      // Beam end plates and bolts.
      for (const sz of [-1, 1]) {
        const endZ = sz * (postLateralOffset + postSection * 0.5);
        const endPlate = box(beamWidthX * 1.25, beamHeight * 1.25, 0.018, mats.steel, 0, beamCentreY, endZ + sz * (postSection * 0.5 + 0.009), `${name}-yoke-end-plate`);
        staticGroup.add(endPlate);
        for (const sy of [-1, 1]) {
          const bolt = cyl(0.01, 0.01, 0.022, 6, mats.galv, `${name}-yoke-bolt`);
          bolt.rotation.x = Math.PI / 2;
          bolt.position.set(0, beamCentreY + sy * beamHeight * 0.28, endZ + sz * (postSection * 0.5 + 0.026));
          staticGroup.add(bolt);
          fasteners.push(bolt);
        }
      }

      // Portal side posts down to deck base plates.
      for (const sz of [-1, 1]) {
        const pz = sz * postLateralOffset;
        const post = box(postSection, postH, postSection, mats.steelDark, 0, deckY + 0.022 + postH / 2, pz, `${name}-yoke-post`);
        staticGroup.add(post);
        addBase(0, pz, `${name}-post-${sz > 0 ? 'b' : 'a'}`, baseSize);
        // Knee gusset from post to beam.
        const kg = gusset(beamHeight * 1.6, postSection * 1.4, 0.014, mats.steel, `${name}-knee-gusset`);
        kg.position.set(beamWidthX / 2 - 0.007, beamCentreY - beamHalfH, pz);
        kg.rotation.y = -Math.PI / 2;
        staticGroup.add(kg);
        // Base gussets.
        for (const sx of [-1, 1]) {
          const bg = gusset(postSection * 1.3, Math.min(0.11, postH * 0.4), 0.014, mats.steel, `${name}-base-gusset`);
          bg.position.set(sx * (postSection / 2), deckY + 0.022, pz);
          bg.rotation.y = sx > 0 ? 0 : Math.PI;
          staticGroup.add(bg);
        }
      }

      // Upper bearing hanger saddle from the cross-beam down to the housing.
      const hangerH = Math.max(0.02, beamCentreY - beamHalfH - (upperY + housingRadius));
      const hanger = box(
        Math.max(0.06, housingRadius * 1.3),
        hangerH,
        Math.max(0.06, housingRadius * 1.3),
        mats.steel,
        upperX,
        upperY + housingRadius + hangerH / 2,
        0,
        `${name}-upper-bearing-saddle`,
      );
      staticGroup.add(hanger);
    }
  }

  return { group, staticGroup, wheel, bearings, basePlates, fasteners };
}

/**
 * Dedicated bull-wheel cross-section display model (illustrative, 2x scale).
 *
 * A radial-axial slice through the rim profile shows the thick rim wall, the
 * recessed circumferential rope groove, the two raised retaining flanges and a
 * haul-rope cross-section seated on the groove bottom at the pitch radius.
 * Mounted on a small stand beside the lower terminal; not part of the machine.
 */
export function buildBullSectionModel(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'bull-section-model';

  const R = params.drive.bullPitchRadius;
  const halfW = params.drive.bullWidth / 2;
  const flangeR = R + params.drive.bullFlangeHeight;
  const grooveBottom = R - haulRopeRadius;
  const gHalf = Math.max(haulRopeRadius * 1.5, params.drive.bullWidth * 0.085);
  const chamfer = Math.min(0.008, params.drive.bullFlangeHeight * 0.14, params.drive.bullWidth * 0.08);
  const shoulderR = R + params.drive.bullFlangeHeight * 0.1;
  const rimInner = 0.44;

  // Stand: concrete pad, steel post and top plate that carries the slab.
  g.add(box(0.56, 0.06, 0.42, mats.concrete, 0, 0.03, 0, 'section-stand-base'));
  g.add(box(0.1, 1.12, 0.1, mats.steelDark, 0, 0.62, 0, 'section-stand-post'));
  g.add(box(0.72, 0.04, 0.36, mats.steelDark, 0, 1.16, 0, 'section-stand-plate'));
  for (const sx of [-1, 1]) {
    const brace = box(0.014, 0.11, 0.09, mats.steelDark, sx * 0.06, 1.09, 0, 'section-stand-gusset');
    brace.rotation.z = sx * -0.62;
    g.add(brace);
  }

  const scale = 2.6;
  const content = new THREE.Group();
  content.name = 'bull-section-content';
  // The slab is authored with radial = local X and axial = local Y. Turn it a
  // quarter turn about Z so radial points up: the groove then opens upward
  // and the rope sits in it like a section cut through the top of the wheel
  // rim, with the slab's inner edge resting on the stand top plate.
  content.position.set(0, 1.18 + (R - rimInner) * scale, 0);
  content.rotation.z = Math.PI / 2;
  content.scale.setScalar(scale);
  g.add(content);

  // Radial-axial cross-section slab: shape X = radius (relative to R), shape Y = axial.
  const rOff = R;
  const profile: Array<[number, number]> = [
    [rimInner, halfW],
    [flangeR - chamfer, halfW],
    [flangeR, halfW - chamfer],
    [flangeR, gHalf],
    [shoulderR, gHalf],
    [grooveBottom, gHalf * 0.5],
    [grooveBottom, -gHalf * 0.5],
    [shoulderR, -gHalf],
    [flangeR, -gHalf],
    [flangeR, -halfW + chamfer],
    [flangeR - chamfer, -halfW],
    [rimInner, -halfW],
  ];
  const shape = new THREE.Shape();
  profile.forEach(([r, y], i) => {
    if (i === 0) shape.moveTo(r - rOff, y);
    else shape.lineTo(r - rOff, y);
  });
  shape.closePath();
  const slabGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.05,
    bevelEnabled: false,
    curveSegments: 1,
  });
  slabGeo.translate(0, 0, -0.025);
  const slab = new THREE.Mesh(slabGeo, mats.steel);
  slab.name = 'bull-section-slab';
  slab.castShadow = true;
  slab.receiveShadow = true;
  content.add(slab);

  // Rope cross-section (short axial run of rope) centred at pitch radius,
  // seated on the groove bottom with its surface tangent to the groove.
  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(haulRopeRadius, haulRopeRadius, 0.16, 24),
    mats.ropeHaul,
  );
  rope.name = 'bull-section-rope';
  rope.rotation.x = Math.PI / 2;
  rope.position.set(R - rOff, 0, 0);
  rope.castShadow = true;
  content.add(rope);

  // Pitch-circle reference line across the cut face at pitch radius. It runs
  // through the slab thickness so it shows on both faces of the section.
  const ref = box(0.003, 0.14, 0.056, mats.safety, R - rOff, 0, 0, 'bull-section-pitch-ref');
  content.add(ref);

  return g;
}

export const MECHANICS_AXIS = ROPE_W.clone();
export const MECHANICS_UP = UP.clone();
