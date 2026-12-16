/**
 * Planar belt solver for the haul-rope loop.
 *
 * The haul rope is a closed loop driving a set of grooved wheels in one plane
 * (the inclined working plane, u = along the incline, v = lateral).
 *
 * A loop is defined as an ordered list of circles. Between two consecutive
 * circles the rope runs along a straight tangent line; around each circle it
 * wraps an arc. All circles share the same wrap sense (an open belt around a
 * set of pulleys always turns every pulley the same way), so the tangent
 * between two circles is the external tangent.
 *
 * This replaces the inconsistent guide-sheave arrangement in the source plan
 * (which quoted a 19 deg guide wrap and 218 deg bull-wheel wrap that do not
 * match its own coordinates). The solved loop below closes exactly, gives
 * every sheave a non-zero wrap, and keeps the carrier lane perfectly straight.
 */

export interface Circle2 {
  u: number;
  v: number;
  r: number;
}

export interface Tangent2 {
  /** Shared outward unit normal at both contact points. */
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
  /** Start angle in radians, measured from +u towards +v. */
  a0: number;
  /** Signed sweep, always positive for a CCW loop. */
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

/**
 * External tangent between two circles for a counter-clockwise loop, i.e. the
 * tangent along which the direction of travel equals the CCW tangent of the
 * first circle at the contact point.
 */
export function externalTangent(c1: Circle2, c2: Circle2): Tangent2 {
  const du = c2.u - c1.u;
  const dv = c2.v - c1.v;
  const L = Math.hypot(du, dv);
  if (L < 1e-9) throw new Error('Coincident loop circles');
  const ratio = (c1.r - c2.r) / L;
  if (Math.abs(ratio) > 1) {
    throw new Error(
      `No external tangent between circles (r1=${c1.r}, r2=${c2.r}, centre distance ${L.toFixed(3)})`,
    );
  }
  const phi = Math.atan2(dv, du);
  const delta = Math.acos(ratio);
  for (const sign of [1, -1]) {
    const a = phi + sign * delta;
    const nu = Math.cos(a);
    const nv = Math.sin(a);
    const p1 = { u: c1.u + c1.r * nu, v: c1.v + c1.r * nv };
    const p2 = { u: c2.u + c2.r * nu, v: c2.v + c2.r * nv };
    const dx = p2.u - p1.u;
    const dy = p2.v - p1.v;
    const dl = Math.hypot(dx, dy);
    if (dl < 1e-9) continue;
    // CCW tangent of circle 1 at p1 is rotate90(n).
    const tx = -nv;
    const ty = nu;
    if ((dx / dl) * tx + (dy / dl) * ty > 1 - 1e-9) {
      return { nu, nv, p1, p2, dir: { u: dx / dl, v: dy / dl } };
    }
  }
  throw new Error('Failed to solve CCW external tangent');
}

/**
 * Build the closed loop for an ordered list of circles. Returns pieces in
 * travel order: line, arc, line, arc, ... starting at the first circle's exit.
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
    tangents.push(externalTangent(circles[i], circles[(i + 1) % n]));
  }

  const pieces: LoopPiece[] = [];
  let s = 0;
  for (let i = 0; i < n; i++) {
    const c = circles[i];
    const incoming = tangents[(i - 1 + n) % n];
    const outgoing = tangents[i];
    const a0 = Math.atan2(incoming.p2.v - c.v, incoming.p2.u - c.u);
    const a1 = Math.atan2(outgoing.p1.v - c.v, outgoing.p1.u - c.u);
    const sweep = ccwSweep(a0, a1);
    const length = c.r * sweep;
    pieces.push({
      kind: 'arc',
      circleIndex: i,
      centre: { u: c.u, v: c.v },
      radius: c.r,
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
  out.push({ ...out[0], s: pieces.reduce((a, p) => a + p.length, 0) });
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
        return {
          u: piece.centre.u + piece.radius * Math.cos(a),
          v: piece.centre.v + piece.radius * Math.sin(a),
          tangent: { u: -Math.sin(a), v: Math.cos(a) },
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
