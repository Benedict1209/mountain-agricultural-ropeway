/**
 * Planar belt solver for the haul-rope loop.
 *
 * The haul rope is a closed loop driving a set of grooved wheels in one plane
 * (the inclined working plane, u = along the incline, v = lateral).
 *
 * A loop is defined as an ordered list of circles. Each circle carries a wrap
 * sense: +1 for counter-clockwise travel and -1 for clockwise travel (the
 * default is +1, so a plain open belt keeps working unchanged). Between two
 * consecutive circles the rope runs along a straight oriented tangent:
 *
 *   - same sense  -> external tangent (a normal open belt)
 *   - mixed sense -> internal tangent (the rope crosses between the circles,
 *                    which is what lets the return leg stay perfectly straight
 *                    while the two deflection sheaves turn the rope back)
 *
 * Around each circle the rope wraps a signed arc: positive for CCW, negative
 * for CW. A closed simple loop still has a total signed turning of exactly
 * +360 deg, because the signed sweeps of the mixed-sense wheels cancel exactly.
 */

export interface Circle2 {
  u: number;
  v: number;
  r: number;
  /**
   * Wrap sense: +1 counter-clockwise (default), -1 clockwise.
   * The direction of travel around the loop is what this describes.
   */
  sense?: 1 | -1;
}

export interface Tangent2 {
  /** Shared outward unit normal at the contact point of the first circle. */
  nu: number;
  nv: number;
  /** Contact point on the first circle. */
  p1: { u: number; v: number };
  /** Contact point on the second circle. */
  p2: { u: number; v: number };
  /** Unit direction of travel from p1 to p2. */
  dir: { u: number; v: number };
}

export interface ArcPiece {
  kind: 'arc';
  circleIndex: number;
  centre: { u: number; v: number };
  radius: number;
  /** Wrap sense of this arc: +1 CCW, -1 CW. */
  sense: 1 | -1;
  /** Start angle in radians, measured from +u towards +v. */
  a0: number;
  /** Signed sweep: positive for CCW travel, negative for CW travel. */
  sweep: number;
  length: number;
  /** Constant arc-length value of the start of the arc along the closed loop. */
  s0: number;
}

export interface LinePiece {
  kind: 'line';
  p1: { u: number; v: number };
  p2: { u: number; v: number };
  length: number;
  s0: number;
}

export type LoopPiece = ArcPiece | LinePiece;

const TAU = Math.PI * 2;

const normAngle = (a: number): number => {
  const t = a % TAU;
  return t < 0 ? t + TAU : t;
};

const ccwSweep = (a0: number, a1: number): number => {
  const d = normAngle(a1 - a0);
  return d < 1e-12 ? TAU : d;
};

const senseOf = (c: Circle2): 1 | -1 => c.sense ?? 1;

/**
 * Oriented tangent between two circles, honouring each circle's wrap sense.
 *
 * With s1, s2 in {+1,-1} the signed radius adjustment is k = r1 - s1*s2*r2:
 *   same sense     -> k = r1 - r2  (external tangent)
 *   opposite sense -> k = r1 + r2  (internal tangent)
 *
 * The tangent normal n1 at circle 1 satisfies (c2 - c1) . n1 = k, so the
 * outward normals on the two circles are parallel (n2 = s1*s2*n1). The travel
 * direction is the tangent of circle 1 in its wrap sense; the solution whose
 * direction runs from p1 towards p2 is selected.
 */
export function orientedTangent(c1: Circle2, c2: Circle2): Tangent2 {
  const s1 = senseOf(c1);
  const s2 = senseOf(c2);
  const du = c2.u - c1.u;
  const dv = c2.v - c1.v;
  const L = Math.hypot(du, dv);
  if (L < 1e-9) throw new Error('Coincident loop circles');
  const k = c1.r - s1 * s2 * c2.r;
  if (Math.abs(k) > L) {
    const kind = s1 === s2 ? 'external' : 'internal';
    throw new Error(
      `No ${kind} tangent between circles (r1=${c1.r}, r2=${c2.r}, centre distance ${L.toFixed(3)})`,
    );
  }
  const ratio = k / L;
  const phi = Math.atan2(dv, du);
  const delta = Math.acos(Math.max(-1, Math.min(1, ratio)));
  for (const sign of [1, -1]) {
    const a = phi + sign * delta;
    const nu = Math.cos(a);
    const nv = Math.sin(a);
    const p1 = { u: c1.u + c1.r * nu, v: c1.v + c1.r * nv };
    const n2u = s1 * s2 * nu;
    const n2v = s1 * s2 * nv;
    const p2 = { u: c2.u + c2.r * n2u, v: c2.v + c2.r * n2v };
    const dx = p2.u - p1.u;
    const dy = p2.v - p1.v;
    const dl = Math.hypot(dx, dy);
    if (dl < 1e-9) continue;
    // Tangent of circle 1 at p1 in its wrap sense.
    const hx = s1 * -nv;
    const hy = s1 * nu;
    if ((dx / dl) * hx + (dy / dl) * hy > 1 - 1e-9) {
      return { nu, nv, p1, p2, dir: { u: dx / dl, v: dy / dl } };
    }
  }
  throw new Error('Failed to solve oriented tangent');
}

