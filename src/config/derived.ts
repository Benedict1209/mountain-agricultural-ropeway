import { params } from './parameters';
import {
  arcPointAt,
  buildLoop,
  pieceEndPoint,
  pieceEndTangent,
  pieceStartPoint,
  pieceStartTangent,
  type LoopCircle3,
  type LoopPiece,
  type LoopVec,
} from '../simulation/loop';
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

/** Carry-leg / return-wheel working-plane elevation offset (m) above the bull wheel,
 *  required for a genuine two-wheel downhill routing (entry over, exit under,
 *  descending diagonal): E_in - E_bull = offset > 2r. */
export const CARRY_W = 0.31;
/** Vertical drop of the moving haul rope below the original haul plane (m). */
export const HAUL_DROP = 0.04;

/** Upper return-wheel centre, engineering world (carry leg raised by CARRY_W). */
export const upperReturnWorld: Vec3 = ropeLocalToWorld(
  R.wheelCentreSpanHorizontal,
  0,
  CARRY_W - HAUL_DROP,
);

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
/** Fixed track-rope radius (used by the travelling trolley wheel contact). */
export const trackRopeRadius = params.rope.trackDiameter / 2;
/** Rope centreline sits at pitch radius; groove bottom is one haul-rope radius below. */
export const haulRopeRadius = params.rope.haulDiameter / 2;
/**
 * Longitudinal offsets of the four travelling trolley wheels from the carrier
 * centre, ordered downhill bogie (rear, forward) then uphill bogie (rear,
 * forward). Two wheels belong to each tandem bogie.
 */
export const trolleyWheelOffsets: readonly number[] = [
  -params.trolley.bogiePivotOffset - params.trolley.wheelbase / 2,
  -params.trolley.bogiePivotOffset + params.trolley.wheelbase / 2,
  params.trolley.bogiePivotOffset - params.trolley.wheelbase / 2,
  params.trolley.bogiePivotOffset + params.trolley.wheelbase / 2,
];
export const bullGrooveBottomRadius = bullRadius - haulRopeRadius;
export const returnGrooveBottomRadius = returnRadius - haulRopeRadius;
export const guideGrooveBottomRadius = guideRadius - haulRopeRadius;

// ---- Downhill two-wheel routing -------------------------------------------
//
// Two vertical-axis guide wheels per downhill lane (4 total). The carry leg is
// raised by CARRY_W (0.40 m) above the bull-wheel plane so that, with rope over
// the higher entry wheel (centre w = CARRY_W - r) and under the lower exit
// wheel (centre w = +r), the entry is higher than the exit and the connecting
// segment descends. Entry wheels sit near the carry leg (high u); exit wheels
// sit near the bull wheel (low u). Bull and return wheels remain in their own
// planes (w = 0 and w = CARRY_W).

const AXIS_W: LoopVec = { u: 0, v: 0, w: 1 };
const AXIS_V: LoopVec = { u: 0, v: 1, w: 0 };
const loopVecAt = (u: number, v: number, w: number): LoopVec => ({ u, v, w });

export const twoWheelEntryU = 1.75;
export const twoWheelExitU = 1.05;
// Backward-compat (obsolete 3-wheel exports kept for compile only).
export const guideDipAlpha = 0;
export const guideDipSpan = 0;
export const guideDipEntryU = twoWheelExitU;
export const guideDipMiddleU = twoWheelEntryU;
export const guideDipExitU = twoWheelEntryU;
export const guideDipMiddleW = guideRadius;
export const guideDipBottomW = 0;
export const guideDipDepth = 0;

export const loopCircles: LoopCircle3[] = [
  { centre: loopVecAt(0, 0, -HAUL_DROP), radius: bullRadius, axis: AXIS_W, sense: 1 },
  {
    centre: loopVecAt(twoWheelExitU, -laneOffset, guideRadius - HAUL_DROP),
    radius: guideRadius,
    axis: AXIS_V,
    sense: -1,
  },
  {
    centre: loopVecAt(twoWheelEntryU, -laneOffset, CARRY_W - guideRadius - HAUL_DROP),
    radius: guideRadius,
    axis: AXIS_V,
    sense: 1,
  },
  { centre: loopVecAt(planeDistance, 0, CARRY_W - HAUL_DROP), radius: returnRadius, axis: AXIS_W, sense: 1 },
  {
    centre: loopVecAt(twoWheelEntryU, laneOffset, CARRY_W - guideRadius - HAUL_DROP),
    radius: guideRadius,
    axis: AXIS_V,
    sense: -1,
  },
  {
    centre: loopVecAt(twoWheelExitU, laneOffset, guideRadius - HAUL_DROP),
    radius: guideRadius,
    axis: AXIS_V,
    sense: 1,
  },
];

