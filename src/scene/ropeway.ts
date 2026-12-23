import * as THREE from 'three';
import { params } from '../config/parameters';
import {
  CARRY_W,
  guideWheels,
  HAUL_DROP,
  haulCarryLocal,
  haulLoopLength,
  haulTravelLocal,
  loop,
  lowerSaddleU,
  lowerStopU,
  planeDistance,
  ropeLocalToWorld,
  trackAtS,
  trackLocal,
  upperSaddleU,
  upperStopU,
  worldToRopeLocal,
  type GuideWheelDef,
} from '../config/derived';
import { sampleLoop } from '../simulation/loop';
import { mountainHeight } from '../simulation/terrain';
import type { Lane, SimState } from '../types';
import { ROPE_V, ROPE_W, engToScene } from './frame';
import type { MaterialSet } from './materials';
import { disposeTree } from './dispose';
import { haulRopeFlowOffset } from './ropeFlow';
import { ropeTexture } from './textures';
import {
  buildBullSectionModel,
  buildGroovedWheel,
  buildWheelSupportAssembly,
  bullWheelSpec,
  guideWheelSpec,
  returnWheelSpec,
  type BuiltWheel,
} from './mechanics';
import {
  CARRIER_ARM_TOP_Y,
  CARRIER_CLAMP_TOP_OFFSET,
  WHEEL_CENTRE_Y,
  buildCarrier,
  type CarrierRig,
} from './carrier';

const D2R = Math.PI / 180;

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Arc-length-parameterised closed polyline curve for the exact haul-rope loop.
 * getPoint(t) and getPointAt(u) both map linearly onto cumulative distance, so
 * TubeGeometry places its rings on the true solved geometry (groove pitch
 * radius on every wrap, exact straight tangent legs).
 */
class PolylineCurve extends THREE.Curve<THREE.Vector3> {
  private readonly cum: number[];
  private readonly total: number;

  constructor(private readonly points: THREE.Vector3[]) {
    super();
    this.cum = [0];
    for (let i = 1; i < points.length; i++) {
      this.cum.push(this.cum[i - 1] + points[i].distanceTo(points[i - 1]));
    }
    this.total =
      this.cum[this.cum.length - 1] +
      points[0].distanceTo(points[points.length - 1]);
  }

  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const wrapped = ((t % 1) + 1) % 1;
    const d = wrapped * this.total;
    const last = this.cum.length - 1;
    if (d >= this.cum[last]) {
      const seg = this.total - this.cum[last];
      return target
        .copy(this.points[last])
        .lerp(this.points[0], seg > 0 ? (d - this.cum[last]) / seg : 0);
    }
    let lo = 0;
    let hi = last;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] <= d) lo = mid;
      else hi = mid;
    }
    const seg = this.cum[lo + 1] - this.cum[lo];
    return target
      .copy(this.points[lo])
      .lerp(this.points[lo + 1], seg > 0 ? (d - this.cum[lo]) / seg : 0);
  }

  override getPointAt(u: number, target = new THREE.Vector3()): THREE.Vector3 {
    return this.getPoint(u, target);
  }
}

interface Named {
  name: string;
}

function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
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

/** Box whose top face is inset, giving a battered retaining pier. */
function batteredBox(
  w: number,
  h: number,
  d: number,
  inset: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  name?: string,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0) {
      pos.setX(i, pos.getX(i) * (1 - inset));
      pos.setZ(i, pos.getZ(i) * (1 - inset));
    }
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (name) m.name = name;
  return m;
}

const uB2 = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Common individual-support inspector label (exact stakeholder wording). */
export const SUPPORT_ASSEMBLY_LABEL =
  'Individual Guide-Wheel Mechanical Support Assembly — stakeholder terminology: transformer.';

