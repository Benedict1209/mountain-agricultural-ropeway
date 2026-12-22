import * as THREE from 'three';
import { params } from '../config/parameters';
import {
  guideWheels,
  haulCarryLocal,
  haulLoopLength,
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
  const outputFlangePoint = new THREE.Vector3(0, 0.78, 0).addScaledVector(ROPE_W, -0.34);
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
  const lowerBearingLocal = new THREE.Vector3(0, 0.78, 0).addScaledVector(ROPE_W, -0.15);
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
  const roofY = deckTop + 1.85;
  const roofX0 = centreX + 0.3;
  const roofX1 = centreX + 1.45;
  const roofSpan = roofX1 - roofX0 + 0.12;
  const roofMid = (roofX0 + roofX1) / 2;
  for (const x of [roofX0, roofX1]) {
    for (const y of [-1.02, 1.02]) {
      g.add(box(0.08, 1.85, 0.08, mats.steel, x, deckTop + 0.92, y));
    }
  }
  for (const y of [-1.02, 1.02]) {
    g.add(box(roofSpan, 0.1, 0.1, mats.steel, roofMid, roofY, y));
  }
  for (const x of [roofX0, roofX1]) {
    g.add(box(0.1, 0.1, 2.1, mats.steel, x, roofY, 0));
  }
  for (const y of [-1.16, -0.58, 0, 0.58, 1.16]) {
    g.add(box(roofSpan + 0.14, 0.03, 0.58, mats.galv, roofMid, roofY + 0.09, y));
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

/** Carved timber basket with produce, hanging from the trolley. */
function buildCargo(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'cargo';
  const L = params.carrier.basketLength;
  const W = params.carrier.basketWidth;
  const H = params.carrier.basketDepth;

  // Slatted floor.
  for (let i = 0; i < 5; i++) {
    g.add(box(L, 0.018, W / 5 - 0.008, mats.basket, 0, -H, -W / 2 + (W / 5) * (i + 0.5), 'slat'));
  }
  // Side slats.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      g.add(
        box(L, 0.05, 0.016, mats.basket, 0, -H * (0.22 + i * 0.32), (s * W) / 2, 'slat'),
      );
      g.add(
        box(0.016, 0.05, W, mats.basket, (s * L) / 2, -H * (0.22 + i * 0.32), 0, 'slat'),
      );
    }
  }
  // Corner posts.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(
        box(0.028, H, 0.028, mats.timber, (sx * L) / 2, -H / 2, (sz * W) / 2, 'post'),
      );
    }
  }
  // Skids under the basket.
  for (const s of [-1, 1]) {
    g.add(box(L * 0.9, 0.03, 0.04, mats.timber, 0, -H - 0.02, (s * W) / 2.6));
  }

  // Produce: two crates and three sacks.
  const crateGeo = new THREE.BoxGeometry(0.24, 0.16, 0.2);
  const cr1 = new THREE.Mesh(crateGeo, mats.crate);
  cr1.position.set(-0.12, -H + 0.09, -0.08);
  cr1.rotation.y = 0.08;
  cr1.castShadow = true;
  cr1.receiveShadow = true;
  const cr2 = new THREE.Mesh(crateGeo, mats.crate);
  cr2.position.set(-0.13, -H + 0.09, 0.1);
  cr2.rotation.y = -0.06;
  cr2.castShadow = true;
  g.add(cr1, cr2);

  // Crate banding.
  for (const c of [cr1, cr2]) {
    for (const dx of [-0.06, 0.06]) {
      const band = box(0.012, 0.162, 0.202, mats.steelDark, 0, 0, 0);
      band.position.copy(c.position);
      band.position.x += dx;
      band.rotation.y = c.rotation.y;
      g.add(band);
    }
  }

  const sackGeo = new THREE.SphereGeometry(0.1, 12, 10);
  const sackPositions: Array<[number, number, number, number]> = [
    [0.14, -H + 0.1, -0.11, 0.2],
    [0.16, -H + 0.1, 0.03, -0.35],
    [0.12, -H + 0.1, 0.15, 0.5],
  ];
  for (const [x, y, z, rot] of sackPositions) {
    const sack = new THREE.Mesh(sackGeo, mats.burlap);
    sack.position.set(x, y, z);
    sack.scale.set(0.95, 0.75, 0.9);
    sack.rotation.set(0.1, rot, 0.12);
    sack.castShadow = true;
    sack.receiveShadow = true;
    g.add(sack);
  }

  // Tie-down straps.
  for (const z of [-0.14, 0.14]) {
    g.add(box(L + 0.02, 0.014, 0.035, mats.rubber, 0, -H + 0.02, z));
  }

  return g;
}

