import * as THREE from 'three';
import { params } from '../config/parameters';
import {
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
} from '../config/derived';
import { sampleLoop } from '../simulation/loop';
import { mountainHeight } from '../simulation/terrain';
import type { SimState } from '../types';
import { ROPE_W, engToScene } from './frame';
import type { MaterialSet } from './materials';
import { ropeTexture } from './textures';

const D2R = Math.PI / 180;

const UP = new THREE.Vector3(0, 1, 0);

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

/** Grooved sheave with spokes, axis along local +Y before orientation. */
function makeSheave(
  radius: number,
  width: number,
  spokeCount: number,
  mats: MaterialSet,
  name: string,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const halfW = width / 2;
  const rimInset = Math.min(0.05, radius * 0.22);
  const hubR = Math.max(0.045, radius * 0.24);
  const profile: [number, number][] = [
    [hubR * 0.55, -halfW],
    [radius - rimInset, -halfW],
    [radius - rimInset * 0.28, -halfW * 0.62],
    [radius, -halfW * 0.12],
    [radius, halfW * 0.12],
    [radius - rimInset * 0.28, halfW * 0.62],
    [radius - rimInset, halfW],
    [hubR * 0.55, halfW],
  ];
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, Math.max(24, Math.round(radius * 220)));
  geo.computeVertexNormals();
  const rim = new THREE.Mesh(geo, mats.galv);
  rim.castShadow = true;
  rim.receiveShadow = true;
  g.add(rim);

  // Hub barrel.
  const hub = cyl(hubR, hubR, width * 1.5, 20, mats.steelDark);
  g.add(hub);

  // Machined hub cap, retaining bolts and rope seat rings: without these the
  // wheel reads as a plain disc from above.
  const cap = cyl(hubR * 1.06, hubR * 1.06, 0.016, 20, mats.galv);
  cap.position.y = halfW * 0.78;
  g.add(cap);
  const boltGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.014, 6);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bolt = new THREE.Mesh(boltGeo, mats.steelDark);
    bolt.position.set(
      Math.cos(a) * hubR * 1.34,
      halfW * 0.78 + 0.012,
      Math.sin(a) * hubR * 1.34,
    );
    g.add(bolt);
  }
  for (const sy of [-1, 1]) {
    const seat = new THREE.Mesh(
      new THREE.TorusGeometry(radius - rimInset * 0.42, radius * 0.028, 6, 64),
      mats.rubber,
    );
    seat.rotation.x = Math.PI / 2;
    seat.position.y = sy * halfW * 0.35;
    seat.castShadow = false;
    g.add(seat);
  }

  if (spokeCount > 0) {
    const spokeLen = radius - rimInset - hubR * 0.7;
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const spoke = box(
        spokeLen,
        width * 0.5,
        0.018,
        mats.steel,
        0,
        0,
        0,
        'spoke',
      );
      spoke.position.set(
        Math.cos(a) * (hubR * 0.7 + spokeLen / 2),
        0,
        Math.sin(a) * (hubR * 0.7 + spokeLen / 2),
      );
      spoke.rotation.y = -a;
      g.add(spoke);
    }
  }
  return g;
}

