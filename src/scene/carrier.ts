import * as THREE from 'three';
import { params } from '../config/parameters';
import type { MaterialSet } from './materials';

/**
 * Phase 3B realistic dual-carrier builder — master reference-based revision.
 *
 * One reusable builder (`buildCarrier`) constructs BOTH carrier assemblies, so
 * Carrier A and Carrier B are mechanically identical: four vertically oriented
 * grooved trolley wheels on two tandem bogies (two wheels per bogie, horizontal
 * lateral axles), two bogie pivot pins, one rigid main connecting frame, two
 * outboard steel arms ending in red haul-rope clamp blocks that straddle the
 * moving haul rope, an articulated suspension linkage with twin V-arms,
 * equaliser discs and toothed quadrant, one central hanger and one deep
 * open-top flared red sheet-metal bucket with four recessed ribbed panels.
 *
 * Local carrier frame (world-agnostic, posed by the ropeway each frame):
 *   +X = uphill along the track rope, +Y = working-plane normal away from the
 *   rope, +Z = lateral (horizontal). Origin = track-rope centreline at the
 *   carrier reference point. The carrier group is rotated onto the actual
 *   track-rope tangent, including slope and sag.
 *
 * Everything here is ILLUSTRATIVE geometry styled from the stakeholder
 * reference photograph and height diagram. Nothing is a fabrication drawing or
 * a validated design; grip/hinge hardware is conceptual, not a selected product.
 */

const T = params.trolley;
const C = params.carrier;

export const TRACK_ROPE_RADIUS = params.rope.trackDiameter / 2;
/** Wheel centre height above the track-rope centre (groove bottom + rope radius). */
export const WHEEL_CENTRE_Y = T.wheelRadius + TRACK_ROPE_RADIUS;
export const WHEEL_FLANGE_RADIUS = T.wheelRadius + T.wheelFlangeHeight;
/** Main-frame local vertical position of the upper suspension pivots. */
export const MAIN_APEX_Y = -(C.pivotDrop - T.bogiePivotDrop);
export const MAIN_UPPER_PIVOT_Y = MAIN_APEX_Y + T.suspensionArmDrop;
export const BOGIE_PLATE_Z = 0.046;
const BOGIE_PLATE_T = 0.014;
const BOGIE_BOTTOM_Y = -0.03;
const BOGIE_TOP_Y = BOGIE_BOTTOM_Y + T.frameHeight;
const BOGIE_HALF_LEN = T.frameLength / 2;
const MAIN_HALF_SPAN = T.bogiePivotOffset;
const ARM_Z = 0.074;
const BRACKET_Z = 0.06;

/**
 * Haul-rope clamp + downward arm stack. Each bogie carries one outboard arm
 * offset `ARM_OFFSET_X` away from the carrier centre; the arm runs from the
 * underside of the bogie box down to the red clamp block on the haul rope.
 * All are ILL dimensions.
 */
const ARM_OFFSET_X = 0.10;
const ARM_TOP_Y = BOGIE_BOTTOM_Y - 0.024;
const ARM_HALF_X = 0.023;
const ARM_HALF_Z = 0.020;
const CLAMP_JAW_H = 0.034;
const CLAMP_JAW_Z = 0.062;
const CLAMP_HALF_GAP = T.clampGap / 2;
const CLAMP_JAW_Y = CLAMP_HALF_GAP + CLAMP_JAW_H / 2;
const CLAMP_SHOE_H = 0.012;
/** Distance from the haul-rope centre up to the top of the clamp arm shoe. */
const CLAMP_TOP_OFFSET = CLAMP_HALF_GAP + CLAMP_JAW_H + CLAMP_SHOE_H;
export const CARRIER_ARM_OFFSET = ARM_OFFSET_X;
export const CARRIER_ARM_TOP_Y = ARM_TOP_Y;
export const CARRIER_CLAMP_TOP_OFFSET = CLAMP_TOP_OFFSET;
export const CARRIER_ARM_HALF_X = ARM_HALF_X;
export const CARRIER_ARM_HALF_Z = ARM_HALF_Z;

const Y_UNIT = new THREE.Vector3(0, 1, 0);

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

function cylY(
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

/** Cylinder whose axis is local +Z (wheel axles, pivot pins, hubs). */
function cylZ(
  rTop: number,
  rBot: number,
  h: number,
  seg: number,
  mat: THREE.Material,
  name?: string,
): THREE.Mesh {
  const m = cylY(rTop, rBot, h, seg, mat, name);
  m.rotation.x = Math.PI / 2;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Cylinder whose axis is local +X (hinge pins, cross bolts). */
function cylX(
  rTop: number,
  rBot: number,
  h: number,
  seg: number,
  mat: THREE.Material,
  name?: string,
): THREE.Mesh {
  const m = cylY(rTop, rBot, h, seg, mat, name);
  m.rotation.z = -Math.PI / 2;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Flat plate extruded along Z from an XY polygon (centred on z = 0). */
function plate(
  pts: Array<[number, number]>,
  thickness: number,
  mat: THREE.Material,
  name?: string,
): THREE.Mesh {
  const shape = new THREE.Shape();
  pts.forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  if (name) m.name = name;
  return m;
}

function chamferRect(hw: number, hh: number, ch: number): Array<[number, number]> {
  return [
    [-hw + ch, -hh],
    [hw - ch, -hh],
    [hw, -hh + ch],
    [hw, hh - ch],
    [hw - ch, hh],
    [-hw + ch, hh],
    [-hw, hh - ch],
    [-hw, -hh + ch],
  ];
}

/** Box strut whose local Y axis runs from p1 (bottom) to p2 (top). */
function strutBetween(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  w: number,
  d: number,
  mat: THREE.Material,
  name?: string,
): THREE.Mesh {
  const dir = p2.clone().sub(p1);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, d), mat);
  m.position.copy(p1).add(p2).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(Y_UNIT, dir.normalize());
  m.castShadow = true;
  m.receiveShadow = true;
  if (name) m.name = name;
  return m;
}

function addAt<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z);
  return o;
}

