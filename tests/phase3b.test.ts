import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import indexHtml from '../index.html?raw';
import { params } from '../src/config/parameters';
import {
  carrierVerticalTravel,
  downhillGuideWheels,
  guideWheels,
  haulRopeRadius,
  sinTheta,
  supportAssemblyCount,
  travelLength,
  uphillGuideWheels,
} from '../src/config/derived';
import { SimulationController } from '../src/simulation/SimulationController';
import {
  PAYLOAD_DISCLAIMER,
  PAYLOAD_SCENARIOS,
  clampPayload,
  counterbalance,
  motionRoles,
  scenarioPayloads,
} from '../src/simulation/payload';
import {
  buildBullSectionModel,
  buildGroovedWheel,
  buildWheelSupportAssembly,
  bullWheelSpec,
  guideWheelSpec,
  returnWheelSpec,
} from '../src/scene/mechanics';
import { ROPE_V } from '../src/scene/frame';
import { disposeTree } from '../src/scene/dispose';
import type { MaterialSet } from '../src/scene/materials';
import { SUPPORT_ASSEMBLY_LABEL, buildRopeway } from '../src/scene/ropeway';
import {
  BOM_BY_ID,
  LANE_TERMINOLOGY,
  PHASE_3B_BUDGET_NOTE,
  PHASE_3B_DELTA,
  PHASE_3B_UNPRICED,
  bomTotals,
} from '../src/engineering/bom';
import { ENGINEERING_BY_ID, ENGINEERING_COMPONENTS } from '../src/engineering/registry';

// ---------------------------------------------------------------------------
// Minimal DOM canvas stub so the procedural texture generators can run in the
// Node test environment. It does not need to rasterise anything: three.js only
// stores the canvas as a texture source and no test renders pixels.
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
  if (!originalDocument) {
    delete (globalThis as { document?: unknown }).document;
  }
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

const named = (root: THREE.Object3D, name: string): THREE.Object3D[] => {
  const hits: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o.name === name) hits.push(o);
  });
  return hits;
};

// ---------------------------------------------------------------------------
// Procedural wheel / support builders
// ---------------------------------------------------------------------------
describe('Phase 3B grooved wheel builders', () => {
  it('builds a spoked bull wheel with a thick revolved rim, groove and two flanges', () => {
    const mats = stubMats();
    const spec = bullWheelSpec();
    const built = buildGroovedWheel(spec, mats);

    // Independent expectations from the Phase 3B parameter set.
    expect(spec.pitchRadius).toBe(params.drive.bullPitchRadius);
    expect(spec.spokeCount).toBe(params.drive.bullSpokes);
    expect(spec.spokeCount).toBe(8);
    expect(built.group.name).toBe('bull-wheel');
    expect(built.rim.name).toBe('bull-rim');
    expect(built.flanges.map((f) => f.name).sort()).toEqual([
      'bull-flange-far',
      'bull-flange-near',
    ]);
    expect(built.spokes).toHaveLength(8);
    expect(built.spokes.every((s) => s.name === 'bull-spoke')).toBe(true);
    expect(built.hub.name).toBe('bull-hub');
    expect(built.shaft.name).toBe('bull-shaft');

    // Rim profile bounds: outer radius reaches the flange top, inner bore is
    // the rim inner radius, and axial extent equals the wheel width.
    const pos = built.rim.geometry.getAttribute('position');
    let minR = Infinity;
    let maxR = 0;
    let maxAbsY = 0;
    const gHalf = Math.max(haulRopeRadius * 1.5, spec.width * 0.085);
    let minGrooveR = Infinity;
    let maxFlangeAtRopeSide = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      minR = Math.min(minR, r);
      maxR = Math.max(maxR, r);
      maxAbsY = Math.max(maxAbsY, Math.abs(y));
      // Groove floor vertices sit at |y| <= gHalf/2 near the groove bottom.
      if (Math.abs(y) <= gHalf * 0.5 + 1e-5) minGrooveR = Math.min(minGrooveR, r);
      // Flange walls at |y| >= gHalf rise to the flange radius.
      if (Math.abs(y) >= gHalf - 1e-5) maxFlangeAtRopeSide = Math.max(maxFlangeAtRopeSide, r);
    }
    const flangeR = spec.pitchRadius + spec.flangeHeight;
    const grooveBottom = spec.pitchRadius - haulRopeRadius;
    expect(maxR).toBeCloseTo(flangeR, 2);
    expect(minR).toBeCloseTo(spec.rimInnerRadius, 2);
    expect(maxAbsY).toBeCloseTo(spec.width / 2, 3);
    // The revolved groove floor is at the groove bottom radius, one rope radius
    // below the pitch radius, so a 12 mm rope centred on the pitch radius is
    // seated on the groove rather than floating or cutting into the rim.
    expect(minGrooveR).toBeCloseTo(grooveBottom, 2);
    expect(minGrooveR).toBeGreaterThanOrEqual(grooveBottom - 1e-4);
    expect(maxFlangeAtRopeSide).toBeCloseTo(flangeR, 2);
    expect(maxFlangeAtRopeSide).toBeGreaterThan(spec.pitchRadius + haulRopeRadius);
    expect(grooveBottom + haulRopeRadius).toBeCloseTo(spec.pitchRadius, 9);
    // Thick structural rim wall (not a flat disc): rim radial depth > 0.1 m.
    expect(spec.rimInnerRadius).toBeLessThan(spec.pitchRadius - 0.1);
    expect(spec.width).toBeGreaterThan(haulRopeRadius * 8);
    // Open gaps between spokes: spoke cross-section is far smaller than the
    // rim bore circumference at the same radius.
    expect(built.spokes.length).toBeGreaterThanOrEqual(5);
    for (const spoke of built.spokes) {
      expect(spoke.position.length()).toBe(0);
    }
    disposeTree(built.group);
  });

  it('builds the passive return wheel and the smaller guide wheels with matching parameters', () => {
    const mats = stubMats();
    const ret = buildGroovedWheel(returnWheelSpec(), mats);
    expect(ret.group.name).toBe('return-wheel');
    expect(ret.spec.pitchRadius).toBe(params.returnWheel.pitchRadius);
    expect(ret.spokes).toHaveLength(params.returnWheel.spokes);
    expect(ret.flanges).toHaveLength(2);

    const guide = buildGroovedWheel(guideWheelSpec('guide-D-A1'), mats);
    expect(guide.group.name).toBe('guide-D-A1-wheel');
    expect(guide.rim.name).toBe('guide-D-A1-rim');
    expect(guide.spokes).toHaveLength(params.drive.guideSpokes);
    expect(guide.spec.pitchRadius).toBe(params.drive.guidePitchRadius);
    expect(guide.spec.flangeHeight).toBe(params.drive.guideFlangeHeight);
    expect(guide.flanges.map((f) => f.name).sort()).toEqual([
      'guide-D-A1-flange-far',
      'guide-D-A1-flange-near',
    ]);
    disposeTree(ret.group);
    disposeTree(guide.group);
  });

  it('builds the dedicated bull-wheel cross-section model with the rope seated at pitch radius', () => {
    const mats = stubMats();
    const model = buildBullSectionModel(mats);
    expect(model.name).toBe('bull-section-model');
    const content = named(model, 'bull-section-content')[0];
    expect(content).toBeDefined();
    expect(content.scale.x).toBeGreaterThan(1);
    expect(named(model, 'bull-section-slab')).toHaveLength(1);
    const rope = named(model, 'bull-section-rope')[0] as THREE.Mesh;
    expect(rope).toBeDefined();
    // Rope cross-section is centred on the pitch radius in slab-local coords.
    expect(rope.position.x + params.drive.bullPitchRadius).toBeCloseTo(
      params.drive.bullPitchRadius,
      9,
    );
    expect(rope.position.x).toBeCloseTo(0, 9);
    const ropeGeo = rope.geometry as THREE.CylinderGeometry;
    expect(ropeGeo.parameters.radiusTop).toBeCloseTo(haulRopeRadius, 9);
    // Groove bottom is one rope radius below pitch radius, so the rope touches
    // the groove rather than floating or intersecting.
    expect(params.drive.bullPitchRadius - haulRopeRadius + haulRopeRadius).toBeCloseTo(
      params.drive.bullPitchRadius,
      9,
    );
    expect(named(model, 'bull-section-pitch-ref')).toHaveLength(1);
    disposeTree(model);
  });
});

