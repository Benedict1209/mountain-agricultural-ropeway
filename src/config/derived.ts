import { params } from './parameters';
import { buildLoop, type Circle2, type LoopPiece } from '../simulation/loop';
import type { Vec3 } from '../types';

const R = params.ropeway;

/** Working-plane incline. */
export const theta = Math.atan2(R.haulPlaneRise, R.wheelCentreSpanHorizontal);
export const cosTheta = Math.cos(theta);
export const sinTheta = Math.sin(theta);

/** Distance between wheel centres measured in the working plane. */
export const planeDistance = Math.hypot(
  R.wheelCentreSpanHorizontal,
  R.haulPlaneRise,
);

/** Lower bull-wheel centre, engineering world. */
export const lowerBullWorld: Vec3 = {
  x: params.terminal.lower.x,
  y: 0,
  z: params.terminal.lower.bullCentreZ,
};

/** Upper return-wheel centre, engineering world. */
export const upperReturnWorld: Vec3 = {
  x: lowerBullWorld.x + R.wheelCentreSpanHorizontal,
  y: 0,
  z: lowerBullWorld.z + R.haulPlaneRise,
};

/** Rope-frame local (u,v,w) -> engineering world (x,y,z). */
export function ropeLocalToWorld(u: number, v: number, w: number): Vec3 {
  return {
    x: lowerBullWorld.x + u * cosTheta - w * sinTheta,
    y: lowerBullWorld.y + v,
    z: lowerBullWorld.z + u * sinTheta + w * cosTheta,
  };
}

/** Engineering world -> rope-frame local. */
export function worldToRopeLocal(x: number, y: number, z: number): {
  u: number;
  v: number;
  w: number;
} {
  const dx = x - lowerBullWorld.x;
  const dz = z - lowerBullWorld.z;
  return {
    u: dx * cosTheta + dz * sinTheta,
    v: y - lowerBullWorld.y,
    w: -dx * sinTheta + dz * cosTheta,
  };
}

export const sagStartU = R.sagStartU;
export const sagEndU = planeDistance - R.sagEndMargin;

/**
 * Illustrative fixed-track-rope sag. Zero value and zero slope at both ends
 * so the rope stays tangent to the saddle geometry.
 */
export function sagAtU(u: number): number {
  if (u <= sagStartU || u >= sagEndU) return 0;
  const t = (u - sagStartU) / (sagEndU - sagStartU);
  return R.trackSag * 0.5 * (1 - Math.cos(Math.PI * 2 * t));
}

export const laneOffset = R.laneOffset;
export const bullRadius = params.drive.bullPitchRadius;
export const returnRadius = params.returnWheel.pitchRadius;
export const guideRadius = params.drive.guidePitchRadius;

/**
 * Haul-loop circle list in CCW travel order:
 *   bull wheel -> (carry leg) -> return wheel -> (return leg) ->
 *   guide sheave B -> guide sheave A -> back to the bull wheel.
 *
 * The carry leg leaves the bull wheel at its bottom contact (v = -lane) and
 * enters the return wheel at its bottom contact, so it is exactly straight.
 * The two guide sheaves deflect the return leg, which carries no carrier.
 */
export const loopCircles: Circle2[] = [
  { u: 0, v: 0, r: bullRadius },
  { u: planeDistance, v: 0, r: returnRadius },
  { u: params.drive.guideB.u, v: params.drive.guideB.v, r: guideRadius },
  { u: params.drive.guideA.u, v: params.drive.guideA.v, r: guideRadius },
];

export const loop = buildLoop(loopCircles);
export const haulLoopLength = loop.length;

/** Bull-wheel entry contact angle, from the last tangent into the wheel. */
export const bullEntryAngle = (() => {
  const t = loop.tangents[loop.tangents.length - 1];
  return Math.atan2(t.p2.v - 0, t.p2.u - 0);
})();

export const bullWrap = loop.pieces[0];
export const carryLine = loop.pieces[1];
export const returnWrap = loop.pieces[2];
export const guideBWrap = loop.pieces[4];
export const guideAWrap = loop.pieces[6];

/** Trolley travel stops along u. */
export const lowerStopU = R.lowerStopU;
export const upperStopU = planeDistance - R.upperStopMarginU;
export const lowerSaddleU = R.lowerSaddleU;
export const upperSaddleU = planeDistance + R.upperSaddleMargin;

/** Fixed track rope: constant lateral offset, sagging in the free span. */
export function trackLocal(u: number): { u: number; v: number; w: number } {
  return { u, v: -laneOffset, w: R.trackRopeOffsetNormal - sagAtU(u) };
}

/** Moving haul rope, carry leg (the leg the trolley grips). */
export function haulCarryLocal(u: number): { u: number; v: number; w: number } {
  return { u, v: -laneOffset, w: -sagAtU(u) };
}