interface CartRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  hanger: THREE.Group;
  cargo: THREE.Group;
  arrow: THREE.Mesh;
  /** Haul-rope grip parts, re-posed every frame to follow the haul plane. */
  gripArm: THREE.Mesh;
  gripClamp: THREE.Mesh;
  gripHandle: THREE.Mesh;
  /** Local y of the trolley frame underside the grip arm hangs from. */
  gripArmTop: number;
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
  update: (state: SimState) => void;
  setTechnical: (on: boolean) => void;
  dispose: () => void;
}

/**
 * Build one cart: illustrative enlarged grooved/flanged trolley wheels,
 * fabricated frame, haul-rope grip, placeholder under-rope retention geometry,
 * gravity hanger, cargo basket and technical-mode direction arrow.
 */
function buildCart(mats: MaterialSet, name: string, arrowMat: THREE.Material): CartRig {
  const g = new THREE.Group();
  g.name = name;

  const t = params.trolley;
  const R = t.wheelRadius;
  const halfW = 0.03;
  const flangeR = R + 0.02;
  const grooveHalf = halfW * 0.3;

  // Lathe profile authored about +Y, then turned onto local +Z so each wheel
  // spins with rotation.z. Groove bottom is at pitch radius R; raised flanges
  // and the placeholder keeper below are illustrative, not final hardware.
  const wheelGeo = (() => {
    const profile: Array<[number, number]> = [
      [R * 0.26, -halfW],
      [flangeR, -halfW],
      [flangeR, -halfW * 0.72],
      [R, -grooveHalf],
      [R, grooveHalf],
      [flangeR, halfW * 0.72],
      [flangeR, halfW],
      [R * 0.26, halfW],
    ];
    const geo = new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r, y)),
      32,
    );
    geo.rotateX(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  })();
  const hubGeo = new THREE.CylinderGeometry(R * 0.26, R * 0.26, halfW * 2.6, 16);
  hubGeo.rotateX(Math.PI / 2);

  const yWheel = params.rope.trackDiameter / 2 + R;
  const frameY = yWheel + R + 0.085;
  const bodyHalfH = 0.0375;
  const wheels: THREE.Object3D[] = [];

  for (const dx of [-t.wheelbase / 2, t.wheelbase / 2]) {
    const wheel = new THREE.Mesh(wheelGeo, mats.galv);
    wheel.name = 'trolley-wheel';
    wheel.position.set(dx, yWheel, 0);
    wheel.castShadow = true;
    wheel.receiveShadow = true;

    const hub = new THREE.Mesh(hubGeo, mats.steelDark);
    hub.name = 'trolley-bearing';
    wheel.add(hub);
    g.add(wheel);
    wheels.push(wheel);

    // Axle bracket from the wheel centre up to the frame.
    const bracketH = frameY - bodyHalfH - yWheel;
    const bracketY = yWheel + bracketH / 2;
    g.add(box(0.055, bracketH, 0.06, mats.steelDark, dx, bracketY, 0, 'trolley-bracket'));

    // ---- Placeholder retention / hold-down geometry ---------------------
    // Under-rope keeper plate with a clear running gap, carried on two
    // vertical straps beside the wheel. Clearly illustrative (ILL) until the
    // final offset retention detail is mechanically confirmed.
    const retY =
      -(params.rope.trackDiameter / 2 + t.retentionGap + t.retentionThickness / 2);
    g.add(
      box(0.14, t.retentionThickness, t.retentionWidth, mats.safety, dx, retY, 0, 'retainer-plate'),
    );
    const strapTop = frameY - bodyHalfH;
    const strapH = strapTop - retY;
    const strapY = (strapTop + retY) / 2;
    for (const sz of [-1, 1]) {
      g.add(
        box(
          0.022,
          strapH,
          0.014,
          mats.steelDark,
          dx,
          strapY,
          sz * (t.retentionWidth / 2 + 0.012),
          'retainer-bolt',
        ),
      );
    }
  }

  // Fabricated trolley frame.
  g.add(box(t.frameLength, 0.075, t.frameWidth, mats.painted, 0, frameY, 0, 'trolley-body'));
  for (const sz of [-1, 1]) {
    g.add(
      box(
        t.frameLength * 0.94,
        0.11,
        0.024,
        mats.steelDark,
        0,
        frameY - 0.015,
        sz * (t.frameWidth / 2 - 0.012),
        'trolley-frame-member',
      ),
    );
  }
  g.add(box(0.12, 0.045, t.frameWidth * 0.8, mats.steel, 0, frameY + 0.058, 0, 'trolley-cap'));
  g.add(box(0.1, 0.04, 0.05, mats.safety, 0, frameY + 0.058, t.frameWidth * 0.32, 'trolley-marker'));

  // Haul-rope grip, between the wheels and directly over the moving rope.
  // The grip is re-posed every frame in poseCart. Its local drop is the
  // track-rope normal offset after sag, so the clamp meets the haul-rope plane
  // (w = 0) over the whole span instead of floating below it mid-span. The arm
  // is a unit-height box scaled to the current frame-to-clamp gap.
  const gripArmTop = frameY - bodyHalfH;
  const gripArm = box(0.045, 1, 0.06, mats.steel, 0, gripArmTop, 0, 'grip-arm');
  const gripClamp = box(
    t.clampLength,
    0.09,
    0.12,
    mats.steelDark,
    0,
    -t.gripDrop,
    0,
    'haul-grip',
  );
  const gripHandle = box(
    0.08,
    0.03,
    0.08,
    mats.safety,
    0,
    -t.gripDrop + 0.075,
    0,
    'grip-handle',
  );
  g.add(gripArm);
  g.add(gripClamp);
  g.add(gripHandle);

  // Rear cantilever and hanger pivot post.
  // Phase 3B: the cantilever, pivot post and the whole gravity-hanger chain
  // are offset laterally by hangerSideOffset (local +z) so the bar, shackle
  // and yoke cross the haul-rope plane beside the rope (>= 44 mm edge
  // clearance) instead of straight through it; the haul-rope grip stays
  // centred on the rope at local z = 0 where it engages it.
  const hangerSideOffset = 0.1;
  const frameHalf = t.frameLength / 2;
  const pivotX = -frameHalf - 0.05;
  g.add(
    box(
      0.22,
      0.06,
      t.frameWidth * 0.8,
      mats.steelDark,
      -frameHalf + 0.03,
      frameY - 0.02,
      hangerSideOffset,
      'cantilever',
    ),
  );
  const pivotTop = frameY;
  const pivotBottom = -params.carrier.pivotDrop;
  const pivotH = pivotTop - pivotBottom;
  g.add(
    box(
      0.05,
      pivotH,
      0.05,
      mats.steelDark,
      pivotX,
      (pivotTop + pivotBottom) / 2,
      hangerSideOffset,
      'hanger-pivot',
    ),
  );

  // Technical-mode travel arrow.
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.15, 12), arrowMat);
  arrow.name = name === 'trolley' ? 'travel-arrow' : 'travel-arrow-b';
  arrow.rotation.z = -Math.PI / 2;
  arrow.position.set(frameHalf + 0.14, frameY, 0);
  arrow.visible = false;
  g.add(arrow);

  // Gravity hanger and cargo.
  const hanger = new THREE.Group();
  hanger.name = 'hanger';
  hanger.position.set(pivotX, -params.carrier.pivotDrop, hangerSideOffset);
  g.add(hanger);
  hanger.add(
    box(
      0.05,
      params.carrier.hangerLength,
      0.05,
      mats.steel,
      0,
      -params.carrier.hangerLength / 2,
      0,
      'hanger-bar',
    ),
  );
  const shackle = cyl(0.03, 0.03, 0.06, 14, mats.galv, 'hanger-shackle');
  shackle.position.y = -params.carrier.hangerLength;
  hanger.add(shackle);
  hanger.add(
    box(0.14, 0.03, 0.1, mats.steel, 0, -params.carrier.hangerLength - 0.02, 0, 'hanger-yoke'),
  );

  const cargo = buildCargo(mats);
  cargo.position.set(0, -params.carrier.hangerLength, 0);
  hanger.add(cargo);

  return {
    group: g,
    wheels,
    hanger,
    cargo,
    arrow,
    gripArm,
    gripClamp,
    gripHandle,
    gripArmTop,
  };
}

