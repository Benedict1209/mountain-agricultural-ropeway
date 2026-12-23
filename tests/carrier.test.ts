import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import indexHtml from '../index.html?raw';
import { params } from '../src/config/parameters';
import {
  guideWheels,
  haulTravelLocal,
  laneOffset,
  ropeLocalToWorld,
  trackAtS,
  trackLocal,
  travelLength,
  trolleyWheelOffsets,
} from '../src/config/derived';
import { SimulationController } from '../src/simulation/SimulationController';
import {
  CARRIER_ARM_HALF_X,
  CARRIER_ARM_HALF_Z,
  CARRIER_ARM_TOP_Y,
  CARRIER_BOGIE_COUNT,
  CARRIER_CLAMP_COUNT,
  CARRIER_CLAMP_TOP_OFFSET,
  CARRIER_WHEEL_COUNT,
  MAIN_APEX_Y,
  buildCarrier,
} from '../src/scene/carrier';
import { disposeTree } from '../src/scene/dispose';
import { engToScene } from '../src/scene/frame';
import type { MaterialSet } from '../src/scene/materials';
import { buildRopeway } from '../src/scene/ropeway';
import {
  BOM_BY_ID,
  PHASE_3B_DELTA,
  PHASE_3B_UNPRICED,
  bomTotals,
} from '../src/engineering/bom';
import { ENGINEERING_BY_ID } from '../src/engineering/registry';
import { PANEL_PRESET_ORDER } from '../src/ui/components';

// ---------------------------------------------------------------------------
// Minimal DOM canvas stub so procedural textures build in Node.
// ---------------------------------------------------------------------------
const originalDocument = (globalThis as { document?: unknown }).document;

beforeAll(() => {
  if (originalDocument) return;
  const ctx = () => ({
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    createImageData: (w: number, h: number) => ({
      data: new Uint8ClampedArray(w * h * 4),
      width: w,
      height: h,
    }),
    putImageData: () => undefined,
    fillRect: () => undefined,
    strokeRect: () => undefined,
    fillText: () => undefined,
    beginPath: () => undefined,
    moveTo: () => undefined,
    lineTo: () => undefined,
    stroke: () => undefined,
    createLinearGradient: () => ({ addColorStop: () => undefined }),
  });
  (globalThis as { document?: unknown }).document = {
    createElement: (tag: string) => {
      if (tag !== 'canvas') throw new Error(`unexpected element ${tag}`);
      return { width: 0, height: 0, getContext: () => ctx() };
    },
  };
});

afterAll(() => {
  if (!originalDocument) delete (globalThis as { document?: unknown }).document;
});

const stubMats = (): MaterialSet => {
  const keys = [
    'terrain',
    'cropBed',
    'ground',
    'soil',
    'rock',
    'gravel',
    'concrete',
    'steel',
    'steelDark',
    'galv',
    'timber',
    'basket',
    'crate',
    'burlap',
    'crop',
    'cropAlt',
    'safety',
    'ropeHaul',
    'ropeTrack',
    'rubber',
    'glass',
    'painted',
    'red',
    'green',
  ] as const;
  const out: Record<string, unknown> = {};
  for (const k of keys) out[k] = new THREE.MeshStandardMaterial();
  out.all = Object.values(out);
  return out as unknown as MaterialSet;
};

const DT = 1 / 60;
const runFor = (sim: SimulationController, seconds: number): void => {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) sim.update(DT);
};
const local = (v: { x: number; y: number; z: number }): THREE.Vector3 =>
  engToScene(v.x, v.y, v.z);
const UP = new THREE.Vector3(0, 1, 0);

const mats = stubMats();
let assembly: ReturnType<typeof buildRopeway>;

beforeAll(() => {
  assembly = buildRopeway(mats);
});

afterAll(() => {
  disposeTree(assembly.group);
});

const at = (sim: SimulationController, s: number, sB = travelLength - s): void => {
  sim.state.s = s;
  sim.state.sB = sB;
  assembly.update(sim.state);
  assembly.group.updateMatrixWorld(true);
};

const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh);
  });
  return out;
};

const signature = (root: THREE.Object3D): string[] => {
  const out: string[] = [];
  root.traverse((o) => {
    if (o.name) out.push(`${o.name}:${o.type}`);
  });
  return out;
};

/** Carrier-local AABB of a mesh (corners of its geometry box through world). */
const meshBoxIn = (m: THREE.Mesh, carrier: THREE.Object3D, target = new THREE.Box3()): THREE.Box3 => {
  const g = m.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const gb = g.boundingBox!;
  const p = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    p.set(i & 1 ? gb.max.x : gb.min.x, i & 2 ? gb.max.y : gb.min.y, i & 4 ? gb.max.z : gb.min.z);
    p.applyMatrix4(m.matrixWorld);
    carrier.worldToLocal(p);
    target.expandByPoint(p);
  }
  return target;
};

const pointBoxGap = (p: THREE.Vector3, b: THREE.Box3): number => {
  const dx = Math.max(b.min.x - p.x, 0, p.x - b.max.x);
  const dy = Math.max(b.min.y - p.y, 0, p.y - b.max.y);
  const dz = Math.max(b.min.z - p.z, 0, p.z - b.max.z);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
};

const HANGING = /^(cargo|basket|hanger|produce)/;
const GRIP = /^(grip|haul-grip|haul-clamp|haul-rope-attachment)/;
const WHEEL = /^trolley-wheel$/;

