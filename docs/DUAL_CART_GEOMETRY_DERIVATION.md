# Dual-cart haul-rope geometry derivation (Phase 3A)

**Status:** illustrative kinematic geometry for the Phase 3A two-track-rope,
two-cart prototype. **Not** a hardware design, not engineering-validated, and
not a specification for construction.

## 1. Hard requirement and scope

Phase 3A keeps **two stationary, exactly parallel track ropes** and adds a
second cart that runs in the opposite direction on the second rope. No
non-parallel fallback is permitted. This document records the re-solve of the
haul-rope loop that makes both straight cart lanes possible.

Classification of the numbers below:

- `ILL` illustrative scene/kinematic assumption, including the enlarged wheel
  radius `0.45 m` and lane spacing `0.45 m`.
- `UNC`/`ENG`/`PVAL` items that remain undefined or need professional
  validation are deliberately **not** filled in here.

Unconfirmed mechanical details (final wheel/gauge figures, retention
guide-wheel detail, counterweight coupling/travel, support-wheel linkage,
payload-per-cart basis, final BOM re-baseline) remain Phase 3B / user
decisions. No BOM line or budget allowance is added by this geometry.

## 2. Coordinate frames

- Engineering world: `+X` uphill, `+Y` lateral, `+Z` up.
- Rope frame `(u, v, w)`: `u` along the incline, `v` lateral, `w` normal to
  the inclined working plane. The loop lies in the `(u, v)` plane at `w = 0`.
- Working-plane incline: `theta = atan2(2.45, 14.6) = 9.53 deg`.
- Working-plane wheel-centre distance:
  `D = hypot(14.6, 2.45) = 14.8041 m`.
- Bull-wheel centre `(0, 0)` in `(u, v)`; return-wheel centre `(D, 0)`.

## 3. Why the Phase 2 loop does not satisfy the requirement

The Phase 2 solver wrapped every circle counter-clockwise and used only
external tangents. With the guides placed on the return side, the return leg
became a slanted external tangent between the guides and the return wheel,
not a straight line parallel to the carry leg. Two stationary parallel track
ropes require both haul-rope lane legs to be straight at constant `v`.

## 4. Mixed-sense solution

Generalised solver: each circle has a wrap sense `s` (`+1` CCW, `-1` CW).
For consecutive circles `c1`, `c2` the oriented tangent normal `n1` at `c1`
satisfies:

```
k     = r1 - s1 * s2 * r2          (same sense: r1 - r2 external;
                                     mixed sense: r1 + r2 internal)
ratio = k / L,   L = |c2 - c1|
phi   = atan2(dv, du)
delta = acos(ratio)
a     = phi +/- delta
n1    = (cos a, sin a)
n2    = s1 * s2 * n1
p1    = c1 + r1 * n1,   p2 = c2 + r2 * n2
```

The solution whose tangent `s1 * (-n1.v, n1.u)` points from `p1` to `p2` is
selected. Arc sweeps are signed (`+` CCW, `-` CW). A simple closed loop still
has total signed turning `+360 deg`.

### Circle list (travel order)

| # | Element | Centre `(u, v)` m | Radius m | Sense | Wrap deg |
|---|---|---|---:|---|---:|
| 0 | Bull wheel | `(0, 0)` | 0.45 | +1 CCW | +155.2 |
| 1 | Return wheel | `(14.8041, 0)` | 0.45 | +1 CCW | +180.0 |
| 2 | Guide sheave B | `(1.00, 0.61)` | 0.16 | -1 CW | -32.6 |
| 3 | Guide sheave A | `(0.50, 0.55)` | 0.16 | +1 CCW | +57.4 |

Total signed wrap: `155.2 + 180.0 - 32.6 + 57.4 = 360.0 deg`.
Closed loop length: `32.566 m`.

### Piece sequence

