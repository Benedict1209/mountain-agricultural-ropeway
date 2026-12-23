import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import indexHtml from '../index.html?raw';
import { params } from '../src/config/parameters';
import {
  loop,
  planeDistance,
  trackAtS,
  trackLocal,
  travelLength,
} from '../src/config/derived';
import { sampleLoop } from '../src/simulation/loop';
import { SimulationController } from '../src/simulation/SimulationController';
import { disposeTree } from '../src/scene/dispose';
import { haulRopeFlowOffset } from '../src/scene/ropeFlow';

const DT = 1 / 60;

const run = (sim: SimulationController, seconds: number, dt = DT): void => {
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) sim.update(dt);
};

const timeToArrival = (scale: number, dt = DT): number => {
  const sim = new SimulationController();
  sim.dispatch({ kind: 'speed', scale });
  sim.dispatch({ kind: 'uphill' });
  let t = 0;
  while (sim.state.phase !== 'UPPER_ARRIVAL' && t < 400) {
    sim.update(dt);
    t += dt;
  }
  return t;
};

describe('H1 — time scaling is coherent', () => {
  it('keeps the monitored speed continuous across a mid-run preset change and never trips', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'uphill' });
    run(sim, 3);
    expect(sim.state.overspeedLatched).toBe(false);
    const monitoredBefore = sim.monitoredSpeed;
    const vBefore = sim.state.v;
    expect(monitoredBefore).toBeGreaterThan(0.15);
    expect(vBefore).toBeGreaterThan(params.sim.nominalSpeed);

    sim.dispatch({ kind: 'speed', scale: 1 });
    // The state speed must be re-based so the physical (monitored) speed is unchanged.
    expect(sim.monitoredSpeed).toBeCloseTo(monitoredBefore, 9);
    expect(sim.state.v).toBeCloseTo(monitoredBefore, 9);

    run(sim, 5);
    expect(sim.state.overspeedLatched).toBe(false);
    expect(sim.state.phase).not.toBe('FAULT');
    expect(sim.state.overspeedTripCount).toBe(0);
  });

  it('scales the full travel time exactly with the speed preset', () => {
    const t1 = timeToArrival(1);
    expect(t1).toBeGreaterThan(10);
    for (const scale of [0.5, 2, 4]) {
      const t = timeToArrival(scale);
      const rel = Math.abs(t * scale - t1) / t1;
      expect(rel, `scale ${scale}: t=${t.toFixed(2)} s vs t1=${t1.toFixed(2)} s`).toBeLessThan(0.02);
    }
  });

  it('gives the same arrival time at 4x regardless of the integration step', () => {
    const coarse = timeToArrival(4, 1 / 60);
    const fine = timeToArrival(4, 1 / 240);
    expect(Math.abs(coarse - fine) / fine).toBeLessThan(0.01);
  });

  it('rejects invalid speed scales without poisoning the state', () => {
    const sim = new SimulationController();
    for (const bad of [0, -2, Number.NaN, Number.POSITIVE_INFINITY, 1e9]) {
      sim.dispatch({ kind: 'speed', scale: bad });
      expect(Number.isFinite(sim.state.speedScale)).toBe(true);
      expect(sim.state.speedScale).toBeGreaterThanOrEqual(0.5);
      expect(sim.state.speedScale).toBeLessThanOrEqual(4);
    }
    expect(Number.isFinite(sim.monitoredSpeed)).toBe(true);
    sim.dispatch({ kind: 'speed', scale: 1 });
    sim.dispatch({ kind: 'uphill' });
    run(sim, 3);
    expect(sim.state.overspeedLatched).toBe(false);
    expect(Number.isFinite(sim.state.v)).toBe(true);
    expect(sim.state.message).not.toContain('NaN');
  });
});

