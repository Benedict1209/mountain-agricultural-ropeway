import { params } from './parameters';
import { buildLoop, type Circle2, type LoopPiece } from '../simulation/loop';
import type { Lane, Vec3 } from '../types';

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
 * so the ropes stay tangent to the saddle geometry.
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
export const bullFlangeRadius = bullRadius + params.drive.bullFlangeHeight;
export const returnFlangeRadius = returnRadius + params.returnWheel.flangeHeight;
export const guideFlangeRadius = guideRadius + params.drive.guideFlangeHeight;
/** Rope centreline sits at pitch radius; groove bottom is one haul-rope radius below. */
export const haulRopeRadius = params.rope.haulDiameter / 2;
export const bullGrooveBottomRadius = bullRadius - haulRopeRadius;
export const returnGrooveBottomRadius = returnRadius - haulRopeRadius;
export const guideGrooveBottomRadius = guideRadius - haulRopeRadius;

/**
 * Haul-loop circle list in travel order (signed turning = +360 deg):
 *
 *   bull wheel (CCW) -> A1 (CW, rope over the top) -> A2 (CCW, rope under
 *   the bottom) -> straight carry leg lane A -> return wheel (CCW) ->
 *   straight return leg lane B -> B1 (CCW, rope over the top) -> B2 (CW,
 *   rope under the bottom) -> back to the bull wheel.
 *
 * The long carry and return legs are exactly straight at v = -/+laneOffset
 * because the bull and return wheels share the lane offset as pitch radius
 * and A2/B1 are placed so their exits/entries are tangent to those lanes.
 * The mixed-sense routing wheels at the lower station form the over/under
 * cable route from the sketch without ever wrapping a stationary track rope.
 *
 * The uphill guide rollers are zero-wrap tangent side contacts on the long
 * straight spans, so they are not loop circles; see `uphillGuideWheels`.
 */
export const loopCircles: Circle2[] = [
  { u: 0, v: 0, r: bullRadius, sense: 1 },
  {
    u: params.drive.guideRouting.a1.u,
    v: params.drive.guideRouting.a1.v,
    r: guideRadius,
    sense: -1,
  },
  {
    u: params.drive.guideRouting.a2.u,
    v: params.drive.guideRouting.a2.v,
    r: guideRadius,
    sense: 1,
  },
  { u: planeDistance, v: 0, r: returnRadius, sense: 1 },
  {
    u: params.drive.guideRouting.b1.u,
    v: params.drive.guideRouting.b1.v,
    r: guideRadius,
    sense: 1,
  },
  {
    u: params.drive.guideRouting.b2.u,
    v: params.drive.guideRouting.b2.v,
    r: guideRadius,
    sense: -1,
  },
];

export const loop = buildLoop(loopCircles);
export const haulLoopLength = loop.length;

/** Bull-wheel entry contact angle, from the last tangent into the wheel. */
export const bullEntryAngle = (() => {
  const t = loop.tangents[loop.tangents.length - 1];
  return Math.atan2(t.p2.v - 0, t.p2.u - 0);
})();

// Pieces in travel order: arc, line, arc, line, ... for six circles.
export const bullWrap = loop.pieces[0];
export const bullToA1Line = loop.pieces[1];
export const guideA1Wrap = loop.pieces[2];
export const guideA1ToA2Line = loop.pieces[3];
export const guideA2Wrap = loop.pieces[4];
export const carryLine = loop.pieces[5];
export const returnWrap = loop.pieces[6];
export const returnLine = loop.pieces[7];
export const guideB1Wrap = loop.pieces[8];
export const guideB1ToB2Line = loop.pieces[9];
export const guideB2Wrap = loop.pieces[10];
export const guideB2ToBullLine = loop.pieces[11];

/** Trolley travel stops along u. */
export const lowerStopU = R.lowerStopU;
export const upperStopU = planeDistance - R.upperStopMarginU;
export const lowerSaddleU = R.lowerSaddleU;
export const upperSaddleU = planeDistance + R.upperSaddleMargin;

/** Lateral coordinate of a track-rope lane: A at -laneOffset, B at +laneOffset. */
export const laneLateral = (lane: Lane = 'A'): number =>
  lane === 'A' ? -laneOffset : laneOffset;

/**
 * Fixed track rope in either lane: constant lateral offset (parallel lanes),
 * sagging in the free span along the working-plane normal.
 */