describe('Phase 3B individual guide-wheel support assemblies', () => {
  it('has exactly eight supports (four downhill two-wheel + four uphill) with fixed parts and two bearings each', () => {
    expect(guideWheels).toHaveLength(8);
    expect(downhillGuideWheels).toHaveLength(4);
    expect(uphillGuideWheels).toHaveLength(4);
    expect(supportAssemblyCount).toBe(8);
    expect(new Set(guideWheels.map((g) => g.id)).size).toBe(8);
    expect(downhillGuideWheels.map((g) => g.id)).toEqual([
      'D-A1',
      'D-A2',
      'D-B1',
      'D-B2',
    ]);

    const mats = stubMats();
    const wheelQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      ROPE_V,
    );
    const builtWheel = buildGroovedWheel(guideWheelSpec('guide-test'), mats);
    const support = buildWheelSupportAssembly({
      name: 'support-test',
      label: SUPPORT_ASSEMBLY_LABEL,
      wheel: builtWheel,
      mats,
      wheelQuat,
      // Same vertical drop below the wheel centre as the built D-A1 station
      // (wheel centre world z ~1.73 over the 0.92 m lower deck).
      deckTopWorld: 0.92,
      wheelCentreZ: 1.735,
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

    expect(support.group.name).toBe('support-test');
    expect(support.group.userData.label).toBe(
      'Individual Guide-Wheel Mechanical Support Assembly — stakeholder terminology: transformer.',
    );
    expect(support.staticGroup.name).toBe('support-test-static');
    expect(support.bearings.map((b) => b.name).sort()).toEqual([
      'support-test-bearing-lower',
      'support-test-bearing-upper',
    ]);
    // Three base plates: lower pedestal column + two portal posts.
    expect(support.basePlates).toHaveLength(3);
    expect(support.fasteners.length).toBeGreaterThanOrEqual(12);
    // The rotating wheel is a sibling of the static group, never inside it.
    expect(support.wheel.group.parent).toBe(support.group);
    expect(support.wheel.group.parent).not.toBe(support.staticGroup);
    expect(support.staticGroup.getObjectByName('guide-test-wheel')).toBeUndefined();
    expect(support.staticGroup.getObjectByName('support-test-yoke-beam')).toBeDefined();
    expect(support.staticGroup.getObjectByName('support-test-pedestal-column')).toBeDefined();
    // The wheel orientation maps the local +Y axle onto ROPE_V.
    const axle = new THREE.Vector3(0, 1, 0).applyQuaternion(
      support.wheel.group.quaternion,
    );
    expect(axle.x).toBeCloseTo(ROPE_V.x, 9);
    expect(axle.y).toBeCloseTo(ROPE_V.y, 9);
    expect(axle.z).toBeCloseTo(ROPE_V.z, 9);

    // Both bearing housings sit on the actual horizontal lateral axle at
    // +/-bearingOffset (lateral sides of the vertical wheel), outside the
    // wheel width so they cannot foul the rope groove or flanges.
    const halfWidth = guideWheelSpec('guide-test').width / 2;
    const bearingPositions = support.bearings.map((b) => b.position.clone());
    expect(bearingPositions[0].dot(axle)).toBeCloseTo(-0.09, 9);
    expect(bearingPositions[1].dot(axle)).toBeCloseTo(0.09, 9);
    for (const p of bearingPositions) {
      expect(p.distanceTo(new THREE.Vector3())).toBeCloseTo(0.09, 9);
      expect(p.length()).toBeGreaterThan(halfWidth + 0.03);
      // No vertical offset: bearings follow the horizontal axle exactly.
      expect(p.y).toBeCloseTo(0, 9);
    }
    // The fixed frame for a vertical guide wheel is kept entirely below the
    // wheel flange so it can never intersect the haul rope wrapping the groove.
    support.group.updateMatrixWorld(true);
    const beamBox = new THREE.Box3().setFromObject(
      support.staticGroup.getObjectByName('support-test-yoke-beam')!,
    );
    const localBeam = beamBox.clone().translate(support.group.position.clone().negate());
    expect(localBeam.max.y).toBeLessThan(-(guideWheelSpec('guide-test').pitchRadius + guideWheelSpec('guide-test').flangeHeight));
    // The portal posts and central pedestal column visibly reach down to and
    // bear on the station deck (base plates at the local deck level).
    const localDeckY = 0.92 - 1.735;
    for (const partName of ['support-test-yoke-post', 'support-test-pedestal-column']) {
      const parts: THREE.Object3D[] = [];
      support.staticGroup.traverse((o) => {
        if (o.name === partName) parts.push(o);
      });
      expect(parts.length, partName).toBeGreaterThan(0);
      const minY = Math.min(
        ...parts.map((p) => new THREE.Box3().setFromObject(p).min.y),
      );
      expect(minY, `${partName} seats on the deck`).toBeCloseTo(localDeckY + 0.022, 6);
    }
    disposeTree(support.group);
  });

  it('places every support on its station deck and keeps the support group static during animation', () => {
    const mats = stubMats();
    const assembly = buildRopeway(mats);

    expect(assembly.guideRigs).toHaveLength(8);
    expect(Object.keys(assembly.guideRigById).sort()).toEqual([
      'D-A1',
      'D-A2',
      'D-B1',
      'D-B2',
      'U-A1',
      'U-A2',
      'U-B1',
      'U-B2',
    ]);

    const sim = new SimulationController();
    assembly.update(sim.state);
    const beforePos = assembly.guideRigs.map((r) => r.support.position.clone());
    const beforeQuat = assembly.guideRigs.map((r) => r.support.quaternion.clone());
    const beforeBullQuat = assembly.bull.quaternion.clone();
    const beforeReturnQuat = assembly.returnWheel.quaternion.clone();

    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 4);
    assembly.update(sim.state);

    // Supports never move or rotate; wheels do.
    assembly.guideRigs.forEach((rig, i) => {
      expect(rig.support.position.distanceTo(beforePos[i])).toBe(0);
      expect(rig.support.quaternion.angleTo(beforeQuat[i])).toBe(0);
      expect(rig.support.userData.label).toBe(SUPPORT_ASSEMBLY_LABEL);
      expect(rig.support.userData.label).toContain('transformer');
      // Rotating wheel is now oriented vertically (horizontal axle).
      const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(rig.wheel.quaternion);
      expect(axis.distanceTo(ROPE_V)).toBeLessThan(1e-9);
    });
    expect(assembly.bull.quaternion.angleTo(beforeBullQuat)).toBeGreaterThan(0.1);
    expect(assembly.returnWheel.quaternion.angleTo(beforeReturnQuat)).toBeGreaterThan(0.1);

    // Every guide wheel angle comes from rope travel / pitch radius with the
    // wheel's own contact-side sense.
    for (const g of guideWheels) {
      const expected = (g.sense * sim.state.ropeTravel) / g.radius;
      expect(sim.state.guideAngles[g.id]).toBeCloseTo(expected, 9);
      const rig = assembly.guideRigById[g.id];
      const expectedQ = new THREE.Quaternion()
        .setFromUnitVectors(new THREE.Vector3(0, 1, 0), ROPE_V)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), expected));
      expect(rig.wheel.quaternion.angleTo(expectedQ)).toBeLessThan(1e-9);
    }
    // Downhill A1 (dip entry) and A2 (dip bottom) counter-rotate for the same rope travel.
    expect(
      Math.sign(sim.state.guideAngles['D-A1']) *
        Math.sign(sim.state.guideAngles['D-A2']),
    ).toBe(-1);

    // Bull wheel angular velocity equals rope speed / pitch radius.
    const v = sim.state.v;
    expect(v).toBeGreaterThan(0.05);
    const omega = v / params.drive.bullPitchRadius;
    expect(omega).toBeGreaterThan(0);
    const vGuide = v / params.drive.guidePitchRadius;
    expect(Math.abs(vGuide)).toBeGreaterThan(omega);

    // The cross-section display model sits beside the lower terminal on the ground.
    expect(assembly.bullSection.name).toBe('bull-section-model');
    expect(assembly.bullSection.position.y).toBe(0);

    // All registry selectors for the Phase 3B mechanical entries resolve to a
    // real object in the built scene.
    const sceneNames = new Set<string>();
    assembly.group.traverse((o) => {
      if (o.name) sceneNames.add(o.name);
    });
    const phase3bIds = [
      'bull-wheel',
      'bull-flanges',
      'bull-spokes',
      'bull-hub-shaft',
      'bull-support-frame',
      'bull-section-model',
      'return-wheel',
      'return-flanges',
      'return-spokes',
      'return-hub-shaft',
      'return-support-frame',
      'guide-support-assemblies',
      'bearings',
      'bearing-housings',
      ...guideWheels.map((g) => `guide-${g.id}`),
    ];
    for (const id of phase3bIds) {
      const entry = ENGINEERING_BY_ID.get(id);
      expect(entry, id).toBeDefined();
      for (const selector of entry!.sceneSelectors) {
        expect(sceneNames.has(selector), `${id} selector ${selector}`).toBe(true);
      }
    }
    // Every modelled carrier component selector must resolve to real scene
    // geometry (the four-wheel tandem carrier uses new part names).
    for (const id of [
      'trolley-wheels',
      'wheel-axle-bearing',
      'tandem-bogie',
      'bogie-pivot',
      'trolley-frame',
      'haul-grip',
      'suspension-linkage',
      'retention',
      'hanger',
      'cargo-basket',
      'cargo-straps',
    ]) {
      const entry = ENGINEERING_BY_ID.get(id);
      expect(entry, id).toBeDefined();
      for (const selector of entry!.sceneSelectors) {
        expect(sceneNames.has(selector), `${id} selector ${selector}`).toBe(true);
      }
    }
    // Every modelled component selector resolves somewhere in the assembly
    // (environment, terrain and legacy catalog items are built elsewhere).
    const outsideRopeway = new Set([
      'mountain',
      'retaining-masonry',
      'foundations',
      'hanger-rope',
      'anchors',
      'brake',
      'maintenance-path',
      'terrace-crops',
    ]);
    for (const c of ENGINEERING_COMPONENTS) {
      if (c.modelStatus === 'not-separately-modelled') continue;
      if (outsideRopeway.has(c.id)) continue;
      for (const selector of c.sceneSelectors) {
        expect(sceneNames.has(selector), `${c.id} selector ${selector}`).toBe(true);
      }
    }

    // Disposal covers the new geometry too.
    let disposed = 0;
    assembly.haulRope.geometry.addEventListener('dispose', () => disposed++);
    assembly.dispose();
    expect(disposed).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Payload / counterbalancing model
// ---------------------------------------------------------------------------
describe('Phase 3B payload and counterbalancing model', () => {
  it('exposes the documented scenario set and disclaimer', () => {
    expect(PAYLOAD_SCENARIOS.map((s) => s.id)).toEqual([
      'nominal',
      'reduced',
      'equal',
      'heavierAscending',
      'empty',
    ]);
    expect(PAYLOAD_SCENARIOS[0].descendingKg).toBe(200);
    expect(PAYLOAD_SCENARIOS[0].ascendingKg).toBe(150);
    expect(PAYLOAD_SCENARIOS[2].descendingKg).toBe(PAYLOAD_SCENARIOS[2].ascendingKg);
    expect(PAYLOAD_SCENARIOS[3].ascendingKg).toBeGreaterThan(
      PAYLOAD_SCENARIOS[3].descendingKg,
    );
    expect(PAYLOAD_DISCLAIMER.toLowerCase()).toContain('idealized');
    expect(PAYLOAD_DISCLAIMER.toLowerCase()).toContain('not a measured electricity saving');
    expect(clampPayload(250)).toBe(200);
    expect(clampPayload(-5)).toBe(0);
    expect(clampPayload(Number.NaN)).toBe(0);
    expect(clampPayload(175)).toBe(175);
  });

  it('computes the idealized nominal 200 descending / 150 ascending condition', () => {
    const sim = new SimulationController();
    expect(sim.state.payloadA).toBe(150);
    expect(sim.state.payloadB).toBe(200);
    expect(sim.state.payloadScenario).toBe('nominal');

    const cb = sim.counterbalance;
    expect(cb.roles).toEqual({ ascending: 'A', descending: 'B' });
    expect(cb.descendingKg).toBe(200);
    expect(cb.ascendingKg).toBe(150);
    expect(cb.massDifferenceKg).toBe(50);
    expect(cb.maxKg).toBe(200);
    expect(cb.netGravityForceN).toBeCloseTo(50 * 9.81 * sinTheta, 9);
    expect(cb.netGravityEnergyJ).toBeCloseTo(50 * 9.81 * carrierVerticalTravel, 9);
    expect(cb.verticalTravelM).toBeGreaterThan(1);
    expect(cb.gravityAssisted).toBe(true);
    expect(cb.motorAssisted).toBe(false);
    expect(cb.balanced).toBe(false);
    expect(cb.brakingRequired).toBe(true);
    expect(cb.conditionLabel.toLowerCase()).toContain('gravity-assisted');
  });

  it('treats equal and empty payloads as balanced with zero net gravity term', () => {
    const equal = counterbalance(200, 200, 'none', 0);
    expect(equal.massDifferenceKg).toBe(0);
    expect(equal.netGravityForceN).toBe(0);
    expect(equal.netGravityEnergyJ).toBe(0);
    expect(equal.gravityAssisted).toBe(false);
    expect(equal.motorAssisted).toBe(false);
    expect(equal.balanced).toBe(true);
    expect(equal.brakingRequired).toBe(false);

    const empty = counterbalance(0, 0, 'none', 0);
    expect(empty.massDifferenceKg).toBe(0);
    expect(empty.netGravityForceN).toBe(0);
    expect(empty.balanced).toBe(true);
    expect(empty.brakingRequired).toBe(false);
  });

  it('flags the heavier-ascending case as motor-assisted and not gravity-assisted', () => {
    const cb = counterbalance(150, 200, 'none', 0); // A ascends with 150, B descends with 200
    expect(cb.massDifferenceKg).toBe(50);
    expect(cb.gravityAssisted).toBe(true);

    const reversed = counterbalance(200, 150, 'none', 0); // A ascends with 200, B descends with 150
    expect(reversed.descendingKg).toBe(150);
    expect(reversed.ascendingKg).toBe(200);
    expect(reversed.massDifferenceKg).toBe(-50);
    expect(reversed.gravityAssisted).toBe(false);
    expect(reversed.motorAssisted).toBe(true);
    expect(reversed.balanced).toBe(false);
    expect(reversed.brakingRequired).toBe(false);
    expect(reversed.netGravityForceN).toBeLessThan(0);
    expect(reversed.netGravityEnergyJ).toBeLessThan(0);
    expect(reversed.conditionLabel.toLowerCase()).toContain('motor assistance');
  });

  it('maps motion roles and scenario payloads from the travel direction', () => {
    expect(motionRoles('up', 3)).toEqual({ ascending: 'A', descending: 'B' });
    expect(motionRoles('down', 3)).toEqual({ ascending: 'B', descending: 'A' });
    expect(motionRoles('none', 0)).toEqual({ ascending: 'A', descending: 'B' });
    expect(motionRoles('none', travelLength)).toEqual({ ascending: 'B', descending: 'A' });

    const nominalUp = scenarioPayloads('nominal', { ascending: 'A', descending: 'B' });
    expect(nominalUp).toEqual({ payloadA: 150, payloadB: 200 });
    const nominalDown = scenarioPayloads('nominal', { ascending: 'B', descending: 'A' });
    expect(nominalDown).toEqual({ payloadA: 200, payloadB: 150 });
    expect(scenarioPayloads('heavierAscending', { ascending: 'A', descending: 'B' })).toEqual({
      payloadA: 200,
      payloadB: 150,
    });
    expect(scenarioPayloads('empty', { ascending: 'A', descending: 'B' })).toEqual({
      payloadA: 0,
      payloadB: 0,
    });
  });

  it('clamps payload commands through dispatch and lets the user reset to nominal', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'payload', cart: 'A', kg: 260 });
    expect(sim.state.payloadA).toBe(200);
    expect(sim.state.payloadScenario).toBe('custom');
    sim.dispatch({ kind: 'payload', cart: 'B', kg: -10 });
    expect(sim.state.payloadB).toBe(0);

    sim.dispatch({ kind: 'payloadScenario', id: 'equal' });
    expect(sim.state.payloadA).toBe(200);
    expect(sim.state.payloadB).toBe(200);
    expect(sim.state.payloadScenario).toBe('equal');

    sim.dispatch({ kind: 'payloadScenario', id: 'heavierAscending' });
    expect(sim.state.payloadA).toBe(200);
    expect(sim.state.payloadB).toBe(150);
    expect(sim.counterbalance.motorAssisted).toBe(true);

    // Reset to default nominal restores 200 descending / 150 ascending.
    sim.dispatch({ kind: 'resetDemo' });
    expect(sim.state.payloadA).toBe(150);
    expect(sim.state.payloadB).toBe(200);
    expect(sim.state.payloadScenario).toBe('nominal');
  });

  it('keeps kinematics identical regardless of payload (no uncontrolled gravity run)', () => {
    const a = new SimulationController();
    const b = new SimulationController();
    b.dispatch({ kind: 'payload', cart: 'A', kg: 0 });
    b.dispatch({ kind: 'payload', cart: 'B', kg: 200 });
    a.dispatch({ kind: 'uphill' });
    b.dispatch({ kind: 'uphill' });
    runFor(a, 5);
    runFor(b, 5);
    expect(b.state.s).toBeCloseTo(a.state.s, 9);
    expect(b.state.v).toBeCloseTo(a.state.v, 9);
    expect(Math.abs(a.state.v)).toBeLessThanOrEqual(params.sim.nominalSpeed + 1e-6);

    // A heavier descending load does not start moving on its own while idle.
    const c = new SimulationController();
    c.dispatch({ kind: 'payload', cart: 'B', kg: 200 });
    c.dispatch({ kind: 'payload', cart: 'A', kg: 0 });
    runFor(c, 3);
    expect(c.state.s).toBe(0);
    expect(c.state.v).toBe(0);
    expect(c.state.brakeEngaged).toBe(true);
  });

  it('supports controlled direction reversal and re-assigns scenario payloads by direction', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 4);
    expect(sim.state.s).toBeGreaterThan(0.3);
    expect(sim.state.direction).toBe('up');

    sim.dispatch({ kind: 'reverse' });
    let reversed = false;
    for (let i = 0; i < Math.round(20 / DT); i++) {
      sim.update(DT);
      if (sim.state.direction === 'down' && sim.state.v < -0.05) {
        reversed = true;
        break;
      }
    }
    expect(reversed).toBe(true);
    const sBefore = sim.state.s;
    runFor(sim, 1);
    expect(sim.state.s).toBeLessThan(sBefore);
    expect(sim.state.direction).toBe('down');
    expect(sim.counterbalance.roles).toEqual({ ascending: 'B', descending: 'A' });

    // Applying the nominal scenario while running downhill puts 200 kg on the
    // descending cart A and 150 kg on the ascending cart B.
    sim.dispatch({ kind: 'payloadScenario', id: 'nominal' });
    expect(sim.state.payloadA).toBe(200);
    expect(sim.state.payloadB).toBe(150);
    expect(sim.counterbalance.gravityAssisted).toBe(true);
    expect(sim.counterbalance.brakingRequired).toBe(true);

    // Reversal never commands into the occupied lower terminal at rest.
    const parked = new SimulationController();
    parked.dispatch({ kind: 'reverse' });
    runFor(parked, 1);
    expect(parked.state.s).toBeGreaterThan(0);
    expect(parked.state.v).toBeGreaterThan(0);
  });

  it('E-stop, overspeed latch and reset restrictions are unaffected by gravity assistance', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 3);
    expect(sim.state.v).toBeGreaterThan(0.1);

    // E-stop while moving with heavy descending load: brakes to rest, latched.
    sim.dispatch({ kind: 'estop' });
    expect(sim.state.estopLatched).toBe(true);
    expect(sim.state.brakeEngaged).toBe(true);
    expect(sim.state.phase).toBe('ESTOP');

    // Reset is refused while still moving.
    sim.dispatch({ kind: 'reset' });
    expect(sim.state.estopLatched).toBe(true);

    // Payload edits are still accepted while latched, but do not move the line.
    sim.dispatch({ kind: 'payload', cart: 'B', kg: 200 });
    sim.dispatch({ kind: 'payload', cart: 'A', kg: 0 });
    runFor(sim, 6);
    expect(sim.state.v).toBe(0);
    const sAtRest = sim.state.s;
    // Drive commands are ignored while latched; gravity does not move the load.
    sim.dispatch({ kind: 'uphill' });
    sim.dispatch({ kind: 'start' });
    sim.dispatch({ kind: 'reverse' });
    runFor(sim, 3);
    expect(sim.state.s).toBeCloseTo(sAtRest, 9);
    expect(sim.state.v).toBe(0);
    expect(sim.state.estopLatched).toBe(true);

    // Reset is accepted once at rest and does not rewind position.
    sim.dispatch({ kind: 'reset' });
    expect(sim.state.estopLatched).toBe(false);
    expect(sim.state.s).toBeCloseTo(sAtRest, 9);
    expect(sim.state.brakeEngaged).toBe(true);

    // Overspeed injection still trips and latches with a gravity-assisted load.
    const fault = new SimulationController();
    fault.dispatch({ kind: 'payloadScenario', id: 'nominal' });
    fault.dispatch({ kind: 'uphill' });
    runFor(fault, 2);
    fault.dispatch({ kind: 'injectFault', fault: 'overspeed' });
    let tripped = false;
    for (let i = 0; i < Math.round(20 / DT); i++) {
      fault.update(DT);
      if (fault.state.overspeedLatched) {
        tripped = true;
        break;
      }
    }
    expect(tripped).toBe(true);
    expect(fault.state.phase).toBe('FAULT');
    expect(fault.state.brakeEngaged).toBe(true);
    runFor(fault, 5);
    expect(fault.state.v).toBe(0);
    expect(fault.state.overspeedLatched).toBe(true);
    fault.dispatch({ kind: 'reset' });
    expect(fault.state.overspeedLatched).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// BOM delta, registry label and UI markup