describe('H2 — resets and latches are safe', () => {
  it('Reset demo refuses to teleport a moving machine', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    run(sim, 2);
    expect(Math.abs(sim.state.v)).toBeGreaterThan(0.1);
    const s = sim.state.s;
    const v = sim.state.v;
    sim.dispatch({ kind: 'resetDemo' });
    expect(sim.state.s).toBeCloseTo(s, 9);
    expect(sim.state.v).toBeCloseTo(v, 9);
    expect(sim.state.message.toLowerCase()).toContain('refused');
  });

  it('Reset demo refuses while an overspeed fault is still braking, and works once settled', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    run(sim, 2);
    sim.dispatch({ kind: 'injectFault', fault: 'overspeed' });
    let braking = false;
    for (let i = 0; i < 60 * 20; i++) {
      sim.update(DT);
      if (sim.state.overspeedLatched && Math.abs(sim.state.v) > 0.05) {
        braking = true;
        break;
      }
    }
    expect(braking).toBe(true);
    const s = sim.state.s;
    const v = sim.state.v;
    sim.dispatch({ kind: 'resetDemo' });
    expect(sim.state.overspeedLatched).toBe(true);
    expect(sim.state.s).toBeCloseTo(s, 9);
    expect(sim.state.v).toBeCloseTo(v, 9);

    // Once the emergency brake has brought it to rest the demo reset is allowed.
    run(sim, 5);
    expect(sim.state.v).toBe(0);
    sim.dispatch({ kind: 'resetDemo' });
    expect(sim.state.overspeedLatched).toBe(false);
    expect(sim.state.estopLatched).toBe(false);
    expect(sim.state.overspeedTripCount).toBe(0);
    expect(sim.state.s).toBe(0);
    expect(sim.state.sB).toBeCloseTo(travelLength, 9);
    expect(sim.state.phase).toBe('IDLE');
  });

  it('Safety reset is refused until the machine is at rest', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    run(sim, 1);
    expect(sim.state.v).toBeGreaterThan(0.1);
    sim.dispatch({ kind: 'estop' });
    const dt = 1 / 240;
    let guard = 0;
    // Land inside the moving band just above the rest threshold.
    while (Math.abs(sim.state.v) > 0.02 && guard++ < 2000) sim.update(dt);
    const vMid = Math.abs(sim.state.v);
    expect(vMid).toBeGreaterThan(params.sim.restSpeed);
    const s = sim.state.s;
    sim.dispatch({ kind: 'reset' });
    expect(sim.state.message).toContain('refused');
    expect(sim.state.estopLatched).toBe(true);
    expect(sim.state.s).toBeCloseTo(s, 9);

    while (Math.abs(sim.state.v) > 1e-9 && guard++ < 4000) sim.update(dt);
    sim.dispatch({ kind: 'reset' });
    expect(sim.state.estopLatched).toBe(false);
    expect(sim.state.phase).toBe('STOPPED');
  });

  it('reset and demo reset use the monitored speed at every preset', () => {
    // 0.5x: state v 0.0095 is below the raw threshold but the monitored speed
    // is 0.019 m/s, almost twice the 0.01 m/s rest limit - both resets refuse.
    const slow = new SimulationController();
    slow.dispatch({ kind: 'speed', scale: 0.5 });
    slow.state.v = 0.0095;
    slow.state.s = 2;
    slow.dispatch({ kind: 'reset' });
    expect(slow.state.message).toContain('refused');
    expect(slow.state.s).toBe(2);
    slow.dispatch({ kind: 'resetDemo' });
    expect(slow.state.message).toContain('refused');
    expect(slow.state.s).toBe(2);

    // 4x: the same magnitude of state speed is only 0.0075 m/s monitored, so
    // the machine is at rest and the reset is accepted.
    const fast = new SimulationController();
    fast.dispatch({ kind: 'speed', scale: 4 });
    fast.state.v = 0.03;
    fast.dispatch({ kind: 'reset' });
    expect(fast.state.message).not.toContain('refused');
  });

  it('ignores a non-finite frame delta', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    run(sim, 0.5);
    const before = { s: sim.state.s, v: sim.state.v, elapsed: sim.state.elapsed };
    sim.update(Number.NaN);
    sim.update(Number.POSITIVE_INFINITY);
    sim.update(Number.NEGATIVE_INFINITY);
    expect(Number.isFinite(sim.state.elapsed)).toBe(true);
    expect(Number.isFinite(sim.state.s)).toBe(true);
    expect(Number.isFinite(sim.state.v)).toBe(true);
    expect(sim.state.s).toBeCloseTo(before.s, 12);
    expect(sim.state.v).toBeCloseTo(before.v, 12);
    sim.update(DT);
    expect(sim.state.s).toBeGreaterThan(before.s);
  });

  it('honours Emergency stop while an overspeed latch is set', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    run(sim, 2);
    sim.dispatch({ kind: 'injectFault', fault: 'overspeed' });
    run(sim, 8);
    expect(sim.state.overspeedLatched).toBe(true);
    expect(sim.state.v).toBe(0);
    sim.dispatch({ kind: 'estop' });
    expect(sim.state.estopLatched).toBe(true);
    expect(sim.state.phase).toBe('ESTOP');
    expect(sim.state.message).toContain('EMERGENCY STOP');
  });

  it('validates speed selection while latched', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'estop' });
    run(sim, 1);
    sim.dispatch({ kind: 'speed', scale: 0 });
    expect(sim.state.speedScale).toBeGreaterThanOrEqual(0.5);
    sim.dispatch({ kind: 'speed', scale: Number.NaN });
    expect(Number.isFinite(sim.state.speedScale)).toBe(true);
    sim.dispatch({ kind: 'reset' });
    expect(Number.isFinite(sim.monitoredSpeed)).toBe(true);
    sim.dispatch({ kind: 'uphill' });
    run(sim, 2);
    expect(Number.isFinite(sim.state.v)).toBe(true);
  });

  it('internal reset helpers enforce the same motion guard as dispatch', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    run(sim, 2);
    const s = sim.state.s;
    const v = sim.state.v;
    const internal = sim as unknown as { reset: () => void; resetDemo: () => void };
    internal.resetDemo();
    expect(sim.state.s).toBeCloseTo(s, 9);
    expect(sim.state.v).toBeCloseTo(v, 9);
    internal.reset();
    expect(Math.abs(sim.state.v)).toBeGreaterThan(0.05);
  });
});