// ---------------------------------------------------------------------------
// Grooved trolley wheel (rotating) + static axle / bearing hardware
// ---------------------------------------------------------------------------

/**
 * Rotating grooved trolley wheel. Local axle = +Z, wheel plane = XY. The
 * groove bottom is at T.wheelRadius from the centre, so the track-rope centre
 * (one track-rope radius above the groove bottom) sits at WHEEL_CENTRE_Y.
 */
function buildTrolleyWheel(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'trolley-wheel';

  const R = T.wheelRadius;
  const halfW = T.wheelWidth / 2;
  const flangeR = WHEEL_FLANGE_RADIUS;
  const rimInner = R - 0.028;
  const grooveHalf = TRACK_ROPE_RADIUS + 0.002;
  const profile: Array<[number, number]> = [
    [rimInner, halfW],
    [flangeR, halfW],
    [flangeR, grooveHalf + 0.003],
    [flangeR - 0.012, grooveHalf],
    [R, grooveHalf * 0.85],
    [R, -grooveHalf * 0.85],
    [flangeR - 0.012, -grooveHalf],
    [flangeR, -grooveHalf - 0.003],
    [flangeR, -halfW],
    [rimInner, -halfW],
    [rimInner, halfW],
  ];
  const rimGeo = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    48,
  );
  rimGeo.rotateX(Math.PI / 2); // lathe axis +Y -> wheel axle +Z
  const rim = new THREE.Mesh(rimGeo, mats.red);
  rim.name = 'trolley-wheel-rim';
  rim.castShadow = true;
  rim.receiveShadow = true;
  g.add(rim);

  // Pressed steel web disc behind the rim, stepped to read as a pressed dish.
  const web = cylZ(rimInner + 0.004, rimInner + 0.004, 0.018, 40, mats.red, 'trolley-wheel-web');
  g.add(web);
  for (const s of [-1, 1]) {
    g.add(
      addAt(
        cylZ(0.084, 0.084, 0.004, 32, mats.steelDark, 'trolley-wheel-web-step'),
        0,
        0,
        s * 0.011,
      ),
    );
  }

  // Hub barrel, end caps, hub bolts and a visible rotation marker.
  g.add(cylZ(T.wheelHubRadius, T.wheelHubRadius, T.wheelHubLength, 24, mats.steelDark, 'trolley-wheel-hub'));
  for (const s of [-1, 1]) {
    g.add(
      addAt(
        cylZ(0.024, 0.024, 0.012, 18, mats.galv, 'trolley-wheel-hub-cap'),
        0,
        0,
        s * (T.wheelHubLength / 2 + 0.006),
      ),
    );
    g.add(
      addAt(
        cylZ(0.036, 0.036, 0.008, 20, mats.galv, 'trolley-wheel-hub-washer'),
        0,
        0,
        s * (T.wheelHubLength / 2 + 0.001),
      ),
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(
        addAt(
          cylZ(0.007, 0.007, 0.024, 8, mats.steelDark, 'trolley-wheel-bolt'),
          Math.cos(a) * 0.066,
          Math.sin(a) * 0.066,
          s * 0.012,
        ),
      );
    }
  }
  g.add(box(0.026, 0.009, 0.03, mats.safety, 0, 0.066, 0, 'trolley-wheel-marker'));

  return g;
}

/**
 * Static axle, two plummer-block bearings on the bogie side plates, axle
 * retaining washers/nuts and split pins. Positioned at each wheel centre.
 */
function buildAxleStatic(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'trolley-axle-assembly';
  g.add(cylZ(0.014, 0.014, 0.158, 16, mats.galv, 'trolley-axle'));
  for (const s of [-1, 1]) {
    g.add(
      addAt(cylZ(0.028, 0.028, 0.024, 20, mats.steelDark, 'trolley-bearing'), 0, 0, s * (BOGIE_PLATE_Z + 0.012)),
    );
    g.add(
      addAt(cylZ(0.019, 0.019, 0.014, 16, mats.galv, 'trolley-bearing-cap'), 0, 0, s * (BOGIE_PLATE_Z + 0.03)),
    );
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) / 4) * Math.PI * 2;
      g.add(
        addAt(
          cylZ(0.005, 0.005, 0.014, 8, mats.steelDark, 'trolley-bearing-bolt'),
          Math.cos(a) * 0.022,
          Math.sin(a) * 0.022,
          s * (BOGIE_PLATE_Z + 0.04),
        ),
      );
    }
    g.add(
      addAt(cylZ(0.024, 0.024, 0.006, 20, mats.galv, 'axle-retainer'), 0, 0, s * (BOGIE_PLATE_Z + 0.048)),
    );
    g.add(
      addAt(cylZ(0.018, 0.018, 0.014, 6, mats.steelDark, 'axle-retainer-nut'), 0, 0, s * (BOGIE_PLATE_Z + 0.059)),
    );
    g.add(
      addAt(box(0.004, 0.044, 0.004, mats.galv, 0, 0, 0, 'retainer-bolt'), 0, 0, s * (BOGIE_PLATE_Z + 0.068)),
    );
  }
  return g;
}

// ---------------------------------------------------------------------------
// Tandem bogie frame (reference trolley box + outboard arm mount)
// ---------------------------------------------------------------------------

/**
 * Heavy-duty tandem bogie frame styled from the reference trolley box: two
 * chamfered grey steel side plates joined by top/bottom flanges and cross ties,
 * a dark recessed window panel, large cover bolts with washers, central rocker
 * lugs and pivot pin, plus an underside mounting bracket for this bogie's
 * downward clamp arm. The two wheel centres sit at x = +/- wheelbase/2,
 * y = WHEEL_CENTRE_Y and the pivot pin at (0, -bogiePivotDrop).
 */