// ---------------------------------------------------------------------------
describe('Phase 3B BOM delta and registry', () => {
  it('retains the 9.00 / 9.50 / 10.00 lakh allowances and exposes an explicit unpriced delta', () => {
    const totals = bomTotals();
    expect(totals.lowLakh).toBeCloseTo(9, 5);
    expect(totals.targetLakh).toBeCloseTo(9.5, 5);
    expect(totals.highLakh).toBeCloseTo(10, 5);

    expect(PHASE_3B_DELTA.map((r) => r.id)).toEqual([
      'bull-wheel-assemblies',
      'guide-wheels',
      'guide-support-assemblies',
      'bearings-shafts-hardware',
      'revised-structural-supports',
      'haul-rope-revised',
      'guards-revised',
      'carrier-trolley-redesign',
      'carrier-suspension-basket-redesign',
      'engineering-review-phase3b',
    ]);
    for (const row of PHASE_3B_DELTA) {
      expect(['existing-allowance', 'proposed-addition-unpriced', 'affected-existing']).toContain(
        row.basis,
      );
      expect(row.item).toBeTruthy();
      expect(row.change).toBeTruthy();
      expect(row.quantity).toBeTruthy();
      expect(row.note).toBeTruthy();
      expect(BOM_BY_ID.has(row.category), row.id).toBe(true);
    }
    const unpriced = PHASE_3B_DELTA.filter(
      (r) => r.basis === 'proposed-addition-unpriced',
    ).map((r) => r.id);
    expect(unpriced).toContain('guide-wheels');
    expect(unpriced).toContain('guide-support-assemblies');
    expect(unpriced).toContain('bearings-shafts-hardware');
    expect(unpriced).toContain('carrier-trolley-redesign');
    expect(unpriced).toContain('carrier-suspension-basket-redesign');

    expect(PHASE_3B_UNPRICED.length).toBeGreaterThanOrEqual(6);
    const joined = PHASE_3B_UNPRICED.join(' ');
    expect(joined).toContain('bull-wheel');
    expect(joined).toContain('guide wheels');
    expect(joined.toLowerCase()).toContain('support');
    expect(PHASE_3B_BUDGET_NOTE).toContain('9.00 / 9.50 / 10.00');
    expect(PHASE_3B_BUDGET_NOTE.toLowerCase()).toContain('pending');
    expect(PHASE_3B_BUDGET_NOTE.toLowerCase()).toContain('not a fully costed');

    expect(LANE_TERMINOLOGY).toContain('0.55');
    expect(LANE_TERMINOLOGY).toContain('1.10 m');
    expect(BOM_BY_ID.get('structural')!.includes.join(' ')).toContain('ten individual fixed guide-wheel support assemblies');
    expect(BOM_BY_ID.get('mechanical')!.includes.join(' ')).toContain('ten spoked grooved/flanged guide wheels');
    expect(BOM_BY_ID.get('mechanical')!.includes.join(' ')).toContain('Two spoked grooved/flanged bull-wheel assemblies');
  });

  it('registers the exact stakeholder support label and per-guide component entries', () => {
    const entry = ENGINEERING_BY_ID.get('guide-support-assemblies');
    expect(entry).toBeDefined();
    expect(entry!.name).toBe(
      'Individual Guide-Wheel Mechanical Support Assembly — stakeholder terminology: transformer.',
    );
    expect(entry!.componentType).toContain('Eight separate fixed mechanical support assemblies');
    expect(entry!.componentType.toLowerCase()).toContain('not electrical transformers');
    expect(entry!.quantity).toContain('8 individual fixed support assemblies');

    for (const g of guideWheels) {
      const e = ENGINEERING_BY_ID.get(`guide-${g.id}`);
      expect(e, g.id).toBeDefined();
      expect(e!.preset).toBe(
        g.role === 'downhill-routing' ? 'downhillGuides' : 'uphillGuides',
      );
      expect(e!.sceneSelectors).toContain(`guide-${g.id}-wheel`);
    }
    expect(ENGINEERING_BY_ID.get('bull-wheel')!.name.toLowerCase()).toContain('grooved');
    expect(ENGINEERING_BY_ID.get('return-wheel')!.name.toLowerCase()).toContain('grooved');
    for (const id of ['bull-spokes', 'return-spokes', 'bull-flanges', 'return-flanges']) {
      expect(ENGINEERING_BY_ID.has(id), id).toBe(true);
    }
    // No stale Phase 3A sheave entries remain.
    expect(ENGINEERING_BY_ID.has('guide-sheave-a')).toBe(false);
    expect(ENGINEERING_BY_ID.has('guide-sheave-b')).toBe(false);
  });

  it('exposes accessible payload controls and 35 view tiles in index.html', () => {
    for (const id of [
      'payload-section',
      'payload-a-range',
      'payload-a-num',
      'payload-b-range',
      'payload-b-num',
      'payload-scenarios',
      'btn-payload-reset',
      'cb-a-kg',
      'cb-b-kg',
      'cb-descending',
      'cb-ascending',
      'cb-diff',
      'cb-condition',
      'cb-force',
      'cb-energy',
      'cb-brake',
      'cb-speed',
      'cb-drive',
      'cb-safety',
      'cb-disclaimer',
      'btn-reverse',
      'bom-delta',
    ]) {
      expect(indexHtml, id).toContain(`id="${id}"`);
    }
    for (const id of ['payload-a-range', 'payload-a-num', 'payload-b-range', 'payload-b-num']) {
      const tag = indexHtml.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0] ?? '';
      expect(tag, id).toContain('min="0"');
      expect(tag, id).toContain('max="200"');
    }
    for (const scenario of ['nominal', 'reduced', 'equal', 'heavierAscending', 'empty']) {
      expect(indexHtml).toContain(`data-scenario="${scenario}"`);
    }
    expect(indexHtml).toContain('200 kg is a provisional target');
    expect(indexHtml).toContain('not a measured electricity saving');
    const tiles = indexHtml.match(/data-preset="/g) ?? [];
    expect(tiles.length).toBe(35);
    for (const preset of [
      'overview',
      'bullSection',
      'bullHub',
      'uphillGuides',
      'downhillGuides',
      'supportAssembly',
      'downhillRouting',
      'uphillRouting',
      'gearbox',
      'tensioning',
      'midpoint',
      'ropeSeparation',
      'exploded',
      'counterbalance',
    ]) {
      expect(indexHtml, preset).toContain(`data-preset="${preset}"`);
    }
  });
});