describe('M1 — dwell and auto demonstration', () => {
  it('a drive command issued during the auto dwell takes effect at once', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'auto', enabled: true });
    let guard = 0;
    while (sim.state.phase !== 'UPPER_ARRIVAL' && guard++ < 60 * 120) sim.update(DT);
    expect(sim.state.dwellRemaining).toBeGreaterThan(0);
    sim.dispatch({ kind: 'downhill' });
    expect(sim.state.dwellRemaining).toBe(0);
    run(sim, 1);
    expect(sim.state.v).toBeLessThan(0);
    expect(sim.state.s).toBeLessThan(travelLength);
  });

  it('auto demonstration started at the upper terminal descends instead of deadlocking', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    let guard = 0;
    while (sim.state.phase !== 'UPPER_ARRIVAL' && guard++ < 60 * 120) sim.update(DT);
    expect(sim.state.s).toBeCloseTo(travelLength, 6);
    sim.dispatch({ kind: 'auto', enabled: true });
    run(sim, 4);
    expect(sim.state.s).toBeLessThan(travelLength - 0.05);
    expect(sim.state.autoStage).toBe('toLower');
    expect(sim.state.message).not.toContain('running.');
  });
});

describe('M2 — fault-injection lifecycle', () => {
  it('an injected runaway that reaches a terminal end-stop still latches the protection', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    let guard = 0;
    while (sim.state.s < travelLength - 0.12 && guard++ < 60 * 120) sim.update(DT);
    expect(sim.state.v).toBeGreaterThan(0);
    sim.dispatch({ kind: 'injectFault', fault: 'overspeed' });
    expect(sim.state.faultInjection).toBe(true);
    let latched = false;
    for (let i = 0; i < 600; i++) {
      sim.update(DT);
      if (sim.state.overspeedLatched) {
        latched = true;
        break;
      }
    }
    expect(latched).toBe(true);
    expect(sim.state.overspeedTripCount).toBe(1);
    expect(sim.state.faultInjection).toBe(false);
    expect(sim.state.phase).toBe('FAULT');
    expect(sim.state.v).toBe(0);
    // The arrival path does not claim the speed threshold was exceeded when
    // the runaway was injected right next to the stop.
    expect(sim.state.message).toContain('still armed');
    expect(sim.state.message).not.toContain('above the monitored threshold');
  });
});