function buildBogie(mats: MaterialSet, index: 0 | 1): {
  group: THREE.Group;
  wheels: THREE.Group[];
  axles: THREE.Group[];
  armLocalX: number;
} {
  const g = new THREE.Group();
  g.name = 'tandem-bogie-frame';
  g.userData.bogieIndex = index;

  const L = T.frameLength;
  const plateY = (BOGIE_BOTTOM_Y + BOGIE_TOP_Y) / 2;
  // Outboard arm: bogie 0 sits downhill, its arm is further downhill; bogie 1
  // sits uphill, its arm is further uphill (mirrors the reference diagram).
  const armLocalX = index === 0 ? -ARM_OFFSET_X : ARM_OFFSET_X;

  for (const s of [-1, 1]) {
    // Chamfered steel side plate (the visible face of the trolley box).
    const sidePlate = plate(chamferRect(BOGIE_HALF_LEN, T.frameHeight / 2, 0.024), BOGIE_PLATE_T, mats.steel, 'bogie-side-plate');
    sidePlate.position.set(0, plateY, s * BOGIE_PLATE_Z);
    g.add(sidePlate);
    // Top and bottom channel flanges turning outward.
    for (const y of [BOGIE_TOP_Y, BOGIE_BOTTOM_Y]) {
      g.add(
        box(L - 0.026, 0.012, 0.022, mats.steel, 0, y, s * (BOGIE_PLATE_Z + 0.008), 'bogie-frame-flange'),
      );
    }
    // Raised cover surround and dark recessed window panel (reference box).
    const faceZ = s * (BOGIE_PLATE_Z + BOGIE_PLATE_T / 2);
    g.add(
      box(0.156, 0.122, 0.006, mats.painted, 0, 0.074, faceZ + s * 0.003, 'bogie-window-frame'),
    );
    g.add(
      box(0.128, 0.096, 0.006, mats.steelDark, 0, 0.074, faceZ + s * 0.007, 'bogie-gusset'),
    );
    // Large cover bolts with washers near the upper corners and small lower bolts.
    for (const bx of [-0.128, 0.128]) {
      g.add(
        addAt(
          cylZ(0.016, 0.016, 0.005, 18, mats.galv, 'bogie-plate-bolt'),
          bx,
          0.118,
          faceZ + s * 0.0025,
        ),
      );
      g.add(
        addAt(
          cylZ(0.012, 0.012, 0.014, 6, mats.steelDark, 'bogie-plate-bolt'),
          bx,
          0.118,
          faceZ + s * 0.011,
        ),
      );
    }
    for (const bx of [-0.152, 0.152]) {
      g.add(
        addAt(
          cylZ(0.007, 0.007, 0.006, 6, mats.galv, 'bogie-plate-bolt'),
          bx,
          0.012,
          faceZ + s * 0.003,
        ),
      );
    }
    // Reinforcing ring around the central rocker pivot.
    g.add(
      addAt(
        cylZ(0.036, 0.036, 0.01, 22, mats.steelDark, 'bogie-gusset'),
        0,
        -T.bogiePivotDrop,
        s * (BOGIE_PLATE_Z + BOGIE_PLATE_T / 2 + 0.004),
      ),
    );
  }
  // Cross ties below the track rope (top face stays clear of the rope).
  for (const x of [-0.185, 0, 0.185]) {
    g.add(box(0.045, 0.02, 0.128, mats.steelDark, x, -0.035, 0, 'bogie-cross-member'));
  }
  // Central pivot lugs (between the clevis cheeks of the main frame).
  for (const s of [-1, 1]) {
    g.add(box(0.056, 0.07, 0.012, mats.steelDark, 0, -0.0475, s * 0.03, 'bogie-pivot-lug'));
  }
  g.add(
    addAt(
      cylZ(0.024, 0.024, 0.064, 18, mats.steelDark, 'bogie-pivot'),
      0,
      -T.bogiePivotDrop,
      0,
    ),
  );
  g.add(addAt(cylZ(0.011, 0.011, 0.146, 16, mats.galv, 'bogie-pivot-pin'), 0, -T.bogiePivotDrop, 0));
  for (const s of [-1, 1]) {
    g.add(
      addAt(
        cylZ(0.02, 0.02, 0.006, 18, mats.galv, 'bogie-pivot-washer'),
        0,
        -T.bogiePivotDrop,
        s * 0.061,
      ),
    );
    g.add(
      addAt(
        cylZ(0.017, 0.017, 0.016, 6, mats.steelDark, 'bogie-pivot-nut'),
        0,
        -T.bogiePivotDrop,
        s * 0.072,
      ),
    );
  }

  // Downward-arm mounting bracket on the underside of the box.
  const mountY = (BOGIE_BOTTOM_Y + ARM_TOP_Y) / 2;
  g.add(box(0.094, BOGIE_BOTTOM_Y - ARM_TOP_Y, 0.068, mats.steelDark, armLocalX, mountY, 0, 'grip-arm-mount'));
  g.add(box(0.12, 0.01, 0.056, mats.steel, armLocalX, BOGIE_BOTTOM_Y - 0.004, 0, 'grip-arm-mount-flange'));
  for (const bx of [-0.036, 0.036]) {
    g.add(
      addAt(
        cylZ(0.0085, 0.0085, 0.09, 8, mats.galv, 'grip-arm-mount-bolt'),
        armLocalX + bx,
        mountY - 0.002,
        0,
      ),
    );
    for (const s of [-1, 1]) {
      g.add(
        addAt(
          cylZ(0.013, 0.013, 0.006, 12, mats.steelDark, 'grip-arm-mount-bolt'),
          armLocalX + bx,
          mountY - 0.002,
          s * 0.046,
        ),
      );
    }
  }

  const wheels: THREE.Group[] = [];
  const axles: THREE.Group[] = [];
  for (let k = 0; k < 2; k++) {
    const wx = k === 0 ? -T.wheelbase / 2 : T.wheelbase / 2;
    const wheel = buildTrolleyWheel(mats);
    wheel.position.set(wx, WHEEL_CENTRE_Y, 0);
    g.add(wheel);
    const axle = buildAxleStatic(mats);
    axle.position.set(wx, WHEEL_CENTRE_Y, 0);
    g.add(axle);
    wheels.push(wheel);
    axles.push(axle);
  }

  return { group: g, wheels, axles, armLocalX };
}

// ---------------------------------------------------------------------------
// Main connecting frame
// ---------------------------------------------------------------------------