const uB2 = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Timber loading deck on a steel frame, with produce staged for loading. */
function buildLowerStation(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'lower-station';
  const deckTop = params.terminal.lower.deckElevation;
  const slab = 0.22;
  const deckY = deckTop - slab / 2;

  const uA = -2.05;
  const uD = 2.55;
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

  // Staged produce: crates and sacks waiting for the carrier.
  const crateGeo = new THREE.BoxGeometry(0.34, 0.22, 0.26);
  const positions: Array<[number, number]> = [
    [toX(1.1), 0.73],
    [toX(1.1), 1.03],
    [toX(0.75), 0.88],
  ];
  for (const [x, y] of positions) {
    const c = new THREE.Mesh(crateGeo, mats.crate);
    c.position.set(x, deckTop + 0.11, y);
    c.rotation.y = (y - 0.88) * 0.6;
    c.castShadow = true;
    c.receiveShadow = true;
    g.add(c);
  }
  const sackGeo = new THREE.SphereGeometry(0.13, 12, 10);
  for (const [x, y, rot] of [
    [toX(0.5), 0.82, 0.4],
    [toX(0.5), 1.06, -0.5],
  ] as const) {
    const s = new THREE.Mesh(sackGeo, mats.burlap);
    s.position.set(x, deckTop + 0.11, y);
    s.scale.set(1, 0.8, 0.85);
    s.rotation.set(0.1, rot, 0.1);
    s.castShadow = true;
    g.add(s);
  }

  // Electrical cabinet feeding the drive.
  const cabX = toX(-1.55);
  g.add(box(0.34, 0.62, 0.24, mats.painted, cabX, deckTop + 0.31, 1.0, 'power-cabinet'));
  g.add(box(0.3, 0.02, 0.02, mats.steelDark, cabX, deckTop + 0.44, 1.13));
  g.add(box(0.06, 0.08, 0.01, mats.safety, cabX + 0.08, deckTop + 0.22, 1.13, 'cabinet-label'));
  const cabinetCable = cyl(0.016, 0.016, 0.55, 8, mats.steelDark);
  cabinetCable.rotation.x = Math.PI / 2;
  cabinetCable.position.set(cabX, deckTop + 0.12, 0.72);
  g.add(cabinetCable);

  // Stand-alone VFD enclosure on a post beside the control cabinet: the
  // schematic drive electronics that would sit between the panel and motor.
  const vfdX = toX(-1.05);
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
  const earthX = toX(-1.86);
  const earthStrip = cyl(0.011, 0.011, deckTop + 0.45, 8, mats.safety, 'earth-strip');
  earthStrip.position.set(earthX, (deckTop + 0.45) / 2, 1.16);
  g.add(earthStrip);
  g.add(box(0.18, 0.05, 0.18, mats.steelDark, earthX + 0.02, 0.025, 1.46, 'earth-pit'));
  g.add(box(0.14, 0.014, 0.14, mats.concrete, earthX + 0.02, 0.056, 1.46, 'earth-pit-cover'));

  return g;
}


