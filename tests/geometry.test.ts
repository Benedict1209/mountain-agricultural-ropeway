import { describe, expect, it } from 'vitest';
import { params } from '../src/config/parameters';
import {
  bullWrap,
  carryLine,
  geometryChecks,
  guideAWrap,
  guideBWrap,
  haulLoopLength,
  loop,
  loopCircles,
  planeDistance,
  returnWrap,
  returnLine,
  travelLength,
  trackAtS,
  trackLocal,
  trackSamplesByLane,
  ropeLocalToWorld,
  theta,
  upperStopU,
  lowerStopU,
  upperSaddleU,
  lowerSaddleU,
  sagAtU,
} from '../src/config/derived';
import {
  buildLoop,
  pointAtLength,
  sampleLoop,
  type Circle2,
} from '../src/simulation/loop';

const deg = (r: number): number => (r * 180) / Math.PI;

describe('haul-rope loop geometry', () => {
  it('sets the documented working-plane incline of 9.53 degrees', () => {
    // Independent expectations: the site plan rises 2.45 m over 14.6 m.
    expect(deg(theta)).toBeCloseTo(9.528, 2);
    expect(planeDistance).toBeCloseTo(14.804, 2);
    expect(Math.hypot(14.6, 2.45)).toBeCloseTo(planeDistance, 9);
  });

  it('has matching wheel radii and lane offset so both legs are true tangents', () => {
    expect(params.drive.bullPitchRadius).toBeCloseTo(params.ropeway.laneOffset, 12);
    expect(params.returnWheel.pitchRadius).toBeCloseTo(params.ropeway.laneOffset, 12);
    // Illustrative enlarged wheel / gauge parameters (Phase 3A).
    expect(params.drive.bullPitchRadius).toBeCloseTo(0.45, 12);
    expect(params.drive.guideB.v).toBeCloseTo(
      params.ropeway.laneOffset + params.drive.guidePitchRadius,
      12,
    );
  });

  it('closes with a total signed turning of exactly 360 degrees', () => {
    const total = loop.pieces.reduce(
      (a, p) => a + (p.kind === 'arc' ? p.sweep : 0),
      0,
    );
    expect(deg(total)).toBeCloseTo(360, 3);
  });

  it('uses a mixed-sense topology: CW guide B, CCW guide A, both non-degenerate', () => {
    const bull = deg((bullWrap as { sweep: number }).sweep);
    const ret = deg((returnWrap as { sweep: number }).sweep);
    const ga = deg((guideAWrap as { sweep: number }).sweep);
    const gb = deg((guideBWrap as { sweep: number }).sweep);
    // eslint-disable-next-line no-console
    console.log(
      `wraps: bull ${bull.toFixed(1)}deg return ${ret.toFixed(1)}deg guideA ${ga.toFixed(1)}deg guideB ${gb.toFixed(1)}deg loop ${haulLoopLength.toFixed(2)}m`,
    );
    expect(bull).toBeGreaterThan(140);
    expect(bull).toBeLessThan(200);
    expect(ret).toBeGreaterThan(165);
    expect(ret).toBeLessThan(200);
    expect(ga).toBeGreaterThan(4);
    expect(ga).toBeLessThan(60);
    expect(gb).toBeLessThan(-4);
    expect(gb).toBeGreaterThan(-60);
    expect(loopCircles[2].sense).toBe(-1);
    expect(loopCircles[3].sense).toBe(1);
  });

  it('keeps the uphill carrier lane A perfectly straight at v = -laneOffset', () => {
    expect(carryLine.kind).toBe('line');
    if (carryLine.kind !== 'line') throw new Error('carry leg must be a line');
    expect(carryLine.p1.u).toBeCloseTo(0, 9);
    expect(carryLine.p1.v).toBeCloseTo(-params.ropeway.laneOffset, 9);
    expect(carryLine.p2.v).toBeCloseTo(-params.ropeway.laneOffset, 9);
    expect(carryLine.p2.u).toBeCloseTo(planeDistance, 9);
    expect(lowerStopU).toBeGreaterThan(0);
    expect(upperStopU).toBeLessThan(planeDistance);
  });

  it('keeps the downhill carrier lane B perfectly straight at v = +laneOffset and spanning travel', () => {
    expect(returnLine.kind).toBe('line');
    if (returnLine.kind !== 'line') throw new Error('return leg must be a line');
    expect(returnLine.p1.u).toBeCloseTo(planeDistance, 9);
    expect(returnLine.p1.v).toBeCloseTo(params.ropeway.laneOffset, 9);
    expect(returnLine.p2.v).toBeCloseTo(params.ropeway.laneOffset, 9);
    expect(returnLine.p2.u).toBeCloseTo(params.drive.guideB.u, 9);
    // The straight lane must span the whole cart travel range.
    expect(returnLine.p2.u).toBeLessThanOrEqual(lowerStopU);
    expect(returnLine.p1.u).toBeGreaterThanOrEqual(upperStopU);
  });

  it('keeps both lanes exactly parallel with identical normal offset and sag profile', () => {
    const uSamples = [0, 0.5, 1.8, 3.7, 7.4, 11.1, upperStopU, planeDistance];
    for (const u of uSamples) {
      const a = trackLocal(u, 'A');
      const b = trackLocal(u, 'B');
      expect(a.v).toBeCloseTo(-params.ropeway.laneOffset, 12);
      expect(b.v).toBeCloseTo(params.ropeway.laneOffset, 12);
      // Independent expectation: 0.45 m lane offset per lane, 0.900 m separation.
      expect(Math.abs(b.v - a.v)).toBeCloseTo(0.9, 9);
      expect(Math.abs(b.v - a.v)).toBeGreaterThan(0.8);
      expect(b.w).toBeCloseTo(a.w, 12);
    }
  });

  it('solves a different wheel-radius / lane-spacing parameter set coherently', () => {
    // Proves the mixed-sense solver is parametric rather than tuned to 0.45 m.
    const R = 0.52;
    const r = 0.14;
    const D = 13.0;
    const circles: Circle2[] = [
      { u: 0, v: 0, r: R, sense: 1 },
      { u: D, v: 0, r: R, sense: 1 },
      { u: 0.95, v: R + r, r, sense: -1 },
      { u: 0.48, v: R + 0.12, r, sense: 1 },
    ];
    const alt = buildLoop(circles);
    const carry = alt.pieces[1];
    const ret = alt.pieces[3];
    expect(carry.kind).toBe('line');
    expect(ret.kind).toBe('line');
    if (carry.kind !== 'line' || ret.kind !== 'line') throw new Error('expected straight legs');
    expect(carry.p1.v).toBeCloseTo(-R, 9);
    expect(carry.p2.v).toBeCloseTo(-R, 9);
    expect(ret.p1.v).toBeCloseTo(R, 9);
    expect(ret.p2.v).toBeCloseTo(R, 9);
    const total = alt.pieces.reduce((a, p) => a + (p.kind === 'arc' ? p.sweep : 0), 0);
    expect(deg(total)).toBeCloseTo(360, 6);
    expect(alt.length).toBeGreaterThan(25);
  });

  it('samples signed arcs and point tangents consistently in the travel direction', () => {
    const total = haulLoopLength;
    const eps = 1e-6;
    for (const piece of loop.pieces) {
      if (piece.kind !== 'arc') continue;
      // Sample three points inside each arc (including CW guide B).
      for (const f of [0.1, 0.5, 0.9]) {
        const s = piece.s0 + piece.length * f;
        const p = pointAtLength(loop.pieces, total, s);
        const ahead = pointAtLength(loop.pieces, total, s + eps);
        const dx = ahead.u - p.u;
        const dy = ahead.v - p.v;
        const dl = Math.hypot(dx, dy) || 1;
        expect(p.tangent.u).toBeCloseTo(dx / dl, 4);
        expect(p.tangent.v).toBeCloseTo(dy / dl, 4);
      }
    }
  });

  it('does not self-intersect', () => {
    const pts = sampleLoop(loop.pieces, 0.02);
    const total = haulLoopLength;
    let minClearance = Infinity;
    let worst: [number, number] = [0, 0];
    // Check every pair, not a strided subset: a skipped pair could hide a
    // crossing, which is exactly the failure this test exists to catch.
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const ds = Math.abs(pts[i].s - pts[j].s);
        const wrapped = Math.min(ds, total - ds);
        // Samples closer than 0.25 m along the loop are legitimately adjacent.
        if (wrapped < 0.25) continue;
        const d = Math.hypot(pts[i].u - pts[j].u, pts[i].v - pts[j].v);
        if (d < minClearance) {
          minClearance = d;
          worst = [pts[i].s, pts[j].s];
        }
      }
    }
    expect(Number.isFinite(minClearance)).toBe(true);
    expect(
      minClearance,
      `closest non-adjacent pair at s=${worst[0].toFixed(2)} and s=${worst[1].toFixed(2)}`,
    ).toBeGreaterThan(0.05);
  });

  it('runs both track ropes axially clear of the wheel discs', () => {
    const maxWheelHalfWidth =
      Math.max(
        params.drive.bullWidth,
        params.returnWheel.width,
        params.drive.guideWidth,
      ) / 2;
    for (const u of [lowerSaddleU, 0, planeDistance * 0.5, planeDistance, upperSaddleU]) {
      for (const lane of ['A', 'B'] as const) {
        const t = trackLocal(u, lane);
        expect(t.w - maxWheelHalfWidth).toBeGreaterThan(
          params.rope.trackDiameter / 2 + 0.05,
        );
      }
    }
  });

  it('applies zero sag outside the free span', () => {
    expect(sagAtU(lowerSaddleU)).toBe(0);
    expect(sagAtU(0)).toBe(0);
    expect(sagAtU(params.ropeway.sagStartU)).toBe(0);
    expect(sagAtU(upperSaddleU)).toBe(0);
    const mid = (params.ropeway.sagStartU + planeDistance - params.ropeway.sagEndMargin) / 2;
    expect(sagAtU(mid)).toBeGreaterThan(0.05);
  });

  it('passes every structural validation check', () => {
    const checks = geometryChecks();
    const failed = checks.filter((c) => !c.ok);
    // eslint-disable-next-line no-console
    console.log(
      checks.map((c) => `${c.ok ? 'PASS' : 'FAIL'} ${c.id}: ${c.detail}`).join('\n'),
    );
    expect(failed.map((c) => `${c.id} (${c.detail})`)).toEqual([]);
  });

  it('produces a monotonic travel parameterisation on both lanes', () => {
    let prev = -1;
    for (const sample of [0, 0.25, 0.5, 0.75, 1]) {
      const t = trackAtS(travelLength * sample, 'A');
      expect(t.s).toBeCloseTo(travelLength * sample, 6);
      expect(t.s).toBeGreaterThan(prev);
      prev = t.s;
    }
    expect(travelLength).toBeGreaterThan(10);
    expect(trackSamplesByLane.B[trackSamplesByLane.B.length - 1].s).toBeCloseTo(
      travelLength,
      9,
    );
    const bMid = trackAtS(travelLength / 2, 'B');
    expect(bMid.p.v).toBeCloseTo(params.ropeway.laneOffset, 9);
  });

  it('places the guide sheaves on the positive-v side only', () => {
    for (const c of loopCircles.slice(2)) {
      expect(c.v).toBeGreaterThan(0);
    }
    const world = ropeLocalToWorld(loopCircles[2].u, loopCircles[2].v, 0);
    expect(Math.abs(world.y - loopCircles[2].v)).toBeLessThan(1e-9);
  });
});