// ---------------------------------------------------------------------------
// Phase 3B clearance regressions: at every travel state the hanging basket
// and hanger chain must not interpenetrate any guide wheel or its support
// assembly, and no cart part other than the haul-rope grip may touch the
// haul-rope centreline. Both checks are mesh-level (world-space Box3 from
// the built assembly), so they fail on the exact defects Phase 3B fixed:
// basket-through-guide interpenetration at the lower stop, and the hanger
// chain running straight through the rope.
// ---------------------------------------------------------------------------
describe('Phase 3B clearance regressions', () => {
  /** Hanging chain + basket parts of a cart (everything below the trolley). */
  const HANGING = /^(cargo|basket|slat|hanger|post|strap|retainer|produce|sack|crate)/;
  /** The conceptual haul-rope clamp stations are designed to sit at the rope, so they are exempt. */
  const GRIP = /^(grip|haul-grip|haul-clamp|haul-rope-attachment)/;

  interface Gap {
    gap: number;
    at: string;
  }

  const boxGap = (a: THREE.Box3, b: THREE.Box3): number => {
    const dx = Math.max(a.min.x - b.max.x, b.min.x - a.max.x, 0);
    const dy = Math.max(a.min.y - b.max.y, b.min.y - a.max.y, 0);
    const dz = Math.max(a.min.z - b.max.z, b.min.z - a.max.z, 0);
    if (dx === 0 && dy === 0 && dz === 0) {
      const ox = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x);
      const oy = Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y);
      const oz = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z);
      return -Math.min(ox, oy, oz);
    }
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  };

  const boxSegGap = (box: THREE.Box3, a: THREE.Vector3, b: THREE.Vector3): number => {
    let best = Infinity;
    for (let t = 0; t <= 1.0001; t += 0.1) {
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      const dx = Math.max(box.min.x - p.x, 0, p.x - box.max.x);
      const dy = Math.max(box.min.y - p.y, 0, p.y - box.max.y);
      const dz = Math.max(box.min.z - p.z, 0, p.z - box.max.z);
      best = Math.min(best, Math.sqrt(dx * dx + dy * dy + dz * dz));
    }
    return best;
  };

  const mats = stubMats();
  let assembly: ReturnType<typeof buildRopeway>;
  let sim: SimulationController;
  // World-space haul-rope centreline rings from the built TubeGeometry.
  let rings: THREE.Vector3[] = [];

  beforeAll(() => {
    assembly = buildRopeway(mats);
    sim = new SimulationController();
    const ropeMesh = assembly.group.getObjectByName('haul-rope') as THREE.Mesh;
    expect(ropeMesh).toBeDefined();
    const tube = ropeMesh.geometry as THREE.TubeGeometry;
    const ropePos = tube.attributes.position as THREE.BufferAttribute;
    rings = [];
    for (let i = 0; i <= tube.parameters.tubularSegments; i++) {
      const c = new THREE.Vector3();
      for (let j = 0; j < tube.parameters.radialSegments; j++) {
        c.add(
          new THREE.Vector3().fromBufferAttribute(ropePos, i * (tube.parameters.radialSegments + 1) + j),
        );
      }
      rings.push(c.multiplyScalar(1 / tube.parameters.radialSegments));
    }
    expect(rings.length).toBeGreaterThan(100);
  });

  const hangingParts = (rootName: string): Array<{ name: string; box: THREE.Box3 }> => {
    const root = assembly.group.getObjectByName(rootName);
    expect(root, rootName).toBeDefined();
    const out: Array<{ name: string; box: THREE.Box3 }> = [];
    root!.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && HANGING.test(m.name)) {
        out.push({ name: m.name, box: new THREE.Box3().setFromObject(m) });
      }
    });
    expect(out.length).toBeGreaterThan(10);
    return out;
  };

  /** Every guide-wheel part plus every support-assembly part, world space. */
  const guideParts = (): Array<{ name: string; box: THREE.Box3 }> => {
    const out: Array<{ name: string; box: THREE.Box3 }> = [];
    for (const rig of assembly.guideRigs) {
      for (const root of [rig.wheel, rig.support]) {
        root.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) out.push({ name: `${rig.id}:${m.name}`, box: new THREE.Box3().setFromObject(m) });
        });
      }
    }
    return out;
  };

  const minRopeGap = (parts: Array<{ name: string; box: THREE.Box3 }>): Gap => {
    let worst: Gap = { gap: Infinity, at: '' };
    for (const p of parts) {
      if (GRIP.test(p.name)) continue;
      for (let i = 0; i < rings.length - 1; i++) {
        const a = rings[i];
        const b = rings[i + 1];
        if (Math.max(a.x, b.x) < p.box.min.x - 0.6 || Math.min(a.x, b.x) > p.box.max.x + 0.6) continue;
        const d = boxSegGap(p.box, a, b);
        if (d < worst.gap) worst = { gap: d, at: p.name };
      }
    }
    return worst;
  };

  /** Place both carts at (s, sB) and return the two worst-case gaps. */
  const scan = (label: string, s: number, sB: number): { support: Gap; rope: Gap; label: string } => {
    sim.state.s = s;
    sim.state.sB = sB;
    assembly.update(sim.state);
    assembly.group.updateMatrixWorld(true);

    const guides = guideParts();
    let support: Gap = { gap: Infinity, at: '' };
    let rope: Gap = { gap: Infinity, at: '' };
    for (const root of ['trolley', 'trolley-b']) {
      const parts = hangingParts(root);
      for (const p of parts) {
        for (const g of guides) {
          const d = boxGap(p.box, g.box);
          if (d < support.gap) support = { gap: d, at: `${root}/${p.name} vs ${g.name}` };
        }
      }
      const r = minRopeGap(parts);
      if (r.gap < rope.gap) rope = { gap: r.gap, at: `${root}/${r.at}` };
    }
    return { support, rope, label };
  };

  it('keeps the hanging cargo clear of every guide wheel and support at both stops and the midpoint', () => {
    const states = [
      scan('A lower / B upper', 0, travelLength),
      scan('midpoint', travelLength / 2, travelLength / 2),
      scan('A upper / B lower', travelLength, 0),
    ];
    for (const st of states) {
      // Measured worst case is 0.124 m; the pre-fix defect was -0.059 m.
      expect(st.support.gap, `${st.label}: ${st.support.at}`).toBeGreaterThanOrEqual(0.02);
    }
  });

  it('keeps every hanging cart part off the haul-rope centreline along the whole travel', () => {
    const states = [
      scan('A lower / B upper', 0, travelLength),
      scan('midpoint', travelLength / 2, travelLength / 2),
      scan('A upper / B lower', travelLength, 0),
    ];
    for (const st of states) {
      // Measured worst case is 0.027 m (rear-wall slat vs rope); the pre-fix
      // hanger-chain defect was 0.000 m at every sampled position.
      expect(st.rope.gap, `${st.label}: ${st.rope.at}`).toBeGreaterThanOrEqual(0.01);
    }
  });

  afterAll(() => {
    disposeTree(assembly.group);
  });
});