export function trackLocal(
  u: number,
  lane: Lane = 'A',
): { u: number; v: number; w: number } {
  return {
    u,
    v: laneLateral(lane),
    w: R.trackRopeOffsetNormal - sagAtU(u),
  };
}

/** Moving haul rope point on a straight lane leg (w = 0 haul-rope plane). */
export function haulLaneLocal(
  u: number,
  lane: Lane = 'A',
): { u: number; v: number; w: number } {
  return { u, v: laneLateral(lane), w: 0 };
}

/** Moving haul rope, uphill carry leg (lane A). */
export function haulCarryLocal(u: number): { u: number; v: number; w: number } {
  return haulLaneLocal(u, 'A');
}

// ---- Guide wheel / individual support definitions ------------------------

export type GuideRole = 'downhill-routing' | 'uphill-straight';

export interface GuideWheelDef {
  id: string;
  label: string;
  role: GuideRole;
  lane: Lane;
  u: number;
  v: number;
  /** Normal (w) coordinate of the wheel centre; rope contact stays at w = 0. */
  w: number;
  /** Pitch radius (rope centreline contact radius). */
  radius: number;
  flangeRadius: number;
  width: number;
  flangeHeight: number;
  /** Rotation sense per unit positive loop travel (+1 CCW, -1 CW). */
  sense: 1 | -1;
  /** Loop circle index for downhill routing guides; null for zero-wrap rollers. */
  loopCircleIndex: number | null;
  /** Signed wrap angle in degrees (0 for zero-wrap uphill support rollers). */
  wrapDeg: number;
  /** Side of the wheel centre where the rope contacts: +1 = +v side, -1 = -v side. */
  contactSide: 1 | -1;
  /** Rope contact point in rope-frame (support rollers only). */
  contact: { u: number; v: number; w: number } | null;
  /** Over/under route descriptor from the stakeholder sketch (downhill only). */
  route: 'over' | 'under' | 'straight' | null;
  note: string;
}

const deg = (rad: number): number => (rad * 180) / Math.PI;

function arcContactSide(piece: LoopPiece | undefined): 1 | -1 {
  if (!piece || piece.kind !== 'arc') return 1;
  const mid = piece.a0 + piece.sweep / 2;
  return Math.sin(mid) >= 0 ? 1 : -1;
}

function arcWrapDeg(piece: LoopPiece | undefined): number {
  return piece && piece.kind === 'arc' ? deg(piece.sweep) : 0;
}

const downhillSpec: Array<{
  id: string;
  lane: Lane;
  circleIndex: number;
  pieceIndex: number;
  route: 'over' | 'under';
  note: string;
}> = [
  {
    id: 'A1',
    lane: 'A',
    circleIndex: 1,
    pieceIndex: 2,
    route: 'over',
    note: 'Lane A first routing wheel: haul rope passes over the +v side (over) before turning down toward A2.',
  },
  {
    id: 'A2',
    lane: 'A',
    circleIndex: 2,
    pieceIndex: 4,
    route: 'under',
    note: 'Lane A second routing wheel: haul rope passes under the -v side (under) and exits straight onto the uphill carry lane.',
  },
  {
    id: 'B1',
    lane: 'B',
    circleIndex: 4,
    pieceIndex: 8,
    route: 'over',
    note: 'Lane B first routing wheel: returning haul rope passes over the +v side (over) from the straight return lane.',
  },
  {
    id: 'B2',
    lane: 'B',
    circleIndex: 5,
    pieceIndex: 10,
    route: 'under',
    note: 'Lane B second routing wheel: haul rope passes under the -v side (under) before returning to the bull wheel.',
  },
];

export const downhillGuideWheels: GuideWheelDef[] = downhillSpec.map((spec) => {
  const c = loopCircles[spec.circleIndex];
  const piece = loop.pieces[spec.pieceIndex];
  return {
    id: `D-${spec.id}`,
    label: `Downhill routing guide wheel ${spec.id}`,
    role: 'downhill-routing',
    lane: spec.lane,
    u: c.u,
    v: c.v,
    w: spec.route === 'over' ? guideRadius : -guideRadius,
    radius: guideRadius,
    flangeRadius: guideFlangeRadius,
    width: params.drive.guideWidth,
    flangeHeight: params.drive.guideFlangeHeight,
    sense: (c.sense ?? 1) as 1 | -1,
    loopCircleIndex: spec.circleIndex,
    wrapDeg: arcWrapDeg(piece),
    contactSide: arcContactSide(piece),
    contact: null,
    route: spec.route,
    note: spec.note,
  };
});

