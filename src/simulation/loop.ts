/**
 * Three-dimensional belt / rope-loop solver for the haul-rope loop.
 *
 * The haul rope is a closed spatial curve driving grooved wheels whose planes
 * need not coincide. Each wheel is a circle in 3D rope-frame coordinates
 * (u = along the incline, v = lateral, w = working-plane normal):
 *
 *   centre, radius, plane normal `axis` (also the positive wrap-sense axis),
 *   and a wrap sense (+1 = positive right-hand rotation about `axis`,
 *   -1 = negative).
 *
 * Between two consecutive circles the rope runs along a straight common
 * tangent line. Because a tangent line to a circle lies in that circle's
 * plane, a line bridging two non-parallel circle planes must lie along their
 * line of intersection (the cross product of their normals). Two parallel,
 * non-coplanar circles have no common tangent line. These constraints are
 * solved explicitly here; no smoothing spline is used to hide a mismatch.
 *
 * Around each circle the rope wraps a signed arc. `sweep` is signed about the
 * wheel's own `axis` (positive for sense +1, negative for sense -1).
 */

export interface LoopVec {
  u: number;
  v: number;
  w: number;
}

export interface LoopCircle3 {
  centre: LoopVec;
  radius: number;
  /** Unit normal to the wheel plane; also the positive rotation axis. */
  axis: LoopVec;
  /** Wrap sense about `axis`: +1 positive right-hand, -1 negative. */
  sense?: 1 | -1;
}

export interface Tangent3 {
  /** Contact point on the first circle. */
  p1: LoopVec;
  /** Contact point on the second circle. */
  p2: LoopVec;
  /** Unit direction of travel from p1 to p2. */
  dir: LoopVec;
}

export interface ArcPiece {
  kind: 'arc';
  circleIndex: number;
  centre: LoopVec;
  radius: number;
  /** Unit wheel-plane normal / positive wrap axis. */
  axis: LoopVec;
  /** Orthonormal in-plane basis with e1 x e2 = axis. */
  e1: LoopVec;
  e2: LoopVec;
  /** Wrap sense of this arc about `axis`: +1 or -1. */
  sense: 1 | -1;
  /** Start angle in radians, measured in the (e1, e2) basis. */
  a0: number;
  /** Signed sweep about `axis`; sign follows `sense`. */
  sweep: number;
  length: number;
  /** Constant arc-length value of the start of the arc along the closed loop. */
  s0: number;
}

export interface LinePiece {
  kind: 'line';
  p1: LoopVec;
  p2: LoopVec;
  length: number;
  s0: number;
}

export type LoopPiece = ArcPiece | LinePiece;

const TAU = Math.PI * 2;

const vec = (u: number, v: number, w: number): LoopVec => ({ u, v, w });
const add = (a: LoopVec, b: LoopVec): LoopVec => vec(a.u + b.u, a.v + b.v, a.w + b.w);
const sub = (a: LoopVec, b: LoopVec): LoopVec => vec(a.u - b.u, a.v - b.v, a.w - b.w);
const scale = (a: LoopVec, k: number): LoopVec => vec(a.u * k, a.v * k, a.w * k);
const dot = (a: LoopVec, b: LoopVec): number => a.u * b.u + a.v * b.v + a.w * b.w;
const cross = (a: LoopVec, b: LoopVec): LoopVec =>
  vec(a.v * b.w - a.w * b.v, a.w * b.u - a.u * b.w, a.u * b.v - a.v * b.u);
const lengthOf = (a: LoopVec): number => Math.hypot(a.u, a.v, a.w);
const normalize = (a: LoopVec): LoopVec => {
  const l = lengthOf(a);
  if (l < 1e-12) throw new Error('Zero-length vector in loop geometry');
  return scale(a, 1 / l);
};

const normAngle = (a: number): number => {
  const t = a % TAU;
  return t < 0 ? t + TAU : t;
};

const ccwSweep = (a0: number, a1: number): number => {
  const d = normAngle(a1 - a0);
  return d < 1e-12 ? TAU : d;
};

const senseOf = (c: LoopCircle3): 1 | -1 => c.sense ?? 1;

/** Deterministic right-handed in-plane basis (e1 x e2 = axis). */
export function planeBasis(axisIn: LoopVec): { axis: LoopVec; e1: LoopVec; e2: LoopVec } {
  const axis = normalize(axisIn);
  // Use rope-frame +u as the reference when it is not parallel to the axis.
  const ref = Math.abs(axis.u) < 0.9 ? vec(1, 0, 0) : vec(0, 1, 0);
  const e1 = normalize(sub(ref, scale(axis, dot(ref, axis))));
  const e2 = normalize(cross(axis, e1));
  return { axis, e1, e2 };
}

const polarAngle = (v: LoopVec, e1: LoopVec, e2: LoopVec): number =>
  Math.atan2(dot(v, e2), dot(v, e1));