/**
 * Rigid main frame linking both bogie pivots. Local origin = midpoint of the
 * two bogie pivot pins, +X along the pivot chord. Two side beams, top and
 * bottom connecting plates, three cross members, end clevis cheeks and
 * fasteners make a box-section ladder frame.
 */
function buildMainFrame(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'main-frame';
  const half = MAIN_HALF_SPAN;
  const beamLen = 2 * half + 0.07;
  for (const s of [-1, 1]) {
    g.add(box(beamLen, 0.05, 0.014, mats.steel, 0, 0, s * 0.062, 'main-frame-side-beam'));
  }
  // Top and bottom connecting plates.
  g.add(box(2 * half + 0.02, 0.012, 0.11, mats.steel, 0, 0.031, 0, 'main-frame-connecting-plate'));
  g.add(box(2 * half - 0.04, 0.01, 0.11, mats.steel, 0, -0.03, 0, 'main-frame-connecting-plate'));
  // Center and intermediate cross members.
  for (const x of [-half / 2, 0, half / 2]) {
    g.add(box(0.04, 0.034, 0.138, mats.steelDark, x, -0.002, 0, 'main-frame-cross-member'));
  }
  // End clevis cheeks straddling each bogie rocker lug, plus end top straps.
  for (const ex of [-half, half]) {
    for (const s of [-1, 1]) {
      g.add(box(0.034, 0.062, 0.014, mats.steelDark, ex, 0, s * 0.05, 'main-frame-clevis-cheek'));
    }
    g.add(box(0.06, 0.014, 0.128, mats.steel, ex, 0.034, 0, 'main-frame-end-cross-member'));
    // Gussets tying the clevis to the side beams.
    for (const s of [-1, 1]) {
      g.add(
        box(0.05, 0.03, 0.012, mats.steel, ex - Math.sign(ex) * 0.04, 0.022, s * 0.062, 'main-frame-gusset'),
      );
    }
  }
  // Corner fasteners through the connecting plate and side beams.
  for (const ex of [-half + 0.035, -half / 2, half / 2, half - 0.035]) {
    for (const s of [-1, 1]) {
      g.add(
        addAt(
          cylY(0.007, 0.007, 0.02, 8, mats.galv, 'main-frame-bolt'),
          ex,
          0.045,
          s * 0.05,
        ),
      );
    }
  }
  return g;
}

// ---------------------------------------------------------------------------
// Articulated suspension linkage (twin V-arms, equaliser discs, quadrant)
// ---------------------------------------------------------------------------

/**
 * Articulated suspension linkage in main-frame coordinates (origin at the
 * bogie pivot line). Two reinforced upper brackets carry pivot pins at
 * (+/- suspensionSpread, upperPivotY). Twin steel V-arms run from those pivots
 * down to the central apex pin at (0, MAIN_APEX_Y). An equaliser disc pair and
 * a curved toothed quadrant reproduce the reference photograph's linkage.
 * All plates stay at |z| >= 0.053 so the haul rope (z = 0) passes between them.
 */
function buildSuspension(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'suspension-linkage';
  const spread = T.suspensionSpread;
  const yUp = MAIN_UPPER_PIVOT_Y;
  const yApex = MAIN_APEX_Y;
  const frameUnder = -0.03;

  for (const side of [-1, 1]) {
    const xUp = side * spread;
    for (const zs of [-1, 1]) {
      // Bracket plate from the main-frame underside to the upper pivot boss.
      const bracketH = frameUnder - yUp + 0.06;
      g.add(
        box(
          0.07,
          bracketH,
          0.014,
          mats.steel,
          xUp,
          (frameUnder + yUp - 0.02) / 2,
          zs * BRACKET_Z,
          'suspension-bracket',
        ),
      );
      // Triangular gusset spreading the bracket along the main frame.
      g.add(
        addAt(
          plate(
            [
              [xUp - side * 0.085, frameUnder],
              [xUp + side * 0.035, frameUnder],
              [xUp, yUp + 0.015],
            ],
            0.014,
            mats.steel,
            'suspension-bracket-gusset',
          ),
          0,
          0,
          zs * BRACKET_Z,
        ),
      );
    }
    // Boss per bracket side (kept off the z = 0 plane so the sagging haul
    // rope passes freely between the brackets).
    for (const zs of [-1, 1]) {
      g.add(
        addAt(
          cylZ(0.03, 0.03, 0.034, 20, mats.steel, 'suspension-bracket-boss'),
          xUp,
          yUp,
          zs * BRACKET_Z,
        ),
      );
    }
    // Upper pivot pin, washers and nuts.
    g.add(addAt(cylZ(0.011, 0.011, 0.186, 16, mats.galv, 'suspension-pivot-pin'), xUp, yUp, 0));
    for (const zs of [-1, 1]) {
      g.add(
        addAt(cylZ(0.021, 0.021, 0.006, 18, mats.galv, 'suspension-pivot-washer'), xUp, yUp, zs * 0.09),
      );
      g.add(
        addAt(cylZ(0.018, 0.018, 0.016, 6, mats.steelDark, 'suspension-pivot-nut'), xUp, yUp, zs * 0.101),
      );
    }

    // V-arms: twin flat steel bars from the upper pivot down to the apex.
    const dx = -xUp;
    const dy = yApex - yUp;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    for (const zs of [-1, 1]) {
      const arm = box(len, 0.036, 0.016, mats.steel, (xUp + 0) / 2, (yUp + yApex) / 2, zs * ARM_Z, 'suspension-arm');
      arm.rotation.z = ang;
      g.add(arm);
      // Folded doubler plate along the V-arm to echo the reference cast look.
      const rib = box(len * 0.72, 0.012, 0.006, mats.steelDark, (xUp + 0) / 2, (yUp + yApex) / 2, zs * (ARM_Z + 0.011), 'suspension-arm-rib');
      rib.rotation.z = ang;
      g.add(rib);
      for (const [px, py] of [
        [xUp, yUp],
        [0, yApex],
      ] as const) {
        g.add(addAt(cylZ(0.027, 0.027, 0.024, 18, mats.steel, 'suspension-arm-boss'), px, py, zs * ARM_Z));
      }
    }
  }

  // Equaliser disc pair with toothed rim and central hub.
  const eq = new THREE.Group();
  eq.name = 'suspension-equalizer-disc';
  // Disc sits between the V-arms, safely above the haul rope clearance zone.
  eq.position.set(0, (yUp + yApex) / 2 + 0.055, 0);
  for (const zs of [-1, 1]) {
    eq.add(addAt(cylZ(0.062, 0.062, 0.012, 36, mats.steelDark, 'suspension-equalizer-plate'), 0, 0, zs * 0.06));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const tooth = box(0.014, 0.015, 0.012, mats.steel, Math.cos(a) * 0.066, Math.sin(a) * 0.066, zs * 0.06, 'suspension-equalizer-tooth');
      tooth.rotation.z = a;
      eq.add(tooth);
    }
  }
  // Side hubs and pins only: the z = 0 plane stays open for the haul rope.
  for (const zs of [-1, 1]) {
    eq.add(addAt(cylZ(0.022, 0.022, 0.034, 18, mats.steel, 'suspension-equalizer-hub'), 0, 0, zs * 0.06));
    eq.add(addAt(cylZ(0.011, 0.011, 0.024, 14, mats.galv, 'suspension-pivot-pin'), 0, 0, zs * 0.085));
  }
  g.add(eq);

  // Curved toothed quadrant on the downhill side, centred on the left pivot.
  // The sector is solid from the pivot boss out to the toothed rim so the
  // casting is visibly bolted to the upper pivot pin; the earlier annular
  // arc floated 0.13 m off the pivot with no web connecting it to the linkage.
  const quad = new THREE.Group();
  quad.name = 'suspension-quadrant';
  quad.position.set(-spread, yUp, 0);
  const rOut = 0.158;
  const rIn = 0.018;
  // Toothed arc stays on the upper-left side so its tip never reaches the haul rope.
  const a0 = (162 * Math.PI) / 180;
  const a1 = (222 * Math.PI) / 180;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, rOut, a0, a1, false);
  shape.absarc(0, 0, rIn, a1, a0, true);
  shape.closePath();
  const quadGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.011, bevelEnabled: false, curveSegments: 24 });
  quadGeo.translate(0, 0, -0.0055);
  for (const zs of [-1, 1]) {
    const q = new THREE.Mesh(quadGeo, mats.steel);
    q.name = 'suspension-quadrant-plate';
    q.position.z = zs * 0.09;
    q.castShadow = true;
    q.receiveShadow = true;
    quad.add(q);
    for (let i = 0; i <= 10; i++) {
      const a = a0 + ((a1 - a0) * i) / 10;
      const tooth = box(0.016, 0.012, 0.011, mats.steelDark, Math.cos(a) * (rOut + 0.006), Math.sin(a) * (rOut + 0.006), zs * 0.09, 'suspension-quadrant-tooth');
      tooth.rotation.z = a;
      quad.add(tooth);
    }
  }
  g.add(quad);

  return g;
}

