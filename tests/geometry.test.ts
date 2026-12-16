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
  travelLength,
  trackAtS,
  trackLocal,
  ropeLocalToWorld,
  theta,
  upperStopU,
  lowerStopU,
  upperSaddleU,
  lowerSaddleU,
  sagAtU,
} from '../src/config/derived';
import { sampleLoop } from '../src/simulation/loop';

const deg = (r: number): number => (r * 180) / Math.PI;

describe('haul-rope loop geometry', () => {
  it('uses a working-plane incline consistent with its own coordinates', () => {
    expect(theta).toBeCloseTo(Math.atan2(2.45, 14.6), 9);
    expect(Math.hypot(14.6, 2.45)).toBeCloseTo(planeDistance, 9);
  });

  it('has matching wheel radii and lane offset so both legs are true tangents', () => {
    expect(params.drive.bullPitchRadius).toBeCloseTo(params.ropeway.laneOffset, 12);
    expect(params.returnWheel.pitchRadius).toBeCloseTo(params.ropeway.laneOffset, 12);
  });

  it('closes with a total turning of exactly 360 degrees', () => {
    const total = loop.pieces.reduce(
      (a, p) => a + (p.kind === 'arc' ? p.sweep : 0),
      0,
    );
    expect(deg(total)).toBeCloseTo(360, 3);
  });

  it('wraps every wheel with a non-zero, physically sensible angle', () => {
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
    expect(gb).toBeGreaterThan(4);
    expect(gb).toBeLessThan(60);
  });

  it('keeps the carrier lane perfectly straight at v = -laneOffset', () => {
    expect(carryLine.kind).toBe('line');
    if (carryLine.kind !== 'line') throw new Error('carry leg must be a line');
    expect(carryLine.p1.u).toBeCloseTo(0, 9);
    expect(carryLine.p1.v).toBeCloseTo(-params.ropeway.laneOffset, 9);
    expect(carryLine.p2.v).toBeCloseTo(-params.ropeway.laneOffset, 9);
    expect(carryLine.p2.u).toBeCloseTo(planeDistance, 9);
    // The straight lane must span the whole trolley travel range.
    expect(lowerStopU).toBeGreaterThan(0);
    expect(upperStopU).toBeLessThan(planeDistance);
  });

  it('does not self-intersect', () => {
    const pts = sampleLoop(loop.pieces, 0.02);
    // Compare only non-adjacent samples that are far apart in arc length.
    const total = haulLoopLength;
    for (let i = 0; i < pts.length; i += 3) {
      for (let j = i + 6; j < pts.length; j += 3) {
        const ds = Math.abs(pts[i].s - pts[j].s);
        const wrapped = Math.min(ds, total - ds);
        if (wrapped < 0.25) continue;
        const d = Math.hypot(pts[i].u - pts[j].u, pts[i].v - pts[j].v);
        expect(d).toBeGreaterThan(0.05);
      }
    }
  });

  it('keeps the track rope clear of the wheel discs', () => {
    for (const u of [lowerSaddleU, 0, planeDistance * 0.5, planeDistance, upperSaddleU]) {
      const t = trackLocal(u);
      expect(Math.abs(t.v) - params.drive.bullWidth / 2).toBeGreaterThan(0.05);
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

  it('produces a monotonic travel parameterisation', () => {
    let prev = -1;
    for (const sample of [0, 0.25, 0.5, 0.75, 1]) {
      const t = trackAtS(travelLength * sample);
      expect(t.s).toBeGreaterThanOrEqual(prev);
      prev = t.s;
    }
    expect(travelLength).toBeGreaterThan(10);
  });

  it('places the guide sheaves on the return side only', () => {
    for (const c of loopCircles.slice(2)) {
      expect(c.v).toBeGreaterThan(0);
    }
    const world = ropeLocalToWorld(loopCircles[2].u, loopCircles[2].v, 0);
    expect(Math.abs(world.y - loopCircles[2].v)).toBeLessThan(1e-9);
  });
});