// ---- Travel parameterisation -------------------------------------------

export interface TrackSample {
  u: number;
  /** Arc length from the lower stop. */
  s: number;
  p: { u: number; v: number; w: number };
}

const TRAVEL_SAMPLES = 480;

export const trackSamples: TrackSample[] = (() => {
  const out: TrackSample[] = [];
  let s = 0;
  let prev: { u: number; v: number; w: number } | null = null;
  for (let i = 0; i <= TRAVEL_SAMPLES; i++) {
    const u = lowerStopU + ((upperStopU - lowerStopU) * i) / TRAVEL_SAMPLES;
    const p = trackLocal(u);
    if (prev) s += Math.hypot(p.u - prev.u, p.v - prev.v, p.w - prev.w);
    out.push({ u, s, p });
    prev = p;
  }
  return out;
})();

export const travelLength = trackSamples[trackSamples.length - 1].s;

/** Clamp an arc length into the carrier travel range. */
export const clampTravel = (s: number): number =>
  s < 0 ? 0 : s > travelLength ? travelLength : s;

/** Track sample at arc length s, clamped to the travel range. */
export function trackAtS(s: number): TrackSample {
  const c = clampTravel(s);
  if (c <= 0) return trackSamples[0];
  if (c >= travelLength) return trackSamples[trackSamples.length - 1];
  let lo = 0;
  let hi = trackSamples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (trackSamples[mid].s < c) lo = mid;
    else hi = mid;
  }
  const a = trackSamples[lo];
  const b = trackSamples[hi];
  const f = (c - a.s) / (b.s - a.s || 1);
  return {
    u: a.u + (b.u - a.u) * f,
    s: c,
    p: {
      u: a.p.u + (b.p.u - a.p.u) * f,
      v: a.p.v + (b.p.v - a.p.v) * f,
      w: a.p.w + (b.p.w - a.p.w) * f,
    },
  };
}

/** Progress 0..1 along the carrier travel. */
export const progressOf = (s: number): number => clampTravel(s) / travelLength;

// ---- Validation ---------------------------------------------------------

export interface GeometryCheck {
  id: string;
  ok: boolean;
  detail: string;
}

const deg = (rad: number): number => (rad * 180) / Math.PI;