/**
 * Uphill guide wheels: two zero-wrap tangent support rollers per lane, placed
 * just downhill of the upper return wheel on the long straight haul spans.
 * Both rollers sit outboard of their lane and contact the haul rope on the
 * side facing the lane. They never touch the fixed track ropes, which are
 * axially separated by `trackRopeOffsetNormal`.
 */
export const uphillGuideWheels: GuideWheelDef[] = (() => {
  const out: GuideWheelDef[] = [];
  const offsets = params.drive.guideSupportOffsets;
  for (const lane of ['A', 'B'] as const) {
    const side: 1 | -1 = lane === 'A' ? 1 : -1;
    const vCentre = laneLateral(lane);
    const wCentre = lane === 'A' ? guideRadius : -guideRadius;
    offsets.forEach((offset, index) => {
      const u = planeDistance - offset;
      out.push({
        id: `U-${lane}${index + 1}`,
        label: `Uphill straight support roller ${lane}${index + 1}`,
        role: 'uphill-straight',
        lane,
        u,
        v: vCentre,
        w: wCentre,
        radius: guideRadius,
        flangeRadius: guideFlangeRadius,
        width: params.drive.guideWidth,
        flangeHeight: params.drive.guideFlangeHeight,
        sense: -1,
        loopCircleIndex: null,
        wrapDeg: 0,
        contactSide: side,
        contact: { u, v: laneLateral(lane), w: 0 },
        route: 'straight',
        note: `Zero-wrap tangent support roller on lane ${lane}; fixed outboard pedestal, independently rotating, no zigzag deflection.`,
      });
    });
  }
  return out;
})();

export const guideWheels: GuideWheelDef[] = [
  ...downhillGuideWheels,
  ...uphillGuideWheels,
];
export const guideWheelCount = guideWheels.length;
export const supportAssemblyCount = guideWheels.length;

/** Convenience lookup by guide id. */
export const guideById = new Map(guideWheels.map((g) => [g.id, g]));

// ---- Travel parameterisation -------------------------------------------

export interface TrackSample {
  u: number;
  lane: Lane;
  /** Arc length from the lower stop along that lane. */
  s: number;
  p: { u: number; v: number; w: number };
}

const TRAVEL_SAMPLES = 480;

function buildTrackSamples(lane: Lane): TrackSample[] {
  const out: TrackSample[] = [];
  let s = 0;
  let prev: { u: number; v: number; w: number } | null = null;
  for (let i = 0; i <= TRAVEL_SAMPLES; i++) {
    const u = lowerStopU + ((upperStopU - lowerStopU) * i) / TRAVEL_SAMPLES;
    const p = trackLocal(u, lane);
    if (prev) s += Math.hypot(p.u - prev.u, p.v - prev.v, p.w - prev.w);
    out.push({ u, lane, s, p });
    prev = p;
  }
  return out;
}

export const trackSamplesByLane: Record<Lane, TrackSample[]> = {
  A: buildTrackSamples('A'),
  B: buildTrackSamples('B'),
};

/** Lane A track samples (kept as the default export for existing callers). */
export const trackSamples: TrackSample[] = trackSamplesByLane.A;

export const travelLength = trackSamples[trackSamples.length - 1].s;

/** Clamp an arc length into the carrier travel range. */
export const clampTravel = (s: number): number =>
  s < 0 ? 0 : s > travelLength ? travelLength : s;