// ---------------------------------------------------------------------------
// Haul-rope attachment (conceptual red clamp block on the moving haul rope)
// ---------------------------------------------------------------------------

/**
 * One haul-rope clamp station styled from the reference height diagram. Local
 * origin = haul-rope centreline. Two red jaw blocks sit above and below the
 * rope with an open gap larger than the rope diameter; chamfered red cheek
 * plates close the block around the rope, four vertical galvanized clamp bolts
 * with washers/hex nuts tie the jaws, and a small steel shoe on top receives
 * the downward `grip-arm` strap that is re-posed each frame from the bogie.
 */
function buildHaulClamp(mats: MaterialSet): { group: THREE.Group; strap: THREE.Mesh } {
  const group = new THREE.Group();
  group.name = 'haul-rope-attachment';
  const jawH = CLAMP_JAW_H;
  const jawZ = CLAMP_JAW_Z;
  const jawY = CLAMP_JAW_Y;

  for (const s of [-1, 1]) {
    group.add(
      box(T.clampLength, jawH, jawZ, mats.red, 0, s * jawY, 0, s > 0 ? 'haul-grip-upper' : 'haul-grip-lower'),
    );
    // Dark wear liner on the rope-facing side of each jaw, kept outside the rope gap.
    group.add(
      box(T.clampLength - 0.014, 0.003, jawZ - 0.014, mats.steelDark, 0, s * (CLAMP_HALF_GAP + 0.0015), 0, 'haul-clamp-liner'),
    );
  }
  // Chamfered red side cheeks form the rounded clamp block of the reference.
  const cheekZ = jawZ / 2 + 0.006;
  for (const s of [-1, 1]) {
    const cheek = plate(chamferRect(0.046, 0.047, 0.012), 0.010, mats.red, 'haul-clamp-cheek');
    cheek.position.z = s * cheekZ;
    group.add(cheek);
    const band = plate(chamferRect(0.048, 0.017, 0.006), 0.004, mats.steelDark, 'haul-clamp-band');
    band.position.z = s * (cheekZ + 0.007);
    group.add(band);
  }
  // Four vertical clamp bolts with washers and hex nuts at the block corners.
  for (const x of [-0.034, 0.034]) {
    for (const z of [-0.024, 0.024]) {
      group.add(addAt(cylY(0.0055, 0.0055, 0.104, 8, mats.galv, 'haul-clamp-bolt'), x, 0, z));
      for (const s of [-1, 1]) {
        group.add(
          addAt(
            cylY(0.009, 0.009, 0.005, 14, mats.galv, 'haul-clamp-washer'),
            x,
            s * (CLAMP_HALF_GAP + jawH + 0.0025),
            z,
          ),
        );
        group.add(
          addAt(
            cylY(0.008, 0.008, 0.01, 6, mats.steelDark, 'haul-clamp-nut'),
            x,
            s * (CLAMP_HALF_GAP + jawH + 0.010),
            z,
          ),
        );
      }
    }
  }
  // Arm shoe on top of the upper jaw (defines the arm bottom).
  group.add(
    box(0.046, CLAMP_SHOE_H, 0.04, mats.steelDark, 0, CLAMP_HALF_GAP + jawH + CLAMP_SHOE_H / 2, 0, 'haul-clamp-shoe'),
  );
  // Vertical steel arm (unit height along Y, scaled/rotated each frame).
  const strap = box(ARM_HALF_X * 2, 1, ARM_HALF_Z * 2, mats.steel, 0, 0, 0, 'grip-arm');
  return { group, strap };
}