// ---------------------------------------------------------------------------
// Architecture
// ---------------------------------------------------------------------------
describe('carrier four-wheel tandem architecture', () => {
  it('uses one shared builder and gives both carriers exactly four trolley wheels in two tandem bogies', () => {
    expect(typeof buildCarrier).toBe('function');
    expect(assembly.carriers).toHaveLength(2);
    expect(CARRIER_WHEEL_COUNT).toBe(4);
    expect(CARRIER_BOGIE_COUNT).toBe(2);

    for (const [i, rig] of assembly.carriers.entries()) {
      expect(rig.wheels).toHaveLength(4);
      expect(rig.axles).toHaveLength(4);
      expect(rig.bogies).toHaveLength(2);
      expect(rig.bogies[0].wheels).toHaveLength(2);
      expect(rig.bogies[1].wheels).toHaveLength(2);
      // Bogie wheel ordering: two wheels per bogie, tandem pairs at +/-.
      for (const b of rig.bogies) {
        expect(b.group.name).toBe('tandem-bogie-frame');
        expect(b.group.parent).toBe(rig.group);
      }
      expect(rig.clamps).toHaveLength(2);
      expect(rig.group.name).toBe(i === 0 ? 'trolley' : 'trolley-b');
    }
    expect(assembly.trolleyWheels).toHaveLength(4);
    expect(assembly.trolleyWheelsB).toHaveLength(4);

    const wheelMeshes = meshesOf(assembly.trolley).filter((m) => m.name === 'trolley-wheel');
    const wheelMeshesB = meshesOf(assembly.trolleyB).filter((m) => m.name === 'trolley-wheel');
    // Each wheel group contains one rim; groups themselves are named trolley-wheel.
    const wheelsA: THREE.Object3D[] = [];
    const wheelsB: THREE.Object3D[] = [];
    assembly.trolley.traverse((o) => o.name === 'trolley-wheel' && wheelsA.push(o));
    assembly.trolleyB.traverse((o) => o.name === 'trolley-wheel' && wheelsB.push(o));
    expect(wheelsA).toHaveLength(4);
    expect(wheelsB).toHaveLength(4);
    expect(wheelMeshes.length).toBe(0);
    expect(wheelMeshesB.length).toBe(0);
    const rims = meshesOf(assembly.trolley).filter((m) => m.name === 'trolley-wheel-rim');
    expect(rims).toHaveLength(4);
    // Eight travelling wheels across both carriers, distinct from the ten
    // stationary guide wheels.
    expect(wheelsA.length + wheelsB.length).toBe(8);
    expect(guideWheels).toHaveLength(8);

    // Required carrier hardware is present on both carriers.
    for (const root of [assembly.trolley, assembly.trolleyB]) {
      const names = new Set<string>();
      root.traverse((o) => o.name && names.add(o.name));
      for (const n of [
        'trolley-wheel',
        'trolley-wheel-rim',
        'trolley-wheel-hub',
        'trolley-axle-assembly',
        'trolley-axle',
        'trolley-bearing',
        'axle-retainer',
        'axle-retainer-nut',
        'bogie-pivot',
        'bogie-pivot-pin',
        'bogie-pivot-nut',
        'tandem-bogie-frame',
        'bogie-side-plate',
        'main-frame',
        'main-frame-side-beam',
        'main-frame-cross-member',
        'suspension-linkage',
        'suspension-arm',
        'suspension-bracket',
        'suspension-equalizer-disc',
        'suspension-quadrant',
        'suspension-pivot-pin',
        'haul-rope-attachment',
        'haul-grip-upper',
        'haul-grip-lower',
        'grip-arm',
        'hanger',
        'hanger-bracket',
        'hanger-pin',
        'cargo',
        'basket-post',
        'basket-rim',
        'basket-panel',
        'basket-floor',
        'basket-skid',
        'basket-cross-beam',
        'produce',
      ]) {
        expect(names.has(n), n).toBe(true);
      }
    }
  });

  it('builds Carrier A and Carrier B from the same mechanical architecture', () => {
    const sigA = signature(assembly.carriers[0].group);
    const sigB = signature(assembly.carriers[1].group).map((s) =>
      s
        .replace(/^trolley-b:Group/, 'trolley:Group')
        .replace(/^travel-arrow-b:Mesh/, 'travel-arrow:Mesh'),
    );
    // Identical named hierarchy (the only intended differences are the root
    // and travel-arrow names).
    expect(sigA[0]).toBe('trolley:Group');
    expect(sigB[0]).toBe('trolley:Group');
    expect(sigB).toEqual(sigA);
    for (const rig of assembly.carriers) {
      // Same dimensions for every bogie and clamp station.
      expect(rig.bogies[0].wheels.map((w) => w.position.x)).toEqual([
        -params.trolley.wheelbase / 2,
        params.trolley.wheelbase / 2,
      ]);
      expect(rig.bogies[1].wheels.map((w) => w.position.x)).toEqual([
        -params.trolley.wheelbase / 2,
        params.trolley.wheelbase / 2,
      ]);
      expect(rig.hanger.position.y).toBeCloseTo(-params.carrier.pivotDrop, 9);
      expect(rig.cargo.position.y).toBeCloseTo(-params.carrier.hangerLength, 9);
    }
    // Same number of meshes (identical geometry set) per carrier.
    expect(meshesOf(assembly.trolley).length).toBe(meshesOf(assembly.trolleyB).length);
  });

  it('orients all wheels vertically on horizontal lateral axles', () => {
    const sim = new SimulationController();
    for (const s of [0, travelLength * 0.3, travelLength * 0.65, travelLength]) {
      at(sim, s);
      for (const rig of assembly.carriers) {
        const carrierQ = rig.group.quaternion;
        for (const b of rig.bogies) {
          const axleAxis = new THREE.Vector3(0, 0, 1).applyQuaternion(carrierQ);
          // Lateral axle is horizontal (perpendicular to world up).
          expect(Math.abs(axleAxis.y)).toBeLessThan(1e-6);
          for (const w of b.wheels) {
            // Wheel group rotation is pure spin about its local Z axle.
            expect(w.rotation.x).toBe(0);
            expect(w.rotation.y).toBe(0);
            const wheelAxis = new THREE.Vector3(0, 0, 1).applyQuaternion(w.parent!.quaternion).applyQuaternion(carrierQ);
            expect(Math.abs(wheelAxis.y)).toBeLessThan(1e-6);
            // Wheel disc plane is vertical: its radial "up" has a large vertical component.
            const radialUp = new THREE.Vector3(0, 1, 0).applyQuaternion(w.parent!.quaternion).applyQuaternion(carrierQ);
            expect(Math.abs(radialUp.y)).toBeGreaterThan(0.95);
            // Groove pitch radius and centre height.
            expect(w.position.y).toBeCloseTo(params.trolley.wheelRadius + params.rope.trackDiameter / 2, 6);
          }
          for (let k = 0; k < 2; k++) {
            expect(b.axles[k].position.x).toBeCloseTo(b.wheels[k].position.x, 9);
            expect(b.axles[k].position.y).toBeCloseTo(b.wheels[k].position.y, 9);
            expect(b.axles[k].rotation.x).toBe(0);
            expect(b.axles[k].rotation.y).toBe(0);
          }
          const axleMesh = meshesOf(b.axles[0]).find((m) => m.name === 'trolley-axle');
          expect(axleMesh).toBeDefined();
          expect((axleMesh!.geometry as THREE.CylinderGeometry).type).toBe('CylinderGeometry');
        }
        const partitions = rig.group.getObjectByName('haul-rope-attachment')!.parent;
        expect(partitions).toBe(rig.group);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Reference-based hardware: clamps, outboard arms, deep bucket and ID plates
// ---------------------------------------------------------------------------
describe('reference carrier hardware (haul clamps, arms, bucket, ID plates)', () => {
  const carrierLane = () => [
    [assembly.carriers[0], 'A'],
    [assembly.carriers[1], 'B'],
  ] as const;

  it('straddles the travel-span haul rope with two red clamp stations and four connected arms', () => {
    const sim = new SimulationController();
    const ropeRadius = params.rope.haulDiameter / 2;
    for (const s of [0, travelLength * 0.5, travelLength]) {
      at(sim, s);
      for (const [rig, lane] of carrierLane()) {
        const sLane = lane === 'A' ? s : travelLength - s;
        const t = trackAtS(sLane, lane);
        expect(rig.clamps).toHaveLength(CARRIER_CLAMP_COUNT);
        const apexLocal = rig.group.worldToLocal(
          new THREE.Vector3().setFromMatrixPosition(rig.hanger.matrixWorld),
        );
        let rimTop = -Infinity;
        for (const m of meshesOf(rig.cargo)) {
          if (!/^basket-(rim-fold|rim-corner)$/.test(m.name)) continue;
          rimTop = Math.max(rimTop, meshBoxIn(m, rig.group).max.y);
        }
        expect(Number.isFinite(rimTop)).toBe(true);
        for (const [idx, b] of rig.bogies.entries()) {
          const dx = b.index === 0 ? -params.trolley.bogiePivotOffset : params.trolley.bogiePivotOffset;
          const hl = haulTravelLocal(t.p.u + dx + b.armLocalX, lane);
          const hlw = ropeLocalToWorld(hl.u, hl.v, hl.w);
          const inCarrier = rig.group.worldToLocal(local(hlw));
          const clamp = rig.clamps[idx];
          expect(clamp.group.name).toBe('haul-rope-attachment');
          expect(clamp.group.position.x).toBeCloseTo(inCarrier.x, 6);
          expect(clamp.group.position.y).toBeCloseTo(inCarrier.y, 6);
          expect(clamp.group.position.z).toBeCloseTo(0, 9);
          // Mandatory haul-rope position: below the track rope/trolley (local
          // y = 0), above the suspension main apex pin and above the bucket rim.
          expect(clamp.group.position.y).toBeLessThan(-0.2);
          expect(clamp.group.position.y).toBeGreaterThan(apexLocal.y + 0.15);
          expect(clamp.group.position.y).toBeGreaterThan(rimTop + 0.2);
          // Red jaws straddle the rope with an open clearance on both sides.
          const upper = meshesOf(clamp.group).find((m) => m.name === 'haul-grip-upper')!;
          const lower = meshesOf(clamp.group).find((m) => m.name === 'haul-grip-lower')!;
          expect(upper.material).toBe(mats.red);
          expect(lower.material).toBe(mats.red);
          const ub = meshBoxIn(upper, rig.group);
          const lb = meshBoxIn(lower, rig.group);
          expect(ub.min.y - inCarrier.y).toBeGreaterThan(ropeRadius);
          expect(inCarrier.y - lb.max.y).toBeGreaterThan(ropeRadius);
          // Arm mount on the bogie underside, clamp shoe on top, and the
          // continuous strap spans exactly between them (no floating gap).
          const half = clamp.strap.scale.y / 2;
          const armDir = new THREE.Vector3(0, 1, 0).applyAxisAngle(
            new THREE.Vector3(0, 0, 1),
            clamp.strap.rotation.z,
          );
          const armTop = clamp.strap.position.clone().addScaledVector(armDir, half);
          const armBottom = clamp.strap.position.clone().addScaledVector(armDir, -half);
          const mountTop = new THREE.Vector3(b.armLocalX, CARRIER_ARM_TOP_Y, 0)
            .applyAxisAngle(new THREE.Vector3(0, 0, 1), b.group.rotation.z)
            .add(b.group.position);
          const shoeTop = clamp.group.position.clone().add(new THREE.Vector3(0, CARRIER_CLAMP_TOP_OFFSET, 0));
          expect(armBottom.distanceTo(shoeTop)).toBeLessThan(1e-6);
          expect(armTop.distanceTo(mountTop)).toBeLessThan(1e-6);
          expect(clamp.strap.geometry.type).toBe('BoxGeometry');
          expect(CARRIER_ARM_HALF_X * 2).toBeLessThan(0.08);
          expect(CARRIER_ARM_HALF_Z * 2).toBeLessThan(0.06);
        }
      }
    }
    // Both bogies are fitted with a red clamp block and shoe; clamp hardware
    // names survive on both carriers.
    for (const [rig] of carrierLane()) {
      const names = new Set<string>();
      rig.group.traverse((o) => o.name && names.add(o.name));
      for (const n of [
        'haul-clamp-liner',
        'haul-clamp-cheek',
        'haul-clamp-band',
        'haul-clamp-bolt',
        'haul-clamp-washer',
        'haul-clamp-nut',
        'haul-clamp-shoe',
        'grip-arm',
      ]) {
        expect(names.has(n), n).toBe(true);
      }
    }
  });

  it('builds a deep open flared red sheet-metal bucket with ribs, folded rim, hinges and A/B ID plates', () => {
    const maps: THREE.Texture[] = [];
    const sim0 = new SimulationController();
    at(sim0, travelLength * 0.4);
    for (const [rig] of carrierLane()) {
      // Deep rectangular body with an open top: rim sits well above the interior floor.
      const rimFolds = meshesOf(rig.cargo).filter((m) => m.name === 'basket-rim-fold');
      const floor = meshesOf(rig.cargo).find((m) => m.name === 'basket-floor')!;
      expect(rimFolds.length).toBe(4);
      const rimBox = new THREE.Box3();
      for (const m of rimFolds) rimBox.union(meshBoxIn(m, rig.group));
      const floorBox = meshBoxIn(floor, rig.group);
      expect(rimBox.max.y - floorBox.max.y).toBeGreaterThan(params.carrier.basketDepth - 0.09);
      // Flared walls: for each flared wall group the top edge sits further from
      // the bucket centreline than the lower edge.
      let flaredWalls = 0;
      rig.cargo.traverse((o) => {
        if (o.name !== 'basket-wall-long' && o.name !== 'basket-wall-end') return;
        const panel = meshesOf(o).find((m) => m.name === 'basket-panel')!;
        if (!panel.geometry.boundingBox) panel.geometry.computeBoundingBox();
        const hh = panel.geometry.boundingBox!.max.y;
        const topW = new THREE.Vector3(0, hh, 0).applyMatrix4(o.matrixWorld);
        const botW = new THREE.Vector3(0, -hh, 0).applyMatrix4(o.matrixWorld);
        // Compare in the cargo group's own frame so hanger swing/tilt does
        // not mix wall flare with rigid rotation.
        const topL = rig.cargo.worldToLocal(topW);
        const botL = rig.cargo.worldToLocal(botW);
        if (o.name === 'basket-wall-long') {
          expect(Math.abs(topL.z)).toBeGreaterThan(Math.abs(botL.z) + 0.01);
        } else {
          expect(Math.abs(topL.x)).toBeGreaterThan(Math.abs(botL.x) + 0.01);
        }
        expect(topL.y).toBeGreaterThan(botL.y + 0.2);
        flaredWalls++;
      });
      expect(flaredWalls).toBe(4);
      // Red painted sheet panels, folded ribs and reinforced rails.
      const panels = meshesOf(rig.cargo).filter((m) => m.name === 'basket-panel');
      expect(panels).toHaveLength(4);
      for (const m of panels) expect(m.material).toBe(mats.red);
      const ribs = meshesOf(rig.cargo).filter((m) => m.name === 'basket-stiffener');
      // 4 bays on each long face (3 ribs each) + 2 bays on each end (1 rib each).
      expect(ribs).toHaveLength(8);
      for (const m of ribs) expect(m.material).toBe(mats.red);
      expect(meshesOf(rig.cargo).filter((m) => m.name === 'basket-rim' || m.name === 'basket-rim-fold')).toHaveLength(8);
      expect(meshesOf(rig.cargo).filter((m) => m.name === 'basket-post')).toHaveLength(4);
      expect(meshesOf(rig.cargo).filter((m) => m.name === 'basket-hinge-lug')).toHaveLength(4);
      expect(meshesOf(rig.cargo).filter((m) => m.name === 'basket-hinge-pin')).toHaveLength(4);
      expect(meshesOf(rig.cargo).filter((m) => m.name === 'basket-cross-beam')).toHaveLength(1);
      // Genuine internal cavity: sample points inside the bucket above the
      // floor and below the rim are not filled by cargo sheet geometry. All
      // boxes and samples are in the cargo group's own frame.
      const solid: THREE.Box3[] = [];
      rig.cargo.children.forEach((child) => {
        if (child === rig.produce) return;
        for (const m of meshesOf(child)) solid.push(meshBoxIn(m, rig.cargo));
      });
      const floorLocal = meshBoxIn(floor, rig.cargo);
      const rimLocal = new THREE.Box3();
      for (const m of rimFolds) rimLocal.union(meshBoxIn(m, rig.cargo));
      let cavitySamples = 0;
      for (const x of [-0.1, 0, 0.1]) {
        for (const z of [-0.12, 0, 0.12]) {
          for (const y of [
            floorLocal.max.y + 0.05,
            floorLocal.max.y + 0.13,
            Math.min(rimLocal.min.y - 0.07, -0.1),
          ]) {
            const p = new THREE.Vector3(x, y, z);
            for (const box of solid) {
              const inside = p.x > box.min.x + 0.002 && p.x < box.max.x - 0.002
                && p.y > box.min.y + 0.002 && p.y < box.max.y - 0.002
                && p.z > box.min.z + 0.002 && p.z < box.max.z - 0.002;
              expect(inside, `cavity sample ${p.toArray().map((n) => n.toFixed(3))} blocked`).toBe(false);
            }
            cavitySamples++;
          }
        }
      }
      expect(cavitySamples).toBeGreaterThan(12);
      // Two ID plates on the long faces, same material within a carrier.
      const plates = meshesOf(rig.cargo).filter((m) => m.name === 'carrier-id-plate');
      expect(plates).toHaveLength(2);
      const matA = plates[0].material as THREE.MeshStandardMaterial;
      const matB = plates[1].material as THREE.MeshStandardMaterial;
      expect(matA).toBe(matB);
      expect(matA.map).toBeTruthy();
      expect(matA.metalness).toBeLessThan(0.5);
      maps.push(matA.map!);
    }
    // Carrier A and B ID plate textures are distinct (letters A and B), while
    // everything else shares the same architecture and materials.
    expect(maps[0]).not.toBe(maps[1]);
    expect(maps[0].uuid).not.toBe(maps[1].uuid);
  });
});

// ---------------------------------------------------------------------------
// Track-rope contact and wheel animation
// ---------------------------------------------------------------------------
describe('track-rope contact and wheel animation', () => {
  it('places all four wheels on the actual track rope (slope and sag) across the travel range', () => {
    const sim = new SimulationController();
    const wheelRadius = params.trolley.wheelRadius;
    const ropeRadius = params.rope.trackDiameter / 2;
    let checked = 0;
    for (let i = 0; i <= 10; i++) {
      const s = (i / 10) * travelLength;
      at(sim, s);
      for (const [rig, lane] of [
        [assembly.carriers[0], 'A'],
        [assembly.carriers[1], 'B'],
      ] as const) {
        const sLane = lane === 'A' ? s : travelLength - s;
        const t = trackAtS(sLane, lane);
        for (let k = 0; k < 4; k++) {
          const wheel = rig.wheels[k];
          const bogie = rig.bogies[Math.floor(k / 2)];
          const bogieDx = bogie.index === 0 ? -params.trolley.bogiePivotOffset : params.trolley.bogiePivotOffset;
          const wheelU = t.p.u + bogieDx + (k % 2 === 0 ? -params.trolley.wheelbase / 2 : params.trolley.wheelbase / 2);
          const tl = trackLocal(wheelU, lane);
          const w = ropeLocalToWorld(tl.u, tl.v, tl.w);
          const ropePoint = local(w);
          const centre = new THREE.Vector3().setFromMatrixPosition(wheel.matrixWorld);
          // Distance from rope centre to wheel centre = groove radius + rope radius.
          expect(centre.distanceTo(ropePoint)).toBeCloseTo(wheelRadius + ropeRadius, 2);
          // Wheel sits above the rope in the carrier frame (not floating below/sideways).
          const inCarrier = rig.group.worldToLocal(centre.clone());
          expect(inCarrier.y).toBeGreaterThan(wheelRadius + ropeRadius - 0.005);
          expect(Math.abs(inCarrier.z)).toBeLessThan(1e-6);
          // Nominal wheel offset matches the derived four-wheel arrangement.
          expect(Math.abs(wheelU - (t.p.u + trolleyWheelOffsets[k]))).toBeLessThan(1e-9);
          checked++;
        }
        // Both bogies remain on the rope: the carrier origin is the rope point.
        expect(Math.abs(rig.group.position.x - local(ropeLocalToWorld(t.p.u, t.p.v, t.p.w)).x)).toBeLessThan(1e-9);
      }
    }
    expect(checked).toBe(11 * 2 * 4);
    expect(new Set(trolleyWheelOffsets).size).toBe(4);
    expect(trolleyWheelOffsets[1] - trolleyWheelOffsets[0]).toBeCloseTo(params.trolley.wheelbase, 9);
    expect(trolleyWheelOffsets[3] - trolleyWheelOffsets[2]).toBeCloseTo(params.trolley.wheelbase, 9);
  });

  it('spins all four wheels from travel distance, reverses on reversal, and never spins at rest', () => {
    const simRig = new SimulationController();
    // Forward (uphill) travel: Carrier A angle decreases; Carrier B (downhill) increases.
    simRig.dispatch({ kind: 'uphill' });
    const angleB0 = simRig.state.trolleyWheelAngleB;
    runFor(simRig, 2.5);
    expect(simRig.state.s).toBeGreaterThan(0.2);
    at(simRig, simRig.state.s, simRig.state.sB);
    const angleA1 = simRig.state.trolleyWheelAngle;
    const angleB1 = simRig.state.trolleyWheelAngleB;
    expect(angleA1).toBeCloseTo(-simRig.state.s / params.trolley.wheelRadius, 9);
    expect(angleB1).toBeCloseTo(-simRig.state.sB / params.trolley.wheelRadius, 9);
    expect(angleA1).toBeLessThan(0);
    expect(angleB1).toBeGreaterThan(angleB0);
    for (const w of assembly.carriers[0].wheels) expect(w.rotation.z).toBeCloseTo(angleA1, 9);
    for (const w of assembly.carriers[1].wheels) expect(w.rotation.z).toBeCloseTo(angleB1, 9);

    // Stop, come to rest, and confirm no wheel spin while stationary.
    simRig.dispatch({ kind: 'stop' });
    runFor(simRig, 4);
    expect(Math.abs(simRig.state.v)).toBeLessThan(1e-3);
    const restA = simRig.state.trolleyWheelAngle;
    const restB = simRig.state.trolleyWheelAngleB;
    const sRest = simRig.state.s;
    for (let i = 0; i < 60; i++) {
      simRig.update(DT);
      assembly.update(simRig.state);
    }
    expect(simRig.state.trolleyWheelAngle).toBe(restA);
    expect(simRig.state.trolleyWheelAngleB).toBe(restB);
    expect(simRig.state.s).toBeCloseTo(sRest, 9);
    for (const w of assembly.carriers[0].wheels) expect(w.rotation.z).toBeCloseTo(restA, 9);
    for (const w of assembly.carriers[1].wheels) expect(w.rotation.z).toBeCloseTo(restB, 9);

    // Reverse (downhill) travel: Carrier A angle now increases, Carrier B decreases.
    simRig.dispatch({ kind: 'downhill' });
    runFor(simRig, 2.5);
    expect(simRig.state.s).toBeLessThan(sRest);
    expect(simRig.state.trolleyWheelAngle).toBeGreaterThan(restA);
    expect(simRig.state.trolleyWheelAngleB).toBeLessThan(restB);
    at(simRig, simRig.state.s, simRig.state.sB);
    for (const w of assembly.carriers[0].wheels) {
      expect(w.rotation.z).toBeCloseTo(simRig.state.trolleyWheelAngle, 9);
    }
    // Both wheels within each bogie spin together.
    for (const rig of assembly.carriers) {
      for (const b of rig.bogies) expect(b.wheels[0].rotation.z).toBeCloseTo(b.wheels[1].rotation.z, 12);
    }
  });
});

// ---------------------------------------------------------------------------
// Suspension, hanger, basket and payload
// ---------------------------------------------------------------------------
describe('articulated suspension, hanger, basket and payload', () => {
  it('connects every link from main frame through suspension and hanger to the basket', () => {
    const sim = new SimulationController();
    at(sim, travelLength * 0.45);
    for (const rig of assembly.carriers) {
      expect(rig.mainFrame.parent).toBe(rig.group);
      expect(rig.suspension.parent).toBe(rig.group);
      expect(rig.hanger.parent).toBe(rig.group);
      expect(rig.cargo.parent).toBe(rig.hanger);
      expect(rig.produce.parent).toBe(rig.cargo);
      for (const c of rig.clamps) {
        expect(c.group.parent).toBe(rig.group);
        expect(c.strap.parent).toBe(rig.group);
      }
      // Main frame sits on the bogie pivot chord; suspension hangs from it.
      const p0 = new THREE.Vector3(0, -params.trolley.bogiePivotDrop, 0)
        .applyAxisAngle(new THREE.Vector3(0, 0, 1), rig.bogies[0].group.rotation.z)
        .add(rig.bogies[0].group.position);
      const p1 = new THREE.Vector3(0, -params.trolley.bogiePivotDrop, 0)
        .applyAxisAngle(new THREE.Vector3(0, 0, 1), rig.bogies[1].group.rotation.z)
        .add(rig.bogies[1].group.position);
      expect(rig.mainFrame.position.x).toBeCloseTo((p0.x + p1.x) / 2, 9);
      expect(rig.mainFrame.position.y).toBeCloseTo((p0.y + p1.y) / 2, 9);
      expect(rig.suspension.position.distanceTo(rig.mainFrame.position)).toBeLessThan(1e-9);
      expect(rig.suspension.rotation.z).toBeCloseTo(rig.mainFrame.rotation.z, 9);

      // Apex pin (suspension local 0, MAIN_APEX_Y) coincides with the hanger pivot.
      const apex = new THREE.Vector3(0, MAIN_APEX_Y, 0)
        .applyAxisAngle(new THREE.Vector3(0, 0, 1), rig.suspension.rotation.z)
        .add(rig.suspension.position);
      expect(apex.x).toBeCloseTo(rig.hanger.position.x, 2);
      expect(apex.y).toBeCloseTo(rig.hanger.position.y, 2);

      // Hanger base plate sits on the basket mounting cross-beam.
      const base = rig.hanger.getObjectByName('hanger-base-plate')!;
      const beam = rig.cargo.getObjectByName('basket-cross-beam')!;
      const baseBox = new THREE.Box3().setFromObject(base);
      const beamBox = new THREE.Box3().setFromObject(beam);
      expect(baseBox.min.y).toBeLessThanOrEqual(beamBox.max.y + 0.005);
      expect(baseBox.max.y).toBeGreaterThanOrEqual(beamBox.max.y - 0.01);
      expect(baseBox.max.x - baseBox.min.x).toBeGreaterThan(0.05);
    }
  });

  it('keeps the basket gravity-aligned on the incline and follows the sagging haul rope with its straps', () => {
    const sim = new SimulationController();
    at(sim, travelLength * 0.5);
    sim.state.swingAngle = 0;
    sim.state.swingAngleB = 0;
    assembly.update(sim.state);
    assembly.group.updateMatrixWorld(true);
    for (const rig of assembly.carriers) {
      // Trolley is tilted on the incline, while the basket hangs vertically.
      const trolleyUp = new THREE.Vector3(0, 1, 0).applyQuaternion(rig.group.quaternion);
      const cargoUp = new THREE.Vector3(0, 1, 0).applyQuaternion(
        rig.cargo.getWorldQuaternion(new THREE.Quaternion()),
      );
      expect(cargoUp.dot(UP)).toBeGreaterThan(0.999);
      expect(Math.abs(rig.hanger.rotation.z)).toBeGreaterThan(0.05);
      // Trolley normal genuinely differs from world up at mid-span.
      expect(trolleyUp.y).toBeLessThan(0.995);
      // Strap spans from the bogie underside mount down to the clamp shoe on
      // the haul rope, with both ends touching real hardware (no gap).
      for (const b of rig.bogies) {
        const clamp = rig.clamps[b.index];
        const half = clamp.strap.scale.y / 2;
        const dir = new THREE.Vector3(0, 1, 0).applyAxisAngle(
          new THREE.Vector3(0, 0, 1),
          clamp.strap.rotation.z,
        );
        const strapTop = clamp.strap.position.clone().addScaledVector(dir, half);
        const strapBottom = clamp.strap.position.clone().addScaledVector(dir, -half);
        const clampTop = clamp.group.position.clone().add(new THREE.Vector3(0, CARRIER_CLAMP_TOP_OFFSET, 0));
        const mountTop = new THREE.Vector3(b.armLocalX, CARRIER_ARM_TOP_Y, 0)
          .applyAxisAngle(new THREE.Vector3(0, 0, 1), b.group.rotation.z)
          .add(b.group.position);
        expect(strapBottom.distanceTo(clampTop)).toBeLessThan(1e-6);
        expect(strapTop.distanceTo(mountTop)).toBeLessThan(1e-6);
        expect(strapBottom.y).toBeLessThan(strapTop.y);
        expect(half).toBeGreaterThan(0.03);
      }
    }
    // Each clamp sits on the actual travel-span haul rope (lowered w = CARRY_W
    // - HAUL_DROP, including sag) under its bogie's outboard arm at both stops.
    for (const s of [0, travelLength]) {
      at(sim, s);
      for (const [rig, lane] of [
        [assembly.carriers[0], 'A'],
        [assembly.carriers[1], 'B'],
      ] as const) {
        const sLane = lane === 'A' ? s : travelLength - s;
        const t = trackAtS(sLane, lane);
        for (const [idx, b] of rig.bogies.entries()) {
          const dx = b.index === 0 ? -params.trolley.bogiePivotOffset : params.trolley.bogiePivotOffset;
          const hl = haulTravelLocal(t.p.u + dx + b.armLocalX, lane);
          const w = ropeLocalToWorld(hl.u, hl.v, hl.w);
          const inCarrier = rig.group.worldToLocal(local(w));
          const clampLocal = rig.clamps[idx].group.position;
          expect(clampLocal.x).toBeCloseTo(inCarrier.x, 6);
          expect(clampLocal.y).toBeCloseTo(inCarrier.y, 6);
          expect(clampLocal.y).toBeLessThan(0);
        }
      }
    }
  });

  it('shows produce independently for each carrier according to its own payload', () => {
    const sim = new SimulationController();
    at(sim, travelLength * 0.4);
    expect(assembly.carriers[0].produce.visible).toBe(true);
    expect(assembly.carriers[1].produce.visible).toBe(true);
    sim.dispatch({ kind: 'payload', cart: 'A', kg: 0 });
    assembly.update(sim.state);
    expect(assembly.carriers[0].produce.visible).toBe(false);
    expect(assembly.carriers[1].produce.visible).toBe(true);
    sim.dispatch({ kind: 'payload', cart: 'B', kg: 0 });
    assembly.update(sim.state);
    expect(assembly.carriers[0].produce.visible).toBe(false);
    expect(assembly.carriers[1].produce.visible).toBe(false);
    sim.dispatch({ kind: 'payload', cart: 'A', kg: 200 });
    assembly.update(sim.state);
    expect(assembly.carriers[0].produce.visible).toBe(true);
    expect(assembly.carriers[1].produce.visible).toBe(false);
    expect(sim.state.payloadA).toBe(200);
    expect(sim.state.payloadB).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Clearance over the whole travel range
// ---------------------------------------------------------------------------
describe('carrier clearance over the complete travel range', () => {
  interface Sample {
    name: string;
    point: THREE.Vector3;
  }
  const guideSamples = (carrier: THREE.Object3D, lane: 'A' | 'B'): Sample[] => {
    const out: Sample[] = [];
    for (const rig of assembly.guideRigs) {
      // Only guide hardware in this carrier's own lane can conflict with it.
      if (rig.def.lane !== lane) continue;
      for (const root of [rig.wheel, rig.support]) {
        for (const m of meshesOf(root)) {
          const pos = m.geometry.attributes.position as THREE.BufferAttribute;
          const step = Math.max(1, Math.floor(pos.count / 16));
          for (let i = 0; i < pos.count; i += step) {
            const p = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
            carrier.worldToLocal(p);
            out.push({ name: `${rig.id}:${m.name}`, point: p });
          }
        }
      }
    }
    return out;
  };

  it('keeps the basket, hanger and produce clear of all guide wheels and supports through 11 stations', () => {
    const sim = new SimulationController();
    let worst = { gap: Infinity, at: '', s: 0 };
    for (let i = 0; i <= 10; i++) {
      const s = (i / 10) * travelLength;
      at(sim, s);
      for (const [label, rig, lane] of [['A', assembly.carriers[0], 'A'], ['B', assembly.carriers[1], 'B']] as const) {
        const hanging = meshesOf(rig.group)
          .filter((m) => HANGING.test(m.name))
          .map((m) => ({ name: m.name, box: meshBoxIn(m, rig.group) }));
        for (const sp of guideSamples(rig.group, lane)) {
          for (const h of hanging) {
            const d = pointBoxGap(sp.point, h.box);
            if (d < worst.gap) worst = { gap: d, at: `${label}/${h.name} vs ${sp.name}`, s };
          }
        }
      }
    }
    // Measured worst case is the basket rim near the lane-B uphill support roller.
    expect(worst.gap, `${worst.at} at s=${worst.s.toFixed(3)}`).toBeGreaterThanOrEqual(0.015);
  });

  it('keeps the trolley, frame, clamps and suspension clear of guide wheels and supports', () => {
    const sim = new SimulationController();
    let worst = { gap: Infinity, at: '', s: 0 };
    for (let i = 0; i <= 10; i++) {
      const s = (i / 10) * travelLength;
      at(sim, s);
      for (const [label, rig, lane] of [['A', assembly.carriers[0], 'A'], ['B', assembly.carriers[1], 'B']] as const) {
        const parts = meshesOf(rig.group)
          .filter((m) => !HANGING.test(m.name) && !GRIP.test(m.name))
          .map((m) => ({ name: m.name, box: meshBoxIn(m, rig.group) }));
        for (const sp of guideSamples(rig.group, lane)) {
          for (const p of parts) {
            const d = pointBoxGap(sp.point, p.box);
            if (d < worst.gap) worst = { gap: d, at: `${label}/${p.name} vs ${sp.name}`, s };
          }
        }
      }
    }
    expect(worst.gap, `${worst.at} at s=${worst.s.toFixed(3)}`).toBeGreaterThanOrEqual(0.012);
  });

  it('keeps rope-crossing parts clear of the track rope and haul rope (except the grooved wheels and open clamp jaws)', () => {
    const sim = new SimulationController();
    const ropeR = params.rope.trackDiameter / 2;
    let worstTrack = { gap: Infinity, at: '', s: 0 };
    let worstHaul = { gap: Infinity, at: '', s: 0 };
    const polylineGap = (box: THREE.Box3, pts: THREE.Vector3[], radius: number): number => {
      let best = Infinity;
      for (const p of pts) best = Math.min(best, pointBoxGap(p, box));
      return best - radius;
    };
    for (let i = 0; i <= 12; i++) {
      const s = (i / 12) * travelLength;
      at(sim, s);
      for (const [label, rig, lane] of [
        ['A', assembly.carriers[0], 'A'],
        ['B', assembly.carriers[1], 'B'],
      ] as const) {
        const sLane = lane === 'A' ? s : travelLength - s;
        const t = trackAtS(sLane, lane);
        const trackPts: THREE.Vector3[] = [];
        const haulPts: THREE.Vector3[] = [];
        for (let dx = -0.7; dx <= 0.7001; dx += 0.005) {
          const tl = trackLocal(t.p.u + dx, lane);
          const tw = ropeLocalToWorld(tl.u, tl.v, tl.w);
          trackPts.push(rig.group.worldToLocal(local(tw)));
          const hl = haulTravelLocal(t.p.u + dx, lane);
          const hw = ropeLocalToWorld(hl.u, hl.v, hl.w);
          haulPts.push(rig.group.worldToLocal(local(hw)));
        }
        for (const m of meshesOf(rig.group)) {
          if (GRIP.test(m.name)) continue;
          // Wheels ride on the track rope: groove contact is intended.
          if (WHEEL.test(m.name) || m.name.startsWith('trolley-wheel')) continue;
          const box = meshBoxIn(m, rig.group);
          const tg = polylineGap(box, trackPts, ropeR);
          if (tg < worstTrack.gap) worstTrack = { gap: tg, at: `${label}/${m.name}`, s };
          const hg = polylineGap(box, haulPts, ropeR);
          if (hg < worstHaul.gap) worstHaul = { gap: hg, at: `${label}/${m.name}`, s };
        }
      }
    }
    expect(worstTrack.gap, `${worstTrack.at} at s=${worstTrack.s.toFixed(3)}`).toBeGreaterThanOrEqual(0.008);
    expect(worstHaul.gap, `${worstHaul.at} at s=${worstHaul.s.toFixed(3)}`).toBeGreaterThanOrEqual(0.008);
  });

  it('keeps the open haul-rope clamp jaws off the rope and the two carriers clear of each other, bull wheels and decks', () => {
    const sim = new SimulationController();
    // Clamp jaw opening vs rope at both stops.
    sim.state.swingAngle = 0;
    sim.state.swingAngleB = 0;
    for (const s of [0, travelLength, travelLength / 2]) {
      at(sim, s);
      for (const [label, rig, lane] of [
        ['A', assembly.carriers[0], 'A'],
        ['B', assembly.carriers[1], 'B'],
      ] as const) {
        const sLane = lane === 'A' ? s : travelLength - s;
        const t = trackAtS(sLane, lane);
        for (const b of rig.bogies) {
          const dx = b.index === 0 ? -params.trolley.bogiePivotOffset : params.trolley.bogiePivotOffset;
          const hl = trackLocal(t.p.u + dx, lane);
          const hw = ropeLocalToWorld(hl.u, hl.v, 0);
          const ropeInCarrier = rig.group.worldToLocal(local(hw));
          const clamp = rig.clamps[b.index].group;
          for (const nm of ['haul-grip-upper', 'haul-grip-lower']) {
            const jaw = meshesOf(clamp).find((m) => m.name === nm)!;
            const box = meshBoxIn(jaw, rig.group);
            // Jaw surface sits outside the rope surface (2 mm side clearance).
            expect(pointBoxGap(ropeInCarrier, box), `${label} ${nm}`).toBeGreaterThanOrEqual(0.0015);
          }
        }
        // Basket stays above the station decks and terrain.
        const cargoBox = new THREE.Box3();
        for (const m of meshesOf(rig.cargo)) cargoBox.union(new THREE.Box3().setFromObject(m));
        if (sLane === 0) expect(cargoBox.min.y).toBeGreaterThan(params.terminal.lower.deckElevation + 0.5);
        if (sLane === travelLength) {
          expect(cargoBox.min.y).toBeGreaterThan(params.terminal.upper.deckElevation + 0.2);
        }
        expect(cargoBox.min.y).toBeGreaterThan(1.2);
        // Clear of the rotating bull and return wheels.
        for (const spin of [assembly.bull, assembly.returnWheel]) {
          const sb = new THREE.Box3().setFromObject(spin);
          for (const m of meshesOf(rig.group)) {
            const mb = new THREE.Box3().setFromObject(m);
            const dx = Math.max(mb.min.x - sb.max.x, sb.min.x - mb.max.x, 0);
            const dy = Math.max(mb.min.y - sb.max.y, sb.min.y - mb.max.y, 0);
            const dz = Math.max(mb.min.z - sb.max.z, sb.min.z - mb.max.z, 0);
            expect(Math.sqrt(dx * dx + dy * dy + dz * dz)).toBeGreaterThan(0.3);
          }
        }
      }
      // Carrier A against Carrier B: never closer than the lane gap margin.
      let minAB = Infinity;
      const aBoxes = meshesOf(assembly.trolley).map((m) => new THREE.Box3().setFromObject(m));
      const bBoxes = meshesOf(assembly.trolleyB).map((m) => new THREE.Box3().setFromObject(m));
      for (const a of aBoxes) {
        for (const b of bBoxes) {
          const dx = Math.max(a.min.x - b.max.x, b.min.x - a.max.x, 0);
          const dy = Math.max(a.min.y - b.max.y, b.min.y - a.max.y, 0);
          const dz = Math.max(a.min.z - b.max.z, b.min.z - a.max.z, 0);
          minAB = Math.min(minAB, Math.sqrt(dx * dx + dy * dy + dz * dz));
        }
      }
      expect(minAB).toBeGreaterThan(0.3);
      // Lateral separation of the lanes is unchanged (0.55 m each side).
      expect(Math.abs(assembly.trolley.position.z)).toBeCloseTo(laneOffset, 3);
      expect(Math.abs(assembly.trolleyB.position.z)).toBeCloseTo(laneOffset, 3);
      expect(Math.sign(assembly.trolley.position.z)).toBe(-Math.sign(assembly.trolleyB.position.z));
    }
    // Guide wheels are in their own vertical planes; verify each wheel centre
    // tracks its own lane rope (lateral z of the rope at the wheel station).
    const simA = new SimulationController();
    at(simA, travelLength * 0.5);
    const ropeA = local(ropeLocalToWorld(trackAtS(travelLength * 0.5, 'A').p.u, trackAtS(travelLength * 0.5, 'A').p.v, trackAtS(travelLength * 0.5, 'A').p.w));
    expect(Math.abs(ropeA.z - assembly.trolley.position.z)).toBeLessThan(0.01);
  });
});

// ---------------------------------------------------------------------------
// Motion and safety controls
// ---------------------------------------------------------------------------
describe('opposite-direction motion and safety controls with the new carriers', () => {
  it('moves the identical carriers in opposite directions and keeps sB = travelLength - s', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 2);
    expect(sim.state.s).toBeGreaterThan(0.5);
    expect(sim.state.sB).toBeCloseTo(travelLength - sim.state.s, 9);
    at(sim, sim.state.s, sim.state.sB);
    expect(assembly.trolley.position.x).toBeGreaterThan(local(ropeLocalToWorld(2.8 + 0.1, -laneOffset, 0.38)).x - 1);
    expect(assembly.trolley.position.y).toBeGreaterThan(assembly.trolleyB.position.y - 2);
    const sA = sim.state.s;
    const sB = sim.state.sB;
    sim.dispatch({ kind: 'downhill' });
    runFor(sim, 1.5);
    expect(sim.state.s).toBeLessThan(sA);
    expect(sim.state.sB).toBeGreaterThan(sB);
    expect(sim.state.sB).toBeCloseTo(travelLength - sim.state.s, 9);
  });

  it('keeps E-stop, safety reset, overspeed protection and limit stops operational', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 1.5);
    expect(sim.state.v).toBeGreaterThan(0.1);
    const sMoving = sim.state.s;
    // Emergency stop latches and brakes both carriers to rest.
    sim.dispatch({ kind: 'estop' });
    expect(sim.state.estopLatched).toBe(true);
    runFor(sim, 3);
    expect(Math.abs(sim.state.v)).toBeLessThan(1e-3);
    expect(sim.state.s).toBeGreaterThan(sMoving);
    const sStopped = sim.state.s;
    // Drive commands are refused while the E-stop latch is set.
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 1);
    expect(sim.state.s).toBeCloseTo(sStopped, 6);
    expect(sim.state.estopLatched).toBe(true);
    // Safety reset clears the latch without commanding motion.
    sim.dispatch({ kind: 'reset' });
    expect(sim.state.estopLatched).toBe(false);
    expect(sim.state.phase).not.toBe('FAULT');
    runFor(sim, 0.5);
    expect(sim.state.s).toBeCloseTo(sStopped, 6);
    // After reset the drive works again and both carriers move oppositely.
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 1);
    expect(sim.state.s).toBeGreaterThan(sStopped);

    // Simulated overspeed injection still trips, brakes to rest and latches.
    const sim2 = new SimulationController();
    sim2.dispatch({ kind: 'injectFault', fault: 'overspeed' });
    let tripped = false;
    for (let i = 0; i < Math.round(20 / DT); i++) {
      sim2.update(DT);
      if (sim2.state.overspeedLatched) {
        tripped = true;
        break;
      }
    }
    expect(tripped).toBe(true);
    runFor(sim2, 5);
    expect(sim2.state.overspeedLatched).toBe(true);
    expect(Math.abs(sim2.state.v)).toBeLessThan(1e-3);
    sim2.dispatch({ kind: 'reset' });
    expect(sim2.state.overspeedLatched).toBe(false);

    // Limit stops still halt the carriers at both terminals.
    const sim3 = new SimulationController();
    sim3.dispatch({ kind: 'speed', scale: 4 });
    sim3.dispatch({ kind: 'uphill' });
    runFor(sim3, 120);
    expect(sim3.state.s).toBeCloseTo(travelLength, 4);
    expect(sim3.state.sB).toBeCloseTo(0, 4);
    expect(sim3.state.phase).toBe('UPPER_ARRIVAL');
  });
});

// ---------------------------------------------------------------------------
// Registry, BOM and camera presets
// ---------------------------------------------------------------------------
describe('carrier registry entries, BOM delta and camera presets', () => {
  it('documents all nine required carrier components with function, material, principle, maintenance and validation', () => {
    const required: Array<[string, string]> = [
      ['trolley-wheels', 'grooved trolley wheel'],
      ['wheel-axle-bearing', 'wheel axle and bearing'],
      ['tandem-bogie', 'tandem bogie frame'],
      ['bogie-pivot', 'bogie pivot'],
      ['trolley-frame', 'main connecting frame'],
      ['haul-grip', 'haul-rope attachment'],
      ['suspension-linkage', 'articulated suspension linkage'],
      ['hanger', 'central hanger'],
      ['cargo-basket', 'reinforced agricultural goods basket'],
    ];
    for (const [id, phrase] of required) {
      const e = ENGINEERING_BY_ID.get(id);
      expect(e, id).toBeDefined();
      expect(e!.name.toLowerCase(), id).toContain(phrase);
      expect(e!.function.length, id).toBeGreaterThan(40);
      expect(e!.material.length, id).toBeGreaterThan(20);
      expect(e!.principle.length, id).toBeGreaterThan(40);
      expect(e!.maintenance.length, id).toBeGreaterThan(30);
      expect(e!.validation.length, id).toBeGreaterThanOrEqual(3);
      expect(e!.quantity.length, id).toBeGreaterThan(10);
      expect(PANEL_PRESET_ORDER).toContain(e!.preset);
    }
    expect(ENGINEERING_BY_ID.get('trolley-wheels')!.quantity).toContain('8 wheels');
    expect(ENGINEERING_BY_ID.get('trolley-wheels')!.componentType).toContain('Four');
    expect(ENGINEERING_BY_ID.get('haul-grip')!.classification).toContain('UNC');
    expect(ENGINEERING_BY_ID.get('retention')!.name.toLowerCase()).toContain('axle retaining');
    // Carrier entries point at the carrier-specific camera views.
    expect(ENGINEERING_BY_ID.get('trolley-wheels')!.preset).toBe('trolley');
    expect(ENGINEERING_BY_ID.get('tandem-bogie')!.preset).toBe('bogie');
    expect(ENGINEERING_BY_ID.get('bogie-pivot')!.preset).toBe('bogie');
    expect(ENGINEERING_BY_ID.get('haul-grip')!.preset).toBe('haulGrip');
    expect(ENGINEERING_BY_ID.get('suspension-linkage')!.preset).toBe('suspension');
    for (const id of ['wheel-axle-bearing', 'tandem-bogie', 'bogie-pivot', 'suspension-linkage']) {
      expect(ENGINEERING_BY_ID.get(id)!.bomCategory).toBe('carrier');
    }
  });

  it('adds carrier-specific camera presets and html tiles without changing the retained budget totals', () => {
    for (const id of ['bogie', 'haulGrip', 'suspension', 'bothCarriers']) {
      expect(PANEL_PRESET_ORDER).toContain(id);
      expect(indexHtml).toContain(`data-preset="${id}"`);
    }
    expect(PANEL_PRESET_ORDER.length).toBe(35);
    // Existing carrier identification labels are preserved in the panel.
    expect(indexHtml).toContain('Cart A');
    expect(indexHtml).toContain('Cart B');
    expect(indexHtml).toContain('Both carriers');
    expect(indexHtml).toContain('Trolley wheels &amp; track');

    const totals = bomTotals();
    expect(totals.lowLakh).toBeCloseTo(9, 5);
    expect(totals.targetLakh).toBeCloseTo(9.5, 5);
    expect(totals.highLakh).toBeCloseTo(10, 5);
    for (const id of ['carrier-trolley-redesign', 'carrier-suspension-basket-redesign']) {
      const row = PHASE_3B_DELTA.find((r) => r.id === id);
      expect(row, id).toBeDefined();
      expect(row!.basis).toBe('proposed-addition-unpriced');
      expect(row!.category).toBe('mechanical');
      expect(row!.note.toLowerCase()).toContain('unpriced');
    }
    const unpriced = PHASE_3B_UNPRICED.join(' ').toLowerCase();
    expect(unpriced).toContain('trolley wheels');
    expect(unpriced).toContain('tandem bogie');
    expect(unpriced).toContain('red-painted reinforced steel');
    expect(BOM_BY_ID.get('carrier')!.includes.join(' ')).toContain('4 wheels per carrier, 8 total');
    expect(BOM_BY_ID.get('carrier')!.purpose).toContain('four-wheel tandem');
  });
});