describe('H3/M4 — grip-to-sag alignment and loop sampling', () => {
  it('the grip plane follows the track-rope sag so the clamp stays on the haul rope', () => {
    // Independent expectations from the documented layout: the track ropes
    // sit above the haul-rope plane (w = CARRY_W, raised 0.31 m above the
    // bull plane minus HAUL_DROP) and sag 0.12 m at mid-span.
    const sagStart = params.ropeway.sagStartU;
    const sagEnd = planeDistance - params.ropeway.sagEndMargin;
    const midU = (sagStart + sagEnd) / 2;
    const offsetW = params.ropeway.trackRopeOffsetNormal;
    const sagW = offsetW - params.ropeway.trackSag;
    expect(trackLocal(sagStart, 'A').w).toBeCloseTo(offsetW, 2);
    expect(trackLocal(midU, 'A').w).toBeCloseTo(sagW, 2);
    expect(trackLocal(sagEnd, 'A').w).toBeCloseTo(offsetW, 2);
    // The sag lowers the rope monotonically across the free span and back up.
    expect(trackLocal(midU * 0.5, 'A').w).toBeLessThan(offsetW);
    expect(trackLocal(midU, 'A').w).toBeLessThan(trackLocal(midU * 0.75, 'A').w);
    expect(trackLocal((midU + sagEnd) / 2, 'A').w).toBeGreaterThan(sagW);
    // Both lanes share the same sag; Phase 3B lane separation stays 1.10 m at mid-span.
    expect(trackLocal(midU, 'B').w).toBeCloseTo(trackLocal(midU, 'A').w, 12);
    expect(trackLocal(midU, 'B').v - trackLocal(midU, 'A').v).toBeCloseTo(1.1, 9);
    // The cart rides the same sagged plane the grip is posed against.
    for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
      const t = trackAtS(travelLength * frac, 'A');
      expect(t.p.w).toBeCloseTo(trackLocal(t.u, 'A').w, 5);
    }
  });

  it('sampleLoop does not repeat the closing point of the closed loop', () => {
    const pts = sampleLoop(loop.pieces, 0.02);
    expect(pts.length).toBeGreaterThan(100);
    const first = pts[0];
    const last = pts[pts.length - 1];
    const gap = Math.hypot(last.u - first.u, last.v - first.v);
    expect(gap).toBeGreaterThan(0.005);
    for (let i = 1; i < pts.length; i++) {
      expect(pts[i].s).toBeGreaterThan(pts[i - 1].s);
    }
    expect(last.s).toBeLessThan(loop.length);
  });

  it('track-rope lane separation is the documented 1.100 m', () => {
    const a = trackLocal(planeDistance / 2, 'A');
    const b = trackLocal(planeDistance / 2, 'B');
    expect(b.v - a.v).toBeCloseTo(1.1, 9);
    expect(a.v).toBeCloseTo(-0.55, 9);
    expect(b.v).toBeCloseTo(0.55, 9);
  });

  it('the haul-rope flow texture advances with rope travel, not against it', () => {
    const repeat = Math.max(2, Math.round(loop.length / params.rope.markerPeriod));
    const tile = loop.length / repeat;
    // The scene applies haulRopeFlowOffset(ropeTravel, haulTileLength).
    expect(haulRopeFlowOffset(0, tile)).toBe(0);
    // One whole marker tile of travel wraps the pattern exactly once.
    expect(haulRopeFlowOffset(tile, tile)).toBeCloseTo(0, 9);
    // A quarter tile of forward travel moves the offset back to 0.75, i.e.
    // the marker pattern moves with the rope; reversed travel gives 0.25.
    expect(haulRopeFlowOffset(tile * 0.25, tile)).toBeCloseTo(0.75, 9);
    expect(haulRopeFlowOffset(-tile * 0.25, tile)).toBeCloseTo(0.25, 9);
    // Large cumulative travel stays inside [0, 1) without float drift.
    const far = haulRopeFlowOffset(tile * 100000.25, tile);
    expect(far).toBeGreaterThanOrEqual(0);
    expect(far).toBeLessThan(1);
    expect(far).toBeCloseTo(0.75, 6);
  });
});