| Piece | Kind | Geometry |
|---|---|---|
| 0 | Arc, bull | CCW +155.2 deg, enters at ~114.8 deg, leaves at bottom `(0, -0.45)` |
| 1 | Line, **carry leg (lane A)** | `(0, -0.45) -> (14.8041, -0.45)`, straight at `v = -laneOffset` |
| 2 | Arc, return | CCW 180 deg, bottom `(14.8041, -0.45)` to top `(14.8041, +0.45)` |
| 3 | Line, **return leg (lane B)** | `(14.8041, +0.45) -> (1.00, +0.45)`, straight at `v = +laneOffset` |
| 4 | Arc, guide B | CW -32.6 deg, from bottom contact `(1.00, +0.45)` |
| 5 | Line, guide B -> guide A | internal tangent `(0.9138, 0.4752) -> (0.5862, 0.6848)` |
| 6 | Arc, guide A | CCW +57.4 deg |
| 7 | Line, guide A -> bull | external tangent `(0.4330, 0.6953) -> (-0.1885, 0.4086)` |

## 5. Parallel-lane proof and stop alignment

- Lane A track rope: `v = -0.450 m` for all `u`; lane B track rope:
  `v = +0.450 m` for all `u`. Both are stationary; lateral separation is
  constant `0.900 m` and both share the same normal offset and sag profile
  `w(u) = 0.380 - sag(u)`.
- Carry leg leaves the bull wheel at its bottom contact `(0, -R)` and enters
  the return wheel at its bottom contact `(D, -R)` with `R = laneOffset =
  0.45`, so it is exactly straight.
- Return leg leaves the return wheel at its top contact `(D, +R)` and reaches
  guide B's bottom contact at `v = +R`. Guide B's centre is therefore at
  `v = R + r_guide = 0.45 + 0.16 = 0.61 m`, making that leg exactly straight
  too (internal tangent between opposite-sense circles).
- Travel range: `lowerStopU = 1.80 m`, `upperStopU = D - 1.00 = 13.8041 m`.
  Both legs span `[1.80, 13.8041]` (lane A over `[0, D]`, lane B over
  `[1.00, D]`), so both carts remain on straight parallel track ropes over
  the full travel.
- Travel length per lane: `trackSamples` gives `12.007 m` (includes sag path).
- Guide B outer edge in `u`: `1.00 + 0.16 = 1.16 m`; lower stop and sag start
  (`1.90 m`) clear it. Return-wheel inner edge is `14.8041 - 0.45 = 14.354 m`;
  upper stop `13.804 m` is inside it.

## 6. Clearance and validation checks

All checks in `geometryChecks()` pass:

- wheel radius vs lane offset (bull and return = 0.450 m);
- guide B return tangent relation `v_B = lane + guideRadius`;
- non-degenerate signed wraps and total signed turning `+360 deg`;
- both legs straight and spanning travel;
- two parallel track lanes at constant separation;
- track ropes axially clear the wheel discs along the working-plane normal:
  normal offset `0.380 m` vs axial stack `maxHalfWidth + trackRopeRadius =
  0.050 m`, clearance `0.331 m` (clearance is axial, not lateral);
- guide separation `0.504 m` centres vs `2 * 0.16 = 0.32 m`;
- guide A to bull centre distance `0.743 m`, surface clearance `0.133 m`;
- guide B to bull centre distance `1.171 m`, surface clearance `0.561 m`;
- bull wheel underside `z = 1.17 m` above the `0.90 m` lower deck;
- lower/upper basket floor heights above decks (`1.65 m` vs `0.90 m`,
  `3.64 m` vs `3.00 m`).

The sampled loop is simple/non-self-intersecting (minimum non-adjacent
sampled distance exceeds the `0.05 m` test bound in `tests/geometry.test.ts`).

## 7. Parametric behaviour

`laneOffset`, `bullPitchRadius`, `returnWheel.pitchRadius`,
`guidePitchRadius` and the guide centres are parameters in
`src/config/parameters.ts`; the solver computes circles, tangents, sweeps,
track samples and checks from them. Geometry tests construct a second
mixed-sense loop with different radius/lane values (`R = 0.52 m`,
`r = 0.14 m`, `D = 13.0 m`) and verify straight legs at `+/-R` and total
turning `360 deg`, confirming the solution is not hard-coded to 0.45 m.

The `0.45 m` wheel radius, `0.45 m` lane spacing, `0.12 m` trolley wheel
radius and placeholder retention shoe are illustrative (`ILL`) enlarged
concept geometry only; they are **not** selected hardware or a validated
mechanical design.
