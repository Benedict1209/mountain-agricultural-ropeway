import { describe, expect, it } from 'vitest';
import { params } from '../src/config/parameters';
import {
  bullFlangeRadius,
  bullGrooveBottomRadius,
  bullRadius,
  bullToA1Line,
  bullWrap,
  carryLine,
  downhillGuideWheels,
  geometryChecks,
  guideA1ToA2Line,
  guideA1Wrap,
  guideA2Wrap,
  guideB1ToB2Line,
  guideB1Wrap,
  guideB2ToBullLine,
  guideB2Wrap,
  guideById,
  guideFlangeRadius,
  guideGrooveBottomRadius,
  guideRadius,
  guideWheelCount,
  guideWheels,
  haulLoopLength,
  haulRopeRadius,
  laneOffset,
  loop,
  loopCircles,
  lowerSaddleU,
  lowerStopU,
  planeDistance,
  returnFlangeRadius,
  returnGrooveBottomRadius,
  returnLine,
  returnRadius,
  returnWrap,
  ropeLocalToWorld,
  sagAtU,
  supportAssemblyCount,
  theta,
  trackAtS,
  trackLocal,
  trackSamplesByLane,
  travelLength,
  uphillGuideWheels,
  upperSaddleU,
  upperStopU,
} from '../src/config/derived';
import {
  buildLoop,
  pointAtLength,
  sampleLoop,
  type Circle2,
  type LoopPiece,
} from '../src/simulation/loop';

const deg = (r: number): number => (r * 180) / Math.PI;

const pieceEnd = (p: LoopPiece): { u: number; v: number } =>
  p.kind === 'arc'
    ? {
        u: p.centre.u + p.radius * Math.cos(p.a0 + p.sweep),
        v: p.centre.v + p.radius * Math.sin(p.a0 + p.sweep),
      }
    : p.p2;

const pieceStart = (p: LoopPiece): { u: number; v: number } =>
  p.kind === 'arc'
    ? {
        u: p.centre.u + p.radius * Math.cos(p.a0),
        v: p.centre.v + p.radius * Math.sin(p.a0),
      }
    : p.p1;