/** Timber loading deck on a steel frame, with produce staged for loading. */
function buildLowerStation(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'lower-station';
  const deckTop = params.terminal.lower.deckElevation;
  const slab = 0.22;
  const deckY = deckTop - slab / 2;

  // Deck span along the incline, 4.3 m in u (uA -1.3 .. uD 3.0, matches
  // parameters.ts), positioned to cover the lower anchor, bull wheel, four
  // downhill routing-guide supports, the lower carrier stop (u = 2.8) and
  // its limit-switch/over-travel stop gear (switch post at u ~ 3.04).
  const uA = -1.3;
  const uD = 3.0;
  const toX = (u: number): number =>
    params.terminal.lower.x +
    u * Math.cos(Math.atan2(params.ropeway.haulPlaneRise, params.ropeway.wheelCentreSpanHorizontal));

  // One continuous loading slab: the drive sits on top of it, under the wheel.
  g.add(box(Math.abs(toX(uD) - toX(uA)), slab, 2.4, mats.concrete, (toX(uA) + toX(uD)) / 2, deckY, 0, 'deck'));

  // Cross beams under the deck.
  for (const u of [uA + 0.25, uB2(uA, uD, 0.33), uB2(uA, uD, 0.66), uD - 0.25]) {
    g.add(box(0.16, 0.2, 2.6, mats.steelDark, toX(u), deckY - slab / 2 - 0.1, 0, 'support-beam'));
  }

  // Legs and footings.
  for (const u of [uA + 0.3, uD - 0.3]) {
    for (const y of [-1.05, 1.05]) {
      const h = deckY - slab / 2;
      g.add(box(0.18, h, 0.18, mats.steelDark, toX(u), h / 2, y, 'leg'));
      g.add(box(0.46, 0.16, 0.46, mats.concrete, toX(u), 0.08, y, 'footing'));
    }
  }

  // Diagonal bracing on the long sides.
  for (const y of [-1.05, 1.05]) {
    for (const s of [-1, 1]) {
      const brace = box(0.08, 1.7, 0.08, mats.steelDark, toX(0) + s * 1.1, deckY - 0.5, y, 'brace');
      brace.rotation.z = s * 0.55;
      g.add(brace);
    }
  }

  // Hand railing: both long sides plus the downhill end, uphill end open.
  const railH = 1.02;
  const span = Math.abs(toX(uD) - toX(uA));
  for (const y of [-1.2, 1.2]) {
    g.add(box(span, 0.06, 0.06, mats.safety, (toX(uA) + toX(uD)) / 2, deckTop + railH, y, 'railing'));
    g.add(box(span, 0.05, 0.05, mats.safety, (toX(uA) + toX(uD)) / 2, deckTop + railH * 0.55, y, 'railing'));
    g.add(box(span, 0.1, 0.035, mats.steelDark, (toX(uA) + toX(uD)) / 2, deckTop + 0.05, y * 0.975, 'toe-board'));
    for (let i = 0; i <= 8; i++) {
      const x = toX(uA) + ((toX(uD) - toX(uA)) * i) / 8;
      g.add(box(0.06, railH, 0.06, mats.safety, x, deckTop + railH / 2, y, 'railing-post'));
    }
  }
  g.add(box(0.06, 0.06, 2.46, mats.safety, toX(uA), deckTop + railH, 0, 'railing'));
  g.add(box(0.05, 0.05, 2.46, mats.safety, toX(uA), deckTop + railH * 0.55, 0, 'railing'));
  g.add(box(0.035, 0.1, 2.4, mats.steelDark, toX(uA) + 0.02, deckTop + 0.05, 0, 'toe-board'));
  for (const y of [-1.2, 0, 1.2]) {
    g.add(box(0.06, railH, 0.06, mats.safety, toX(uA), deckTop + railH / 2, y, 'railing-post'));
  }

  // Loading-deck checker strip: a replaceable galvanised grating panel.
  g.add(
    box(span * 0.62, 0.018, 1.5, mats.galv, (toX(uA) + toX(uD)) / 2, deckTop + 0.009, -0.05, 'deck-grating'),
  );

  // Access steps on the lateral side.
  for (let i = 0; i < 4; i++) {
    const h = deckTop - (i + 0.5) * (deckTop / 4);
    g.add(box(0.3, 0.06, 0.9, mats.galv, toX(0) + 0.2, h, 1.55 + i * 0.05));
    g.add(box(0.06, h, 0.06, mats.steelDark, toX(0) + 0.2, h / 2, 1.95));
  }

  // Staged produce: crates and sacks waiting for the carrier, kept clear of
  // the routing-guide support bases and the drive headframe.
  const crateGeo = new THREE.BoxGeometry(0.34, 0.22, 0.26);
  const positions: Array<[number, number]> = [
    [toX(-0.62), -0.78],
    [toX(-0.62), -1.05],
    [toX(-0.88), -0.92],
  ];
  for (const [x, y] of positions) {
    const c = new THREE.Mesh(crateGeo, mats.crate);
    c.position.set(x, deckTop + 0.11, y);
    c.rotation.y = (y + 0.88) * 0.6;
    c.castShadow = true;
    c.receiveShadow = true;
    g.add(c);
  }
  const sackGeo = new THREE.SphereGeometry(0.13, 12, 10);
  for (const [x, y, rot] of [
    [toX(-0.3), -0.9, 0.4],
    [toX(-0.3), -1.08, -0.5],
  ] as const) {
    const s = new THREE.Mesh(sackGeo, mats.burlap);
    s.position.set(x, deckTop + 0.11, y);
    s.scale.set(1, 0.8, 0.85);
    s.rotation.set(0.1, rot, 0.1);
    s.castShadow = true;
    g.add(s);
  }

  // Electrical cabinet feeding the drive.
  const cabX = toX(-1.05);
  g.add(box(0.34, 0.62, 0.24, mats.painted, cabX, deckTop + 0.31, 0.98, 'power-cabinet'));
  g.add(box(0.3, 0.02, 0.02, mats.steelDark, cabX, deckTop + 0.44, 1.11));
  g.add(box(0.06, 0.08, 0.01, mats.safety, cabX + 0.08, deckTop + 0.22, 1.11, 'cabinet-label'));
  const cabinetCable = cyl(0.016, 0.016, 0.55, 8, mats.steelDark);
  cabinetCable.rotation.x = Math.PI / 2;
  cabinetCable.position.set(cabX, deckTop + 0.12, 0.72);
  g.add(cabinetCable);

  // Stand-alone VFD enclosure on a post beside the control cabinet: the
  // schematic drive electronics that would sit between the panel and motor.
  const vfdX = toX(-0.55);
  g.add(cyl(0.035, 0.045, 0.5, 12, mats.steelDark).translateX(vfdX).translateY(deckTop + 0.25).translateZ(0.98));
  const vfd = box(0.24, 0.34, 0.15, mats.painted, vfdX, deckTop + 0.62, 0.98, 'vfd');
  g.add(vfd);
  for (let i = 0; i < 5; i++) {
    g.add(box(0.24, 0.012, 0.02, mats.steelDark, vfdX, deckTop + 0.5 + i * 0.035, 1.065));
  }
  g.add(box(0.12, 0.07, 0.008, mats.steelDark, vfdX - 0.03, deckTop + 0.73, 1.058));
  g.add(box(0.03, 0.03, 0.008, mats.safety, vfdX + 0.075, deckTop + 0.74, 1.058));
  const vfdCable = cyl(0.013, 0.013, 0.36, 8, mats.steelDark);
  vfdCable.rotation.x = Math.PI / 2 + 0.28;
  vfdCable.position.set(vfdX, deckTop + 0.2, 0.8);
  g.add(vfdCable);

  // Operator push-button console with a latching red E-stop mushroom head.
  const consoleX = toX(1.72);
  const consoleZ = 1.02;
  g.add(box(0.22, 0.05, 0.22, mats.steelDark, consoleX, deckTop + 0.025, consoleZ, 'console-base'));
  g.add(cyl(0.04, 0.05, 0.72, 12, mats.steelDark).translateX(consoleX).translateY(deckTop + 0.38).translateZ(consoleZ));
  const consoleBox = box(0.3, 0.12, 0.24, mats.painted, consoleX, deckTop + 0.8, consoleZ, 'operator-console');
  consoleBox.rotation.x = -0.28;
  g.add(consoleBox);
  g.add(
    box(0.24, 0.02, 0.18, mats.steelDark, consoleX, deckTop + 0.865, consoleZ, 'console-face').rotateX(-0.28),
  );
  const estopStem = cyl(0.025, 0.03, 0.035, 14, mats.safety, 'estop-lower-collar');
  estopStem.position.set(consoleX - 0.06, deckTop + 0.89, consoleZ + 0.005);
  g.add(estopStem);
  const estop = cyl(0.044, 0.03, 0.035, 18, mats.red, 'estop-lower');
  estop.position.set(consoleX - 0.06, deckTop + 0.925, consoleZ + 0.005);
  g.add(estop);
  for (const [dx, mat] of [
    [0.04, mats.green],
    [0.105, mats.safety],
  ] as const) {
    const btn = cyl(0.018, 0.018, 0.025, 12, mat);
    btn.position.set(consoleX + dx, deckTop + 0.9, consoleZ + 0.005);
    g.add(btn);
  }

  // Earthing conductor, electrode and inspection pit beside the deck leg.
  const earthX = toX(-1.18);
  const earthStrip = cyl(0.011, 0.011, deckTop + 0.45, 8, mats.safety, 'earth-strip');
  earthStrip.position.set(earthX, (deckTop + 0.45) / 2, 1.16);
  g.add(earthStrip);
  g.add(box(0.18, 0.05, 0.18, mats.steelDark, earthX + 0.02, 0.025, 1.46, 'earth-pit'));
  g.add(box(0.14, 0.014, 0.14, mats.concrete, earthX + 0.02, 0.056, 1.46, 'earth-pit-cover'));

  return g;
}


