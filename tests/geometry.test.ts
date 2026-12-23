import { describe, expect, it } from 'vitest';
import { params } from '../src/config/parameters';
import {
  HAUL_DROP,
  bullFlangeRadius,
  bullGrooveBottomRadius,
  bullRadius,
  bullWrap,
  CARRY_W,
  carryLine,
  downhillGuideWheels,
  geometryChecks,
  guideById,
  guideAEntryWrap,
  guideAExitWrap,
  guideBEntryWrap,
  guideBExitWrap,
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
  sagStartU,
  supportAssemblyCount,
  theta,
  trackAtS,
  trackLocal,
  trackSamplesByLane,
  travelLength,
  uphillGuideWheels,
  upperSaddleU,
  upperStopU,
  worldToRopeLocal,
} from '../src/config/derived';
import {
  bullWheelSpec,
  guideWheelSpec,
  returnWheelSpec,
} from '../src/scene/mechanics';
import { SimulationController } from '../src/simulation/SimulationController';
import {
  arcPointAt,
  arcTangentAt,
  buildLoop,
  pieceEndPoint,
  pieceEndTangent,
  pieceStartPoint,
  pieceStartTangent,
  pointAtLength,
  sampleLoop,
  type ArcPiece,
  type LoopCircle3,
  type LoopPiece,
  type LoopVec,
} from '../src/simulation/loop';

const deg = (r: number): number => (r * 180) / Math.PI;
const DT = 1 / 60;

const vec = (u: number, v: number, w: number): LoopVec => ({ u, v, w });
const sub = (a: LoopVec, b: LoopVec): LoopVec => vec(a.u - b.u, a.v - b.v, a.w - b.w);
const scale = (a: LoopVec, k: number): LoopVec => vec(a.u * k, a.v * k, a.w * k);
const dot = (a: LoopVec, b: LoopVec): number => a.u * b.u + a.v * b.v + a.w * b.w;
const cross = (a: LoopVec, b: LoopVec): LoopVec =>
  vec(a.v * b.w - a.w * b.v, a.w * b.u - a.u * b.w, a.u * b.v - a.v * b.u);
const len3 = (a: LoopVec): number => Math.hypot(a.u, a.v, a.w);
const dist3 = (a: LoopVec, b: LoopVec): number =>
  Math.hypot(a.u - b.u, a.v - b.v, a.w - b.w);
const unit = (a: LoopVec): LoopVec => scale(a, 1 / (len3(a) || 1));

const arcOf = (p: LoopPiece | undefined, name: string): ArcPiece => {
  expect(p, `${name} exists`).toBeDefined();
  expect(p!.kind, `${name} must be an arc`).toBe('arc');
  if (!p || p.kind !== 'arc') throw new Error(`${name} must be an arc`);
  return p;
};

const wrapDeg = (p: LoopPiece | undefined, name: string): number =>
  deg(arcOf(p, name).sweep);

const runFor = (sim: SimulationController, seconds: number): void => {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) sim.update(DT);
};