describe('haul-rope loop geometry (Phase 3B)', () => {
  it('sets the documented working-plane incline of 9.53 degrees', () => {
    // Independent expectations: the site plan rises 2.45 m over 14.6 m.
    expect(deg(theta)).toBeCloseTo(9.528, 2);
    expect(planeDistance).toBeCloseTo(14.804, 2);
    expect(Math.hypot(14.6, 2.45)).toBeCloseTo(planeDistance, 9);
  });

  it('has matching wheel radii and lane offset so both legs are true tangents', () => {
    // Phase 3B illustrative enlarged wheels: pitch radius = lane offset = 0.55 m.
    expect(params.drive.bullPitchRadius).toBeCloseTo(params.ropeway.laneOffset, 12);
    expect(params.returnWheel.pitchRadius).toBeCloseTo(params.ropeway.laneOffset, 12);
    expect(params.drive.bullPitchRadius).toBeCloseTo(0.55, 12);
    expect(params.returnWheel.pitchRadius).toBeCloseTo(0.55, 12);
    expect(laneOffset).toBeCloseTo(0.55, 12);
    // Guide wheels are smaller routing/support rollers (illustrative 0.14 m).
    expect(params.drive.guidePitchRadius).toBeCloseTo(0.14, 12);
    expect(guideRadius).toBeCloseTo(0.14, 12);
  });

  it('gives both bull wheels thick rims, recessed grooves and distinguishable flanges', () => {
    // Flanges rise above the rope pitch radius; groove bottom sits one rope
    // radius below the pitch radius so the rope seats without intersecting rim.
    expect(haulRopeRadius).toBeCloseTo(params.rope.haulDiameter / 2, 12);
    expect(haulRopeRadius).toBeCloseTo(0.006, 12);
    expect(bullFlangeRadius).toBeCloseTo(bullRadius + params.drive.bullFlangeHeight, 12);
    expect(returnFlangeRadius).toBeCloseTo(
      returnRadius + params.returnWheel.flangeHeight,
      12,
    );
    expect(guideFlangeRadius).toBeCloseTo(guideRadius + params.drive.guideFlangeHeight, 12);
    expect(bullGrooveBottomRadius).toBeCloseTo(bullRadius - haulRopeRadius, 12);
    expect(returnGrooveBottomRadius).toBeCloseTo(returnRadius - haulRopeRadius, 12);
    expect(guideGrooveBottomRadius).toBeCloseTo(guideRadius - haulRopeRadius, 12);
    // Independent geometry inequalities: groove bottom < pitch < flange top.
    for (const [bottom, pitch, flange] of [
      [bullGrooveBottomRadius, bullRadius, bullFlangeRadius],
      [returnGrooveBottomRadius, returnRadius, returnFlangeRadius],
      [guideGrooveBottomRadius, guideRadius, guideFlangeRadius],
    ]) {
      expect(bottom).toBeLessThan(pitch);
      expect(pitch).toBeLessThan(flange);
      // The rope centre at pitch radius leaves the rope surface on the groove
      // bottom and the flange rising above the rope centreline.
      expect(bottom + haulRopeRadius).toBeCloseTo(pitch, 12);
      expect(flange - pitch).toBeGreaterThan(haulRopeRadius);
    }
    // Axial widths are positive and wide enough for the 12 mm haul rope.
    expect(params.drive.bullWidth).toBeGreaterThan(params.rope.haulDiameter * 4);
    expect(params.returnWheel.width).toBeCloseTo(params.drive.bullWidth, 12);
    expect(params.drive.guideWidth).toBeGreaterThan(params.rope.haulDiameter * 3);
  });

  it('closes with a total signed turning of exactly 360 degrees', () => {
    const total = loop.pieces.reduce(
      (a, p) => a + (p.kind === 'arc' ? p.sweep : 0),
      0,
    );
    expect(deg(total)).toBeCloseTo(360, 3);
    // Six circles -> twelve alternating pieces (arc, line, ...).
    expect(loop.pieces).toHaveLength(12);
    expect(loopCircles).toHaveLength(6);
  });

  it('closes every piece end-to-start with matching tangents (C1 continuity)', () => {
    const n = loop.pieces.length;
    for (let i = 0; i < n; i++) {
      const a = loop.pieces[i];
      const b = loop.pieces[(i + 1) % n];
      const end = pieceEnd(a);
      const start = pieceStart(b);
      expect(
        Math.hypot(end.u - start.u, end.v - start.v),
        `gap between piece ${i} and ${(i + 1) % n}`,
      ).toBeLessThan(1e-9);
      // Compare travel tangents just inside each piece at the joint.
      const sEnd = a.s0 + a.length - 1e-7;
      const sStart = b.s0 + 1e-7;
      const tEnd = pointAtLength(loop.pieces, haulLoopLength, sEnd).tangent;
      const tStart = pointAtLength(loop.pieces, haulLoopLength, sStart).tangent;
      const dot = tEnd.u * tStart.u + tEnd.v * tStart.v;
      expect(dot, `tangent mismatch at joint ${i}->${(i + 1) % n}`).toBeGreaterThan(1 - 1e-5);
    }
  });

  it('runs a mixed-sense six-circle topology: over/under routing guides', () => {
    const bull = deg((bullWrap as { sweep: number }).sweep);
    const ret = deg((returnWrap as { sweep: number }).sweep);
    const a1 = deg((guideA1Wrap as { sweep: number }).sweep);
    const a2 = deg((guideA2Wrap as { sweep: number }).sweep);
    const b1 = deg((guideB1Wrap as { sweep: number }).sweep);
    const b2 = deg((guideB2Wrap as { sweep: number }).sweep);
    // eslint-disable-next-line no-console
    console.log(
      `wraps: bull ${bull.toFixed(1)}° return ${ret.toFixed(1)}° A1 ${a1.toFixed(1)}° A2 ${a2.toFixed(1)}° B1 ${b1.toFixed(1)}° B2 ${b2.toFixed(1)}° loop ${haulLoopLength.toFixed(2)} m`,
    );
    expect(bull).toBeGreaterThan(140);
    expect(bull).toBeLessThan(220);
    expect(ret).toBeGreaterThan(170);
    expect(ret).toBeLessThan(190);
    // Independent expectations from the solved over/under route:
    // A1 (over) CW, A2 (under) CCW, B1 (over) CCW, B2 (under) CW.
    expect(a1).toBeLessThan(-4);
    expect(a1).toBeGreaterThan(-60);
    expect(a2).toBeGreaterThan(4);
    expect(a2).toBeLessThan(60);
    expect(b1).toBeGreaterThan(4);
    expect(b1).toBeLessThan(60);
    expect(b2).toBeLessThan(-4);
    expect(b2).toBeGreaterThan(-60);
    expect(loopCircles.map((c) => c.sense)).toEqual([1, -1, 1, 1, 1, -1]);
    // Closure: bull + return + signed guide wraps = +360°.
    expect(bull + ret + a1 + a2 + b1 + b2).toBeCloseTo(360, 2);
    // Haul loop length ≈ 33.15 m (Phase 3A was ≈ 32.57 m).
    expect(haulLoopLength).toBeCloseTo(33.1479, 2);
    expect(haulLoopLength).toBeGreaterThan(30);
    expect(haulLoopLength).toBeLessThan(36);
  });

  it('routes the downhill lane-A and lane-B ropes over one wheel and under the next', () => {
    expect(downhillGuideWheels).toHaveLength(4);
    expect(downhillGuideWheels.map((g) => g.id)).toEqual([
      'D-A1',
      'D-A2',
      'D-B1',
      'D-B2',
    ]);
    expect(downhillGuideWheels.map((g) => g.lane)).toEqual(['A', 'A', 'B', 'B']);
    expect(downhillGuideWheels.map((g) => g.route)).toEqual([
      'over',
      'under',
      'over',
      'under',
    ]);
    expect(downhillGuideWheels.map((g) => g.contactSide)).toEqual([1, -1, 1, -1]);
    expect(downhillGuideWheels.map((g) => g.sense)).toEqual([-1, 1, 1, -1]);
    expect(downhillGuideWheels.map((g) => g.loopCircleIndex)).toEqual([1, 2, 4, 5]);

    // Check the actual solved contact arcs: "over" has the rope on the +v
    // side of the wheel (arc midpoint sin > 0), "under" on the -v side.
    const arcs = [guideA1Wrap, guideA2Wrap, guideB1Wrap, guideB2Wrap];
    arcs.forEach((piece, i) => {
      expect(piece.kind).toBe('arc');
      if (piece.kind !== 'arc') throw new Error('expected arc');
      const mid = piece.a0 + piece.sweep / 2;
      const side = Math.sin(mid) >= 0 ? 1 : -1;
      expect(side, `${downhillGuideWheels[i].id} contact side`).toBe(
        downhillGuideWheels[i].contactSide,
      );
      expect(Math.abs(piece.sweep)).toBeCloseTo(
        (Math.abs(downhillGuideWheels[i].wrapDeg) * Math.PI) / 180,
        9,
      );
      // Every contact point is exactly one guide pitch radius from its centre.
      const c = loopCircles[piece.circleIndex];
      expect(piece.radius).toBeCloseTo(guideRadius, 12);
      expect(c.u).toBeCloseTo(downhillGuideWheels[i].u, 9);
      expect(c.v).toBeCloseTo(downhillGuideWheels[i].v, 9);
    });
    // Lane A (v < 0) routing wheels sit on the -v side; lane B on +v.
    expect(guideById.get('D-A1')!.v).toBeLessThan(0);
    expect(guideById.get('D-A2')!.v).toBeLessThan(0);
    expect(guideById.get('D-B1')!.v).toBeGreaterThan(0);
    expect(guideById.get('D-B2')!.v).toBeGreaterThan(0);
  });

  it('connects each downhill routing arc with a straight tangent line', () => {
    const lines = [
      { piece: bullToA1Line, c1: loopCircles[0], c2: loopCircles[1] },
      { piece: guideA1ToA2Line, c1: loopCircles[1], c2: loopCircles[2] },
      { piece: carryLine, c1: loopCircles[2], c2: loopCircles[3] },
      { piece: returnLine, c1: loopCircles[3], c2: loopCircles[4] },
      { piece: guideB1ToB2Line, c1: loopCircles[4], c2: loopCircles[5] },
      { piece: guideB2ToBullLine, c1: loopCircles[5], c2: loopCircles[0] },
    ];
    for (const { piece, c1, c2 } of lines) {
      expect(piece.kind).toBe('line');
      if (piece.kind !== 'line') throw new Error('expected tangent line');
      const d1 = Math.hypot(piece.p1.u - c1.u, piece.p1.v - c1.v);
      const d2 = Math.hypot(piece.p2.u - c2.u, piece.p2.v - c2.v);
      expect(d1).toBeCloseTo(c1.r, 9);
      expect(d2).toBeCloseTo(c2.r, 9);
      // Line direction is perpendicular to the radius at both tangent points.
      const dx = piece.p2.u - piece.p1.u;
      const dy = piece.p2.v - piece.p1.v;
      const l = Math.hypot(dx, dy);
      const r1x = piece.p1.u - c1.u;
      const r1y = piece.p1.v - c1.v;
      const r2x = piece.p2.u - c2.u;
      const r2y = piece.p2.v - c2.v;
      expect(Math.abs((dx * r1x + dy * r1y) / l)).toBeLessThan(1e-9);
      expect(Math.abs((dx * r2x + dy * r2y) / l)).toBeLessThan(1e-9);
      // Lines between routing wheels are not degenerate.
      expect(l).toBeGreaterThan(0.15);
    }
  });

  it('keeps the uphill carrier lane A perfectly straight at v = -laneOffset', () => {
    expect(carryLine.kind).toBe('line');
    if (carryLine.kind !== 'line') throw new Error('carry leg must be a line');
    expect(carryLine.p1.v).toBeCloseTo(-laneOffset, 9);
    expect(carryLine.p2.v).toBeCloseTo(-laneOffset, 9);
    expect(carryLine.p1.u).toBeLessThanOrEqual(lowerStopU);
    expect(carryLine.p2.u).toBeCloseTo(planeDistance, 9);
    // The straight lane starts at the A2 routing-wheel exit, just before the
    // lower carrier stop, so the carrier is on a true straight tangent at rest.
    expect(carryLine.p1.u).toBeGreaterThan(0);
    expect(carryLine.p1.u).toBeLessThan(lowerStopU);
    expect(lowerStopU).toBeGreaterThan(0);
    expect(upperStopU).toBeLessThan(planeDistance);
    // Phase 3B lane offset 0.55 m -> straight lane at v = -0.55 m.
    expect(carryLine.p1.v).toBeCloseTo(-0.55, 9);
  });

  it('keeps the downhill carrier lane B perfectly straight at v = +laneOffset and spanning travel', () => {
    expect(returnLine.kind).toBe('line');
    if (returnLine.kind !== 'line') throw new Error('return leg must be a line');
    expect(returnLine.p1.u).toBeCloseTo(planeDistance, 9);
    expect(returnLine.p1.v).toBeCloseTo(laneOffset, 9);
    expect(returnLine.p2.v).toBeCloseTo(laneOffset, 9);
    expect(returnLine.p2.u).toBeCloseTo(guideById.get('D-B1')!.u, 9);
    // The straight lane must span the whole cart travel range.
    expect(returnLine.p2.u).toBeLessThanOrEqual(lowerStopU);
    expect(returnLine.p1.u).toBeGreaterThanOrEqual(upperStopU);
    expect(returnLine.p2.v).toBeCloseTo(0.55, 9);
  });

  it('keeps both track ropes parallel with identical normal offset and sag profile', () => {
    const uSamples = [0, 0.5, 1.8, 3.7, 7.4, 11.1, upperStopU, planeDistance];
    for (const u of uSamples) {
      const a = trackLocal(u, 'A');
      const b = trackLocal(u, 'B');
      expect(a.v).toBeCloseTo(-laneOffset, 12);
      expect(b.v).toBeCloseTo(laneOffset, 12);
      // Independent expectation: 0.55 m lane offset per lane, 1.10 m separation.
      expect(Math.abs(b.v - a.v)).toBeCloseTo(1.1, 9);
      expect(Math.abs(b.v - a.v)).toBeGreaterThan(1.0);
      expect(b.w).toBeCloseTo(a.w, 12);
    }
  });

  it('solves a different wheel-radius / lane-spacing parameter set coherently', () => {
    // Proves the mixed-sense solver is parametric rather than tuned to 0.55 m.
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
      // Sample three points inside each arc (including CW routing guides).
      for (const f of [0.1, 0.5, 0.9]) {
        const s = piece.s0 + piece.length * f;
        const p = pointAtLength(loop.pieces, total, s);
        const ahead = pointAtLength(loop.pieces, total, s + eps);
        const dx = ahead.u - p.u;
        const dy = ahead.v - p.v;
        const dl = Math.hypot(dx, dy) || 1;
        expect(p.tangent.u).toBeCloseTo(dx / dl, 4);
        expect(p.tangent.v).toBeCloseTo(dy / dl, 4);
        // Arc samples lie on the circle at the pitch radius.
        const c = loopCircles[p.circleIndex];
        expect(Math.hypot(p.u - c.u, p.v - c.v)).toBeCloseTo(c.r, 9);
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

  it('never lets the haul rope cut through a wheel pitch disc', () => {
    // Every sampled haul-rope point must stay outside or on every wheel's
    // pitch disc: equality is allowed only on that wheel's own contact arc.
    const pts = sampleLoop(loop.pieces, 0.01);
    for (const pt of pts) {
      for (let i = 0; i < loopCircles.length; i++) {
        const c = loopCircles[i];
        const d = Math.hypot(pt.u - c.u, pt.v - c.v);
        const onOwnArc = pt.onArc && pt.circleIndex === i;
        if (onOwnArc) {
          expect(d).toBeCloseTo(c.r, 9);
        } else {
          expect(
            d,
            `rope sample s=${pt.s.toFixed(3)} inside circle ${i} (d=${d.toFixed(4)} < r=${c.r})`,
          ).toBeGreaterThanOrEqual(c.r - 1e-6);
        }
      }
      // Zero-wrap uphill support rollers: the straight rope is tangent to each
      // vertical roller (distance >= radius everywhere in 3D).
      for (const g of uphillGuideWheels) {
        const d = Math.hypot(pt.u - g.u, pt.v - g.v, 0 - g.w);
        expect(
          d,
          `rope sample s=${pt.s.toFixed(3)} inside uphill roller ${g.id}`,
        ).toBeGreaterThanOrEqual(guideRadius - 1e-6);
      }
    }
  });

  it('seats the rope in the groove: wrap samples sit at pitch radius on the wheel plane', () => {
    const checkArc = (piece: LoopPiece, pitch: number, name: string): void => {
      expect(piece.kind, `${name} arc`).toBe('arc');
      if (piece.kind !== 'arc') return;
      for (const f of [0, 0.25, 0.5, 0.75, 1]) {
        const a = piece.a0 + piece.sweep * f;
        const u = piece.centre.u + piece.radius * Math.cos(a);
        const v = piece.centre.v + piece.radius * Math.sin(a);
        // w = 0: the rope centreline lies in the wheel's groove plane.
        const world = ropeLocalToWorld(u, v, 0);
        expect(Number.isFinite(world.x) && Number.isFinite(world.z)).toBe(true);
        expect(piece.radius).toBeCloseTo(pitch, 9);
        // Rope centre sits at pitch radius, so rope surface touches the groove
        // bottom (pitch - rope radius) and the flanges rise above it.
        const grooveBottom = pitch - haulRopeRadius;
        expect(Math.hypot(u - piece.centre.u, v - piece.centre.v) - haulRopeRadius).toBeCloseTo(
          grooveBottom,
          9,
        );
      }
    };
    checkArc(bullWrap, bullRadius, 'bull');
    checkArc(returnWrap, returnRadius, 'return');
    checkArc(guideA1Wrap, guideRadius, 'A1');
    checkArc(guideA2Wrap, guideRadius, 'A2');
    checkArc(guideB1Wrap, guideRadius, 'B1');
    checkArc(guideB2Wrap, guideRadius, 'B2');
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
    // Phase 3B adds explicit count / routing / tangency checks.
    const ids = checks.map((c) => c.id);
    for (const id of [
      'routing-guide-count',
      'uphill-guide-count',
      'guide-total-count',
      'support-assembly-count',
      'routing-guide-wraps',
      'routing-guide-senses',
      'downhill-over-under',
      'support-rollers-tangent',
      'routing-guides-clear',
      'routing-guides-clear-of-bull',
      'rope-groove-seating',
    ]) {
      expect(ids, id).toContain(id);
    }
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
    expect(bMid.p.v).toBeCloseTo(laneOffset, 9);
    expect(trackAtS(travelLength / 2, 'A').p.v).toBeCloseTo(-laneOffset, 9);
    // Midpoint lateral clearance between the two carts' baskets.
    const midpointGap = 2 * laneOffset - params.carrier.basketWidth;
    expect(midpointGap).toBeCloseTo(0.66, 9);
    expect(midpointGap).toBeGreaterThan(0.5);
  });
});

describe('guide wheels and individual supports (Phase 3B)', () => {
  it('provides eight guide wheels: four downhill routing and four uphill support rollers', () => {
    expect(guideWheelCount).toBe(8);
    expect(guideWheels).toHaveLength(8);
    expect(supportAssemblyCount).toBe(8);
    expect(downhillGuideWheels).toHaveLength(4);
    expect(uphillGuideWheels).toHaveLength(4);
    expect(guideById.size).toBe(8);
    const ids = guideWheels.map((g) => g.id);
    expect(new Set(ids).size).toBe(8);
    expect(ids).toEqual([
      'D-A1',
      'D-A2',
      'D-B1',
      'D-B2',
      'U-A1',
      'U-A2',
      'U-B1',
      'U-B2',
    ]);
    // Two per lane in each group.
    for (const lane of ['A', 'B'] as const) {
      expect(downhillGuideWheels.filter((g) => g.lane === lane)).toHaveLength(2);
      expect(uphillGuideWheels.filter((g) => g.lane === lane)).toHaveLength(2);
    }
  });

  it('places the uphill support rollers straight-aligned outboard with zero wrap', () => {
    const offsets = params.drive.guideSupportOffsets;
    for (const g of uphillGuideWheels) {
      expect(g.role).toBe('uphill-straight');
      expect(g.route).toBe('straight');
      expect(g.wrapDeg).toBe(0);
      expect(g.loopCircleIndex).toBeNull();
      expect(g.contact).not.toBeNull();
      if (!g.contact) continue;
      // Contact point is exactly on the straight haul-rope lane at w = 0.
      expect(g.contact.v).toBeCloseTo(g.lane === 'A' ? -laneOffset : laneOffset, 9);
      expect(g.contact.w).toBe(0);
      // Centre-to-contact distance equals the guide pitch radius (tangency)
      // in 3D because the vertical wheel centre is offset normal to the plane.
      expect(
        Math.hypot(g.contact.u - g.u, g.contact.v - g.v, g.contact.w - g.w),
      ).toBeCloseTo(guideRadius, 9);
      // Vertical wheel centre sits normal to (above/below) its lane, not outboard.
      expect(g.v).toBeCloseTo(g.lane === 'A' ? -laneOffset : laneOffset, 9);
      if (g.lane === 'A') {
        expect(g.w).toBeGreaterThan(0);
        expect(g.contactSide).toBe(1);
      } else {
        expect(g.w).toBeLessThan(0);
        expect(g.contactSide).toBe(-1);
      }
      // Two rollers per lane spaced apart along u, both before the upper stop.
      expect(g.u).toBeGreaterThan(upperStopU);
      expect(g.u).toBeLessThan(planeDistance);
      expect(g.contact.u).toBeCloseTo(g.u, 9);
    }
    // Offsets produce two distinct, adequately spaced rollers per lane.
    const laneA = uphillGuideWheels.filter((g) => g.lane === 'A').map((g) => g.u);
    expect(Math.abs(laneA[0] - laneA[1])).toBeCloseTo(
      Math.abs(offsets[0] - offsets[1]),
      9,
    );
    expect(Math.abs(laneA[0] - laneA[1])).toBeGreaterThan(0.4);
    // Lane B mirrors lane A in u.
    const laneB = uphillGuideWheels.filter((g) => g.lane === 'B').map((g) => g.u);
    expect(laneB[0]).toBeCloseTo(laneA[0], 9);
    expect(laneB[1]).toBeCloseTo(laneA[1], 9);
    // No zigzag: every vertical roller centre is offset normal to the straight
    // lane by exactly the pitch radius (tangent support) rather than sitting on
    // the rope line.
    for (const g of uphillGuideWheels) {
      const laneV = g.lane === 'A' ? -laneOffset : laneOffset;
      expect(g.v).toBeCloseTo(laneV, 9);
      expect(Math.abs(g.w)).toBeCloseTo(guideRadius, 9);
    }
  });

  it('keeps the stationary track ropes axially clear of every guide wheel', () => {
    const maxGuideHalfWidth = params.drive.guideWidth / 2;
    for (const g of guideWheels) {
      // Haul rope plane w = 0; track rope at w = trackRopeOffsetNormal.
      const clearance =
        params.ropeway.trackRopeOffsetNormal -
        (maxGuideHalfWidth + params.rope.trackDiameter / 2);
      expect(clearance, g.id).toBeGreaterThan(0.05);
    }
  });

  it('keeps the lower stop clear of the downhill routing cluster and the upper stop clear of the rollers', () => {
    const maxRoutingOuterU = Math.max(
      ...downhillGuideWheels.map((g) => g.u + g.flangeRadius),
    );
    expect(lowerStopU).toBeGreaterThan(maxRoutingOuterU + 0.2);
    const firstSupportInnerU = Math.min(
      ...uphillGuideWheels.map((g) => g.u - g.flangeRadius),
    );
    expect(upperStopU + 0.15).toBeLessThan(firstSupportInnerU);
  });

  it('gives every guide wheel its own support assembly identity and independent sense', () => {
    for (const g of guideWheels) {
      expect(g.id).toBeTruthy();
      expect(g.label).toContain(g.id.replace('D-', '').replace('U-', ''));
      expect([1, -1]).toContain(g.sense);
      expect(g.radius).toBeCloseTo(guideRadius, 12);
      expect(g.flangeRadius).toBeCloseTo(guideFlangeRadius, 12);
    }
    // Downhill routing wheels have non-zero solved wraps and mixed senses;
    // uphill support rollers have zero wrap.
    expect(downhillGuideWheels.every((g) => Math.abs(g.wrapDeg) > 4)).toBe(true);
    expect(uphillGuideWheels.every((g) => g.wrapDeg === 0)).toBe(true);
  });
});