/** Lower drive machinery: motor, brake, coupling, gearbox and vertical output shaft. */
function buildDrive(mats: MaterialSet): {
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

  // Vertical output shaft, flange and rotating marker.
  const outputGroup = new THREE.Group();
  outputGroup.name = 'output-shaft';
  outputGroup.position.set(0, 0.4, 0);
  const outShaft = cyl(0.042, 0.042, 0.3, 18, mats.galv, 'drive-shaft');
  outShaft.position.y = 0.15;
  outputGroup.add(outShaft);
  const flange = cyl(0.1, 0.1, 0.03, 22, mats.steelDark, 'shaft-flange');
  flange.position.y = 0.3;
  outputGroup.add(flange);
  outputGroup.add(box(0.012, 0.09, 0.012, mats.safety, 0.0, 0.2, 0.048, 'shaft-marker'));
  g.add(outputGroup);

  // Bearing pedestal around the shaft with housing, cap and plummer block.
  const bearing = cyl(0.085, 0.085, 0.1, 20, mats.steelDark, 'shaft-bearing');
  bearing.position.set(0, 0.52, 0);
  g.add(bearing);
  g.add(box(0.26, 0.08, 0.2, mats.steelDark, 0, 0.47, 0, 'bearing-housing'));
  const bearingCap = cyl(0.07, 0.07, 0.035, 18, mats.galv, 'bearing-cap');
  bearingCap.position.set(0, 0.6, 0);
  g.add(bearingCap);
  g.add(box(0.3, 0.07, 0.24, mats.steel, 0, 0.42, 0, 'plummer-block'));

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
        mountainHeight(centreX + ix * 1.35, iy * 1.15),
      );
    }
  }
  const plinthBottom = Math.max(0.2, Math.min(minGround, deckTop - 0.65) - 0.12);
  const plinthH = deckTop - 0.16 - plinthBottom;
  const plinth = batteredBox(
    3.15,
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
  g.add(box(3.0, 0.1, 2.6, mats.concrete, centreX, deckTop - 0.11, 0, 'upper-plinth-cap'));
  for (const dz of [-0.58, 0, 0.58]) {
    g.add(box(0.02, plinthH * 0.82, 0.04, mats.steelDark, centreX - 1.36, plinthBottom + plinthH * 0.45, dz));
  }
  // Downhill buttresses keyed into the fill.
  for (const dz of [-0.78, 0.78]) {
    const rib = box(0.5, plinthH * 0.9, 0.3, mats.concrete, centreX - 1.42, plinthBottom + plinthH * 0.45, dz);
    rib.rotation.z = -0.08;
    g.add(rib);
  }

  const deck = box(2.8, slab, 2.4, mats.concrete, centreX, deckTop - slab / 2, 0, 'upper-deck');
  deck.receiveShadow = true;
  g.add(deck);

  // Perimeter kerb.
  for (const y of [-1.22, 1.22]) {
    g.add(box(2.8, 0.12, 0.1, mats.concrete, centreX, deckTop + 0.06, y));
  }
  for (const x of [centreX - 1.42, centreX + 1.42]) {
    g.add(box(0.1, 0.12, 2.44, mats.concrete, x, deckTop + 0.06, 0));
  }

  // Railings on the two lateral sides only, so the ropeway stays clear.
  for (const y of [-1.18, 1.18]) {
    g.add(box(2.75, 0.05, 0.05, mats.safety, centreX, deckTop + 1.0, y));
    g.add(box(2.75, 0.04, 0.04, mats.safety, centreX, deckTop + 0.55, y));
    for (let i = 0; i <= 5; i++) {
      g.add(
        box(0.05, 1.0, 0.05, mats.safety, centreX - 1.35 + (2.7 * i) / 5, deckTop + 0.5, y),
      );
    }
  }

  // Return sheave pedestal column.
  const wheelZ = params.terminal.lower.bullCentreZ + params.ropeway.haulPlaneRise;
  const colH = wheelZ - 0.16 - deckTop;
  g.add(box(0.62, 0.14, 0.62, mats.concrete, centreX, deckTop + 0.07, 0, 'pedestal-plinth'));
  const col = cyl(0.14, 0.19, colH, 16, mats.steelDark, 'return-pedestal');
  col.position.set(centreX, deckTop + 0.14 + colH / 2, 0);
  g.add(col);

  // Tapered bearing housing.
  const bearing = cyl(0.11, 0.15, 0.2, 18, mats.painted, 'return-bearing');
  bearing.position.set(centreX, wheelZ - 0.2, 0);
  g.add(bearing);

  // Gusset plates.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const plate = box(0.05, colH * 0.75, 0.3, mats.steel, 0, 0, 0);
    plate.position.set(
      centreX + Math.cos(a) * 0.13,
      deckTop + 0.16 + colH * 0.4,
      Math.sin(a) * 0.13,
    );
    plate.rotation.y = -a;
    g.add(plate);
  }

  // Light shelter frame over the arrival bay.
  const roofY = deckTop + 1.85;
  for (const x of [centreX - 1.0, centreX + 1.0]) {
    for (const y of [-1.02, 1.02]) {
      g.add(box(0.08, 1.85, 0.08, mats.steel, x, deckTop + 0.92, y));
    }
  }
  for (const y of [-1.02, 1.02]) {
    g.add(box(2.12, 0.1, 0.1, mats.steel, centreX, roofY, y));
  }
  for (const x of [centreX - 1.0, centreX + 1.0]) {
    g.add(box(0.1, 0.1, 2.1, mats.steel, x, roofY, 0));
  }
  for (const y of [-1.16, -0.58, 0, 0.58, 1.16]) {
    g.add(box(2.26, 0.03, 0.58, mats.galv, centreX, roofY + 0.09, y));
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

  // Upper-station local control box, E-stop column and pedestal skirt.
  g.add(box(0.42, 0.32, 0.42, mats.steelDark, centreX, deckTop + 0.3, 0, 'wheel-pedestal'));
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

/** Track-rope anchor saddle with a tie-down post. */
function buildAnchor(mats: MaterialSet, u: number, deckTop: number, label: string): THREE.Group {
  const g = new THREE.Group();
  g.name = label;
  const p = ropeLocalToWorld(u, -params.ropeway.laneOffset, params.ropeway.trackRopeOffsetNormal);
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

export interface RopewayAssembly {
  group: THREE.Group;
  bull: THREE.Object3D;
  returnWheel: THREE.Object3D;
  guideA: THREE.Object3D;
  guideB: THREE.Object3D;
  motorGroup: THREE.Object3D;
  outputGroup: THREE.Object3D;
  haulRope: THREE.Mesh;
  trackRope: THREE.Mesh;
  trolley: THREE.Group;
  trolleyWheels: THREE.Object3D[];
  hanger: THREE.Group;
  cargo: THREE.Group;
  directionArrow: THREE.Object3D;
  update: (state: SimState) => void;
  setTechnical: (on: boolean) => void;
  dispose: () => void;
}

export function buildRopeway(mats: MaterialSet): RopewayAssembly {
  const group = new THREE.Group();
  group.name = 'ropeway';

  const wheelQuat = new THREE.Quaternion().setFromUnitVectors(UP, ROPE_W);

  const place = (obj: THREE.Object3D, u: number, v: number, w: number): void => {
    const p = ropeLocalToWorld(u, v, w);
    obj.position.copy(engToScene(p.x, p.y, p.z));
  };

  // ---- Wheels -----------------------------------------------------------
  const bull = makeSheave(
    params.drive.bullPitchRadius,
    params.drive.bullWidth,
    8,
    mats,
    'bull-wheel',
  );
  place(bull, 0, 0, 0);
  bull.quaternion.copy(wheelQuat);
  group.add(bull);

  const returnWheel = makeSheave(
    params.returnWheel.pitchRadius,
    params.returnWheel.width,
    8,
    mats,
    'return-wheel',
  );
  place(returnWheel, planeDistance, 0, 0);
  returnWheel.quaternion.copy(wheelQuat);
  group.add(returnWheel);

  const guideA = makeSheave(
    params.drive.guidePitchRadius,
    params.drive.guideWidth,
    0,
    mats,
    'guide-sheave-a',
  );
  place(guideA, params.drive.guideA.u, params.drive.guideA.v, 0);
  guideA.quaternion.copy(wheelQuat);
  group.add(guideA);

  const guideB = makeSheave(
    params.drive.guidePitchRadius,
    params.drive.guideWidth,
    0,
    mats,
    'guide-sheave-b',
  );
  place(guideB, params.drive.guideB.u, params.drive.guideB.v, 0);
  guideB.quaternion.copy(wheelQuat);
  group.add(guideB);

  // Guide sheave support posts from the deck up to the bearing hubs.
  for (const [sheave, u, v] of [
    [guideA, params.drive.guideA.u, params.drive.guideA.v],
    [guideB, params.drive.guideB.u, params.drive.guideB.v],
  ] as const) {
    const p = ropeLocalToWorld(u, v, 0);
    const deckTop = params.terminal.lower.deckElevation;
    const h = Math.max(0.1, p.z - 0.055 - deckTop);
    const post = box(0.11, h, 0.11, mats.steelDark, 0, 0, 0, 'guide-post');
    post.position.set(p.x, deckTop + h / 2, -p.y);
    group.add(post);
    const bearing = cyl(0.06, 0.075, 0.08, 14, mats.painted, 'sheave-bearing');
    place(bearing, u, v, 0);
    bearing.quaternion.copy(wheelQuat);
    group.add(bearing);
    // Base plate on the deck.
    group.add(box(0.3, 0.05, 0.3, mats.steelDark, p.x, deckTop + 0.025, -p.y, 'guide-base'));
    void sheave;
  }

  // ---- Ropes ------------------------------------------------------------
  const loopPts = sampleLoop(loop.pieces, 0.025).map((s) => {
    const p = ropeLocalToWorld(s.u, s.v, -0);
    return engToScene(p.x, p.y, p.z);
  });
  const haulCurve = new THREE.CatmullRomCurve3(loopPts, true, 'catmullrom', 0.2);
  const haulGeo = new THREE.TubeGeometry(
    haulCurve,
    Math.min(1400, loopPts.length),
    params.rope.haulDiameter / 2,
    7,
    true,
  );
  const haulMat = mats.ropeHaul.clone();
  const haulTex = ropeTexture('haul-flow', '#5a6066');
  haulTex.repeat.set(Math.max(2, Math.round(loop.length / 2.0)), 1);
  haulMat.map = haulTex;
  haulMat.color.setHex(0xffffff);
  haulMat.needsUpdate = true;
  const haulRope = new THREE.Mesh(haulGeo, haulMat);
  haulRope.name = 'haul-rope';
  haulRope.castShadow = true;
  group.add(haulRope);

  const trackPts: THREE.Vector3[] = [];
  const N = 220;
  for (let i = 0; i <= N; i++) {
    const u = lowerSaddleU + ((upperSaddleU - lowerSaddleU) * i) / N;
    const t = trackLocal(u);
    const p = ropeLocalToWorld(t.u, t.v, t.w);
    trackPts.push(engToScene(p.x, p.y, p.z));
  }
  const trackCurve = new THREE.CatmullRomCurve3(trackPts, false, 'catmullrom', 0.0);
  const trackGeo = new THREE.TubeGeometry(trackCurve, N, params.rope.trackDiameter / 2, 8, false);
  const trackMat = mats.ropeTrack.clone();
  const trackTex = ropeTexture('track-strand', '#4b5055');
  trackTex.repeat.set(Math.max(2, Math.round((upperSaddleU - lowerSaddleU) / 0.4)), 1);
  trackMat.map = trackTex;
  trackMat.color.setHex(0xffffff);
  trackMat.needsUpdate = true;
  const trackRope = new THREE.Mesh(trackGeo, trackMat);
  trackRope.name = 'track-rope';
  trackRope.castShadow = true;
  group.add(trackRope);

  // ---- Stations ---------------------------------------------------------
  group.add(buildLowerStation(mats));
  group.add(buildUpperStation(mats));
  const drive = buildDrive(mats);
  group.add(drive.group);
  group.add(buildAnchor(mats, lowerSaddleU, params.terminal.lower.deckElevation, 'lower-anchor'));
  group.add(buildAnchor(mats, upperSaddleU, params.terminal.upper.deckElevation, 'upper-anchor'));

  // ---- Travel limit switches --------------------------------------------
  // Striker targets sit beside the track-rope lane at each carrier stop.
  const deckL = params.terminal.lower.deckElevation;
  const addLimitSwitch = (
    u: number,
    deck: number,
    name: string,
    strikerName: string,
  ): void => {
    const t = trackLocal(u);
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
  addLimitSwitch(lowerStopU, deckL, 'limit-switch-lower', 'over-travel-stop-lower');
  addLimitSwitch(
    upperStopU,
    params.terminal.upper.deckElevation,
    'limit-switch-upper',
    'over-travel-stop-upper',
  );

  // ---- Machine guards ----------------------------------------------------
  const guardMat = mats.safety;
  const wireGuard = (name: string): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    const panel = box(0.5, 0.34, 0.02, guardMat, 0, 0, 0, `${name}-panel`);
    panel.material = guardMat;
    g.add(panel);
    g.add(box(0.5, 0.03, 0.03, mats.steelDark, 0, 0.17, 0, `${name}-frame`));
    g.add(box(0.5, 0.03, 0.03, mats.steelDark, 0, -0.17, 0, `${name}-frame`));
    for (const x of [-0.235, 0.235]) {
      g.add(box(0.03, 0.37, 0.03, mats.steelDark, x, 0, 0, `${name}-frame`));
    }
    return g;
  };
  // Coupling / brake guard above the motor–gearbox link.
  const guardDrive = wireGuard('guard-drive');
  guardDrive.position.set(-0.35, deckL + 0.62, 0);
  group.add(guardDrive);
  // Bull-wheel arc guard (outboard side of the wheel).
  const guardBull = wireGuard('guard-bull');
  const bullPos = engToScene(
    ropeLocalToWorld(0, 0, 0).x,
    ropeLocalToWorld(0, 0, 0).y,
    ropeLocalToWorld(0, 0, 0).z,
  );
  guardBull.position.set(bullPos.x - 0.16, bullPos.y, bullPos.z + 0.62);
  guardBull.rotation.y = Math.PI / 2;
  guardBull.scale.set(1.15, 1.25, 1);
  group.add(guardBull);
  // Guide-sheave nip guard.
  const guardGuides = wireGuard('guard-guides');
  const gp = ropeLocalToWorld(params.drive.guideB.u, params.drive.guideB.v, 0);
  guardGuides.position.set(gp.x, deckL + 0.42, -gp.y + 0.34);
  guardGuides.rotation.x = -0.35;
  guardGuides.scale.set(1.3, 0.85, 1);
  group.add(guardGuides);
  // Upper return-wheel guard.
  const guardReturn = wireGuard('guard-return');
  const rp = ropeLocalToWorld(planeDistance, 0, 0);
  guardReturn.position.set(rp.x - 0.2, rp.y, rp.z + 0.55);
  guardReturn.rotation.y = Math.PI / 2;
  guardReturn.scale.set(1.15, 1.25, 1);
  group.add(guardReturn);

  // ---- Apron drainage channel and grate ----------------------------------
  const drain = new THREE.Group();
  drain.name = 'drainage';
  drain.position.set(-8.4, 0.03, 1.72);
  drain.add(box(6.0, 0.12, 0.3, mats.concrete, 0, -0.06, 0, 'drainage-channel'));
  drain.add(box(5.9, 0.03, 0.24, mats.galv, 0, 0.01, 0, 'drainage-grate'));
  group.add(drain);

  // ---- Trolley and cargo ------------------------------------------------
  const trolley = new THREE.Group();
  trolley.name = 'trolley';

  // Grooved trolley roller: the groove bottom sits at the pitch radius so the
  // fixed track rope rides in it, while raised flanges keep the rope centred.
  // Profile is authored about +Y by LatheGeometry, then turned onto local +Z
  // so the roller spins with rotation.z.
  const rollerGeo = (() => {
    const R = params.trolley.wheelRadius;
    const halfW = 0.025;
    const flangeR = R + 0.009;
    const grooveHalf = halfW * 0.3;
    const profile: Array<[number, number]> = [
      [R * 0.28, -halfW],
      [flangeR, -halfW],
      [flangeR, -halfW * 0.72],
      [R, -grooveHalf],
      [R, grooveHalf],
      [flangeR, halfW * 0.72],
      [flangeR, halfW],
      [R * 0.28, halfW],
    ];
    const g = new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r, y)),
      28,
    );
    g.rotateX(Math.PI / 2);
    return g;
  })();
  const rollerHubGeo = new THREE.CylinderGeometry(
    params.trolley.wheelRadius * 0.3,
    params.trolley.wheelRadius * 0.3,
    0.064,
    14,
  );
  rollerHubGeo.rotateX(Math.PI / 2);
  const trolleyWheels: THREE.Object3D[] = [];
  for (const dx of [-params.trolley.wheelbase / 2, params.trolley.wheelbase / 2]) {
    const w = new THREE.Mesh(rollerGeo, mats.galv);
    w.add(new THREE.Mesh(rollerHubGeo, mats.steelDark));
    const y = params.rope.trackDiameter / 2 + params.trolley.wheelRadius;
    w.position.set(dx, y, 0);
    w.castShadow = true;
    trolley.add(w);
    trolleyWheels.push(w);
    // Axle bracket from the frame down to the roller.
    trolley.add(box(0.05, 0.1, 0.06, mats.steelDark, dx, y + 0.075, 0));
  }

  // Trolley frame.
  const body = box(0.46, 0.09, 0.18, mats.painted, 0, 0.235, 0, 'trolley-body');
  trolley.add(body);
  for (const dx of [-0.14, 0.14]) {
    trolley.add(box(0.06, 0.1, 0.2, mats.steelDark, dx, 0.185, 0));
  }
  trolley.add(box(0.06, 0.06, 0.24, mats.steel, 0, 0.3, 0, 'trolley-cap'));
  trolley.add(box(0.1, 0.04, 0.05, mats.safety, 0, 0.3, 0.1, 'trolley-marker'));

  // Haul-rope grip, directly over the moving rope.
  const gripX = 0.12;
  trolley.add(box(0.05, 0.3, 0.06, mats.steel, gripX, 0.02, 0, 'grip-arm'));
  const clamp = box(0.1, 0.1, 0.12, mats.steelDark, gripX, -params.trolley.gripDrop, 0, 'haul-grip');
  trolley.add(clamp);
  trolley.add(box(0.12, 0.03, 0.05, mats.safety, gripX, -params.trolley.gripDrop + 0.06, 0));

  // Rear cantilever carrying the hanger pivot.
  const pivotX = -0.3;
  trolley.add(box(0.22, 0.06, 0.14, mats.steelDark, -0.24, 0.16, 0, 'cantilever'));
  trolley.add(box(0.05, 0.26, 0.05, mats.steelDark, pivotX, 0.02, 0, 'pivot-post'));

  // Technical-mode travel arrow.
  const directionArrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.045, 0.15, 12),
    new THREE.MeshStandardMaterial({
      color: 0xf0a63a,
      emissive: 0x6b3c05,
      roughness: 0.5,
      metalness: 0.2,
    }),
  );
  directionArrow.name = 'travel-arrow';
  directionArrow.rotation.z = -Math.PI / 2;
  directionArrow.position.set(0.42, 0.3, 0);
  directionArrow.visible = false;
  trolley.add(directionArrow);

  // Hanger.
  const hanger = new THREE.Group();
  hanger.name = 'hanger';
  hanger.position.set(pivotX, -params.carrier.pivotDrop, 0);
  trolley.add(hanger);
  const pivotPost = trolley.getObjectByName('pivot-post');
  if (pivotPost) pivotPost.name = 'hanger-pivot';
  hanger.add(box(0.05, params.carrier.hangerLength, 0.05, mats.steel, 0, -params.carrier.hangerLength / 2, 0, 'hanger-bar'));
  const shackle = cyl(0.03, 0.03, 0.06, 14, mats.galv, 'hanger-shackle');
  shackle.position.y = -params.carrier.hangerLength;
  hanger.add(shackle);
  const hangerYoke = box(0.14, 0.03, 0.1, mats.steel, 0, -params.carrier.hangerLength - 0.02, 0, 'hanger-yoke');
  hanger.add(hangerYoke);

  const cargo = buildCargo(mats);
  cargo.position.set(0, -params.carrier.hangerLength, 0);
  hanger.add(cargo);

  group.add(trolley);

  // ---- Per-frame update -------------------------------------------------
  const tangent = new THREE.Vector3();
  const xAxis = new THREE.Vector3();
  const yAxis = new THREE.Vector3();
  const zAxis = new THREE.Vector3();
  const basis = new THREE.Matrix4();

  const update = (state: SimState): void => {
    // Wheels spin about the haul-plane normal (tilted 9.5 deg from vertical):
    // tilt first, then apply the rotation about the wheel's own axle. Setting
    // `rotation.y` directly would drop the tilt and lay the wheel flat.
    const spinQ = new THREE.Quaternion();
    const spinWheel = (obj: THREE.Object3D, angle: number): void => {
      spinQ.setFromAxisAngle(UP, angle);
      obj.quaternion.copy(wheelQuat).multiply(spinQ);
    };
    spinWheel(bull, state.bullAngle);
    spinWheel(returnWheel, state.returnAngle);
    spinWheel(guideA, state.guideAngle);
    spinWheel(guideB, state.guideAngle);
    drive.motorGroup.rotation.x = state.motorAngle;
    spinWheel(drive.outputGroup, state.bullAngle);

    // Trolley pose from the fixed track rope, including its sag.
    const t = trackAtS(state.s);
    const p = ropeLocalToWorld(t.p.u, t.p.v, t.p.w);
    trolley.position.copy(engToScene(p.x, p.y, p.z));

    const uAhead = Math.min(t.p.u + 0.12, upperSaddleU - 0.02);
    const uBehind = Math.max(t.p.u - 0.12, lowerSaddleU + 0.02);
    const tAhead = trackLocal(uAhead);
    const tBehind = trackLocal(uBehind);
    const pa = ropeLocalToWorld(tAhead.u, tAhead.v, tAhead.w);
    const pb = ropeLocalToWorld(tBehind.u, tBehind.v, tBehind.w);
    tangent.set(pa.x - pb.x, pa.z - pb.z, -(pa.y - pb.y)).normalize();
    if (tangent.lengthSq() < 1e-6) tangent.set(1, 0, 0);

    xAxis.copy(tangent);
    // Local "up" is the working-plane normal through the track rope.
    yAxis.copy(UP).addScaledVector(xAxis, -UP.dot(xAxis)).normalize();
    zAxis.crossVectors(xAxis, yAxis).normalize();
    basis.makeBasis(xAxis, yAxis, zAxis);
    trolley.quaternion.setFromRotationMatrix(basis);

    // Roller spin: rolling forward on the fixed track rope.
    const rollAngle = state.s / params.trolley.wheelRadius;
    for (const w of trolleyWheels) w.rotation.z = rollAngle;

    // Hanger hangs under gravity: undo the local incline, then add swing.
    const tilt = -Math.atan2(UP.dot(xAxis), UP.dot(yAxis));
    hanger.rotation.z = tilt + state.swingAngle;

    // Direction chevron for technical mode.
    if (state.direction !== 'none') {
      directionArrow.rotation.z = state.direction === 'up' ? -Math.PI / 2 : Math.PI / 2;
    }

    // Haul rope texture flow proves the rope is moving.
    if (haulMat.map) {
      haulMat.map.offset.x = (state.ropeTravel / haulLoopLength) % 1;
    }
  };

  const setTechnical = (on: boolean): void => {
    if (on) {
      haulMat.color.setHex(0xffa349);
      haulMat.emissive.setHex(0x4a2405);
      trackMat.color.setHex(0x7fe4ef);
      trackMat.emissive.setHex(0x0a3f47);
    } else {
      haulMat.color.setHex(0xffffff);
      haulMat.emissive.setHex(0x000000);
      trackMat.color.setHex(0xffffff);
      trackMat.emissive.setHex(0x000000);
    }
  };

  const dispose = (): void => {
    group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
      }
    });
    haulGeo.dispose();
    trackGeo.dispose();
  };

  return {
    group,
    bull,
    returnWheel,
    guideA,
    guideB,
    motorGroup: drive.motorGroup,
    outputGroup: drive.outputGroup,
    haulRope,
    trackRope,
    trolley,
    trolleyWheels,
    hanger,
    cargo,
    directionArrow,
    update,
    setTechnical,
    dispose,
  };
}

export { worldToRopeLocal, haulCarryLocal, haulLoopLength, D2R };
export type { Named };