/** Lower drive machinery: motor, brake, coupling, gearbox and inclined output shaft. */
function buildDrive(
  mats: MaterialSet,
  wheelQuat: THREE.Quaternion,
): {
  group: THREE.Group;
  motorGroup: THREE.Group;
  outputGroup: THREE.Group;
} {
  const g = new THREE.Group();
  g.name = 'drive-unit';
  g.position.set(
    params.terminal.lower.x,
    params.terminal.lower.deckElevation,
    0,
  );

  // Machinery plinth on the deck.
  g.add(box(0.9, 0.1, 0.68, mats.concrete, 0, 0.05, 0, 'plinth'));

  // Gearbox body.
  const gearbox = box(0.34, 0.3, 0.34, mats.painted, 0, 0.25, 0, 'gearbox');
  g.add(gearbox);
  g.add(box(0.38, 0.03, 0.38, mats.steelDark, 0, 0.415, 0, 'gearbox-cover'));
  g.add(box(0.2, 0.02, 0.2, mats.galv, 0, 0.432, 0, 'inspection-cover'));
  for (const dx of [-0.14, 0.14]) {
    g.add(box(0.08, 0.05, 0.4, mats.steelDark, dx, 0.155, 0, 'gearbox-foot'));
  }

  // Motor barrel on its own pedestal, axis along +X.
  const motorY = 0.31;
  const motorX = -0.58;
  const motor = cyl(0.135, 0.135, 0.5, 26, mats.painted, 'motor');
  motor.rotation.z = Math.PI / 2;
  motor.position.set(motorX, motorY, 0);
  g.add(motor);

  // Cooling fins.
  for (let i = 0; i < 8; i++) {
    const fin = cyl(0.148, 0.148, 0.012, 26, mats.steelDark, 'motor-fin');
    fin.rotation.z = Math.PI / 2;
    fin.position.set(motorX - 0.21 + i * 0.055, motorY, 0);
    g.add(fin);
  }

  // Fan cowl at the far end.
  const cowl = cyl(0.14, 0.15, 0.09, 22, mats.steelDark, 'fan-cowl');
  cowl.rotation.z = Math.PI / 2;
  cowl.position.set(motorX - 0.29, motorY, 0);
  g.add(cowl);

  // Motor terminal box and conduit.
  g.add(box(0.1, 0.1, 0.09, mats.steelDark, motorX + 0.02, motorY + 0.16, 0.0, 'terminal-box'));
  const conduit = cyl(0.014, 0.014, 0.42, 8, mats.painted);
  conduit.rotation.z = 0.18;
  conduit.position.set(motorX + 0.12, 0.17, 0.19);
  g.add(conduit);

  // Motor pedestal.
  g.add(box(0.46, 0.2, 0.3, mats.steelDark, motorX, 0.1, 0));

  // Coupling + brake disc, rotating together about X.
  const motorGroup = new THREE.Group();
  motorGroup.name = 'motor-rotor';
  motorGroup.position.set(-0.25, motorY, 0);
  const coupling = cyl(0.06, 0.06, 0.11, 18, mats.galv, 'coupling');
  coupling.rotation.z = Math.PI / 2;
  motorGroup.add(coupling);
  const disc = cyl(
    params.drive.brakeDiscRadius,
    params.drive.brakeDiscRadius,
    params.drive.brakeDiscThickness,
    34,
    mats.galv,
    'brake-disc',
  );
  disc.rotation.z = Math.PI / 2;
  motorGroup.add(disc);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bolt = new THREE.Mesh(
      new THREE.SphereGeometry(0.011, 8, 6),
      mats.steelDark,
    );
    bolt.position.set(0, Math.cos(a) * 0.095, Math.sin(a) * 0.095);
    motorGroup.add(bolt);
  }
  g.add(motorGroup);

  // Brake caliper straddling the disc rim.
  const discTop = motorY + params.drive.brakeDiscRadius;
  g.add(box(0.075, 0.05, 0.075, mats.safety, -0.25, discTop, 0, 'brake-caliper'));
  g.add(box(0.05, 0.24, 0.05, mats.steelDark, -0.25, discTop - 0.14, 0.0, 'brake-pedestal'));

  // Inclined output shaft, flange and rotating marker. The shaft runs along
  // the haul-plane normal ROPE_W (the bull-wheel axle) from inside the gearbox
  // up to the lower end of the bull-wheel shaft at w = -0.34 m.
  const outputGroup = new THREE.Group();
  outputGroup.name = 'output-shaft';
  const outputFlangePoint = new THREE.Vector3(0, 0.78, 0).addScaledVector(ROPE_W, -(0.34 + HAUL_DROP));
  outputGroup.position.copy(outputFlangePoint).addScaledVector(ROPE_W, -0.3);
  outputGroup.quaternion.copy(wheelQuat);
  const outShaft = cyl(0.032, 0.032, 0.3, 18, mats.galv, 'drive-shaft');
  outShaft.position.y = 0.15;
  outputGroup.add(outShaft);
  const flange = cyl(0.07, 0.07, 0.03, 22, mats.steelDark, 'shaft-flange');
  flange.position.y = 0.3;
  outputGroup.add(flange);
  outputGroup.add(box(0.012, 0.09, 0.012, mats.safety, 0.0, 0.2, 0.048, 'shaft-marker'));
  g.add(outputGroup);

  // Static bearing fork cheeks rising from the gearbox cover to the lower
  // bull-wheel bearing housing (which sits at w = -0.15 m from the wheel).
  const lowerBearingLocal = new THREE.Vector3(0, 0.78, 0).addScaledVector(ROPE_W, -(0.15 + HAUL_DROP));
  for (const sz of [-1, 1]) {
    const cheek = box(
      0.16,
      0.135,
      0.025,
      mats.steelDark,
      lowerBearingLocal.x,
      0.4975,
      sz * 0.0875,
      'bull-bearing-yoke',
    );
    g.add(cheek);
  }

  return { group: g, motorGroup, outputGroup };
}