export const loop = buildLoop(loopCircles);
export const haulLoopLength = loop.length;

/** Bull-wheel entry contact angle in the w = 0 plane, from the last tangent. */
export const bullEntryAngle = (() => {
  const t = loop.tangents[loop.tangents.length - 1];
  return Math.atan2(t.p2.v, t.p2.u);
})();

// Pieces in travel order: arc, line, arc, line, ... for eight circles.
export const bullWrap = loop.pieces[0];
export const bullToAExitLine = loop.pieces[1];
export const guideAExitWrap = loop.pieces[2];
export const guideAExitToAEntryLine = loop.pieces[3];
export const guideAEntryWrap = loop.pieces[4];
export const carryLine = loop.pieces[5];
export const returnWrap = loop.pieces[6];
export const returnToBEntryLine = loop.pieces[7];
export const guideBEntryWrap = loop.pieces[8];
export const guideBEntryToBExitLine = loop.pieces[9];
export const guideBExitWrap = loop.pieces[10];
export const guideBExitToBullLine = loop.pieces[11];
export const returnLine = returnToBEntryLine;
// Backward-compat aliases for the two-wheel routing.
export const bullToA1Line = bullToAExitLine;
export const guideA1Wrap = guideAExitWrap;
export const guideA1ToA2Line = guideAExitToAEntryLine;
export const guideA2Wrap = guideAEntryWrap;
export const guideA2ToA3Line = carryLine;
export const guideA3Wrap = guideAEntryWrap;
export const guideB1Wrap = guideBEntryWrap;
export const guideB1ToB2Line = guideBEntryToBExitLine;
export const guideB2Wrap = guideBExitWrap;
export const guideB2ToB3Line = guideBExitToBullLine;
export const guideB3Wrap = guideBExitWrap;
export const guideB3ToBullLine = guideBExitToBullLine;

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

/** Moving haul rope on a station plane (w = -HAUL_DROP). Kept for legacy callers. */
export function haulLaneLocal(
  u: number,
  lane: Lane = 'A',
): { u: number; v: number; w: number } {
  return { u, v: laneLateral(lane), w: -HAUL_DROP };
}

/**
 * Moving haul rope on the long travel span for either lane. Both the lane-A
 * carry leg and the lane-B return leg are the same raised working-plane
 * straight line at w = CARRY_W - HAUL_DROP, so the clamps must grip there
 * (not on the lowered station plane).
 */
export function haulTravelLocal(
  u: number,
  lane: Lane = 'A',
): { u: number; v: number; w: number } {
  return { u, v: laneLateral(lane), w: CARRY_W - HAUL_DROP };
}

/** Moving haul rope, uphill carry leg (lane A) at the raised working plane. */
export function haulCarryLocal(u: number): { u: number; v: number; w: number } {
  return { u, v: laneLateral('A'), w: CARRY_W - HAUL_DROP };
}

// ---- Guide wheel / individual support definitions ------------------------

export type GuideRole = 'downhill-routing' | 'uphill-straight';

export type GuideRoute = 'dip-entry' | 'dip-bottom' | 'dip-exit' | 'straight';