// ---------------------------------------------------------------------------
// Central hanger (red A-frame bracket + gravity pivot pin)
// ---------------------------------------------------------------------------

/**
 * Central hanger group. Origin = the apex pin (gravity pivot). The red
 * A-frame bracket runs from the pin down to a bolted base plate on the bucket
 * top cross-beam. Gravity alignment and swing are applied by rotating this
 * group about the apex pin.
 */
function buildHanger(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'hanger';
  const baseY = -C.hangerLength;
  const shape = new THREE.Shape();
  shape.moveTo(-0.092, baseY);
  shape.lineTo(-0.04, -0.02);
  shape.lineTo(-0.028, 0.008);
  shape.quadraticCurveTo(0, 0.014, 0.028, 0.008);
  shape.lineTo(0.04, -0.02);
  shape.lineTo(0.092, baseY);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.03,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.015);
  const bracket = new THREE.Mesh(geo, mats.red);
  bracket.name = 'hanger-bracket';
  bracket.castShadow = true;
  bracket.receiveShadow = true;
  g.add(bracket);
  for (const s of [-1, 1]) {
    g.add(
      addAt(
        plate(
          [
            [-0.074, baseY + 0.004],
            [-0.026, -0.012],
            [0.026, -0.012],
            [0.074, baseY + 0.004],
          ],
          0.008,
          mats.red,
          'hanger-rib',
        ),
        0,
        0,
        s * 0.019,
      ),
    );
  }
  // Apex pivot pin through both linkage arms and the hanger bracket.
  g.add(cylZ(0.013, 0.013, 0.196, 18, mats.galv, 'hanger-pin'));
  for (const s of [-1, 1]) {
    g.add(addAt(cylZ(0.022, 0.022, 0.006, 18, mats.galv, 'hanger-pin-washer'), 0, 0, s * 0.092));
    g.add(addAt(cylZ(0.019, 0.019, 0.016, 6, mats.steelDark, 'hanger-pin-nut'), 0, 0, s * 0.103));
  }
  // Bolted base plate onto the bucket top cross-beam.
  g.add(box(0.20, 0.016, 0.11, mats.red, 0, baseY, 0, 'hanger-base-plate'));
  for (const x of [-0.068, 0.068]) {
    for (const z of [-0.036, 0.036]) {
      g.add(addAt(cylY(0.008, 0.008, 0.03, 8, mats.galv, 'hanger-bolt'), x, baseY + 0.008, z));
      g.add(addAt(cylY(0.014, 0.014, 0.006, 6, mats.steelDark, 'hanger-bolt'), x, baseY + 0.024, z));
    }
  }
  return g;
}

// ---------------------------------------------------------------------------
// Deep red flared sheet-metal bucket + produce
// ---------------------------------------------------------------------------