/** Upper return-wheel station on the cut bench. */
function buildUpperStation(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'upper-station';
  const deckTop = params.terminal.upper.deckElevation;
  const slab = 0.2;
  const centreX = params.terminal.upper.x;

  // Battered concrete pier: the bench is partly cut and partly filled, so the
  // platform is carried on a tapering foundation that reaches the lowest
  // terrain under the deck. A stepped wall would read as a floating box.
  let minGround = Infinity;
  for (let ix = -1; ix <= 1; ix++) {
    for (let iy = -1; iy <= 1; iy++) {
      minGround = Math.min(
        minGround,
        mountainHeight(centreX + ix * 1.65, iy * 1.15),
      );
    }
  }
  const plinthBottom = Math.max(0.2, Math.min(minGround, deckTop - 0.65) - 0.12);
  const plinthH = deckTop - 0.16 - plinthBottom;
  const plinth = batteredBox(
    3.55,
    plinthH,
    2.75,
    0.13,
    mats.concrete,
    centreX,
    plinthBottom + plinthH / 2,
    0,
    'upper-plinth',
  );
  g.add(plinth);
  // Capping band and formwork joints.
  g.add(box(3.4, 0.1, 2.6, mats.concrete, centreX, deckTop - 0.11, 0, 'upper-plinth-cap'));
  for (const dz of [-0.58, 0, 0.58]) {
    g.add(box(0.02, plinthH * 0.82, 0.04, mats.steelDark, centreX - 1.56, plinthBottom + plinthH * 0.45, dz));
  }
  // Downhill buttresses keyed into the fill.
  for (const dz of [-0.78, 0.78]) {
    const rib = box(0.5, plinthH * 0.9, 0.3, mats.concrete, centreX - 1.62, plinthBottom + plinthH * 0.45, dz);
    rib.rotation.z = -0.08;
    g.add(rib);
  }

  const deckL = params.terminal.upper.deckLength;
  const deckHalf = deckL / 2;
  const deck = box(deckL, slab, 2.4, mats.concrete, centreX, deckTop - slab / 2, 0, 'upper-deck');
  deck.receiveShadow = true;
  g.add(deck);

  // Perimeter kerb.
  for (const y of [-1.22, 1.22]) {
    g.add(box(deckL, 0.12, 0.1, mats.concrete, centreX, deckTop + 0.06, y));
  }
  for (const x of [centreX - deckHalf - 0.02, centreX + deckHalf + 0.02]) {
    g.add(box(0.1, 0.12, 2.44, mats.concrete, x, deckTop + 0.06, 0));
  }

  // Railings on the two lateral sides only, so the ropeway stays clear.
  for (const y of [-1.18, 1.18]) {
    g.add(box(deckL - 0.05, 0.05, 0.05, mats.safety, centreX, deckTop + 1.0, y));
    g.add(box(deckL - 0.05, 0.04, 0.04, mats.safety, centreX, deckTop + 0.55, y));
    for (let i = 0; i <= 6; i++) {
      g.add(
        box(0.05, 1.0, 0.05, mats.safety, centreX - deckHalf + 0.05 + ((deckL - 0.1) * i) / 6, deckTop + 0.5, y),
      );
    }
  }

  // The return wheel and the four uphill support rollers are carried by their
  // own fixed support assemblies built in buildRopeway (portal yoke + lower
  // pedestal), so no legacy central pedestal is drawn here.

  // Light shelter frame over the uphill arrival bay (kept clear of the
  // support roller portals at the downhill edge of the deck).
  // Slightly higher, wider and longer shelter canopy (Change 3). Height +20%,
  // lateral width +15%, length +20% extended toward the guide-wheel (downhill) side.
  const roofY = deckTop + 2.22;
  const roofX0 = centreX + 0.05;
  const roofX1 = centreX + 1.45;
  const roofSpan = roofX1 - roofX0 + 0.12;
  const roofMid = (roofX0 + roofX1) / 2;
  for (const x of [roofX0, roofX1]) {
    for (const y of [-1.17, 1.17]) {
      g.add(box(0.08, 2.22, 0.08, mats.steel, x, deckTop + 1.11, y));
    }
  }
  for (const y of [-1.17, 1.17]) {
    g.add(box(roofSpan, 0.1, 0.1, mats.steel, roofMid, roofY, y));
  }
  for (const x of [roofX0, roofX1]) {
    g.add(box(0.1, 0.1, 2.42, mats.steel, x, roofY, 0));
  }
  for (const y of [-1.33, -0.67, 0, 0.67, 1.33]) {
    g.add(box(roofSpan + 0.14, 0.03, 0.67, mats.galv, roofMid, roofY + 0.09, y));
  }

  // Staged produce at the unloading end.
  const crateGeo = new THREE.BoxGeometry(0.3, 0.2, 0.24);
  for (const [x, y] of [
    [centreX + 0.95, 0.72],
    [centreX + 0.95, 0.98],
    [centreX + 0.62, 0.85],
  ] as const) {
    const c = new THREE.Mesh(crateGeo, mats.crate);
    c.position.set(x, deckTop + 0.1, y);
    c.rotation.y = 0.2;
    c.castShadow = true;
    g.add(c);
  }

  // Upper-station local control box and E-stop column.
  g.add(box(0.3, 0.48, 0.2, mats.painted, centreX + 1.12, deckTop + 0.24, -1.02, 'control-cabinet'));
  g.add(box(0.22, 0.03, 0.012, mats.galv, centreX + 1.12, deckTop + 0.4, -1.124, 'control-cabinet-label'));
  const upperPost = cyl(0.032, 0.04, 0.95, 12, mats.steelDark);
  upperPost.position.set(centreX + 0.98, deckTop + 0.475, 1.0);
  g.add(upperPost);
  g.add(box(0.16, 0.1, 0.14, mats.safety, centreX + 0.98, deckTop + 0.97, 1.0, 'estop-upper-collar'));
  const estopUpper = cyl(0.042, 0.03, 0.035, 18, mats.red, 'estop-upper');
  estopUpper.position.set(centreX + 0.98, deckTop + 1.045, 1.0);
  g.add(estopUpper);

  // Tensioning carriage concept: a weighted sliding carriage on two short
  // rails, tied toward the return-wheel bearing housing. Schematic only.
  const tension = new THREE.Group();
  tension.name = 'tensioning-assembly';
  for (const z of [-0.24, 0.24]) {
    tension.add(box(1.15, 0.045, 0.055, mats.steel, centreX - 0.82, deckTop + 0.12, z, 'tension-rail'));
  }
  tension.add(box(0.34, 0.05, 0.56, mats.steelDark, centreX - 0.82, deckTop + 0.165, 0, 'tension-carriage'));
  tension.add(box(0.26, 0.2, 0.4, mats.painted, centreX - 0.82, deckTop + 0.29, 0, 'tension-carriage-body'));
  for (let i = 0; i < 4; i++) {
    const weight = cyl(0.12, 0.12, 0.055, 20, mats.steelDark, 'tension-weight');
    weight.position.set(centreX - 0.82, deckTop + 0.48 - i * 0.06, 0);
    tension.add(weight);
  }
  const tensionCable = cyl(0.012, 0.012, 0.62, 8, mats.galv, 'tension-cable');
  tensionCable.position.set(centreX - 0.5, deckTop + 0.52, 0.14);
  tensionCable.rotation.z = Math.PI / 2 - 0.34;
  tension.add(tensionCable);
  g.add(tension);

  return g;
}