export function buildRopeway(mats: MaterialSet): RopewayAssembly {
  const group = new THREE.Group();
  group.name = 'ropeway';

  const wheelQuat = new THREE.Quaternion().setFromUnitVectors(UP, ROPE_W);
  const guideWheelQuat = new THREE.Quaternion().setFromUnitVectors(UP, ROPE_V);

  // ---- Bull wheels and guide wheels ------------------------------------
  const bullBuilt = buildGroovedWheel(bullWheelSpec(), mats);
  const bullWorld = ropeLocalToWorld(0, 0, 0);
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
  const returnWorld = ropeLocalToWorld(planeDistance, 0, 0);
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

  // Eight guide wheels (four downhill over/under routing guides + four uphill
  // zero-wrap support rollers), each carried by its own fixed individual
  // mechanical support assembly ("transformer" in stakeholder terminology).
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
    const p = ropeLocalToWorld(s.u, s.v, 0);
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
  const cartA = buildCart(mats, 'trolley', arrowMat);
  const cartB = buildCart(mats, 'trolley-b', arrowMat);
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

  const poseCart = (
    rig: CartRig,
    lane: Lane,
    s: number,
    wheelAngle: number,
    swingAngle: number,
    uphillSign: 1 | -1,
    direction: SimState['direction'],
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

    // Grip follows the sag: t.p.w is the track-rope normal offset after sag,
    // which is the distance from the cart origin down to the haul-rope plane
    // (w = 0). That keeps the clamp on the rope everywhere; the arm scales to
    // span the remaining gap.
    const clampY = -t.p.w;
    const armBottom = clampY + 0.045;
    const armH = Math.max(0.01, rig.gripArmTop - armBottom);
    rig.gripArm.scale.y = armH;
    rig.gripArm.position.y = (rig.gripArmTop + armBottom) / 2;
    rig.gripClamp.position.y = clampY;
    rig.gripHandle.position.y = clampY + 0.075;

    // Wheel spin: rolling without slip along the cart's own lane.
    for (const w of rig.wheels) w.rotation.z = wheelAngle;

    // Hanger hangs under gravity: undo the local incline, then add swing.
    const tilt = -Math.atan2(UP.dot(xAxis), UP.dot(yAxis));
    rig.hanger.rotation.z = tilt + swingAngle;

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

    poseCart(cartA, 'A', state.s, state.trolleyWheelAngle, state.swingAngle, 1, state.direction);
    poseCart(cartB, 'B', state.sB, state.trolleyWheelAngleB, state.swingAngleB, -1, state.direction);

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
    update,
    setTechnical,
    dispose,
  };
}

export { worldToRopeLocal, haulCarryLocal, haulLoopLength, D2R };
export type { Named };