describe('3D haul-rope loop geometry (Phase 3B vertical-dip routing)', () => {
  it('sets the documented working-plane incline of 9.53 degrees', () => {
    // Independent expectations: the site plan rises 2.45 m over 14.6 m.
    expect(deg(theta)).toBeCloseTo(9.528, 2);
    expect(planeDistance).toBeCloseTo(14.804, 2);
    expect(Math.hypot(14.6, 2.45)).toBeCloseTo(planeDistance, 9);
  });

  it('has matching wheel radii and a two-wheel vertical-dip routing chain per lane', () => {
    // Phase 3B illustrative enlarged wheels: pitch radius = lane offset = 0.55 m.
    expect(params.drive.bullPitchRadius).toBeCloseTo(params.ropeway.laneOffset, 12);
    expect(params.returnWheel.pitchRadius).toBeCloseTo(params.ropeway.laneOffset, 12);
    expect(params.drive.bullPitchRadius).toBeCloseTo(0.55, 12);
    expect(params.returnWheel.pitchRadius).toBeCloseTo(0.55, 12);
    expect(laneOffset).toBeCloseTo(0.55, 12);
    // Guide wheels are smaller routing/support rollers (illustrative 0.14 m).
    expect(params.drive.guidePitchRadius).toBeCloseTo(0.14, 12);
    expect(guideRadius).toBeCloseTo(0.14, 12);

    // Two-wheel routing per downhill lane: the entry guide wheel sits near the
    // raised carry leg (w = CARRY_W - HAUL_DROP) and higher than the exit guide
    // wheel, which sits near the lowered station plane (w = -HAUL_DROP) so the
    // connecting diagonal descends from entry to exit.
    const aEntry = loopCircles[2];
    const aExit = loopCircles[1];
    expect(aEntry.sense).toBe(1);
    expect(aExit.sense).toBe(-1);
    expect(aEntry.centre.u).toBeCloseTo(1.75, 12);
    expect(aEntry.centre.v).toBeCloseTo(-laneOffset, 12);
    expect(aEntry.centre.w).toBeCloseTo(CARRY_W - guideRadius - HAUL_DROP, 12);
    expect(aExit.centre.u).toBeCloseTo(1.05, 12);
    expect(aExit.centre.v).toBeCloseTo(-laneOffset, 12);
    expect(aExit.centre.w).toBeCloseTo(guideRadius - HAUL_DROP, 12);
    // The diagonal chain descends: the two routing centres differ by
    // (CARRY_W - r - HAUL_DROP) - (r - HAUL_DROP) = CARRY_W - 2r > 0.
    expect(CARRY_W - 2 * guideRadius).toBeGreaterThan(0);
    expect(aEntry.centre.w - aExit.centre.w).toBeCloseTo(CARRY_W - 2 * guideRadius, 12);
    expect(aEntry.centre.w - aExit.centre.w).toBeGreaterThan(0);
    // Entry is uphill of exit, and both sit before the sagging free span.
    expect(aEntry.centre.u).toBeGreaterThan(aExit.centre.u);
    expect(aEntry.centre.u).toBeLessThan(sagStartU);
    // Both lanes share the same u/w dip span, mirrored only in lateral v.
    for (const lane of ['A', 'B'] as const) {
      const wheels = downhillGuideWheels.filter((g) => g.lane === lane);
      expect(wheels).toHaveLength(2);
      expect(wheels[0].u).toBeCloseTo(1.75, 9);
      expect(wheels[1].u).toBeCloseTo(1.05, 9);
      expect(wheels[0].w).toBeCloseTo(CARRY_W - guideRadius - HAUL_DROP, 9);
      expect(wheels[1].w).toBeCloseTo(guideRadius - HAUL_DROP, 9);
      expect(wheels[0].v).toBeCloseTo(lane === 'A' ? -laneOffset : laneOffset, 12);
      expect(wheels[1].v).toBeCloseTo(lane === 'A' ? -laneOffset : laneOffset, 12);
    }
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

  it('closes with a total signed turning of exactly 360 degrees over six 3D circles', () => {
    const total = loop.pieces.reduce(
      (sum, p) => sum + (p.kind === 'arc' ? p.sweep : 0),
      0,
    );
    expect(deg(total)).toBeCloseTo(360, 6);
    // Six circles (bull, two lane-A guides, return, two lane-B guides) ->
    // twelve alternating pieces (arc, line, ...).
    expect(loop.pieces).toHaveLength(12);
    expect(loopCircles).toHaveLength(6);
    expect(loopCircles.map((c) => c.sense)).toEqual([1, -1, 1, 1, -1, 1]);
    // Bull (index 0, w = -HAUL_DROP) and return (index 3, w = CARRY_W - HAUL_DROP)
    // lie in planes normal to +W; the four two-wheel routing guides lie in
    // their lane planes (axis +V).
    const AXIS_W = vec(0, 0, 1);
    const AXIS_V = vec(0, 1, 0);
    expect(loopCircles[0].centre.w).toBeCloseTo(-HAUL_DROP, 12);
    expect(loopCircles[3].centre.w).toBeCloseTo(CARRY_W - HAUL_DROP, 12);
    for (const i of [0, 3]) {
      expect(loopCircles[i].axis.u).toBeCloseTo(AXIS_W.u, 12);
      expect(loopCircles[i].axis.v).toBeCloseTo(AXIS_W.v, 12);
      expect(loopCircles[i].axis.w).toBeCloseTo(AXIS_W.w, 12);
    }
    for (const i of [1, 2, 4, 5]) {
      expect(loopCircles[i].axis.u).toBeCloseTo(AXIS_V.u, 12);
      expect(loopCircles[i].axis.v).toBeCloseTo(AXIS_V.v, 12);
      expect(loopCircles[i].axis.w).toBeCloseTo(AXIS_V.w, 12);
    }
  });

  it('closes every 3D piece end-to-start with matching tangents (C1 continuity)', () => {
    const n = loop.pieces.length;
    for (let i = 0; i < n; i++) {
      const a = loop.pieces[i];
      const b = loop.pieces[(i + 1) % n];
      const end = pieceEndPoint(a);
      const start = pieceStartPoint(b);
      expect(
        dist3(end, start),
        `3D gap between piece ${i} and ${(i + 1) % n}`,
      ).toBeLessThan(1e-9);
      const tEnd = pieceEndTangent(a);
      const tStart = pieceStartTangent(b);
      expect(
        dot(tEnd, tStart),
        `tangent mismatch at joint ${i}->${(i + 1) % n}`,
      ).toBeGreaterThan(1 - 1e-9);
      expect(len3(tEnd), `unit end tangent piece ${i}`).toBeCloseTo(1, 12);
      expect(len3(tStart), `unit start tangent piece ${(i + 1) % n}`).toBeCloseTo(1, 12);
      // Compare tangents sampled just inside each piece via the arc-length API.
      const sEnd = a.s0 + a.length - 1e-7;
      const sStart = b.s0 + 1e-7;
      const tA = pointAtLength(loop.pieces, haulLoopLength, sEnd).tangent;
      const tB = pointAtLength(loop.pieces, haulLoopLength, sStart).tangent;
      expect(
        dot(tA, tB),
        `arc-length tangent mismatch at joint ${i}->${(i + 1) % n}`,
      ).toBeGreaterThan(1 - 1e-5);
    }
  });

  it('runs the mixed-sense two-wheel routing wraps with signed +/- wraps', () => {
    const bull = wrapDeg(bullWrap, 'bull');
    const ret = wrapDeg(returnWrap, 'return');
    const aEntry = wrapDeg(guideAEntryWrap, 'D-A1');
    const aExit = wrapDeg(guideAExitWrap, 'D-A2');
    const bEntry = wrapDeg(guideBEntryWrap, 'D-B1');
    const bExit = wrapDeg(guideBExitWrap, 'D-B2');

    expect(bull).toBeCloseTo(180, 6);
    expect(ret).toBeCloseTo(180, 6);
    // Two-wheel routing per lane: the entry and exit wraps mirror each other
    // and cancel around each lane's raised carry/return diagonal.
    expect(Math.abs(aEntry)).toBeGreaterThan(10);
    expect(aEntry).toBeCloseTo(-aExit, 6);
    expect(bEntry).toBeCloseTo(-bExit, 6);
    expect(aEntry).toBeCloseTo(-bEntry, 6);
    expect(aExit).toBeCloseTo(-bExit, 6);
    expect(aEntry + aExit + bEntry + bExit).toBeCloseTo(0, 9);
    expect(bull + ret + aEntry + aExit + bEntry + bExit).toBeCloseTo(360, 6);

    expect(haulLoopLength).toBeGreaterThan(30);
    expect(haulLoopLength).toBeLessThan(36);

    expect(loopCircles.map((c) => c.sense)).toEqual([1, -1, 1, 1, -1, 1]);
  });

  it('defines all four downhill vertical-axis guide wheels in their lane planes with 3D contacts', () => {
    expect(downhillGuideWheels).toHaveLength(4);
    expect(downhillGuideWheels.map((g) => g.id)).toEqual(['D-A1', 'D-A2', 'D-B1', 'D-B2']);
    expect(downhillGuideWheels.map((g) => g.lane)).toEqual(['A', 'A', 'B', 'B']);
    expect(downhillGuideWheels.map((g) => g.route)).toEqual([
      'dip-entry',
      'dip-exit',
      'dip-entry',
      'dip-exit',
    ]);
    expect(downhillGuideWheels.map((g) => g.sense)).toEqual([1, -1, -1, 1]);
    expect(downhillGuideWheels.map((g) => g.contactSide)).toEqual([1, -1, 1, -1]);
    expect(downhillGuideWheels.map((g) => g.loopCircleIndex)).toEqual([2, 1, 4, 5]);
    const expectedWraps = [26.0093, -26.0093, -26.0093, 26.0093];
    downhillGuideWheels.forEach((g, i) => {
      expect(g.wrapDeg, `${g.id} signed wrap`).toBeCloseTo(expectedWraps[i], 3);
    });

    const expectedU = [1.75, 1.05, 1.75, 1.05];
    const expectedW = [
      CARRY_W - guideRadius - HAUL_DROP,
      guideRadius - HAUL_DROP,
      CARRY_W - guideRadius - HAUL_DROP,
      guideRadius - HAUL_DROP,
    ];
    downhillGuideWheels.forEach((g, i) => {
      expect(g.role).toBe('downhill-routing');
      expect(g.axis.u).toBeCloseTo(0, 12);
      expect(g.axis.v).toBeCloseTo(1, 12);
      expect(g.axis.w).toBeCloseTo(0, 12);
      expect(g.plane.normal).toEqual(g.axis);
      expect(g.plane.point).toEqual({ u: g.u, v: g.v, w: g.w });
      const laneV = g.lane === 'A' ? -laneOffset : laneOffset;
      expect(g.v).toBeCloseTo(laneV, 12);
      expect(g.u).toBeCloseTo(expectedU[i], 9);
      expect(g.w).toBeCloseTo(expectedW[i], 9);
      expect(g.radius).toBeCloseTo(guideRadius, 12);
      expect(g.flangeRadius).toBeCloseTo(guideFlangeRadius, 12);
      expect(g.width).toBeCloseTo(params.drive.guideWidth, 12);
      const c = loopCircles[g.loopCircleIndex!];
      expect(dist3({ u: g.u, v: g.v, w: g.w }, c.centre)).toBeCloseTo(0, 12);
      expect(c.radius).toBeCloseTo(g.radius, 12);
      expect(c.axis.v).toBeCloseTo(g.axis.v, 12);
      expect(g.entryContact).not.toBeNull();
      expect(g.exitContact).not.toBeNull();
      expect(g.entryTangent).not.toBeNull();
      expect(g.exitTangent).not.toBeNull();
      const centre = { u: g.u, v: g.v, w: g.w };
      for (const [point, tangent, label] of [
        [g.entryContact!, g.entryTangent!, 'entry'],
        [g.exitContact!, g.exitTangent!, 'exit'],
      ] as const) {
        const radial = sub(point, centre);
        expect(dot(radial, g.axis), `${g.id} ${label} in wheel plane`).toBeCloseTo(0, 9);
        expect(point.v, `${g.id} ${label} lane plane`).toBeCloseTo(laneV, 9);
        expect(len3(radial), `${g.id} ${label} pitch radius`).toBeCloseTo(g.radius, 9);
        expect(Math.abs(dot(radial, tangent)) / len3(radial), `${g.id} ${label} radial tangent`).toBeLessThan(1e-9);
        expect(len3(tangent), `${g.id} ${label} unit tangent`).toBeCloseTo(1, 9);
        expect(dot(tangent, g.axis), `${g.id} ${label} tangent in plane`).toBeCloseTo(0, 9);
      }
    });
    // Straight-leg contacts sit on the raised travel plane (w = CARRY_W - HAUL_DROP)
    // or the lowered station/bull plane (w = -HAUL_DROP); entry/exit contacts on
    // the diagonal descend from the entry wheel down to the exit wheel.
    const carryW = CARRY_W - HAUL_DROP;
    const byId = (id: string) => guideById.get(id)!;
    expect(byId('D-A1').exitContact!.w).toBeCloseTo(carryW, 9);
    expect(byId('D-A2').entryContact!.w).toBeCloseTo(-HAUL_DROP, 9);
    expect(byId('D-B1').entryContact!.w).toBeCloseTo(carryW, 9);
    expect(byId('D-B2').exitContact!.w).toBeCloseTo(-HAUL_DROP, 9);
    expect(byId('D-A1').entryContact!.w).toBeGreaterThan(byId('D-A2').exitContact!.w);
    expect(byId('D-A1').entryContact!.u).toBeGreaterThan(byId('D-A2').exitContact!.u);
    expect(byId('D-B1').exitContact!.w).toBeGreaterThan(byId('D-B2').entryContact!.w);
  });

  it('connects every consecutive 3D circle with a straight common tangent respecting both wheel planes and wrap senses', () => {
    const links: Array<{
      piece: LoopPiece;
      name: string;
      c1: number;
      c2: number;
    }> = [
      { piece: loop.pieces[1], name: 'bull->A2', c1: 0, c2: 1 },
      { piece: loop.pieces[3], name: 'A2->A1', c1: 1, c2: 2 },
      { piece: loop.pieces[5], name: 'A1->return', c1: 2, c2: 3 },
      { piece: loop.pieces[7], name: 'return->B1', c1: 3, c2: 4 },
      { piece: loop.pieces[9], name: 'B1->B2', c1: 4, c2: 5 },
      { piece: loop.pieces[11], name: 'B2->bull', c1: 5, c2: 0 },
    ];
    expect(links).toHaveLength(6);
    expect(loop.pieces).toHaveLength(12);
    for (const { piece, name, c1, c2 } of links) {
      expect(piece.kind, `${name} line`).toBe('line');
      if (piece.kind !== 'line') continue;
      const p1 = piece.p1;
      const p2 = piece.p2;
      const a = loopCircles[c1];
      const b = loopCircles[c2];
      const r1 = sub(p1, a.centre);
      const r2 = sub(p2, b.centre);
      // Endpoints lie on both pitch circles and inside both wheel planes.
      expect(len3(r1), `${name} p1 pitch radius`).toBeCloseTo(a.radius, 9);
      expect(len3(r2), `${name} p2 pitch radius`).toBeCloseTo(b.radius, 9);
      expect(dot(r1, a.axis), `${name} p1 in circle 1 plane`).toBeCloseTo(0, 9);
      expect(dot(r2, b.axis), `${name} p2 in circle 2 plane`).toBeCloseTo(0, 9);
      // Straight tangent direction is perpendicular to both radii and lies in
      // both wheel planes.
      const delta = sub(p2, p1);
      const l = len3(delta);
      expect(l, `${name} non-degenerate`).toBeGreaterThan(0.15);
      const dir = scale(delta, 1 / l);
      expect(Math.abs(dot(dir, unit(r1))), `${name} radial-perpendicular p1`).toBeLessThan(1e-9);
      expect(Math.abs(dot(dir, unit(r2))), `${name} radial-perpendicular p2`).toBeLessThan(1e-9);
      expect(Math.abs(dot(dir, a.axis)), `${name} line in plane 1`).toBeLessThan(1e-9);
      expect(Math.abs(dot(dir, b.axis)), `${name} line in plane 2`).toBeLessThan(1e-9);
      // Travel direction agrees with the right-hand wrap sense of both wheels.
      const t1 = unit(scale(cross(a.axis, r1), a.sense ?? 1));
      const t2 = unit(scale(cross(b.axis, r2), b.sense ?? 1));
      expect(dot(dir, t1), `${name} compatible with circle 1 sense`).toBeGreaterThan(1 - 1e-7);
      expect(dot(dir, t2), `${name} compatible with circle 2 sense`).toBeGreaterThan(1 - 1e-7);
    }
  });

  it('keeps the straight carrier legs on the raised travel plane w = CARRY_W - HAUL_DROP, v = +/-laneOffset across the full travel range', () => {
    const travelW = CARRY_W - HAUL_DROP;
    expect(travelW).toBeCloseTo(0.27, 12);
    expect(carryLine.kind).toBe('line');
    if (carryLine.kind !== 'line') throw new Error('carry leg must be a line');
    expect(carryLine.p1.v).toBeCloseTo(-laneOffset, 9);
    expect(carryLine.p2.v).toBeCloseTo(-laneOffset, 9);
    expect(carryLine.p1.w).toBeCloseTo(travelW, 9);
    expect(carryLine.p2.w).toBeCloseTo(travelW, 9);
    expect(carryLine.p1.u).toBeCloseTo(loopCircles[2].centre.u, 9);
    expect(carryLine.p1.u).toBeCloseTo(1.75, 9);
    expect(carryLine.p2.u).toBeCloseTo(planeDistance, 9);
    expect(carryLine.p1.u).toBeLessThanOrEqual(lowerStopU);
    expect(carryLine.p2.u).toBeGreaterThanOrEqual(upperStopU);
    expect(lowerStopU).toBeGreaterThan(0);
    expect(upperStopU).toBeLessThan(planeDistance);
    expect(carryLine.p1.v).toBeCloseTo(-0.55, 9);

    expect(returnLine.kind).toBe('line');
    if (returnLine.kind !== 'line') throw new Error('return leg must be a line');
    expect(returnLine.p1.u).toBeCloseTo(planeDistance, 9);
    expect(returnLine.p2.u).toBeCloseTo(loopCircles[4].centre.u, 9);
    expect(returnLine.p2.u).toBeCloseTo(1.75, 9);
    expect(returnLine.p1.v).toBeCloseTo(laneOffset, 9);
    expect(returnLine.p2.v).toBeCloseTo(laneOffset, 9);
    expect(returnLine.p1.w).toBeCloseTo(travelW, 9);
    expect(returnLine.p2.w).toBeCloseTo(travelW, 9);
    expect(returnLine.p2.u).toBeLessThanOrEqual(lowerStopU);
    expect(returnLine.p1.u).toBeGreaterThanOrEqual(upperStopU);
    expect(returnLine.p2.v).toBeCloseTo(0.55, 9);
  });

  it('keeps both stationary track ropes parallel with identical normal offset and sag profile', () => {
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

  it('keeps the stationary track ropes clear of all guide wheels in 3D', () => {
    // Bull/return wheels stay in w = 0; their clearance is axial (normal w).
    const maxWheelHalfWidth =
      Math.max(
        params.drive.bullWidth,
        params.returnWheel.width,
        params.drive.guideWidth,
      ) / 2;
    const axialClearance =
      params.ropeway.trackRopeOffsetNormal -
      (maxWheelHalfWidth + params.rope.trackDiameter / 2);
    expect(axialClearance).toBeGreaterThan(0.05);

    // The vertical dip wheels lie directly below the track ropes in the same
    // lane plane: clearance is vertical in w, including the flange top and the
    // track rope surface radius.
    for (const g of guideWheels) {
      const track = trackLocal(g.u, g.lane);
      expect(track.v).toBeCloseTo(g.v, 12);
      const wheelTop = g.w + g.flangeRadius;
      const clearance = track.w - params.rope.trackDiameter / 2 - wheelTop;
      expect(clearance, `${g.id} track-rope to flange clearance`).toBeGreaterThan(0.02);
      // All dip wheels sit below the w = 0 haul plane and inside the sag-free
      // station zone (sag starts beyond the dip exit).
      if (g.role === 'downhill-routing') {
        expect(g.w + g.flangeRadius).toBeLessThan(0.38);
        expect(g.u).toBeLessThan(sagStartU);
        expect(sagAtU(g.u)).toBe(0);
      }
    }
    // Sag starts beyond the outer downhill flange edges so the track rope
    // station never passes through a tipped dip wheel.
    const maxRoutingOuterU = Math.max(
      ...downhillGuideWheels.map((g) => g.u + g.flangeRadius),
    );
    expect(sagStartU).toBeGreaterThan(maxRoutingOuterU);
  });

  it('solves a different 3D wheel-radius / lane-spacing parameter set coherently', () => {
    // Proves the 3D mixed-sense solver is parametric rather than tuned to the
    // site parameters: bull/return in w = 0, two three-wheel vertical dip chains.
    const R = 0.5;
    const r = 0.12;
    const D = 13.0;
    const a = (16 * Math.PI) / 180;
    const L = 0.26;
    const entry = 0.92;
    const middle = entry + 2 * r * Math.sin(a) + L * Math.cos(a);
    const exit = 2 * middle - entry;
    const middleW = -r + 2 * r * Math.cos(a) - L * Math.sin(a);
    const AXIS_W = vec(0, 0, 1);
    const AXIS_V = vec(0, 1, 0);
    const circles: LoopCircle3[] = [
      { centre: vec(0, 0, 0), radius: R, axis: AXIS_W, sense: 1 },
      { centre: vec(entry, -R, -r), radius: r, axis: AXIS_V, sense: 1 },
      { centre: vec(middle, -R, middleW), radius: r, axis: AXIS_V, sense: -1 },
      { centre: vec(exit, -R, -r), radius: r, axis: AXIS_V, sense: 1 },
      { centre: vec(D, 0, 0), radius: R, axis: AXIS_W, sense: 1 },
      { centre: vec(exit, R, -r), radius: r, axis: AXIS_V, sense: -1 },
      { centre: vec(middle, R, middleW), radius: r, axis: AXIS_V, sense: 1 },
      { centre: vec(entry, R, -r), radius: r, axis: AXIS_V, sense: -1 },
    ];
    const alt = buildLoop(circles);
    expect(alt.pieces).toHaveLength(16);
    for (let i = 0; i < alt.pieces.length; i++) {
      const p = alt.pieces[i];
      const q = alt.pieces[(i + 1) % alt.pieces.length];
      expect(dist3(pieceEndPoint(p), pieceStartPoint(q))).toBeLessThan(1e-9);
      expect(dot(pieceEndTangent(p), pieceStartTangent(q))).toBeGreaterThan(1 - 1e-9);
    }
    const expectedLength =
      2 * Math.PI * R + 2 * entry + 2 * (D - exit) + 2 * (2 * L + 4 * r * a);
    expect(alt.length).toBeCloseTo(expectedLength, 9);
    const total = alt.pieces.reduce(
      (sum, p) => sum + (p.kind === 'arc' ? p.sweep : 0),
      0,
    );
    expect(deg(total)).toBeCloseTo(360, 6);
    expect(alt.length).toBeGreaterThan(20);
  });

  it('samples signed arcs and point tangents consistently in 3D', () => {
    const total = haulLoopLength;
    const eps = 1e-6;
    for (const piece of loop.pieces) {
      if (piece.kind !== 'arc') continue;
      // Sample three points inside each arc (including the reversed-sense dip
      // bottom wheels and CW lane-B wheels).
      for (const f of [0.1, 0.5, 0.9]) {
        const s = piece.s0 + piece.length * f;
        const p = pointAtLength(loop.pieces, total, s);
        const ahead = pointAtLength(loop.pieces, total, s + eps);
        const d = unit(sub(ahead, p));
        expect(p.tangent.u).toBeCloseTo(d.u, 4);
        expect(p.tangent.v).toBeCloseTo(d.v, 4);
        expect(p.tangent.w).toBeCloseTo(d.w, 4);
        // Arc samples lie on the 3D circle in its own wheel plane at pitch radius.
        const c = loopCircles[p.circleIndex];
        const radial = sub(p, c.centre);
        expect(len3(radial)).toBeCloseTo(c.radius, 9);
        expect(dot(radial, c.axis)).toBeCloseTo(0, 9);
        // The analytic arc tangent matches the finite-difference travel direction.
        const analytic = arcTangentAt(piece, piece.a0 + piece.sweep * f);
        expect(dot(analytic, d)).toBeGreaterThan(1 - 1e-5);
      }
    }
  });

  it('does not self-intersect in 3D', () => {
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
        const d = Math.hypot(
          pts[i].u - pts[j].u,
          pts[i].v - pts[j].v,
          pts[i].w - pts[j].w,
        );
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
    ).toBeGreaterThan(0.001);
  });

  it('never lets the haul rope cut through a wheel pitch sphere, rim, flange, hub or shaft', () => {
    // Every sampled haul-rope point must stay outside or on every wheel's 3D
    // pitch sphere: equality is allowed only on that wheel's own contact arc.
    const pts = sampleLoop(loop.pieces, 0.01);
    for (const pt of pts) {
      for (let i = 0; i < loopCircles.length; i++) {
        const c = loopCircles[i];
        const d = dist3(pt, c.centre);
        const onOwnArc = pt.onArc && pt.circleIndex === i;
        if (onOwnArc) {
          expect(d).toBeCloseTo(c.radius, 9);
        } else {
          expect(
            d,
            `rope sample s=${pt.s.toFixed(3)} inside 3D pitch sphere ${i} (d=${d.toFixed(4)} < r=${c.radius})`,
          ).toBeGreaterThanOrEqual(c.radius - 1e-6);
        }
      }
      // Zero-wrap uphill support rollers: the straight rope is tangent to each
      // vertical roller (3D distance >= radius everywhere).
      for (const g of uphillGuideWheels) {
        const d = dist3(pt, { u: g.u, v: g.v, w: g.w });
        expect(
          d,
          `rope sample s=${pt.s.toFixed(3)} inside uphill roller ${g.id}`,
        ).toBeGreaterThanOrEqual(guideRadius - 1e-6);
      }
    }

    // Solid-part collision check in each wheel's own cylindrical frame: a rope
    // sample whose centreline enters the wheel's outer rim/flange cylinder must
    // lie in the empty groove corridor (axial clearance for the rope radius,
    // radial centreline at or outside the pitch circle). Anything else would be
    // clipping the rim/flange, and anything inside the pitch circle/hub/shaft
    // radius is already excluded above.
    const wheelsWithSpecs: Array<{
      name: string;
      centre: LoopVec;
      axis: LoopVec;
      radius: number;
      flangeRadius: number;
      width: number;
      spec: ReturnType<typeof guideWheelSpec>;
    }> = [
      {
        name: 'bull',
        centre: loopCircles[0].centre,
        axis: loopCircles[0].axis,
        radius: bullRadius,
        flangeRadius: bullFlangeRadius,
        width: params.drive.bullWidth,
        spec: bullWheelSpec(),
      },
      {
        name: 'return',
        centre: loopCircles[3].centre,
        axis: loopCircles[3].axis,
        radius: returnRadius,
        flangeRadius: returnFlangeRadius,
        width: params.returnWheel.width,
        spec: returnWheelSpec(),
      },
      ...downhillGuideWheels.map((g) => ({
        name: g.id,
        centre: { u: g.u, v: g.v, w: g.w },
        axis: g.axis,
        radius: g.radius,
        flangeRadius: g.flangeRadius,
        width: g.width,
        spec: guideWheelSpec(g.id),
      })),
      ...uphillGuideWheels.map((g) => ({
        name: g.id,
        centre: { u: g.u, v: g.v, w: g.w },
        axis: g.axis,
        radius: g.radius,
        flangeRadius: g.flangeRadius,
        width: g.width,
        spec: guideWheelSpec(g.id),
      })),
    ];
    for (const w of wheelsWithSpecs) {
      const grooveHalfWidth = Math.max(
        haulRopeRadius * 1.5,
        w.spec.width * 0.085,
      );
      // Groove is wide enough for the rope tube; rim/hub/shaft sit inside the
      // groove floor and clear the rope surface.
      expect(grooveHalfWidth - haulRopeRadius, `${w.name} groove axial clearance`).toBeGreaterThan(0.001);
      expect(w.radius - haulRopeRadius, `${w.name} groove floor above rim bore`).toBeGreaterThan(
        w.spec.rimInnerRadius,
      );
      expect(w.radius, `${w.name} rope centre clear of hub`).toBeGreaterThan(
        w.spec.hubRadius + haulRopeRadius,
      );
      expect(w.radius, `${w.name} rope centre clear of shaft`).toBeGreaterThan(
        w.spec.shaftRadius + haulRopeRadius,
      );
      expect(w.spec.flangeHeight, `${w.name} flange above rope`).toBeGreaterThan(haulRopeRadius);
      for (const pt of pts) {
        const delta = sub(pt, w.centre);
        const axial = dot(delta, w.axis);
        const r2 = Math.max(0, dot(delta, delta) - axial * axial);
        const radial = Math.sqrt(r2);
        const insideCylinder =
          radial < w.flangeRadius - 1e-6 && Math.abs(axial) < w.width / 2 - 1e-6;
        if (!insideCylinder) continue;
        expect(
          Math.abs(axial),
          `rope sample s=${pt.s.toFixed(3)} has no axial groove clearance at ${w.name}`,
        ).toBeLessThanOrEqual(grooveHalfWidth - haulRopeRadius + 1e-6);
        expect(
          radial,
          `rope sample s=${pt.s.toFixed(3)} clips below the pitch groove floor at ${w.name}`,
        ).toBeGreaterThanOrEqual(w.radius - 0.005);
      }
    }
  });

  it('seats the rope in the groove: wrap samples sit at pitch radius on each wheel plane', () => {
    const checkArc = (
      piece: LoopPiece,
      pitch: number,
      axis: LoopVec,
      name: string,
    ): void => {
      expect(piece.kind, `${name} arc`).toBe('arc');
      if (piece.kind !== 'arc') return;
      for (const f of [0, 0.25, 0.5, 0.75, 1]) {
        const a = piece.a0 + piece.sweep * f;
        const p = arcPointAt(piece, a);
        // The sample lies in the wheel plane at pitch radius.
        const radial = sub(p, piece.centre);
        expect(dot(radial, axis), `${name} in wheel plane`).toBeCloseTo(0, 9);
        expect(len3(radial), `${name} pitch radius`).toBeCloseTo(pitch, 9);
        expect(piece.radius).toBeCloseTo(pitch, 9);
        // World round-trip of the 3D rope frame.
        const world = ropeLocalToWorld(p.u, p.v, p.w);
        expect(Number.isFinite(world.x) && Number.isFinite(world.y) && Number.isFinite(world.z)).toBe(true);
        const back = worldToRopeLocal(world.x, world.y, world.z);
        expect(back.u).toBeCloseTo(p.u, 9);
        expect(back.v).toBeCloseTo(p.v, 9);
        expect(back.w).toBeCloseTo(p.w, 9);
        // Rope centre sits at pitch radius, so rope surface touches the groove
        // bottom (pitch - rope radius) and the flanges rise above it.
        const grooveBottom = pitch - haulRopeRadius;
        expect(len3(radial) - haulRopeRadius).toBeCloseTo(grooveBottom, 9);
      }
    };
    checkArc(bullWrap, bullRadius, vec(0, 0, 1), 'bull');
    checkArc(returnWrap, returnRadius, vec(0, 0, 1), 'return');
    checkArc(guideAExitWrap, guideRadius, vec(0, 1, 0), 'D-A2');
    checkArc(guideAEntryWrap, guideRadius, vec(0, 1, 0), 'D-A1');
    checkArc(guideBEntryWrap, guideRadius, vec(0, 1, 0), 'D-B1');
    checkArc(guideBExitWrap, guideRadius, vec(0, 1, 0), 'D-B2');
    // The groove floor itself sits one rope radius below the pitch radius on
    // every wheel family.
    expect(bullRadius - haulRopeRadius).toBeCloseTo(bullGrooveBottomRadius, 12);
    expect(returnRadius - haulRopeRadius).toBeCloseTo(returnGrooveBottomRadius, 12);
    expect(guideRadius - haulRopeRadius).toBeCloseTo(guideGrooveBottomRadius, 12);
  });

  it('applies zero sag outside the free span', () => {
    expect(sagAtU(lowerSaddleU)).toBe(0);
    expect(sagAtU(0)).toBe(0);
    expect(sagAtU(params.ropeway.sagStartU)).toBe(0);
    expect(sagAtU(upperSaddleU)).toBe(0);
    const mid = (params.ropeway.sagStartU + planeDistance - params.ropeway.sagEndMargin) / 2;
    expect(sagAtU(mid)).toBeGreaterThan(0.05);
  });

  it('passes every structural validation check and includes the 3D vertical-dip checks', () => {
    const checks = geometryChecks();
    const failed = checks.filter((c) => !c.ok);
    expect(failed.map((c) => `${c.id} (${c.detail})`)).toEqual([]);
    const ids = checks.map((c) => c.id);
    for (const id of [
      'routing-guide-count',
      'uphill-guide-count',
      'guide-total-count',
      'support-assembly-count',
      'routing-guide-wraps',
      'routing-guide-senses',
      'routing-axles-vertical',
      'downhill-two-wheel-chain',
      'two-wheel-descent',
      'routing-plane-containment',
      'routing-tangency',
      'closed-loop-continuous',
      'closed-loop-turning',
      'carry-leg-straight',
      'return-leg-straight',
      'parallel-track-lanes',
      'track-rope-clears-wheels',
      'track-ropes-clear-vertical-dips',
      'support-rollers-tangent',
      'upper-guides-support-from-below',
      'routing-guides-clear',
      'routing-flange-clearance',
      'routing-guides-clear-of-bull',
      'lower-stop-clear-of-guides',
      'sag-starts-beyond-guides',
      'upper-stop-clear-of-support-rollers',
      'carrier-envelope-clear-of-upper-roller',
      'haul-loop-length',
    ]) {
      expect(ids, id).toContain(id);
    }
    expect(ids).not.toContain('downhill-over-under');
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
    expect(midpointGap).toBeCloseTo(0.56, 9);
    expect(midpointGap).toBeGreaterThan(0.5);
  });

  it('keeps carts and their stops clear of the two-wheel routing guide cluster in 3D', () => {
    // The two downhill routing wheels per lane occupy u in [1.05, 1.75]; the
    // lower carrier stop (u = 2.8) sits further uphill than the outer flange.
    const dipOuterEdge = Math.max(
      ...downhillGuideWheels.map((g) => g.u + g.flangeRadius),
    );
    expect(dipOuterEdge).toBeCloseTo(1.75 + guideFlangeRadius, 9);
    expect(lowerStopU - dipOuterEdge).toBeGreaterThan(0.2);
    // Every downhill routing flange stays clear of the cart lower stop.
    for (const g of downhillGuideWheels) {
      const outerU = g.u + g.flangeRadius;
      expect(outerU, `${g.id} clear of lower stop`).toBeLessThan(lowerStopU - 0.2);
    }
    // Uphill support rollers stay clear of the upper stop.
    for (const g of uphillGuideWheels) {
      expect(g.u - g.flangeRadius, `${g.id} clear of upper stop`).toBeGreaterThan(
        upperStopU + 0.15,
      );
    }
    // Along the full cart travel the haul rope lies on the raised straight
    // travel lane w = CARRY_W - HAUL_DROP tangent to the entry guide wheel
    // and clear of the routing cluster beyond the lower stop.
    const travelW = CARRY_W - HAUL_DROP;
    for (const lane of ['A', 'B'] as const) {
      const leg = lane === 'A' ? carryLine : returnLine;
      expect(leg.kind).toBe('line');
      if (leg.kind !== 'line') continue;
      const legMinU = Math.min(leg.p1.u, leg.p2.u);
      const legMaxU = Math.max(leg.p1.u, leg.p2.u);
      const laneV = lane === 'A' ? -laneOffset : laneOffset;
      expect(leg.p1.w).toBeCloseTo(travelW, 12);
      expect(leg.p2.w).toBeCloseTo(travelW, 12);
      expect(leg.p1.v).toBeCloseTo(laneV, 12);
      expect(leg.p2.v).toBeCloseTo(laneV, 12);
      for (const sample of trackSamplesByLane[lane]) {
        expect(sample.p.u).toBeGreaterThanOrEqual(lowerStopU - 1e-9);
        expect(sample.p.u).toBeLessThanOrEqual(upperStopU + 1e-9);
        expect(sample.p.u).toBeGreaterThan(dipOuterEdge + 0.2);
        expect(sample.p.u).toBeGreaterThanOrEqual(legMinU - 1e-9);
        expect(sample.p.u).toBeLessThanOrEqual(legMaxU + 1e-9);
        const haulPoint = vec(sample.p.u, laneV, travelW);
        for (const g of guideWheels) {
          // Every cart-position haul-rope point is at least a flange radius
          // from every guide wheel centre in 3D.
          expect(dist3(haulPoint, { u: g.u, v: g.v, w: g.w })).toBeGreaterThan(
            g.flangeRadius,
          );
        }
      }
    }
  });
});

describe('guide wheels and individual supports (Phase 3B vertical-dip layout)', () => {
  it('provides eight guide wheels: four downhill two-wheel routing and four uphill support rollers', () => {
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
    // Two per lane downhill, two per lane uphill.
    for (const lane of ['A', 'B'] as const) {
      expect(downhillGuideWheels.filter((g) => g.lane === lane)).toHaveLength(2);
      expect(uphillGuideWheels.filter((g) => g.lane === lane)).toHaveLength(2);
    }
  });

  it('keeps every guide-wheel axle vertical (+V = ROPE_V), including the new dip wheels', () => {
    for (const g of guideWheels) {
      expect(g.axis.u, `${g.id} axis u`).toBeCloseTo(0, 12);
      expect(g.axis.v, `${g.id} axis v`).toBeCloseTo(1, 12);
      expect(g.axis.w, `${g.id} axis w`).toBeCloseTo(0, 12);
      expect(g.plane.normal).toEqual(g.axis);
      expect(g.plane.point).toEqual({ u: g.u, v: g.v, w: g.w });
      expect(g.radius).toBeCloseTo(guideRadius, 12);
      expect(g.flangeRadius).toBeCloseTo(guideFlangeRadius, 12);
      expect(g.width).toBeCloseTo(params.drive.guideWidth, 12);
    }
  });

  it('places the uphill support rollers straight-aligned with zero wrap on the raised travel plane', () => {
    const offsets = params.drive.guideSupportOffsets;
    const travelW = CARRY_W - HAUL_DROP;
    expect(travelW).toBeCloseTo(0.27, 12);
    for (const g of uphillGuideWheels) {
      expect(g.role).toBe('uphill-straight');
      expect(g.route).toBe('straight');
      expect(g.wrapDeg).toBe(0);
      expect(g.loopCircleIndex).toBeNull();
      expect(g.contact).not.toBeNull();
      if (!g.contact) continue;
      // Contact point is exactly on the raised straight haul-rope travel lane
      // at w = CARRY_W - HAUL_DROP.
      expect(g.contact.v).toBeCloseTo(g.lane === 'A' ? -laneOffset : laneOffset, 9);
      expect(g.contact.w).toBeCloseTo(travelW, 9);
      // Contact lies in the roller wheel plane at pitch radius (radial = -w*r
      // for lane A, +w*r for lane B, i.e. zero wrap tangent contact).
      expect(g.contact.v).toBeCloseTo(g.v, 9);
      expect(dot(sub(g.contact, { u: g.u, v: g.v, w: g.w }), g.axis)).toBeCloseTo(0, 9);
      expect(dist3(g.contact, { u: g.u, v: g.v, w: g.w })).toBeCloseTo(guideRadius, 9);
      // Wheels sit beside the lane plane in v? No: the roller plane is v =
      // laneOffest and the roller centre is offset along w by exactly r.
      expect(g.v).toBeCloseTo(g.lane === 'A' ? -laneOffset : laneOffset, 9);
      // Both lanes carry the roller one pitch radius BELOW the haul rope so
      // the rope rests on top of each groove (highest point of the wheel).
      expect(g.w).toBeCloseTo(travelW - guideRadius, 9);
      expect(g.w).toBeLessThan(g.contact.w);
      expect(g.contactSide).toBe(g.lane === 'A' ? 1 : -1);
      // Tangent vectors are unit and radial-perpendicular and lie in the lane plane.
      for (const t of [g.entryTangent!, g.exitTangent!]) {
        expect(len3(t)).toBeCloseTo(1, 9);
        expect(dot(t, g.axis)).toBeCloseTo(0, 9);
        expect(dot(t, sub(g.contact, { u: g.u, v: g.v, w: g.w }))).toBeCloseTo(0, 9);
        // Lane A straight rope travels +u, lane B travels -u.
        expect(t.u).toBeCloseTo(g.lane === 'A' ? 1 : -1, 9);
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
      expect(Math.abs(g.w - travelW)).toBeCloseTo(guideRadius, 9);
    }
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
    expect(downhillGuideWheels.map((g) => g.sense)).toEqual([1, -1, -1, 1]);
    expect(uphillGuideWheels.every((g) => g.wrapDeg === 0)).toBe(true);
  });
});

describe('3D haul-rope kinematics and animation consistency', () => {
  it('rolls every wheel in the direction consistent with its 3D rope tangent', () => {
    const travellingWheels = [
      { name: 'bull', piece: arcOf(bullWrap, 'bull'), axis: loopCircles[0].axis, sense: 1 },
      ...downhillGuideWheels.map((g) => ({
        name: g.id,
        piece: arcOf(
          loop.pieces.find((p) => p.kind === 'arc' && p.circleIndex === g.loopCircleIndex),
          g.id,
        ),
        axis: g.axis,
        sense: g.sense,
      })),
      { name: 'return', piece: arcOf(returnWrap, 'return'), axis: loopCircles[3].axis, sense: 1 },
    ];
    for (const w of travellingWheels) {
      for (const f of [0.1, 0.5, 0.9]) {
        const a = w.piece.a0 + w.piece.sweep * f;
        const radius = sub(arcPointAt(w.piece, a), w.piece.centre);
        const travel = arcTangentAt(w.piece, a);
        // For positive rope travel the wheel rotates with angular rate
        // sense * v / r about its own axis; the rim surface velocity at the
        // contact must equal the rope travel direction (no slip).
        const surface = unit(scale(cross(w.axis, radius), w.sense));
        expect(dot(surface, travel), `${w.name} surface/travel direction`).toBeCloseTo(1, 9);
      }
      // Signed wrap and sense: sweep sign must equal the wheel sense.
      expect(Math.sign(w.piece.sweep)).toBe(w.sense);
    }
  });

  it('keeps forward and reverse simulation wheel angles consistent with 3D rope travel', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 4);
    const travelFwd = sim.state.ropeTravel;
    expect(travelFwd).toBeGreaterThan(0.2);
    expect(sim.state.v).toBeGreaterThan(0.05);
    expect(sim.state.direction).toBe('up');
    for (const g of guideWheels) {
      expect(sim.state.guideAngles[g.id], `${g.id} forward angle`).toBeCloseTo(
        (g.sense * travelFwd) / g.radius,
        9,
      );
      // Top-of-wheel support rollers: lane A carry leg moves +u (sense +1),
      // lane B return leg moves -u (sense -1), both rolling on the +w crown.
      if (g.role === 'uphill-straight') expect(g.sense).toBe(g.lane === 'A' ? 1 : -1);
    }
    // Downhill two-wheel: A1 and A2 counter-rotate.
    expect(
      Math.sign(sim.state.guideAngles['D-A1']) * Math.sign(sim.state.guideAngles['D-A2']),
    ).toBe(-1);
    // Lane B mirrors lane A: same rope travel spins B1 opposite to A1, etc.
    expect(sim.state.guideAngles['D-B1']).toBeCloseTo(-sim.state.guideAngles['D-A1'], 9);
    expect(sim.state.guideAngles['D-B2']).toBeCloseTo(-sim.state.guideAngles['D-A2'], 9);

    // Reverse: stop, then travel downhill; rope travel decreases and every
    // wheel angle follows sense * ropeTravel / radius with the opposite sign
    // of angular change.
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
    const travelAtReverse = sim.state.ropeTravel;
    const anglesAtReverse = { ...sim.state.guideAngles };
    runFor(sim, 1);
    expect(sim.state.ropeTravel).toBeLessThan(travelAtReverse - 0.01);
    const deltaTravel = sim.state.ropeTravel - travelAtReverse;
    for (const g of guideWheels) {
      const deltaAngle = sim.state.guideAngles[g.id] - anglesAtReverse[g.id];
      expect(deltaAngle, `${g.id} reverse delta`).toBeCloseTo(
        (g.sense * deltaTravel) / g.radius,
        9,
      );
      expect(Math.sign(deltaAngle), `${g.id} reverse rotation sign`).toBe(
        -g.sense as 1 | -1,
      );
      expect(sim.state.guideAngles[g.id], `${g.id} absolute angle`).toBeCloseTo(
        (g.sense * sim.state.ropeTravel) / g.radius,
        9,
      );
    }
  });
});