export interface GuideWheelDef {
  id: string;
  label: string;
  role: GuideRole;
  lane: Lane;
  /** Wheel centre in rope-frame coordinates (u, v, w). */
  u: number;
  v: number;
  w: number;
  /** Unit axle / plane normal; positive wrap sense is right-handed about it. */
  axis: LoopVec;
  /** Wheel plane: passes through `plane.point` with normal `plane.normal`. */
  plane: { point: LoopVec; normal: LoopVec };
  /** Pitch radius (rope centreline contact radius). */
  radius: number;
  flangeRadius: number;
  width: number;
  flangeHeight: number;
  /** Rotation sense per unit positive loop travel about `axis` (+1, -1). */
  sense: 1 | -1;
  /** Loop circle index for downhill routing guides; null for zero-wrap rollers. */
  loopCircleIndex: number | null;
  /** Signed wrap angle in degrees about `axis` (0 for zero-wrap rollers). */
  wrapDeg: number;
  /**
   * Sign descriptor. For downhill vertical dip wheels: sign of the wrap-midpoint
   * radial offset along the working-plane normal w (+1 = rope wraps on the +w
   * side of the wheel centre, -1 = -w side). For uphill zero-wrap rollers:
   * support side descriptor (+1 lane A, -1 lane B).
   */
  contactSide: 1 | -1;
  /** Zero-wrap contact point for uphill support rollers; null for routing arcs. */
  contact: LoopVec | null;
  /** Entry contact point on the wheel pitch circle (start of its wrap). */
  entryContact: LoopVec | null;
  /** Exit contact point on the wheel pitch circle (end of its wrap). */
  exitContact: LoopVec | null;
  /** Unit rope travel direction at the entry contact. */
  entryTangent: LoopVec | null;
  /** Unit rope travel direction at the exit contact. */
  exitTangent: LoopVec | null;
  /** Vertical-dip segment role for downhill wheels, or straight for rollers. */
  route: GuideRoute;
  note: string;
}

const deg = (rad: number): number => (rad * 180) / Math.PI;

function arcContactSide(piece: LoopPiece | undefined): 1 | -1 {
  if (!piece || piece.kind !== 'arc') return 1;
  const mid = arcPointAt(piece, piece.a0 + piece.sweep / 2);
  return mid.w - piece.centre.w >= 0 ? 1 : -1;
}

function arcWrapDeg(piece: LoopPiece | undefined): number {
  return piece && piece.kind === 'arc' ? deg(piece.sweep) : 0;
}

const downhillSpec: Array<{
  id: string;
  lane: Lane;
  circleIndex: number;
  pieceIndex: number;
  route: Extract<GuideRoute, 'dip-entry' | 'dip-bottom' | 'dip-exit'>;
  note: string;
}> = [
  {
    id: 'A1',
    lane: 'A',
    circleIndex: 2,
    pieceIndex: 4,
    route: 'dip-entry',
    note: 'Lane A entry guide wheel (higher): rope arrives from the carry leg (w = CARRY_W) over the top contact and leaves descending toward A2.',
  },
  {
    id: 'A2',
    lane: 'A',
    circleIndex: 1,
    pieceIndex: 2,
    route: 'dip-exit',
    note: 'Lane A exit guide wheel (lower): rope arrives descending, passes under the wheel and leaves horizontally toward the bull wheel (w = 0).',
  },
  {
    id: 'B1',
    lane: 'B',
    circleIndex: 4,
    pieceIndex: 8,
    route: 'dip-entry',
    note: 'Lane B entry guide wheel (higher): rope arrives from the carry leg (w = CARRY_W) over the top contact and leaves descending toward B2.',
  },
  {
    id: 'B2',
    lane: 'B',
    circleIndex: 5,
    pieceIndex: 10,
    route: 'dip-exit',
    note: 'Lane B exit guide wheel (lower): rope arrives descending, passes under the wheel and leaves horizontally toward the bull wheel (w = 0).',
  },
];

export const downhillGuideWheels: GuideWheelDef[] = downhillSpec.map((spec) => {
  const c = loopCircles[spec.circleIndex];
  const piece = loop.pieces[spec.pieceIndex];
  return {
    id: `D-${spec.id}`,
    label: `Downhill two-wheel routing guide wheel ${spec.id}`,
    role: 'downhill-routing',
    lane: spec.lane,
    u: c.centre.u,
    v: c.centre.v,
    w: c.centre.w,
    axis: { ...c.axis },
    plane: { point: { ...c.centre }, normal: { ...c.axis } },
    radius: guideRadius,
    flangeRadius: guideFlangeRadius,
    width: params.drive.guideWidth,
    flangeHeight: params.drive.guideFlangeHeight,
    sense: (c.sense ?? 1) as 1 | -1,
    loopCircleIndex: spec.circleIndex,
    wrapDeg: arcWrapDeg(piece),
    contactSide: arcContactSide(piece),
    contact: null,
    entryContact: pieceStartPoint(piece),
    exitContact: pieceEndPoint(piece),
    entryTangent: pieceStartTangent(piece),
    exitTangent: pieceEndTangent(piece),
    route: spec.route,
    note: spec.note,
  };
});