/** Canvas identification plate face: light plate, dark border, bold letter. */
function idPlateTexture(letter: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e6e0cf';
    ctx.fillRect(0, 0, 128, 96);
    ctx.strokeStyle = '#22262a';
    ctx.lineWidth = 8;
    ctx.strokeRect(5, 5, 118, 86);
    ctx.fillStyle = '#16191c';
    ctx.font = 'bold 62px sans-serif';
    ctx.fillText(letter, 44, 70);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Deep rectangular industrial red sheet-metal goods bucket styled from the
 * reference photograph: walls flare outward toward the open top, a folded
 * upper rim band caps every face, four recessed vertical panels on each long
 * side and two on each end are framed by proud folded ribs, top/bottom corner
 * posts and rails, and the interior has a real floor and cavity. A reinforced
 * top cross-beam with side brackets carries the hanger base plate; hinge lugs
 * with pins sit at the upper corners. Produce is a separate child group shown
 * only when that carrier has payload. No automatic tipping is modelled.
 */
function buildBasket(
  mats: MaterialSet,
  letter: string,
): { cargo: THREE.Group; produce: THREE.Group } {
  const cargo = new THREE.Group();
  cargo.name = 'cargo';
  const L = C.basketLength;
  const W = C.basketWidth;
  const H = C.basketDepth;
  const WALL_T = 0.010;
  const RIM_H = 0.032;
  const BASE_H = 0.032;
  const RIM_GROOVE_OUT = 0.023; // sheet centre -> outer face of rim band
  const FLOOR_TOP = -H + 0.07;
  const BODY_TOP = -0.004;
  const BODY_BOT = FLOOR_TOP - 0.006;
  const HW = BODY_TOP - BODY_BOT;
  const Y_C = (BODY_TOP + BODY_BOT) / 2;
  const A_TOP_Z = W / 2 - RIM_GROOVE_OUT;
  const A_TOP_X = L / 2 - RIM_GROOVE_OUT;
  const FLARE_Z = 0.02;
  const FLARE_X = 0.016;
  const RIB_W = 0.022;

  const idTex = idPlateTexture(letter);
  const idMat = new THREE.MeshStandardMaterial({
    map: idTex,
    color: 0xffffff,
    roughness: 0.55,
    metalness: 0.15,
  });

  const ex = new THREE.Vector3();
  const ey = new THREE.Vector3();
  const ez = new THREE.Vector3();
  const basis = new THREE.Matrix4();

  /**
   * Adds one flared sheet-metal wall as a tilted local group whose +Z is the
   * outward wall normal, +X runs across the face and +Y runs up the wall.
   */
  const addWall = (
    axis: 'x' | 'z',
    side: 1 | -1,
    span: number,
    bays: number,
    withId: boolean,
  ): void => {
    const flare = axis === 'z' ? FLARE_Z : FLARE_X;
    const alpha = Math.atan2(flare, HW);
    const sa = Math.sin(alpha);
    const ca = Math.cos(alpha);
    if (axis === 'z') {
      ex.set(side, 0, 0);
      ey.set(0, ca, side * sa);
      ez.set(0, -sa, side * ca);
    } else {
      ex.set(0, 0, -side);
      ey.set(side * sa, ca, 0);
      ez.set(side * ca, -sa, 0);
    }
    basis.makeBasis(ex, ey, ez);

    const g = new THREE.Group();
    g.name = axis === 'z' ? 'basket-wall-long' : 'basket-wall-end';
    g.quaternion.setFromRotationMatrix(basis);
    if (axis === 'z') {
      g.position.set(0, Y_C, side * (A_TOP_Z - (HW / 2) * sa));
    } else {
      g.position.set(side * (A_TOP_X - (HW / 2) * sa), Y_C, 0);
    }

    // Folded sheet wall.
    g.add(box(span, HW, WALL_T, mats.red, 0, 0, 0, 'basket-panel'));
    // Proud folded rim band plus outward-turned top lip.
    g.add(box(span, RIM_H, 0.026, mats.red, 0, HW / 2 - RIM_H / 2 + 0.006, 0.01, 'basket-rim'));
    g.add(box(span + 0.004, 0.008, 0.032, mats.red, 0, HW / 2 + 0.009, 0.006, 'basket-rim-fold'));
    // Reinforced lower frame rail.
    g.add(box(span + 0.004, BASE_H, 0.026, mats.red, 0, -HW / 2 + BASE_H / 2 - 0.002, 0.008, 'basket-frame'));
    // Vertical ribs dividing the face into recessed sheet panels.
    const ribH = HW - BASE_H - RIM_H + 0.012;
    for (let i = 1; i < bays; i++) {
      const rx = (i / bays - 0.5) * span;
      g.add(box(RIB_W, ribH, 0.016, mats.red, rx, 0.002, 0.009, 'basket-stiffener'));
    }
    // Rim rivets / bolts along the folded band.
    for (const fx of [-0.36, -0.12, 0.12, 0.36]) {
      g.add(
        addAt(
          cylZ(0.0065, 0.0065, 0.005, 6, mats.steelDark, 'basket-rivet'),
          fx * span,
          HW / 2 - 0.01,
          0.0215,
        ),
      );
    }
    // Upper corner hinge lugs with through-pins (long sides only).
    if (axis === 'z') {
      for (const hx of [-span / 2 + 0.062, span / 2 - 0.062]) {
        g.add(box(0.062, 0.05, 0.016, mats.red, hx, HW / 2 - 0.052, 0.008, 'basket-hinge-lug'));
        g.add(addAt(cylX(0.0065, 0.0065, 0.082, 10, mats.galv, 'basket-hinge-pin'), hx, HW / 2 - 0.052, 0.014));
        for (const hs of [-1, 1]) {
          g.add(
            addAt(
              cylX(0.01, 0.01, 0.005, 12, mats.steelDark, 'basket-hinge-washer'),
              hx + hs * 0.033,
              HW / 2 - 0.052,
              0.014,
            ),
          );
        }
      }
    }
    // Small identification plate on the visible sheet panel.
    if (withId) {
      g.add(
        box(0.06, 0.042, 0.005, idMat, span / 2 - 0.068, HW / 2 - 0.085, 0.0075, 'carrier-id-plate'),
      );
    }
    cargo.add(g);
  };

  // Long faces (normal +/-Z, spanning the bucket length): 4 recessed panels.
  for (const side of [-1, 1] as const) addWall('z', side, L, 4, true);
  // End faces (normal +/-X, spanning the bucket width): 2 recessed panels.
  for (const side of [-1, 1] as const) addWall('x', side, W, 2, false);

  // Sloped corner posts tying the flared walls together.
  const topCx = L / 2 - 0.017;
  const topCz = W / 2 - 0.017;
  const botCx = L / 2 - 0.046;
  const botCz = W / 2 - 0.05;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pBot = new THREE.Vector3(sx * botCx, -H + 0.055, sz * botCz);
      const pTop = new THREE.Vector3(sx * topCx, -0.012, sz * topCz);
      cargo.add(strutBetween(pBot, pTop, 0.034, 0.034, mats.red, 'basket-post'));
      // Folded top corner cap and lower corner shoe.
      cargo.add(box(0.05, 0.032, 0.05, mats.red, sx * (L / 2 - 0.026), -0.008, sz * (W / 2 - 0.026), 'basket-rim-corner'));
      cargo.add(box(0.04, 0.036, 0.04, mats.steelDark, sx * (L / 2 - 0.058), -H + 0.036, sz * (W / 2 - 0.062), 'basket-frame-corner'));
    }
  }

  // Interior floor.
  cargo.add(box(L - 0.07, 0.014, W - 0.09, mats.red, 0, FLOOR_TOP - 0.007, 0, 'basket-floor'));
  // Two longitudinal skids under the floor frame.
  for (const sz of [-1, 1]) {
    cargo.add(box(L - 0.13, 0.024, 0.05, mats.steelDark, 0, -H + 0.012, sz * (W / 2 - 0.11), 'basket-skid'));
  }

  // Reinforced top mounting cross-beam, side brackets and bolts for the hanger.
  cargo.add(box(0.095, 0.05, W - 0.12, mats.red, 0, -0.033, 0, 'basket-cross-beam'));
  for (const sz of [-1, 1]) {
    cargo.add(box(0.105, 0.12, 0.045, mats.red, 0, -0.05, sz * (W / 2 - 0.048), 'basket-mount-bracket'));
    // Gusset under the bracket against the cross-beam.
    cargo.add(box(0.06, 0.055, 0.03, mats.red, 0, -0.075, sz * (W / 2 - 0.085), 'basket-mount-gusset'));
    for (const sx of [-0.036, 0.036]) {
      cargo.add(addAt(cylY(0.008, 0.008, 0.02, 6, mats.galv, 'basket-bolt'), sx, 0.004, sz * (W / 2 - 0.048)));
    }
  }
  for (const x of [-0.068, 0.068]) {
    for (const z of [-0.036, 0.036]) {
      cargo.add(addAt(cylY(0.007, 0.007, 0.018, 6, mats.galv, 'basket-bolt'), x, -0.014, z));
    }
  }

  // ---- Produce group: visible only while this carrier carries payload ----
  const produce = new THREE.Group();
  produce.name = 'produce';
  const crateGeo = new THREE.BoxGeometry(0.17, 0.2, 0.19);
  const crateSpots: Array<[number, number]> = [
    [-0.088, -0.102],
    [-0.088, 0.102],
    [0.088, -0.102],
    [0.088, 0.102],
  ];
  for (const [x, z] of crateSpots) {
    const crate = new THREE.Mesh(crateGeo, mats.crate);
    crate.name = 'cargo-crate';
    crate.position.set(x, FLOOR_TOP + 0.1, z);
    crate.rotation.y = (x + z) * 0.12;
    crate.castShadow = true;
    crate.receiveShadow = true;
    produce.add(crate);
    for (const dx of [-0.05, 0.05]) {
      const band = box(0.012, 0.202, 0.193, mats.steelDark, x + dx, FLOOR_TOP + 0.1, z, 'cargo-band');
      band.rotation.y = crate.rotation.y;
      produce.add(band);
    }
  }
  const sackGeo = new THREE.SphereGeometry(0.09, 12, 10);
  const sackSpots: Array<[number, number, number, number, number]> = [
    [0.0, FLOOR_TOP + 0.232, -0.05, 0.3, 0.64],
    [0.03, FLOOR_TOP + 0.226, 0.085, -0.45, 0.58],
  ];
  for (const [x, y, z, rot, sy] of sackSpots) {
    const sack = new THREE.Mesh(sackGeo, mats.burlap);
    sack.name = 'cargo-sack';
    sack.position.set(x, y, z);
    sack.scale.set(0.86, sy, 0.86);
    sack.rotation.set(0.1, rot, 0.12);
    sack.castShadow = true;
    sack.receiveShadow = true;
    produce.add(sack);
  }
  // Two over-load tie-down straps resting across the crates inside the rim.
  for (const z of [-0.1, 0.1]) {
    produce.add(box(L - 0.09, 0.012, 0.035, mats.rubber, 0, FLOOR_TOP + 0.214, z, 'cargo-strap'));
  }
  cargo.add(produce);

  return { cargo, produce };
}