/** Structural, geometric and clearance validation of the solved layout. */
export function geometryChecks(): GeometryCheck[] {
  const checks: GeometryCheck[] = [];
  const push = (id: string, ok: boolean, detail: string): void => {
    checks.push({ id, ok, detail });
  };

  push(
    'bull-radius-matches-lane',
    Math.abs(bullRadius - laneOffset) < 1e-9,
    `bull R ${bullRadius.toFixed(3)} m vs lane ${laneOffset.toFixed(3)} m`,
  );
  push(
    'return-radius-matches-lane',
    Math.abs(returnRadius - laneOffset) < 1e-9,
    `return R ${returnRadius.toFixed(3)} m vs lane ${laneOffset.toFixed(3)} m`,
  );

  const bullSweep = bullWrap.kind === 'arc' ? deg(bullWrap.sweep) : 0;
  const returnSweep = returnWrap.kind === 'arc' ? deg(returnWrap.sweep) : 0;
  const guideASweep = guideAWrap.kind === 'arc' ? deg(guideAWrap.sweep) : 0;
  const guideBSweep = guideBWrap.kind === 'arc' ? deg(guideBWrap.sweep) : 0;

  push('bull-wrap', bullSweep > 140 && bullSweep < 200, `${bullSweep.toFixed(1)} deg`);
  push(
    'return-wrap',
    returnSweep > 165 && returnSweep < 200,
    `${returnSweep.toFixed(1)} deg`,
  );
  push(
    'guide-a-wrap',
    guideASweep > 4 && guideASweep < 60,
    `${guideASweep.toFixed(1)} deg`,
  );
  push(
    'guide-b-wrap',
    guideBSweep > 4 && guideBSweep < 60,
    `${guideBSweep.toFixed(1)} deg`,
  );

  const totalTurn = deg(
    loop.pieces.reduce(
      (a, p) => a + (p.kind === 'arc' ? p.sweep : 0),
      0,
    ),
  );
  push(
    'closed-loop-turning',
    Math.abs(totalTurn - 360) < 0.5,
    `total wrap ${totalTurn.toFixed(1)} deg (must be 360)`,
  );

  // Carry leg must be exactly straight at v = -lane so the trolley lane is true.
  const carryOk =
    carryLine.kind === 'line' &&
    Math.abs(carryLine.p1.v + laneOffset) < 1e-9 &&
    Math.abs(carryLine.p2.v + laneOffset) < 1e-9 &&
    Math.abs(carryLine.p1.u) < 1e-9;
  push(
    'carry-leg-straight',
    carryOk,
    carryLine.kind === 'line'
      ? `v ${carryLine.p1.v.toFixed(4)} -> ${carryLine.p2.v.toFixed(4)}`
      : 'not a line',
  );

  // Track rope must clear the wheel rims laterally.
  push(
    'track-rope-clears-wheels',
    Math.abs(trackLocal(0).v) - params.drive.bullWidth / 2 > 0.05,
    `track v ${trackLocal(0).v.toFixed(3)} m vs wheel half-width ${(params.drive.bullWidth / 2).toFixed(3)} m`,
  );

  // Trolley stops must sit on the straight carry lane, clear of the guides.
  const guideBOuterU = params.drive.guideB.u + guideRadius;
  push(
    'lower-stop-clear-of-guides',
    lowerStopU > guideBOuterU + 0.2,
    `stop u ${lowerStopU.toFixed(2)} m vs guide B outer edge ${guideBOuterU.toFixed(2)} m`,
  );
  push(
    'upper-stop-inside-return-wheel',
    upperStopU < planeDistance - returnRadius - 0.05,
    `stop u ${upperStopU.toFixed(2)} m vs return wheel ${planeDistance.toFixed(2)} m`,
  );
  push(
    'sag-starts-beyond-guides',
    sagStartU > guideBOuterU,
    `sag start u ${sagStartU.toFixed(2)} m vs guide B outer edge ${guideBOuterU.toFixed(2)} m`,
  );

  // Guide sheaves must not intersect the bull wheel or each other.
  const gA = loopCircles[3];
  const gB = loopCircles[2];
  const dAB = Math.hypot(gA.u - gB.u, gA.v - gB.v);
  push(
    'guides-separated',
    dAB > 2 * guideRadius + 0.02,
    `guide centres ${dAB.toFixed(2)} m apart, need ${(2 * guideRadius).toFixed(2)} m`,
  );
  const dBullA = Math.hypot(gA.u, gA.v);
  push(
    'guide-a-clear-of-bull',
    dBullA > bullRadius + guideRadius + 0.02,
    `${dBullA.toFixed(2)} m vs ${(bullRadius + guideRadius).toFixed(2)} m`,
  );
  const dBullB = Math.hypot(gB.u, gB.v);
  push(
    'guide-b-clear-of-bull',
    dBullB > bullRadius + guideRadius + 0.02,
    `${dBullB.toFixed(2)} m vs ${(bullRadius + guideRadius).toFixed(2)} m`,
  );

  // Travel length and derived station clearances.
  push('travel-length', travelLength > 8, `${travelLength.toFixed(2)} m of carrier travel`);

  const lowerTrack = ropeLocalToWorld(
    lowerStopU,
    trackLocal(lowerStopU).v,
    trackLocal(lowerStopU).w,
  );
  const lowerBasket =
    lowerTrack.z - params.carrier.pivotDrop - params.carrier.hangerLength - params.carrier.basketDepth;
  push(
    'lower-basket-above-deck',
    lowerBasket > params.terminal.lower.deckElevation + 0.25 &&
      lowerBasket < params.terminal.lower.deckElevation + 0.9,
    `basket floor ${lowerBasket.toFixed(2)} m vs deck ${params.terminal.lower.deckElevation.toFixed(2)} m`,
  );

  const upperTrack = ropeLocalToWorld(
    upperStopU,
    trackLocal(upperStopU).v,
    trackLocal(upperStopU).w,
  );
  const upperBasket =
    upperTrack.z - params.carrier.pivotDrop - params.carrier.hangerLength - params.carrier.basketDepth;
  push(
    'upper-basket-above-deck',
    upperBasket > params.terminal.upper.deckElevation + 0.25 &&
      upperBasket < params.terminal.upper.deckElevation + 0.9,
    `basket floor ${upperBasket.toFixed(2)} m vs deck ${params.terminal.upper.deckElevation.toFixed(2)} m`,
  );

  return checks;
}

export { deg };

/** Loop piece helper for rendering: convert a rope-frame piece to world points. */
export function pieceWorldPoints(piece: LoopPiece, w = 0): Vec3[] {
  if (piece.kind === 'arc') {
    const n = Math.max(6, Math.ceil(piece.sweep * 18));
    const pts: Vec3[] = [];
    for (let i = 0; i <= n; i++) {
      const a = piece.a0 + (piece.sweep * i) / n;
      pts.push(
        ropeLocalToWorld(
          piece.centre.u + piece.radius * Math.cos(a),
          piece.centre.v + piece.radius * Math.sin(a),
          w,
        ),
      );
    }
    return pts;
  }
  return [
    ropeLocalToWorld(piece.p1.u, piece.p1.v, w),
    ropeLocalToWorld(piece.p2.u, piece.p2.v, w),
  ];
}