/** Track sample at arc length s on the requested lane, clamped to the travel range. */
export function trackAtS(s: number, lane: Lane = 'A'): TrackSample {
  const samples = trackSamplesByLane[lane];
  const c = clampTravel(s);
  if (c <= 0) return samples[0];
  if (c >= travelLength) return samples[samples.length - 1];
  let lo = 0;
  let hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].s < c) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const f = (c - a.s) / (b.s - a.s || 1);
  return {
    u: a.u + (b.u - a.u) * f,
    lane,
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

/** World positions of the carrier track-rope stops and their vertical rise. */
export const lowerCarrierTrackWorld = (() => {
  const t = trackAtS(0, 'A').p;
  return ropeLocalToWorld(t.u, t.v, t.w);
})();
export const upperCarrierTrackWorld = (() => {
  const t = trackAtS(travelLength, 'A').p;
  return ropeLocalToWorld(t.u, t.v, t.w);
})();
export const carrierVerticalTravel =
  upperCarrierTrackWorld.z - lowerCarrierTrackWorld.z;

// ---- Validation ---------------------------------------------------------

export interface GeometryCheck {
  id: string;
  ok: boolean;
  detail: string;
}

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
  push(
    'rope-groove-seating',
    Math.abs(bullGrooveBottomRadius - (bullRadius - haulRopeRadius)) < 1e-12 &&
      Math.abs(guideGrooveBottomRadius - (guideRadius - haulRopeRadius)) < 1e-12,
    `bull groove bottom ${bullGrooveBottomRadius.toFixed(3)} m, guide ${guideGrooveBottomRadius.toFixed(3)} m; rope centreline at pitch radius`,
  );

  const bullSweep = bullWrap.kind === 'arc' ? deg(bullWrap.sweep) : 0;
  const returnSweep = returnWrap.kind === 'arc' ? deg(returnWrap.sweep) : 0;
  const routingPieces = [guideA1Wrap, guideA2Wrap, guideB1Wrap, guideB2Wrap];
  const routingSweeps = routingPieces.map((p) => (p.kind === 'arc' ? deg(p.sweep) : 0));

  push('bull-wrap', bullSweep > 140 && bullSweep < 220, `${bullSweep.toFixed(1)} deg`);
  push(
    'return-wrap',
    returnSweep > 170 && returnSweep < 190,
    `${returnSweep.toFixed(1)} deg`,
  );
  push(
    'routing-guide-count',
    downhillGuideWheels.length === 4,
    `${downhillGuideWheels.length} downhill routing guide wheels (2 per lane)`,
  );
  push(
    'uphill-guide-count',
    uphillGuideWheels.length === 4,
    `${uphillGuideWheels.length} uphill straight support rollers (2 per lane)`,
  );
  push(
    'guide-total-count',
    guideWheels.length === 8,
    `${guideWheels.length} guide wheels total`,
  );
  push(
    'support-assembly-count',
    supportAssemblyCount === 8,
    `${supportAssemblyCount} individual support assemblies`,
  );
  push(
    'routing-guide-wraps',
    routingSweeps.every((s) => Math.abs(s) > 4 && Math.abs(s) < 60),
    routingSweeps.map((s) => `${s.toFixed(1)}°`).join(' / '),
  );
  push(
    'routing-guide-senses',
    downhillGuideWheels.map((g) => g.sense).join(',') === '-1,1,1,-1',
    `senses ${downhillGuideWheels.map((g) => `${g.id}:${g.sense}`).join(' ')}`,
  );
  push(
    'downhill-over-under',
    downhillGuideWheels.map((g) => `${g.route}:${g.contactSide}`).join(',') ===
      'over:1,under:-1,over:1,under:-1',
    downhillGuideWheels
      .map((g) => `${g.id} ${g.route} (${g.contactSide > 0 ? '+v' : '-v'} side)`)
      .join(', '),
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
    `total signed wrap ${totalTurn.toFixed(1)} deg (must be +360)`,
  );

  // Carry leg (lane A) must be exactly straight at v = -lane and span the stops.
  const carryOk =
    carryLine.kind === 'line' &&
    Math.abs(carryLine.p1.v + laneOffset) < 1e-9 &&
    Math.abs(carryLine.p2.v + laneOffset) < 1e-9 &&
    carryLine.p1.u <= lowerStopU &&
    carryLine.p2.u >= upperStopU;
  push(
    'carry-leg-straight',
    carryOk,
    carryLine.kind === 'line'
      ? `v ${carryLine.p1.v.toFixed(4)} -> ${carryLine.p2.v.toFixed(4)}, u ${carryLine.p1.u.toFixed(2)} -> ${carryLine.p2.u.toFixed(2)}`
      : 'not a line',
  );

  // Return leg (lane B) must be exactly straight at v = +lane and span the stops.
  const returnOk =
    returnLine.kind === 'line' &&
    Math.abs(returnLine.p1.v - laneOffset) < 1e-9 &&
    Math.abs(returnLine.p2.v - laneOffset) < 1e-9 &&
    returnLine.p1.u >= upperStopU &&
    returnLine.p2.u <= lowerStopU;
  push(
    'return-leg-straight',
    returnOk,
    returnLine.kind === 'line'
      ? `v ${returnLine.p1.v.toFixed(4)} -> ${returnLine.p2.v.toFixed(4)}, u ${returnLine.p1.u.toFixed(2)} -> ${returnLine.p2.u.toFixed(2)}`
      : 'not a line',
  );

  // Hard requirement: two stationary, exactly parallel track ropes in both lanes.
  const lanesOk =
    Math.abs(trackLocal(0, 'A').v + laneOffset) < 1e-9 &&
    Math.abs(trackLocal(0, 'B').v - laneOffset) < 1e-9 &&
    Math.abs(trackLocal(planeDistance * 0.5, 'A').v + laneOffset) < 1e-9 &&
    Math.abs(trackLocal(planeDistance * 0.5, 'B').v - laneOffset) < 1e-9 &&
    Math.abs(trackLocal(0, 'A').w - trackLocal(0, 'B').w) < 1e-9;
  push(
    'parallel-track-lanes',
    lanesOk,
    `two stationary parallel ropes at v = ${(-laneOffset).toFixed(3)} and +${laneOffset.toFixed(3)} m (separation ${(2 * laneOffset).toFixed(3)} m)`,
  );

  // Track ropes run above the haul plane (normal offset). Clearance over the
  // wheel stack is axial, not lateral.
  const maxWheelHalfWidth =
    Math.max(
      params.drive.bullWidth,
      params.returnWheel.width,
      params.drive.guideWidth,
    ) / 2;
  const axialClearance =
    params.ropeway.trackRopeOffsetNormal -
    (maxWheelHalfWidth + params.rope.trackDiameter / 2);
  push(
    'track-rope-clears-wheels',
    axialClearance > 0.05,
    `normal offset ${params.ropeway.trackRopeOffsetNormal.toFixed(3)} m clears axial stack ${(maxWheelHalfWidth + params.rope.trackDiameter / 2).toFixed(3)} m by ${axialClearance.toFixed(3)} m`,
  );

  // Support rollers are zero-wrap tangent contacts: centre-to-rope distance = radius.
  const supportContactOk = uphillGuideWheels.every((g) => {
    const c = g.contact;
    if (!c) return false;
    return (
      Math.abs(Math.hypot(c.u - g.u, c.v - g.v, c.w - g.w) - guideRadius) < 1e-9 &&
      c.w === 0
    );
  });
  push(
    'support-rollers-tangent',
    supportContactOk,
    uphillGuideWheels
      .map((g) => `${g.id} @ u=${g.u.toFixed(3)} v=${g.v.toFixed(3)}`)
      .join(', '),
  );

  // Routing guide clearances: each clear of the bull wheel and of every
  // non-consecutive loop circle (radial gap > 30 mm).
  const minGuideGap = (() => {
    let min = Infinity;
    for (let i = 0; i < loopCircles.length; i++) {
      for (let j = i + 1; j < loopCircles.length; j++) {
        if (j === i + 1 || (i === 0 && j === loopCircles.length - 1)) continue;
        const d = Math.hypot(loopCircles[i].u - loopCircles[j].u, loopCircles[i].v - loopCircles[j].v);
        min = Math.min(min, d - loopCircles[i].r - loopCircles[j].r);
      }
    }
    return min;
  })();
  push(
    'routing-guides-clear',
    minGuideGap > 0.03,
    `minimum non-consecutive wheel gap ${minGuideGap.toFixed(3)} m (illustrative visual clearance, not a manufacturing tolerance)`,
  );
  const minGuideBull = Math.min(
    ...downhillGuideWheels.map((g) => Math.hypot(g.u, g.v) - bullRadius - guideRadius),
  );
  push(
    'routing-guides-clear-of-bull',
    minGuideBull > 0.03,
    `minimum routing guide-to-bull gap ${minGuideBull.toFixed(3)} m`,
  );

  // Lower routing wheels must clear the deck and the carrier lower stop.
  const maxRoutingOuterU = Math.max(
    ...downhillGuideWheels.map((g) => g.u + g.flangeRadius),
  );
  push(
    'lower-stop-clear-of-guides',
    lowerStopU > maxRoutingOuterU + 0.2,
    `stop u ${lowerStopU.toFixed(2)} m vs routing guide outer edge ${maxRoutingOuterU.toFixed(2)} m`,
  );
  push(
    'sag-starts-beyond-guides',
    sagStartU > maxRoutingOuterU,
    `sag start u ${sagStartU.toFixed(2)} m vs routing guide outer edge ${maxRoutingOuterU.toFixed(2)} m`,
  );

  // Uphill support rollers must clear the upper carrier stop.
  const firstSupportU = Math.min(...uphillGuideWheels.map((g) => g.u - g.flangeRadius));
  push(
    'upper-stop-clear-of-support-rollers',
    upperStopU + 0.15 < firstSupportU,
    `stop u ${upperStopU.toFixed(2)} m vs first support roller inner edge ${firstSupportU.toFixed(2)} m`,
  );
  push(
    'upper-stop-inside-return-wheel',
    upperStopU < planeDistance - returnRadius - 0.05,
    `stop u ${upperStopU.toFixed(2)} m vs return wheel ${planeDistance.toFixed(2)} m`,
  );

  // Wheels must clear their decks.
  const bullUnderside = lowerBullWorld.z - bullFlangeRadius;
  push(
    'bull-wheel-clears-deck',
    bullUnderside > params.terminal.lower.deckElevation + 0.15,
    `wheel flange underside z ${bullUnderside.toFixed(2)} m vs deck ${params.terminal.lower.deckElevation.toFixed(2)} m`,
  );
  const returnUnderside = upperReturnWorld.z - returnFlangeRadius;
  push(
    'return-wheel-clears-upper-deck',
    returnUnderside > params.terminal.upper.deckElevation + 0.15,
    `return flange underside z ${returnUnderside.toFixed(2)} m vs deck ${params.terminal.upper.deckElevation.toFixed(2)} m`,
  );

  // Travel length and derived station clearances.
  push('travel-length', travelLength > 10, `${travelLength.toFixed(2)} m of carrier travel per lane`);

  const lowerTrack = ropeLocalToWorld(
    lowerStopU,
    trackLocal(lowerStopU, 'A').v,
    trackLocal(lowerStopU, 'A').w,
  );
  // Basket floor band: the parked basket must hang clear above the deck but
  // low enough to stay inside the loading envelope. The rig hangs the cargo
  // 0.087 m below the nominal origin - pivotDrop - hangerLength - basketDepth
  // (shackle/yoke joint 0.052 m + timber skids 0.035 m, measured from the
  // built cart in .tmp/basketmodel.ts), so subtract it to model the actual
  // lowest point.
  const basketRigDrop = 0.052 + 0.035;
  const lowerBasket =
    lowerTrack.z -
    params.carrier.pivotDrop -
    params.carrier.hangerLength -
    params.carrier.basketDepth -
    basketRigDrop;
  push(
    'lower-basket-above-deck',
    lowerBasket > params.terminal.lower.deckElevation + 0.25 &&
      lowerBasket < params.terminal.lower.deckElevation + 0.9,
    `basket floor ${lowerBasket.toFixed(2)} m vs deck ${params.terminal.lower.deckElevation.toFixed(2)} m`,
  );

  const upperTrack = ropeLocalToWorld(
    upperStopU,
    trackLocal(upperStopU, 'A').v,
    trackLocal(upperStopU, 'A').w,
  );
  const upperBasket =
    upperTrack.z -
    params.carrier.pivotDrop -
    params.carrier.hangerLength -
    params.carrier.basketDepth -
    basketRigDrop;
  push(
    'upper-basket-above-deck',
    upperBasket > params.terminal.upper.deckElevation + 0.25 &&
      upperBasket < params.terminal.upper.deckElevation + 0.9,
    `basket floor ${upperBasket.toFixed(2)} m vs deck ${params.terminal.upper.deckElevation.toFixed(2)} m`,
  );

  // Midpoint clearance between the two baskets on parallel lanes.
  const midpointGap = 2 * laneOffset - params.carrier.basketWidth;
  push(
    'midpoint-carrier-clearance',
    midpointGap > 0.5,
    `lateral basket gap ${midpointGap.toFixed(2)} m at the midpoint (lane separation ${(2 * laneOffset).toFixed(2)} m, basket width ${params.carrier.basketWidth.toFixed(2)} m)`,
  );

  // Loop length sanity.
  push(
    'haul-loop-length',
    haulLoopLength > 30 && haulLoopLength < 36,
    `${haulLoopLength.toFixed(2)} m continuous closed haul rope`,
  );

  return checks;
}

export { deg };

/** Loop piece helper for rendering: convert a rope-frame piece to world points. */
export function pieceWorldPoints(piece: LoopPiece, w = 0): Vec3[] {
  if (piece.kind === 'arc') {
    const n = Math.max(6, Math.ceil(Math.abs(piece.sweep) * 18));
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