/**
 * External tangent between two circles for a counter-clockwise loop, i.e. the
 * tangent along which the direction of travel equals the CCW tangent of the
 * first circle at the contact point. Kept as a named wrapper for clarity.
 */
export function externalTangent(c1: Circle2, c2: Circle2): Tangent2 {
  return orientedTangent(c1, c2);
}

/**
 * Build the closed loop for an ordered list of circles. Returns pieces in
 * travel order: arc, line, arc, line, ... starting at the first circle.
 */
export function buildLoop(circles: readonly Circle2[]): {
  pieces: LoopPiece[];
  tangents: Tangent2[];
  length: number;
} {
  const n = circles.length;
  if (n < 2) throw new Error('A loop needs at least two circles');

  const tangents: Tangent2[] = [];
  for (let i = 0; i < n; i++) {
    tangents.push(orientedTangent(circles[i], circles[(i + 1) % n]));
  }

  const pieces: LoopPiece[] = [];
  let s = 0;
  for (let i = 0; i < n; i++) {
    const c = circles[i];
    const sense = senseOf(c);
    const incoming = tangents[(i - 1 + n) % n];
    const outgoing = tangents[i];
    const a0 = Math.atan2(incoming.p2.v - c.v, incoming.p2.u - c.u);
    const a1 = Math.atan2(outgoing.p1.v - c.v, outgoing.p1.u - c.u);
    // CCW travel increases the polar angle; CW travel decreases it.
    const sweep = sense > 0 ? ccwSweep(a0, a1) : -ccwSweep(a1, a0);
    const length = c.r * Math.abs(sweep);
    pieces.push({
      kind: 'arc',
      circleIndex: i,
      centre: { u: c.u, v: c.v },
      radius: c.r,
      sense,
      a0,
      sweep,
      length,
      s0: s,
    });
    s += length;

    const lineLength = Math.hypot(
      outgoing.p2.u - outgoing.p1.u,
      outgoing.p2.v - outgoing.p1.v,
    );
    pieces.push({
      kind: 'line',
      p1: { ...outgoing.p1 },
      p2: { ...outgoing.p2 },
      length: lineLength,
      s0: s,
    });
    s += lineLength;
  }

  return { pieces, tangents, length: s };
}

export interface LoopSample {
  u: number;
  v: number;
  /** Arc length along the closed loop. */
  s: number;
  /** True when this sample lies on a wheel wrap. */
  onArc: boolean;
  circleIndex: number;
}

/** Dense, arc-length parameterised samples of the loop, closed. */
export function sampleLoop(
  pieces: readonly LoopPiece[],
  spacing = 0.02,
): LoopSample[] {
  const out: LoopSample[] = [];
  for (const piece of pieces) {
    const n = Math.max(2, Math.ceil(piece.length / spacing));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const s = piece.s0 + piece.length * t;
      if (piece.kind === 'arc') {
        const a = piece.a0 + piece.sweep * t;
        out.push({
          u: piece.centre.u + piece.radius * Math.cos(a),
          v: piece.centre.v + piece.radius * Math.sin(a),
          s,
          onArc: true,
          circleIndex: piece.circleIndex,
        });
      } else {
        out.push({
          u: piece.p1.u + (piece.p2.u - piece.p1.u) * t,
          v: piece.p1.v + (piece.p2.v - piece.p1.v) * t,
          s,
          onArc: false,
          circleIndex: -1,
        });
      }
    }
  }
  // NOTE: the closing sample is deliberately NOT repeated. Consumers build a
  // closed curve/tube from these points (CatmullRomCurve3 with closed = true /
  // TubeGeometry with closed = true), and a duplicated final point creates a
  // zero-length segment at the wrap, which distorts the tube and the UV seam.
  return out;
}

/** Point on the loop at arc length s (wraps around). */
export function pointAtLength(
  pieces: readonly LoopPiece[],
  totalLength: number,
  s: number,
): { u: number; v: number; tangent: { u: number; v: number }; onArc: boolean; circleIndex: number } {
  let t = s % totalLength;
  if (t < 0) t += totalLength;
  for (const piece of pieces) {
    if (t <= piece.s0 + piece.length || piece === pieces[pieces.length - 1]) {
      const local = t - piece.s0;
      const f = Math.min(1, Math.max(0, local / piece.length));
      if (piece.kind === 'arc') {
        const a = piece.a0 + piece.sweep * f;
        const dir = piece.sweep >= 0 ? 1 : -1;
        return {
          u: piece.centre.u + piece.radius * Math.cos(a),
          v: piece.centre.v + piece.radius * Math.sin(a),
          tangent: { u: dir * -Math.sin(a), v: dir * Math.cos(a) },
          onArc: true,
          circleIndex: piece.circleIndex,
        };
      }
      const dx = piece.p2.u - piece.p1.u;
      const dy = piece.p2.v - piece.p1.v;
      const l = Math.hypot(dx, dy) || 1;
      return {
        u: piece.p1.u + dx * f,
        v: piece.p1.v + dy * f,
        tangent: { u: dx / l, v: dy / l },
        onArc: false,
        circleIndex: -1,
      };
    }
  }
  throw new Error('unreachable');
}