// ---------------------------------------------------------------------------
// Complete carrier
// ---------------------------------------------------------------------------

export interface BogieRig {
  index: 0 | 1;
  group: THREE.Group;
  wheels: THREE.Group[];
  axles: THREE.Group[];
  /** Bogie-local X of this bogie's downward clamp arm. */
  armLocalX: number;
}

export interface HaulClampRig {
  group: THREE.Group;
  strap: THREE.Mesh;
}

export interface CarrierRig {
  group: THREE.Group;
  bogies: [BogieRig, BogieRig];
  /** Four rotating wheel groups (bogie 0 wheels, then bogie 1 wheels). */
  wheels: THREE.Group[];
  /** Four static axle, bearing and retaining-hardware groups. */
  axles: THREE.Group[];
  mainFrame: THREE.Group;
  suspension: THREE.Group;
  clamps: [HaulClampRig, HaulClampRig];
  hanger: THREE.Group;
  cargo: THREE.Group;
  produce: THREE.Group;
  arrow: THREE.Mesh;
}

export const CARRIER_WHEEL_COUNT = 4;
export const CARRIER_BOGIE_COUNT = 2;
export const CARRIER_CLAMP_COUNT = 2;

/**
 * Shared carrier builder used for BOTH Carrier A and Carrier B. Every
 * dimension comes from the same parameters, so the two carriers are
 * mechanically identical; the only difference is the A/B identification
 * plate texture on the bucket faces.
 */
export function buildCarrier(
  mats: MaterialSet,
  name: string,
  arrowMat: THREE.Material,
): CarrierRig {
  const g = new THREE.Group();
  g.name = name;
  const letter = name === 'trolley' ? 'A' : 'B';

  const b0 = buildBogie(mats, 0);
  const b1 = buildBogie(mats, 1);
  g.add(b0.group, b1.group);
  const bogies: [BogieRig, BogieRig] = [
    { index: 0, group: b0.group, wheels: b0.wheels, axles: b0.axles, armLocalX: b0.armLocalX },
    { index: 1, group: b1.group, wheels: b1.wheels, axles: b1.axles, armLocalX: b1.armLocalX },
  ];

  const mainFrame = buildMainFrame(mats);
  g.add(mainFrame);

  const suspension = buildSuspension(mats);
  g.add(suspension);

  const clampA = buildHaulClamp(mats);
  const clampB = buildHaulClamp(mats);
  g.add(clampA.group, clampA.strap, clampB.group, clampB.strap);

  const hanger = buildHanger(mats);
  hanger.position.set(0, -C.pivotDrop, 0);
  g.add(hanger);

  const { cargo, produce } = buildBasket(mats, letter);
  cargo.position.set(0, -C.hangerLength, 0);
  hanger.add(cargo);

  // Technical-mode travel arrow.
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.15, 12), arrowMat);
  arrow.name = name === 'trolley' ? 'travel-arrow' : 'travel-arrow-b';
  arrow.rotation.z = -Math.PI / 2;
  arrow.position.set(0.38, 0.28, 0);
  arrow.visible = false;
  g.add(arrow);

  const wheels = [...bogies[0].wheels, ...bogies[1].wheels];
  const axles = [...bogies[0].axles, ...bogies[1].axles];

  return {
    group: g,
    bogies,
    wheels,
    axles,
    mainFrame,
    suspension,
    clamps: [
      { group: clampA.group, strap: clampA.strap },
      { group: clampB.group, strap: clampB.strap },
    ],
    hanger,
    cargo,
    produce,
    arrow,
  };
}

export const CARRIER_AXLE_Z_OFFSET = BOGIE_PLATE_Z;
export const CARRIER_BOGIE_HALF_LENGTH = BOGIE_HALF_LEN;