/** Track-rope anchor saddle with a tie-down post (one per lane). */
function buildAnchor(
  mats: MaterialSet,
  u: number,
  deckTop: number,
  label: string,
  lane: Lane,
): THREE.Group {
  const g = new THREE.Group();
  g.name = label;
  const t = trackLocal(u, lane);
  const p = ropeLocalToWorld(t.u, t.v, t.w);
  const base = engToScene(p.x, p.y, p.z);
  const postH = Math.max(0.4, p.z - deckTop);
  const post = box(0.16, postH, 0.16, mats.steelDark, 0, 0, 0, 'anchor-post');
  post.position.set(p.x, deckTop + postH / 2, -p.y);
  g.add(post);

  const saddle = cyl(0.09, 0.09, 0.1, 20, mats.galv, 'track-saddle');
  saddle.rotation.z = Math.PI / 2;
  saddle.position.copy(base);
  g.add(saddle);

  const shoe = box(0.18, 0.12, 0.12, mats.steel, base.x, base.y - 0.1, base.z, 'anchor-shoe');
  g.add(shoe);

  // Rope socket / socket cone beyond the saddle, and a turnbuckle body.
  const sock = cyl(0.032, 0.018, 0.14, 12, mats.galv, 'rope-socket');
  sock.rotation.z = Math.PI / 2;
  sock.position.copy(base).add(new THREE.Vector3(-0.13, 0.03, 0));
  g.add(sock);
  const turnbuckle = cyl(0.024, 0.024, 0.13, 10, mats.steelDark, 'turnbuckle');
  turnbuckle.rotation.z = Math.PI / 2;
  turnbuckle.position.copy(base).add(new THREE.Vector3(0.14, -0.02, 0));
  g.add(turnbuckle);
  return g;
}

export interface GuideWheelRig {
  id: string;
  def: GuideWheelDef;
  /** Rotating grooved/flanged guide wheel group (spins about ROPE_W). */
  wheel: THREE.Object3D;
  /** Fixed individual support assembly group (never rotates). */
  support: THREE.Group;
  /** Static parts only (portal yoke, bearings, columns, base plates). */
  staticGroup: THREE.Group;
  built: BuiltWheel;
}

export interface RopewayAssembly {
  group: THREE.Group;
  bull: THREE.Object3D;
  returnWheel: THREE.Object3D;
  bullSupport: THREE.Group;
  returnSupport: THREE.Group;
  bullSection: THREE.Group;
  guideRigs: GuideWheelRig[];
  guideRigById: Record<string, GuideWheelRig>;
  motorGroup: THREE.Object3D;
  outputGroup: THREE.Object3D;
  haulRope: THREE.Mesh;
  trackRope: THREE.Mesh;
  trackRopeB: THREE.Mesh;
  trolley: THREE.Group;
  trolleyWheels: THREE.Object3D[];
  hanger: THREE.Group;
  cargo: THREE.Group;
  directionArrow: THREE.Object3D;
  trolleyB: THREE.Group;
  trolleyWheelsB: THREE.Object3D[];
  hangerB: THREE.Group;
  cargoB: THREE.Group;
  directionArrowB: THREE.Object3D;
  /** Both shared-builder carrier rigs (Carrier A at index 0, Carrier B at 1). */
  carriers: CarrierRig[];
  update: (state: SimState) => void;
  setTechnical: (on: boolean) => void;
  dispose: () => void;
}