/**
 * Oriented common tangent line between two circles in 3D, honouring each
 * circle's wrap sense about its own axis.
 *
 * Supported configurations:
 *  - coplanar circles (same plane / parallel axes in the same plane), solved
 *    as the general planar mixed-sense tangent in the shared plane;
 *  - circles whose planes intersect in a line, where the only possible common
 *    tangent direction is along that intersection line. Candidate radial
 *    directions perpendicular to the intersection line are enumerated and the
 *    unique one matching both wrap senses is returned.
 *
 * Parallel, non-coplanar circles have no common tangent line and throw.
 */
export function orientedTangent(c1: LoopCircle3, c2: LoopCircle3): Tangent3 {
  const b1 = planeBasis(c1.axis);
  const b2 = planeBasis(c2.axis);
  const s1 = senseOf(c1);
  const s2 = senseOf(c2);
  const nCross = cross(b1.axis, b2.axis);
  const nCrossLen = lengthOf(nCross);

  if (nCrossLen < 1e-9) {
    if (dot(b1.axis, b2.axis) < 0) {
      throw new Error('Oppositely oriented axes between coplanar circles are not supported');
    }
    if (Math.abs(dot(sub(c2.centre, c1.centre), b1.axis)) > 1e-9) {
      throw new Error(
        'No common tangent between parallel circles in distinct planes (perpendicular-plane mismatch)',
      );
    }
    // Planar mixed-sense tangent in the shared (e1, e2) basis.
    const du = dot(sub(c2.centre, c1.centre), b1.e1);
    const dv = dot(sub(c2.centre, c1.centre), b1.e2);
    const L = Math.hypot(du, dv);
    if (L < 1e-9) throw new Error('Coincident loop circles');
    const k = c1.radius - s1 * s2 * c2.radius;
    if (Math.abs(k) > L) {
      const kind = s1 === s2 ? 'external' : 'internal';
      throw new Error(
        `No ${kind} tangent between circles (r1=${c1.radius}, r2=${c2.radius}, centre distance ${L.toFixed(3)})`,
      );
    }
    const ratio = k / L;
    const phi = Math.atan2(dv, du);
    const delta = Math.acos(Math.max(-1, Math.min(1, ratio)));
    for (const sign of [1, -1]) {
      const a = phi + sign * delta;
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      const radial1 = add(scale(b1.e1, nx), scale(b1.e2, ny));
      const p1 = add(c1.centre, scale(radial1, c1.radius));
      const radial2 = scale(radial1, s1 * s2);
      const p2 = add(c2.centre, scale(radial2, c2.radius));
      const deltaP = sub(p2, p1);
      const dl = lengthOf(deltaP);
      if (dl < 1e-9) continue;
      const dir = scale(deltaP, 1 / dl);
      // Tangent of circle 1 at p1 in its wrap sense (about b1.axis).
      const tangent1 = scale(cross(b1.axis, radial1), s1);
      if (dot(dir, tangent1) > 1 - 1e-9) {
        return { p1, p2, dir };
      }
    }
    throw new Error('Failed to solve oriented tangent');
  }

  // Non-parallel planes: the tangent line must lie along their intersection.
  const d0 = normalize(nCross);
  const rad1 = normalize(cross(b1.axis, d0));
  const rad2 = normalize(cross(b2.axis, d0));
  for (const sr1 of [1, -1] as const) {
    const radial1 = scale(rad1, sr1);
    const p1 = add(c1.centre, scale(radial1, c1.radius));
    const tangent1 = scale(cross(b1.axis, radial1), s1);
    for (const sr2 of [1, -1] as const) {
      const radial2 = scale(rad2, sr2);
      const p2 = add(c2.centre, scale(radial2, c2.radius));
      const deltaP = sub(p2, p1);
      const dl = lengthOf(deltaP);
      if (dl < 1e-9) continue;
      const dir = scale(deltaP, 1 / dl);
      // Direction must lie along the planes' intersection line.
      if (lengthOf(cross(deltaP, d0)) > 1e-7 * dl) continue;
      // Both contact tangents must agree with the travel direction.
      const tangent2 = scale(cross(b2.axis, radial2), s2);
      if (dot(dir, tangent1) < 1 - 1e-7) continue;
      if (dot(dir, tangent2) < 1 - 1e-7) continue;
      return { p1, p2, dir };
    }
  }
  throw new Error('No tangent satisfies both non-parallel wheel planes and wrap senses');
}

/**
 * Build the closed loop for an ordered list of 3D circles. Returns pieces in
 * travel order: arc, line, arc, line, ... starting at the first circle.
 */