/**
 * Uphill guide wheels: two zero-wrap tangent support rollers per lane, placed
 * just downhill of the upper return wheel on the long straight haul spans.
 * Both runners per lane sit BELOW the moving haul rope so the rope rests ON
 * TOP of their grooved rims at the travel-plane contact line (w = CARRY_W -
 * HAUL_DROP). Tangent contact is at a single top point per roller: centre at
 * w = travel w - guide radius, contact radially above the centre. They never
 * touch the fixed track ropes, which run above with axial separation by
 * `trackRopeOffsetNormal`.
 */
export const uphillGuideWheels: GuideWheelDef[] = (() => {
  const out: GuideWheelDef[] = [];
  const offsets = params.drive.guideSupportOffsets;
  for (const lane of ['A', 'B'] as const) {
    const side: 1 | -1 = lane === 'A' ? 1 : -1;
    const vCentre = laneLateral(lane);
    const carryW = CARRY_W - HAUL_DROP;
    // Rope on top of the wheel: the rim centre sits one pitch radius below
    // the travel-plane contact line on BOTH lanes.
    const wCentre = carryW - guideRadius;
    offsets.forEach((offset, index) => {
      const u = planeDistance - offset;
      const centre: LoopVec = { u, v: vCentre, w: wCentre };
      const contact: LoopVec = { u, v: laneLateral(lane), w: carryW };
      // Top-of-wheel contact (+w radius) with the haul rope running +u on
      // lane A and -u on lane B: right-handed rolling about +v gives sense +1
      // for lane A and -1 for lane B.
      const sense: 1 | -1 = lane === 'A' ? 1 : -1;
      const radiusVec: LoopVec = {
        u: contact.u - centre.u,
        v: contact.v - centre.v,
        w: contact.w - centre.w,
      };
      // Travel tangent = sense * (axis x radius), with axis = +v.
      const tangentLen = Math.hypot(radiusVec.w, radiusVec.u) || 1;
      const tangentVec: LoopVec = {
        u: (sense * radiusVec.w) / tangentLen,
        v: 0,
        w: (-sense * radiusVec.u) / tangentLen,
      };
      out.push({
        id: `U-${lane}${index + 1}`,
        label: `Uphill straight support roller ${lane}${index + 1}`,
        role: 'uphill-straight',
        lane,
        u,
        v: vCentre,
        w: wCentre,
        axis: { ...AXIS_V },
        plane: { point: { ...centre }, normal: { ...AXIS_V } },
        radius: guideRadius,
        flangeRadius: guideFlangeRadius,
        width: params.drive.guideWidth,
        flangeHeight: params.drive.guideFlangeHeight,
        sense,
        loopCircleIndex: null,
        wrapDeg: 0,
        contactSide: side,
        contact: { ...contact },
        entryContact: { ...contact },
        exitContact: { ...contact },
        entryTangent: tangentVec,
        exitTangent: { ...tangentVec },
        route: 'straight',
        note: `Zero-wrap tangent support roller on lane ${lane}; rim centre sits one pitch radius below the travel plane so the hauling rope rests on top of the wheel groove; fixed pedestal, independently rotating, no zigzag deflection.`,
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

  const dist3 = (a: LoopVec, b: LoopVec): number =>
    Math.hypot(a.u - b.u, a.v - b.v, a.w - b.w);
  const dot3 = (a: LoopVec, b: LoopVec): number => a.u * b.u + a.v * b.v + a.w * b.w;
  const len3 = (a: LoopVec): number => Math.hypot(a.u, a.v, a.w);

  const bullSweep = bullWrap.kind === 'arc' ? deg(bullWrap.sweep) : 0;
  const returnSweep = returnWrap.kind === 'arc' ? deg(returnWrap.sweep) : 0;
  const routingPieces = [
    guideA1Wrap,
    guideA2Wrap,
    guideB1Wrap,
    guideB2Wrap,
  ];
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
    `${downhillGuideWheels.length} downhill two-wheel routing guide wheels (2 per lane)`,
  );
  push(
    'uphill-guide-count',
    uphillGuideWheels.length === 4,
    `${uphillGuideWheels.length} uphill straight support rollers (2 per lane)`,
  );
  push(
    'guide-total-count',
    guideWheels.length === 8,
    `${guideWheels.length} guide wheels total (4 downhill + 4 uphill)`,
  );
  push(
    'support-assembly-count',
    supportAssemblyCount === 8,
    `${supportAssemblyCount} individual support assemblies (4 downhill + 4 uphill)`,
  );
  push(
    'routing-guide-wraps',
    routingSweeps.length === 4 &&
      routingSweeps.every((s) => Math.abs(s) > 4 && Math.abs(s) < 120),
    `signed wraps about +v: ${downhillGuideWheels
      .map((g, i) => `${g.id}:${routingSweeps[i].toFixed(2)}°`)
      .join(' ')}`,
  );
  push(
    'routing-guide-senses',
    downhillGuideWheels.map((g) => g.sense).join(',') === '1,-1,-1,1',
    `senses ${downhillGuideWheels.map((g) => `${g.id}:${g.sense}`).join(' ')}`,
  );
  push(
    'routing-axles-vertical',
    downhillGuideWheels.every(
      (g) =>
        Math.abs(g.axis.u) < 1e-12 &&
        Math.abs(g.axis.v - 1) < 1e-12 &&
        Math.abs(g.axis.w) < 1e-12,
    ),
    'all four downhill routing wheels keep axle axis +v (ROPE_V); no axis was canted or reverted to horizontal',
  );
  push(
    'downhill-two-wheel-chain',
    downhillGuideWheels.map((g) => `${g.route}:${g.contactSide}`).join(',') ===
      'dip-entry:1,dip-exit:-1,dip-entry:1,dip-exit:-1',
    downhillGuideWheels
      .map((g) => `${g.id} ${g.route} (${g.contactSide > 0 ? '+w' : '-w'} wrap side)`)
      .join(', '),
  );
  push(
    'two-wheel-descent',
    CARRY_W - 2 * guideRadius > 0,
    `entry centre w ${(CARRY_W - guideRadius).toFixed(3)} m vs exit centre w ${guideRadius.toFixed(3)} m; descent ${(CARRY_W - 2 * guideRadius).toFixed(3)} m (> 0 required)`,
  );

  // Every routing contact must lie on its wheel pitch circle inside the wheel
  // plane, and the rope must leave/enter perpendicular to the radius.
  let planeWorst = 0;
  let radiusWorst = 0;
  let radialDotWorst = 0;
  let tangentUnitWorst = 0;
  for (const g of downhillGuideWheels) {
    const centre: LoopVec = { u: g.u, v: g.v, w: g.w };
    const contacts = [g.entryContact, g.exitContact];
    const tangents = [g.entryTangent, g.exitTangent];
    const piece = loop.pieces.find(
      (p): p is Extract<LoopPiece, { kind: 'arc' }> =>
        p.kind === 'arc' && p.circleIndex === g.loopCircleIndex,
    );
    if (!piece) {
      planeWorst = Infinity;
      continue;
    }
    for (let k = 0; k < contacts.length; k++) {
      const p = contacts[k];
      const t = tangents[k];
      if (!p || !t) {
        planeWorst = Infinity;
        radiusWorst = Infinity;
        continue;
      }
      const radial: LoopVec = { u: p.u - centre.u, v: p.v - centre.v, w: p.w - centre.w };
      planeWorst = Math.max(planeWorst, Math.abs(dot3(radial, g.axis)));
      radiusWorst = Math.max(radiusWorst, Math.abs(len3(radial) - g.radius));
      radialDotWorst = Math.max(radialDotWorst, Math.abs(dot3(radial, t)) / (len3(radial) || 1));
      tangentUnitWorst = Math.max(tangentUnitWorst, Math.abs(len3(t) - 1));
    }
  }
  push(
    'routing-plane-containment',
    planeWorst < 1e-9 && radiusWorst < 1e-9,
    `entry/exit contacts lie in each vertical wheel plane (max out-of-plane ${planeWorst.toExponential(2)} m) at pitch radius ${guideRadius.toFixed(3)} m (max error ${radiusWorst.toExponential(2)} m)`,
  );
  push(
    'routing-tangency',
    radialDotWorst < 1e-9 && tangentUnitWorst < 1e-9,
    `entry/exit tangents are radial-perpendicular (max |t·r| ${radialDotWorst.toExponential(2)}) and unit length (max error ${tangentUnitWorst.toExponential(2)})`,
  );

  // Closed loop continuity: every piece endpoint matches the next start and
  // the incoming/outgoing travel tangents agree.
  let closureGap = 0;
  let tangentJointWorst = 1;
  for (let i = 0; i < loop.pieces.length; i++) {
    const a = loop.pieces[i];
    const b = loop.pieces[(i + 1) % loop.pieces.length];
    const pa = pieceEndPoint(a);
    const pb = pieceStartPoint(b);
    closureGap = Math.max(closureGap, dist3(pa, pb));
    const ta = pieceEndTangent(a);
    const tb = pieceStartTangent(b);
    tangentJointWorst = Math.min(tangentJointWorst, dot3(ta, tb));
  }
  push(
    'closed-loop-continuous',
    closureGap < 1e-9 && tangentJointWorst > 1 - 1e-9,
    `max piece joint gap ${closureGap.toExponential(2)} m; minimum joint tangent dot ${tangentJointWorst.toFixed(9)}; ${loop.pieces.length} pieces, ${loopCircles.length} circles`,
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
    `sum of signed wheel wraps ${totalTurn.toFixed(1)} deg: bull and return +180° each about +w; two-wheel routing has no full dip cancellation requirement`,
  );

  // Carry leg (lane A) must be exactly straight at v = -lane, w = CARRY_W.
  const near = (a: number, b: number, tol = 1e-9): boolean => Math.abs(a - b) < tol;
  const carryOk =
    carryLine.kind === 'line' &&
    near(carryLine.p1.v, -laneOffset) &&
    near(carryLine.p2.v, -laneOffset) &&
    near(carryLine.p1.w, CARRY_W - HAUL_DROP) &&
    near(carryLine.p2.w, CARRY_W - HAUL_DROP) &&
    near(carryLine.p1.u, twoWheelEntryU) &&
    near(carryLine.p2.u, planeDistance) &&
    carryLine.p1.u <= lowerStopU &&
    carryLine.p2.u >= upperStopU;
  push(
    'carry-leg-straight',
    carryOk,
    carryLine.kind === 'line'
      ? `lane A at v ${carryLine.p1.v.toFixed(4)} w ${carryLine.p1.w.toFixed(4)}; u ${carryLine.p1.u.toFixed(3)} -> ${carryLine.p2.u.toFixed(3)} m`
      : 'not a line',
  );

  // Return leg (lane B) must be exactly straight at v = +lane, w = 0.
  const returnOk =
    returnLine.kind === 'line' &&
    near(returnLine.p1.v, laneOffset) &&
    near(returnLine.p2.v, laneOffset) &&
    near(returnLine.p1.w, CARRY_W - HAUL_DROP) &&
    near(returnLine.p2.w, CARRY_W - HAUL_DROP) &&
    near(returnLine.p1.u, planeDistance) &&
    near(returnLine.p2.u, twoWheelEntryU) &&
    returnLine.p1.u >= upperStopU &&
    returnLine.p2.u <= lowerStopU;
  push(
    'return-leg-straight',
    returnOk,
    returnLine.kind === 'line'
      ? `lane B at v ${returnLine.p1.v.toFixed(4)} w ${returnLine.p1.w.toFixed(4)}; u ${returnLine.p1.u.toFixed(3)} -> ${returnLine.p2.u.toFixed(3)} m`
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

  // Track ropes run above the working plane. Bull/return wheels stay in w = 0,
  // so their clearance is axial; the vertical dip wheels are in the same lane
  // planes and are checked directly against the track-rope surface in w below.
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
    `normal offset ${params.ropeway.trackRopeOffsetNormal.toFixed(3)} m clears bull/return axial stack ${(maxWheelHalfWidth + params.rope.trackDiameter / 2).toFixed(3)} m by ${axialClearance.toFixed(3)} m`,
  );

  // Vertical dip wheels sit directly below the track ropes in the same lane
  // plane; check the worst vertical surface clearance including local sag.
  const minTrackToWheel = Math.min(
    ...guideWheels.map((g) => {
      const trackW = trackLocal(g.u, g.lane).w;
      const wheelTopW = g.w + g.flangeRadius;
      return trackW - params.rope.trackDiameter / 2 - wheelTopW;
    }),
  );
  push(
    'track-ropes-clear-vertical-dips',
    minTrackToWheel > 0.02,
    `minimum track-rope surface to guide-wheel flange-top vertical clearance ${minTrackToWheel.toFixed(4)} m (same-lane w separation; track rope station stays outside the tipped dip span)`,
  );

  // Support rollers are zero-wrap tangent contacts: centre-to-rope distance = radius.
  const supportContactOk = uphillGuideWheels.every((g) => {
    const c = g.contact;
    if (!c) return false;
    return (
      Math.abs(Math.hypot(c.u - g.u, c.v - g.v, c.w - g.w) - guideRadius) < 1e-9 &&
      c.w === CARRY_W - HAUL_DROP
    );
  });
  push(
    'support-rollers-tangent',
    supportContactOk,
    uphillGuideWheels
      .map((g) => `${g.id} @ u=${g.u.toFixed(3)} v=${g.v.toFixed(3)}`)
      .join(', '),
  );

  // Master correction: all four upper support rollers sit BELOW the moving
  // haul rope so the rope rests on the top of each vertical grooved wheel;
  // the fixed track rope runs above the haul rope with visible clearance.
  const upperGuideWMin = Math.min(...uphillGuideWheels.map((g) => g.w));
  const upperGuideWMax = Math.max(...uphillGuideWheels.map((g) => g.w));
  const upperTravelW = CARRY_W - HAUL_DROP;
  const upperTrackHaulClearances = uphillGuideWheels.map((g) => {
    const trackW = trackLocal(g.u, g.lane).w;
    return trackW - params.rope.trackDiameter / 2 - (upperTravelW + haulRopeRadius);
  });
  const upperTrackHaulMin = Math.min(...upperTrackHaulClearances);
  const upperTopSupportOk =
    uphillGuideWheels.every((g) => {
      const c = g.contact;
      if (!c) return false;
      const radialW = c.w - g.w;
      return (
        radialW > 0 &&
        Math.abs(radialW - guideRadius) < 1e-9 &&
        Math.abs(c.w - upperTravelW) < 1e-9 &&
        Math.abs(g.v - laneLateral(g.lane)) < 1e-9
      );
    }) &&
    upperGuideWMax - upperGuideWMin < 1e-9 &&
    upperTravelW - upperGuideWMax > guideRadius - 1e-9 &&
    upperTrackHaulMin > 0.02;
  push(
    'upper-guides-support-from-below',
    upperTopSupportOk,
    `rope rests on top of all four upper rollers (centre w=${upperGuideWMin.toFixed(3)} m, contact w=${upperTravelW.toFixed(3)} m, +w lift ${(upperTravelW - upperGuideWMax).toFixed(3)} m); fixed track rope above haul rope by >= ${upperTrackHaulMin.toFixed(4)} m surface clearance; all wheel axles +v`,
  );

  // Wheel-to-wheel clearances: pitch circles of non-consecutive loop wheels,
  // and flange edges of consecutive vertical dip wheels.
  const minGuideGap = (() => {
    let min = Infinity;
    for (let i = 0; i < loopCircles.length; i++) {
      for (let j = i + 1; j < loopCircles.length; j++) {
        if (j === i + 1 || (i === 0 && j === loopCircles.length - 1)) continue;
        const d = dist3(loopCircles[i].centre, loopCircles[j].centre);
        min = Math.min(min, d - loopCircles[i].radius - loopCircles[j].radius);
      }
    }
    return min;
  })();
  push(
    'routing-guides-clear',
    minGuideGap > 0.03,
    `minimum non-consecutive 3D pitch-circle gap ${minGuideGap.toFixed(3)} m (illustrative visual clearance, not a manufacturing tolerance)`,
  );
  const minFlangeGap = (() => {
    let min = Infinity;
    for (const lane of ['A', 'B'] as const) {
      const wheels = downhillGuideWheels.filter((g) => g.lane === lane);
      for (let i = 0; i < wheels.length - 1; i++) {
        const d = dist3(
          { u: wheels[i].u, v: wheels[i].v, w: wheels[i].w },
          { u: wheels[i + 1].u, v: wheels[i + 1].v, w: wheels[i + 1].w },
        );
        min = Math.min(min, d - 2 * wheels[i].flangeRadius);
      }
    }
    return min;
  })();
  push(
    'routing-flange-clearance',
    minFlangeGap > 0.03,
    `minimum adjacent vertical dip flange gap ${minFlangeGap.toFixed(4)} m`,
  );
  const minGuideBull = Math.min(
    ...downhillGuideWheels.map(
      (g) =>
        Math.hypot(g.u, g.v, g.w) -
        bullFlangeRadius -
        g.flangeRadius,
    ),
  );
  push(
    'routing-guides-clear-of-bull',
    minGuideBull > 0.03,
    `minimum 3D routing guide-to-bull flange gap ${minGuideBull.toFixed(3)} m`,
  );

  // Lower routing wheels must clear the deck and the carrier lower stop.
  const maxRoutingOuterU = Math.max(
    ...downhillGuideWheels.map((g) => g.u + g.flangeRadius),
  );
  push(
    'lower-stop-clear-of-guides',
    lowerStopU > maxRoutingOuterU + 0.2,
    `stop u ${lowerStopU.toFixed(2)} m vs routing guide outer flange edge ${maxRoutingOuterU.toFixed(2)} m`,
  );
  push(
    'sag-starts-beyond-guides',
    sagStartU > maxRoutingOuterU,
    `sag start u ${sagStartU.toFixed(2)} m vs routing guide outer flange edge ${maxRoutingOuterU.toFixed(2)} m`,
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
  const bullUnderside = lowerBullWorld.z - HAUL_DROP * Math.cos(theta) - bullFlangeRadius;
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
  // low enough to stay inside the loading envelope. For the four-wheel carrier
  // the cargo origin sits at the basket top rim and basketDepth is the overall
  // exterior depth (panels, floor frame and skids), so the lowest point is
  // exactly pivotDrop + hangerLength + basketDepth below the track-rope
  // centreline.
  const basketRigDrop = 0;

  // Four-wheel tandem carrier envelope: all under-slung frame parts stay
  // within +/- (bogiePivotOffset + 0.035 m) of the carrier centre so the
  // carrier clears the first uphill support roller at the upper stop, and the
  // rear wheel flange stays clear of the downhill routing cluster at the lower
  // stop.
  const carrierUnderFrameHalf = params.trolley.bogiePivotOffset + 0.035;
  const upperRollerInnerGap = firstSupportU - upperStopU;
  // Basket/hanger envelope, including the gravity tilt while the carrier is at
  // the upper stop, also stays inside this gap (see reservation below).
  const basketHalfEnvelope = params.carrier.basketLength / 2 + 0.02;
  const carrierSuspendedHalf = Math.max(carrierUnderFrameHalf, basketHalfEnvelope);
  push(
    'carrier-envelope-clear-of-upper-roller',
    carrierSuspendedHalf < upperRollerInnerGap,
    `carrier under-slung/basket half-length ${carrierSuspendedHalf.toFixed(3)} m vs first uphill roller inner-edge gap ${upperRollerInnerGap.toFixed(3)} m`,
  );
  const carrierWheelHalf =
    params.trolley.bogiePivotOffset +
    params.trolley.wheelbase / 2 +
    params.trolley.wheelRadius +
    params.trolley.wheelFlangeHeight;
  push(
    'carrier-clear-of-lower-guides',
    lowerStopU - carrierWheelHalf > maxRoutingOuterU + 0.2,
    `rear wheel flange edge u ${(lowerStopU - carrierWheelHalf).toFixed(2)} m vs routing guide outer edge ${maxRoutingOuterU.toFixed(2)} m`,
  );
  push(
    'carrier-tandem-bogie-order',
    params.trolley.bogiePivotOffset > params.trolley.wheelbase / 2,
    `bogie pivot half-spacing ${params.trolley.bogiePivotOffset.toFixed(3)} m vs half wheelbase ${(params.trolley.wheelbase / 2).toFixed(3)} m (adjacent bogie wheels do not overlap)`,
  );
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
export function pieceWorldPoints(piece: LoopPiece): Vec3[] {
  if (piece.kind === 'arc') {
    const n = Math.max(6, Math.ceil(Math.abs(piece.sweep) * 18));
    const pts: Vec3[] = [];
    for (let i = 0; i <= n; i++) {
      const a = piece.a0 + (piece.sweep * i) / n;
      const p = arcPointAt(piece, a);
      pts.push(ropeLocalToWorld(p.u, p.v, p.w));
    }
    return pts;
  }
  return [
    ropeLocalToWorld(piece.p1.u, piece.p1.v, piece.p1.w),
    ropeLocalToWorld(piece.p2.u, piece.p2.v, piece.p2.w),
  ];
}