export function buildRopeway(mats: MaterialSet): RopewayAssembly {
  const group = new THREE.Group();
  group.name = 'ropeway';

  const wheelQuat = new THREE.Quaternion().setFromUnitVectors(UP, ROPE_W);
  const guideWheelQuat = new THREE.Quaternion().setFromUnitVectors(UP, ROPE_V);

  // ---- Bull wheels and guide wheels ------------------------------------
  const bullBuilt = buildGroovedWheel(bullWheelSpec(), mats);
  const bullWorld = ropeLocalToWorld(0, 0, -HAUL_DROP);
  const bullSupport = buildWheelSupportAssembly({
    name: 'support-bull',
    label: 'Lower drive bull-wheel fixed support frame and bearings',
    wheel: bullBuilt,
    mats,
    wheelQuat,
    deckTopWorld: params.terminal.lower.deckElevation,
    wheelCentreZ: bullWorld.z,
    bearingOffset: 0.15,
    housingRadius: 0.075,
    postLateralOffset: 0.68,
    beamHeight: 0.07,
    beamWidthX: 0.09,
    postSection: 0.08,
    baseSize: 0.26,
    includeLowerPedestal: false,
    includePortal: true,
  });
  bullSupport.group.position.copy(engToScene(bullWorld.x, bullWorld.y, bullWorld.z));
  group.add(bullSupport.group);
  const bull = bullBuilt.group;

  const returnBuilt = buildGroovedWheel(returnWheelSpec(), mats);
  const returnWorld = ropeLocalToWorld(planeDistance, 0, CARRY_W - HAUL_DROP);
  const returnSupport = buildWheelSupportAssembly({
    name: 'support-return',
    label: 'Upper passive return-wheel fixed support frame and bearings',
    wheel: returnBuilt,
    mats,
    wheelQuat,
    deckTopWorld: params.terminal.upper.deckElevation,
    wheelCentreZ: returnWorld.z,
    bearingOffset: 0.15,
    housingRadius: 0.075,
    postLateralOffset: 0.68,
    beamHeight: 0.07,
    beamWidthX: 0.09,
    postSection: 0.08,
    baseSize: 0.26,
    includeLowerPedestal: true,
    includePortal: true,
  });
  returnSupport.group.position.copy(engToScene(returnWorld.x, returnWorld.y, returnWorld.z));
  group.add(returnSupport.group);
  const returnWheel = returnBuilt.group;

  // Eight guide wheels (four downhill two-wheel guides, two per lane,
  // + four uphill zero-wrap support rollers), each carried by its own
  // fixed individual mechanical support assembly ("transformer" in
  // stakeholder terminology).
  const guideRigs: GuideWheelRig[] = [];
  const guideRigById: Record<string, GuideWheelRig> = {};
  for (const def of guideWheels) {
    const built = buildGroovedWheel(guideWheelSpec(`guide-${def.id}`), mats);
    const world = ropeLocalToWorld(def.u, def.v, def.w);
    const deckTop =
      def.role === 'downhill-routing'
        ? params.terminal.lower.deckElevation
        : params.terminal.upper.deckElevation;
    const assembly = buildWheelSupportAssembly({
      name: `support-${def.id}`,
      label: SUPPORT_ASSEMBLY_LABEL,
      wheel: built,
      mats,
      wheelQuat: guideWheelQuat,
      deckTopWorld: deckTop,
      wheelCentreZ: world.z,
      bearingOffset: 0.09,
      housingRadius: 0.032,
      postLateralOffset: 0.235,
      beamHeight: 0.035,
      beamWidthX: 0.045,
      postSection: 0.04,
      baseSize: 0.18,
      includeLowerPedestal: true,
      includePortal: true,
    });
    assembly.group.position.copy(engToScene(world.x, world.y, world.z));
    assembly.group.userData.guideId = def.id;
    assembly.group.userData.role = def.role;
    assembly.group.userData.route = def.route;
    group.add(assembly.group);
    const rig: GuideWheelRig = {
      id: def.id,
      def,
      wheel: built.group,
      support: assembly.group,
      staticGroup: assembly.staticGroup,
      built,
    };
    guideRigs.push(rig);
    guideRigById[def.id] = rig;
  }
  // ---- Bull-wheel cross-section display model ---------------------------
  const bullSection = buildBullSectionModel(mats);
  bullSection.position.set(-13.45, 0, 0);
  group.add(bullSection);

  // ---- Ropes ------------------------------------------------------------
  // Exact closed polyline along the solved loop pieces (arcs at the pitch
  // radius, straight tangent lines). No smoothing spline is used, so the haul
  // rope stays seated in the wheel grooves instead of being pulled off the
  // pitch circle between samples.
  const loopPts = sampleLoop(loop.pieces, 0.015).map((s) => {
    const p = ropeLocalToWorld(s.u, s.v, s.w);
    return engToScene(p.x, p.y, p.z);
  });
  const haulCurve = new PolylineCurve(loopPts);
  const haulGeo = new THREE.TubeGeometry(
    haulCurve,
    Math.min(2400, loopPts.length),
    params.rope.haulDiameter / 2,
    7,
    true,
  );
  const haulMat = mats.ropeHaul.clone();
  const haulTex = ropeTexture('haul-flow', '#5a6066');
  // One texture tile is one marker period of rope, so the marker spacing and
  // the apparent flow speed are both physical rather than arbitrary.
  const haulTiles = Math.max(2, Math.round(loop.length / params.rope.markerPeriod));
  const haulTileLength = loop.length / haulTiles;
  haulTex.repeat.set(haulTiles, 1);
  haulMat.map = haulTex;
  haulMat.color.setHex(0xffffff);
  haulMat.needsUpdate = true;
  const haulRope = new THREE.Mesh(haulGeo, haulMat);
  haulRope.name = 'haul-rope';
  haulRope.castShadow = true;
  group.add(haulRope);

  // Two stationary, exactly parallel fixed track ropes: lane A at v = -laneOffset
  // (cart A) and lane B at v = +laneOffset (cart B), both offset above the haul
  // plane and sharing the same free-span sag.
  const N = 220;
  const trackTex = ropeTexture('track-strand', '#4b5055');
  trackTex.repeat.set(Math.max(2, Math.round((upperSaddleU - lowerSaddleU) / 0.4)), 1);
  const buildTrackRope = (
    lane: Lane,
    name: string,
  ): { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; geo: THREE.TubeGeometry } => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= N; i++) {
      const u = lowerSaddleU + ((upperSaddleU - lowerSaddleU) * i) / N;
      const t = trackLocal(u, lane);
      const p = ropeLocalToWorld(t.u, t.v, t.w);
      pts.push(engToScene(p.x, p.y, p.z));
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.0);
    const geo = new THREE.TubeGeometry(curve, N, params.rope.trackDiameter / 2, 8, false);
    const mat = mats.ropeTrack.clone();
    mat.map = trackTex;
    mat.color.setHex(0xffffff);
    mat.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = true;
    group.add(mesh);
    return { mesh, mat, geo };
  };
  const laneATrack = buildTrackRope('A', 'track-rope');
  const laneBTrack = buildTrackRope('B', 'track-rope-b');
  const trackRope = laneATrack.mesh;
  const trackRopeB = laneBTrack.mesh;
  const trackMat = laneATrack.mat;
  const trackMatB = laneBTrack.mat;

  // ---- Stations ---------------------------------------------------------
  group.add(buildLowerStation(mats));
  group.add(buildUpperStation(mats));
  const drive = buildDrive(mats, wheelQuat);
  group.add(drive.group);
  group.add(buildAnchor(mats, lowerSaddleU, params.terminal.lower.deckElevation, 'lower-anchor', 'A'));
  group.add(buildAnchor(mats, lowerSaddleU, params.terminal.lower.deckElevation, 'lower-anchor-b', 'B'));
  group.add(buildAnchor(mats, upperSaddleU, params.terminal.upper.deckElevation, 'upper-anchor', 'A'));
  group.add(buildAnchor(mats, upperSaddleU, params.terminal.upper.deckElevation, 'upper-anchor-b', 'B'));

  // ---- Travel limit switches --------------------------------------------
  // Striker targets sit beside each track-rope lane at each carrier stop.
  const deckL = params.terminal.lower.deckElevation;
  const addLimitSwitch = (
    u: number,
    lane: Lane,
    deck: number,
    name: string,
    strikerName: string,
  ): void => {
    const t = trackLocal(u, lane);
    const p = ropeLocalToWorld(t.u, t.v, t.w);
    const sx = p.x + 0.24;
    const postH = Math.max(0.35, p.z - deck - 0.05);
    const post = box(0.045, postH, 0.045, mats.steelDark, sx, deck + postH / 2, -p.y - 0.02, `${name}-post`);
    group.add(post);
    const head = box(0.075, 0.09, 0.05, mats.safety, sx, deck + postH + 0.03, -p.y - 0.02, name);
    group.add(head);
    const lever = cyl(0.008, 0.008, 0.1, 8, mats.galv, `${name}-lever`);
    lever.position.set(sx - 0.05, deck + postH + 0.03, -p.y - 0.02);
    lever.rotation.z = Math.PI / 2 + 0.5;
    group.add(lever);
    // Mechanical over-travel back-up stop beyond the switch.
    group.add(box(0.09, 0.16, 0.06, mats.red, p.x - 0.16, deck + 0.08, -p.y, strikerName));
  };
  addLimitSwitch(lowerStopU, 'A', deckL, 'limit-switch-lower', 'over-travel-stop-lower');
  addLimitSwitch(lowerStopU, 'B', deckL, 'limit-switch-lower-b', 'over-travel-stop-lower-b');
  addLimitSwitch(
    upperStopU,
    'A',
    params.terminal.upper.deckElevation,
    'limit-switch-upper',
    'over-travel-stop-upper',
  );
  addLimitSwitch(
    upperStopU,
    'B',
    params.terminal.upper.deckElevation,
    'limit-switch-upper-b',
    'over-travel-stop-upper-b',
  );

  // ---- Machine guards ----------------------------------------------------
  const guardMat = mats.safety;
  const wireGuard = (name: string): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    // Open grille: steel perimeter frame with yellow guard bars, so the
    // rotating parts behind stay visible for inspection instead of being
    // hidden by a solid plate.
    g.add(box(0.5, 0.03, 0.03, mats.steelDark, 0, 0.17, 0, `${name}-frame`));
    g.add(box(0.5, 0.03, 0.03, mats.steelDark, 0, -0.17, 0, `${name}-frame`));
    for (const x of [-0.235, 0.235]) {
      g.add(box(0.03, 0.37, 0.03, mats.steelDark, x, 0, 0, `${name}-frame`));
    }
    for (const x of [-0.15, -0.075, 0, 0.075, 0.15]) {
      g.add(box(0.014, 0.31, 0.018, guardMat, x, 0, 0, `${name}-bar`));
    }
    for (const y of [-0.09, 0, 0.09]) {
      g.add(box(0.44, 0.014, 0.018, guardMat, 0, y, 0, `${name}-bar`));
    }
    return g;
  };
  // Coupling / brake guard on the walkway (+v) side of the drive machinery.
  // Kept below the bull-wheel spokes and on the far side from the -v
  // inspection views, so the motor, coupling, brake disc, gearbox and output
  // shaft stay visible; the two legs land on the machinery plinth.
  const guardDrive = wireGuard('guard-drive');
  guardDrive.position.set(params.terminal.lower.x - 0.35, deckL + 0.35, 0.27);
  for (const lx of [-0.08, 0.2]) {
    // Legs reach down onto the machinery deck so the guard is mounted.
    guardDrive.add(box(0.03, 0.16, 0.03, mats.steelDark, lx, -0.25, 0, 'guard-drive-leg'));
  }
  group.add(guardDrive);
  // Bull-wheel arc guard (outboard side of the wheel).
  const guardBull = wireGuard('guard-bull');
  const bullPos = engToScene(
    ropeLocalToWorld(0, 0, 0).x,
    ropeLocalToWorld(0, 0, 0).y,
    ropeLocalToWorld(0, 0, 0).z,
  );
  guardBull.position.set(
    bullPos.x - 0.16,
    bullPos.y,
    bullPos.z + params.drive.bullPitchRadius + 0.33,
  );
  guardBull.rotation.y = Math.PI / 2;
  guardBull.scale.set(1.15, 1.25, 1);
  for (const sx of [-1, 1]) {
    // Support legs down to the lower deck so the guard is mounted, not floating.
    guardBull.add(box(0.035, 0.47, 0.035, mats.steelDark, sx * 0.17, -0.4, 0, 'guard-bull-leg'));
  }
  group.add(guardBull);
  // Guide-wheel nip guard: kept low and outboard on the lane A side of the
  // lower routing cluster so it does not hide the wheels or their supports.
  const guardGuides = wireGuard('guard-guides');
  const gp = ropeLocalToWorld(1.95, -0.55, 0);
  guardGuides.position.set(gp.x, deckL + 0.28, 1.02);
  guardGuides.rotation.x = -0.25;
  guardGuides.scale.set(1.25, 0.75, 1);
  for (const sx of [-1, 1]) {
    guardGuides.add(box(0.03, 0.24, 0.03, mats.steelDark, sx * 0.17, -0.29, 0, 'guard-guides-leg'));
  }
  group.add(guardGuides);
  // Upper return-wheel guard: mirrors the lower bull-wheel guard on the
  // outboard (+v) side of the upper wheel.
  const guardReturn = wireGuard('guard-return');
  const rpEng = ropeLocalToWorld(planeDistance, 0, 0);
  const rp = engToScene(rpEng.x, rpEng.y, rpEng.z);
  guardReturn.position.set(
    rp.x - 0.16,
    rp.y,
    rp.z + params.returnWheel.pitchRadius + 0.33,
  );
  guardReturn.rotation.y = Math.PI / 2;
  guardReturn.scale.set(1.15, 1.25, 1);
  for (const sx of [-1, 1]) {
    guardReturn.add(box(0.035, 0.7, 0.035, mats.steelDark, sx * 0.17, -0.51, 0, 'guard-return-leg'));
  }
  group.add(guardReturn);

  // ---- Apron drainage channel and grate ----------------------------------
  const drain = new THREE.Group();
  drain.name = 'drainage';
  drain.position.set(-8.4, 0.03, 1.72);
  drain.add(box(6.0, 0.12, 0.3, mats.concrete, 0, -0.06, 0, 'drainage-channel'));
  drain.add(box(5.9, 0.03, 0.24, mats.galv, 0, 0.01, 0, 'drainage-grate'));
  group.add(drain);

  // ---- Dual carts --------------------------------------------------------
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xf0a63a,
    emissive: 0x6b3c05,
    roughness: 0.5,
    metalness: 0.2,
  });
  const cartA = buildCarrier(mats, 'trolley', arrowMat);
  const cartB = buildCarrier(mats, 'trolley-b', arrowMat);
  const carriers: CarrierRig[] = [cartA, cartB];
  group.add(cartA.group, cartB.group);
  const trolley = cartA.group;
  const trolleyWheels = cartA.wheels;
  const hanger = cartA.hanger;
  const cargo = cartA.cargo;
  const directionArrow = cartA.arrow;
  const trolleyB = cartB.group;
  const trolleyWheelsB = cartB.wheels;
  const hangerB = cartB.hanger;
  const cargoB = cartB.cargo;
  const directionArrowB = cartB.arrow;

  // ---- Per-frame update -------------------------------------------------
  const tangent = new THREE.Vector3();
  const xAxis = new THREE.Vector3();
  const yAxis = new THREE.Vector3();
  const zAxis = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const spinQ = new THREE.Quaternion();

  const spinWheel = (
    obj: THREE.Object3D,
    angle: number,
    axisQuat: THREE.Quaternion = wheelQuat,
  ): void => {
    // Wheels spin about their own axle: tilt first, then apply the rotation
    // about the wheel's own axle. Setting `rotation.y` directly would drop the
    // tilt and lay the wheel flat.
    spinQ.setFromAxisAngle(UP, angle);
    obj.quaternion.copy(axisQuat).multiply(spinQ);
  };

  const invQuat = new THREE.Quaternion();
  const Z_AXIS = new THREE.Vector3(0, 0, 1);

  /** Actual track-rope point at lane u, expressed in carrier-local coordinates. */
  const trackLocalPoint = (rig: CarrierRig, lane: Lane, u: number): THREE.Vector3 => {
    const tl = trackLocal(u, lane);
    const w = ropeLocalToWorld(tl.u, tl.v, tl.w);
    return engToScene(w.x, w.y, w.z).sub(rig.group.position).applyQuaternion(invQuat);
  };
  /** Actual haul-rope point on the travel span at lane u, in carrier-local coordinates. */
  const haulLocalPoint = (rig: CarrierRig, lane: Lane, u: number): THREE.Vector3 => {
    const hl = haulTravelLocal(u, lane);
    const w = ropeLocalToWorld(hl.u, hl.v, hl.w);
    return engToScene(w.x, w.y, w.z).sub(rig.group.position).applyQuaternion(invQuat);
  };

  const poseCart = (
    rig: CarrierRig,
    lane: Lane,
    s: number,
    wheelAngle: number,
    swingAngle: number,
    uphillSign: 1 | -1,
    direction: SimState['direction'],
    payloadKg: number,
  ): void => {
    // Cart pose from its lane's fixed track rope, including the shared sag.
    const t = trackAtS(s, lane);
    const p = ropeLocalToWorld(t.p.u, t.p.v, t.p.w);
    rig.group.position.copy(engToScene(p.x, p.y, p.z));

    const uAhead = Math.min(t.p.u + 0.12, upperSaddleU - 0.02);
    const uBehind = Math.max(t.p.u - 0.12, lowerSaddleU + 0.02);
    const tAhead = trackLocal(uAhead, lane);
    const tBehind = trackLocal(uBehind, lane);
    const pa = ropeLocalToWorld(tAhead.u, tAhead.v, tAhead.w);
    const pb = ropeLocalToWorld(tBehind.u, tBehind.v, tBehind.w);
    tangent.set(pa.x - pb.x, pa.z - pb.z, -(pa.y - pb.y)).normalize();
    if (tangent.lengthSq() < 1e-6) tangent.set(1, 0, 0);

    xAxis.copy(tangent);
    // Local "up" is the working-plane normal through the track rope.
    yAxis.copy(UP).addScaledVector(xAxis, -UP.dot(xAxis)).normalize();
    zAxis.crossVectors(xAxis, yAxis).normalize();
    basis.makeBasis(xAxis, yAxis, zAxis);
    rig.group.quaternion.setFromRotationMatrix(basis);

    rig.group.updateMatrixWorld(true);
    invQuat.copy(rig.group.quaternion).invert();

    // Four-wheel tandem trolley: each bogie is placed on the actual chord
    // between its two track-rope contact points (slope + sag), so both wheels
    // in the bogie sit on the rope at the groove pitch radius. Wheel spin uses
    // the effective grooved rolling radius via the simulated wheel angle.
    const wb = params.trolley.wheelbase;
    const bogieDx = params.trolley.bogiePivotOffset;
    const pivots: THREE.Vector3[] = [];
    for (const b of rig.bogies) {
      const dx = b.index === 0 ? -bogieDx : bogieDx;
      const uB = t.p.u + dx;
      const cL = trackLocalPoint(rig, lane, uB - wb / 2);
      const cR = trackLocalPoint(rig, lane, uB + wb / 2);
      const phi = Math.atan2(cR.y - cL.y, cR.x - cL.x);
      b.group.position.set((cL.x + cR.x) / 2, (cL.y + cR.y) / 2, 0);
      b.group.rotation.z = phi;
      const halfChord = Math.hypot(cR.x - cL.x, cR.y - cL.y) / 2;
      for (let k = 0; k < b.wheels.length; k++) {
        const wx = k === 0 ? -halfChord : halfChord;
        b.wheels[k].position.set(wx, WHEEL_CENTRE_Y, 0);
        b.wheels[k].rotation.z = wheelAngle;
        b.axles[k].position.set(wx, WHEEL_CENTRE_Y, 0);
      }
      pivots.push(
        new THREE.Vector3(0, -params.trolley.bogiePivotDrop, 0)
          .applyAxisAngle(Z_AXIS, phi)
          .add(b.group.position),
      );

      // Haul-rope clamp station under this bogie's outboard clamp arm. The
      // clamp jaws stay centred on the actual travel-span haul rope (including
      // sag), directly below the arm mount on the bogie underside, and the
      // unit-height steel arm is re-posed each frame from that mount down to
      // the clamp shoe so the connection never floats or gaps.
      const clamp = rig.clamps[b.index];
      const armX = b.armLocalX;
      const hl = haulLocalPoint(rig, lane, uB + armX);
      clamp.group.position.set(hl.x, hl.y, 0);
      const top = new THREE.Vector3(armX, CARRIER_ARM_TOP_Y, 0)
        .applyAxisAngle(Z_AXIS, phi)
        .add(b.group.position);
      const clampTopY = hl.y + CARRIER_CLAMP_TOP_OFFSET;
      const spanX = top.x - hl.x;
      const spanY = top.y - clampTopY;
      const spanLen = Math.max(0.012, Math.hypot(spanX, spanY));
      clamp.strap.position.set((top.x + hl.x) / 2, (top.y + clampTopY) / 2, 0);
      clamp.strap.rotation.z = Math.atan2(-spanX, spanY);
      clamp.strap.scale.y = spanLen;
    }

    // Rigid main frame and articulated suspension align with the chord between
    // the two bogie pivots; the central hanger stays pinned at its apex.
    const p0 = pivots[0];
    const p1 = pivots[1];
    const mainAng = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    rig.mainFrame.position.set((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, 0);
    rig.mainFrame.rotation.z = mainAng;
    rig.suspension.position.copy(rig.mainFrame.position);
    rig.suspension.rotation.z = mainAng;

    // Hanger hangs under gravity: undo the local incline, then add swing.
    const tilt = -Math.atan2(UP.dot(xAxis), UP.dot(yAxis));
    rig.hanger.rotation.z = tilt + swingAngle;

    // Agricultural goods are visible only while this carrier carries payload.
    rig.produce.visible = payloadKg > 0.001;

    // Direction chevron for technical mode. Cart B travels opposite cart A.
    if (direction !== 'none') {
      const motionSign = direction === 'up' ? 1 : -1;
      rig.arrow.rotation.z = motionSign * uphillSign > 0 ? -Math.PI / 2 : Math.PI / 2;
    }
  };

  const update = (state: SimState): void => {
    spinWheel(bull, state.bullAngle);
    spinWheel(returnWheel, state.returnAngle);
    for (const rig of guideRigs) {
      const angle =
                 state.guideAngles[rig.id] ?? rig.def.sense * (state.guideAngle ?? 0);
       spinWheel(rig.wheel, angle, guideWheelQuat);
    }
    drive.motorGroup.rotation.x = state.motorAngle;
    spinWheel(drive.outputGroup, state.bullAngle);

    poseCart(cartA, 'A', state.s, state.trolleyWheelAngle, state.swingAngle, 1, state.direction, state.payloadA);
    poseCart(cartB, 'B', state.sB, state.trolleyWheelAngleB, state.swingAngleB, -1, state.direction, state.payloadB);

    // Haul rope texture flow proves the rope is moving: one marker tile per
    // tile-length of rope travel, in the tube travel direction, wrapped to
    // [0, 1) so the offset cannot drift into float precision loss.
    if (haulMat.map) {
      haulMat.map.offset.x = haulRopeFlowOffset(state.ropeTravel, haulTileLength);
    }
  };

  const setTechnical = (on: boolean): void => {
    if (on) {
      haulMat.color.setHex(0xffa349);
      haulMat.emissive.setHex(0x4a2405);
      for (const mat of [trackMat, trackMatB]) {
        mat.color.setHex(0x7fe4ef);
        mat.emissive.setHex(0x0a3f47);
      }
    } else {
      haulMat.color.setHex(0xffffff);
      haulMat.emissive.setHex(0x000000);
      for (const mat of [trackMat, trackMatB]) {
        mat.color.setHex(0xffffff);
        mat.emissive.setHex(0x000000);
      }
    }
  };

  const dispose = (): void => {
    // Traversal covers cloned per-mesh materials and every texture attached to
    // them, so a newly added mesh cannot leak by being left off a manual list.
    disposeTree(group);
  };

  return {
    group,
    bull,
    returnWheel,
    bullSupport: bullSupport.group,
    returnSupport: returnSupport.group,
    bullSection,
    guideRigs,
    guideRigById,
    motorGroup: drive.motorGroup,
    outputGroup: drive.outputGroup,
    haulRope,
    trackRope,
    trackRopeB,
    trolley,
    trolleyWheels,
    hanger,
    cargo,
    directionArrow,
    trolleyB,
    trolleyWheelsB,
    hangerB,
    cargoB,
    directionArrowB,
    carriers,
    update,
    setTechnical,
    dispose,
  };
}

export { worldToRopeLocal, haulCarryLocal, haulLoopLength, D2R };
export type { Named };