export function buildLoop(circles: readonly LoopCircle3[]): {
  pieces: LoopPiece[];
  tangents: Tangent3[];
  length: number;
} {
  const n = circles.length;
  if (n < 2) throw new Error('A loop needs at least two circles');

  const tangents: Tangent3[] = [];
  for (let i = 0; i < n; i++) {
    tangents.push(orientedTangent(circles[i], circles[(i + 1) % n]));
  }

  const pieces: LoopPiece[] = [];
  let s = 0;
  for (let i = 0; i < n; i++) {
    const c = circles[i];
    const { axis, e1, e2 } = planeBasis(c.axis);
    const sense = senseOf(c);
    const incoming = tangents[(i - 1 + n) % n];
    const outgoing = tangents[i];
    const a0 = polarAngle(sub(incoming.p2, c.centre), e1, e2);
    const a1 = polarAngle(sub(outgoing.p1, c.centre), e1, e2);
    // Positive sense increases the polar angle; negative sense decreases it.
    const sweep = sense > 0 ? ccwSweep(a0, a1) : -ccwSweep(a1, a0);
    const length = c.radius * Math.abs(sweep);
    pieces.push({
      kind: 'arc',
      circleIndex: i,
      centre: { ...c.centre },
      radius: c.radius,
      axis,
      e1,
      e2,
      sense,
      a0,
      sweep,
      length,
      s0: s,
    });
    s += length;

    const lineLength = lengthOf(sub(outgoing.p2, outgoing.p1));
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

export function arcPointAt(piece: ArcPiece, a: number): LoopVec {
  return add(
    piece.centre,
    add(scale(piece.e1, piece.radius * Math.cos(a)), scale(piece.e2, piece.radius * Math.sin(a))),
  );
}

/** Unit travel tangent of an arc at polar angle a, following its signed sweep. */
export function arcTangentAt(piece: ArcPiece, a: number): LoopVec {
  const dir = Math.sign(piece.sweep) || 1;
  const tangent = add(
    scale(piece.e1, -Math.sin(a)),
    scale(piece.e2, Math.cos(a)),
  );
  return normalize(scale(tangent, dir));
}

export function pieceStartPoint(piece: LoopPiece): LoopVec {
  return piece.kind === 'arc'
    ? arcPointAt(piece, piece.a0)
    : { ...piece.p1 };
}

export function pieceEndPoint(piece: LoopPiece): LoopVec {
  return piece.kind === 'arc'
    ? arcPointAt(piece, piece.a0 + piece.sweep)
    : { ...piece.p2 };
}

export function pieceStartTangent(piece: LoopPiece): LoopVec {
  if (piece.kind === 'arc') return arcTangentAt(piece, piece.a0);
  return normalize(sub(piece.p2, piece.p1));
}

export function pieceEndTangent(piece: LoopPiece): LoopVec {
  if (piece.kind === 'arc') return arcTangentAt(piece, piece.a0 + piece.sweep);
  return normalize(sub(piece.p2, piece.p1));
}

export interface LoopSample {
  u: number;
  v: number;
  w: number;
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
        const p = arcPointAt(piece, piece.a0 + piece.sweep * t);
        out.push({ u: p.u, v: p.v, w: p.w, s, onArc: true, circleIndex: piece.circleIndex });
      } else {
        out.push({
          u: piece.p1.u + (piece.p2.u - piece.p1.u) * t,
          v: piece.p1.v + (piece.p2.v - piece.p1.v) * t,
          w: piece.p1.w + (piece.p2.w - piece.p1.w) * t,
          s,
          onArc: false,
          circleIndex: -1,
        });
      }
    }
  }
  // NOTE: the closing sample is deliberately NOT repeated. Consumers build a
  // closed curve/tube from these points (TubeGeometry with closed = true), and
  // a duplicated final point creates a zero-length segment at the wrap, which
  // distorts the tube and the UV seam.
  return out;
}

/** Point on the loop at arc length s (wraps around). */
export function pointAtLength(
  pieces: readonly LoopPiece[],
  totalLength: number,
  s: number,
): {
  u: number;
  v: number;
  w: number;
  tangent: LoopVec;
  onArc: boolean;
  circleIndex: number;
} {
  let t = s % totalLength;
  if (t < 0) t += totalLength;
  for (const piece of pieces) {
    if (t <= piece.s0 + piece.length || piece === pieces[pieces.length - 1]) {
      const local = t - piece.s0;
      const f = Math.min(1, Math.max(0, local / (piece.length || 1)));
      if (piece.kind === 'arc') {
        const a = piece.a0 + piece.sweep * f;
        const p = arcPointAt(piece, a);
        return {
          u: p.u,
          v: p.v,
          w: p.w,
          tangent: arcTangentAt(piece, a),
          onArc: true,
          circleIndex: piece.circleIndex,
        };
      }
      const tangent = pieceStartTangent(piece);
      return {
        u: piece.p1.u + (piece.p2.u - piece.p1.u) * f,
        v: piece.p1.v + (piece.p2.v - piece.p1.v) * f,
        w: piece.p1.w + (piece.p2.w - piece.p1.w) * f,
        tangent,
        onArc: false,
        circleIndex: -1,
      };
    }
  }
  throw new Error('unreachable');
}

/** Convenience vector helpers exported for validation / tests. */
export const loopVec = {
  add,
  sub,
  scale,
  dot,
  cross,
  length: lengthOf,
  normalize,
};