describe('M8 — preset order is a single source of truth', () => {
  it('exposes one canonical panel order and a matching digit order', async () => {
    const { DIGIT_PRESET_ORDER, PANEL_PRESET_ORDER, PRESET_ORDER } = await import(
      '../src/ui/components'
    );
    // Independent expectation: the documented panel order (18 original views
    // plus the 13 Phase 3B mechanical inspection views = 31).
    const expectedOrder = [
      'overview',
      'mountain',
      'lower',
      'upper',
      'motor',
      'bull',
      'guides',
      'trolley',
      'follow',
      'cartA',
      'cartB',
      'top',
      'isometric',
      'front',
      'side',
      'return',
      'cargo',
      'terminations',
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
      'bogie',
      'haulGrip',
      'suspension',
      'bothCarriers',
    ];
    expect(PANEL_PRESET_ORDER).toEqual(expectedOrder);
    expect(PANEL_PRESET_ORDER).toHaveLength(35);
    expect(new Set(PANEL_PRESET_ORDER).size).toBe(PANEL_PRESET_ORDER.length);
    expect(PRESET_ORDER).toBe(PANEL_PRESET_ORDER);
    expect(DIGIT_PRESET_ORDER).toEqual(PANEL_PRESET_ORDER.slice(0, 10));
    expect(DIGIT_PRESET_ORDER[9]).toBe('cartA');
  });

  it('the panel markup order in index.html matches the canonical order', () => {
    const grid = indexHtml.match(/<div class="view-grid" id="view-grid">([\s\S]*?)<\/div>/);
    expect(grid).not.toBeNull();
    const ids = [...(grid?.[1] ?? '').matchAll(/data-preset="([^"]+)"/g)].map((m) => m[1]);
    // Independent expectation: the same documented 31-view order as the panel.
    expect(ids).toEqual([
      'overview',
      'mountain',
      'lower',
      'upper',
      'motor',
      'bull',
      'guides',
      'trolley',
      'follow',
      'cartA',
      'cartB',
      'top',
      'isometric',
      'front',
      'side',
      'return',
      'cargo',
      'terminations',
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
      'bogie',
      'haulGrip',
      'suspension',
      'bothCarriers',
    ]);
  });
});

describe('M6 - disposal covers geometry, materials and textures', () => {
  it('disposes meshes, lines and the textures attached to their materials', () => {
    const geo = new THREE.BoxGeometry();
    const lineGeo = new THREE.BufferGeometry();
    const tex = new THREE.Texture();
    const mat = new THREE.MeshStandardMaterial({ map: tex });
    const root = new THREE.Group();
    root.add(new THREE.Mesh(geo, mat));
    root.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial()));

    const seen = { geometry: 0, material: 0, texture: 0 };
    geo.addEventListener('dispose', () => seen.geometry++);
    lineGeo.addEventListener('dispose', () => seen.geometry++);
    mat.addEventListener('dispose', () => seen.material++);
    tex.addEventListener('dispose', () => seen.texture++);

    disposeTree(root);

    expect(seen.geometry).toBe(2);
    expect(seen.material).toBe(1);
    expect(seen.texture).toBe(1);
  });

  it('disposes one texture shared by two materials exactly once', () => {
    const tex = new THREE.Texture();
    const a = new THREE.MeshStandardMaterial({ map: tex });
    const b = new THREE.MeshStandardMaterial({ emissiveMap: tex });
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.PlaneGeometry(), a));
    root.add(new THREE.Mesh(new THREE.PlaneGeometry(), b));

    let textureEvents = 0;
    tex.addEventListener('dispose', () => textureEvents++);
    disposeTree(root);
    expect(textureEvents).toBe(1);
  });
});
