# Dual-cart haul-rope geometry derivation (Phase 3B revision of Phase 3A)

**Status:** illustrative kinematic geometry for the Phase 3B two-track-rope,
two-cart prototype with spoked grooved/flanged bull wheels, eight guide
wheels and individual fixed guide-wheel support assemblies. **Not** a hardware
design, not engineering-validated, and not a specification for construction.

## 1. Hard requirement and scope

Phase 3A established **two stationary, exactly parallel track ropes** with a
second cart running in the opposite direction on the second rope. Phase 3B
keeps that architecture unchanged and re-solves the haul-rope loop around
larger spoked wheels and the downhill **over/under** guide-wheel routing shown
in the stakeholder sketch:

- two spoked bull wheels at the terminals (lower powered drive, upper passive
  return), pitch radius `0.55 m`, lane offset `0.55 m`;
- **four downhill routing guide wheels** near the lower bull wheel (two per
  lane), where the moving haul rope passes **over** one guide and **under** the
  next before continuing toward the bull wheel;
- **four uphill straight support rollers** near the upper return station (two
  per lane) that touch the straight haul-rope legs tangentially with zero wrap
  (the moving rope is not routed around them in a zigzag);
- **eight individual fixed mechanical support assemblies**, one per guide wheel
  (stakeholder terminology: "transformer" — purely mechanical fixed supports,
  not electrical transformers);
- one common closed moving haul-rope loop driven by the lower bull wheel.

The stationary track ropes never circulate and never wrap around the drive or
return bull wheels; the trolley rollers ride on the stationary track ropes and
the carrier grip is clamped to the moving haul rope at the sagged plane.

Classification of the numbers below:

- `ILL` illustrative scene/kinematic assumption (wheel radii, widths, spoke
  counts, guide positions, bearing sizes).
- `UNC`/`ENG`/`PVAL` items that remain undefined or need professional
  validation are deliberately **not** filled in here.

## 2. Coordinate frames

- Engineering world: `+X` uphill, `+Y` lateral, `+Z` up.
- Rope frame `(u, v, w)`: `u` along the incline, `v` lateral, `w` normal to
  the inclined working plane. The haul-rope loop lies in the `(u, v)` plane at
  `w = 0`.
- Working-plane incline: `theta = atan2(2.45, 14.6) = 9.526 deg`.
- Working-plane wheel-centre distance:
  `D = hypot(14.6, 2.45) = 14.804137935050456 m`.
- Lower bull-wheel centre `(0, 0)`; upper return-wheel centre `(D, 0)`.
- Scene mapping: `(x, y, z) = (X, Z, -Y)`; the rope plane normal is
  `ROPE_W = (-sin theta, cos theta, 0)`.

## 3. Changes from the Phase 3A solution

| Item | Phase 3A | Phase 3B |
| --- | --- | --- |
| Bull / return pitch radius | 0.45 m | **0.55 m** (= lane offset) |
| Lane offset / separation | 0.45 m / 0.90 m | **0.55 m / 1.10 m** |
| Wheel construction | single-piece grooved sheaves | **revolved thick rim + recessed groove + two bolted retaining flanges + 8 spokes + hub + shaft** |
| Guide elements | 2 guide sheaves (A, B) on return side | **4 downhill over/under routing guides (D-A1, D-A2, D-B1, D-B2) + 4 uphill zero-wrap support rollers (U-A1, U-A2, U-B1, U-B2)** |
| Loop circles | 4 | **6** |
| Loop length | 32.566 m | **33.14785955810443 m** |
| Carrier travel length | 12.007 m | **10.057050 m** (`10.05705010835011 m`) |
| Lower / upper carrier stops | 1.80 / 13.804 m | **2.80 / 12.854137935050456 m** |
| Hanger length / basket-rig drop | 0.26 m / not modelled | **0.325 m / 0.087 m** (`0.052 + 0.035 m`, shackle/yoke joint + timber skids) |
| Lower deck length | 3.6 m | **4.3 m** (`uA = -1.3 … uD = 3.0`) |
| Support assemblies | shared pedestals / brackets | **8 individual fixed portal support assemblies** |
| Lower / upper deck elevation | 0.90 / 3.00 m | **0.92 / 3.10 m** (upper deck widened to 3.2 m for the four uphill support mounts) |

## 4. Mixed-sense solver

Each circle has a wrap sense `s` (`+1` CCW, `-1` CW). For consecutive circles
`c1`, `c2` the oriented tangent normal `n1` at `c1` satisfies:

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

### Circle list (travel order, `src/config/derived.ts`)

| # | Element | Centre `(u, v)` m | Radius m | Sense | Wrap deg |
|---|---|---|---:|---|---:|
| 0 | Lower drive bull wheel | `(0, 0)` | 0.550 | +1 CCW | +194.105 |
| 1 | Downhill routing guide D-A1 (over) | `(1.390, -0.510)` | 0.140 | -1 CW | -35.744 |
| 2 | Downhill routing guide D-A2 (under) | `(1.797, -0.410)` | 0.140 | +1 CCW | +28.116 |
| 3 | Upper passive return wheel | `(14.804138, 0)` | 0.550 | +1 CCW | +180.000 |
| 4 | Downhill routing guide D-B1 (over) | `(1.434, 0.410)` | 0.140 | +1 CCW | +23.151 |
| 5 | Downhill routing guide D-B2 (under) | `(1.096, 0.570)` | 0.140 | -1 CW | -29.628 |

Total signed wrap:
`194.105 - 35.744 + 28.116 + 180.000 + 23.151 - 29.628 = +360.000 deg`.
Closed loop length: **33.14785955810443 m** (exact analytical arc + tangent
length; the tube mesh samples this loop at 15 mm spacing with a closed
polyline, no smoothing spline).

### Piece sequence

| # | Piece (exported name) | Kind | Geometry |
|---|---|---|---|
| 0 | `bullWrap` | Arc, bull | CCW +194.105 deg, enters at ~83.52 deg, leaves at `(0.0730, -0.5451)` |
| 1 | `bullToA1Line` | Line | external tangent `(0.0730, -0.5451) -> (1.3714, -0.3712)` |
| 2 | `guideA1Wrap` | Arc, D-A1 | CW -35.744 deg, over the guide (+v side contact) |
| 3 | `guideA1ToA2Line` | Line | internal tangent `(1.4560, -0.3865) -> (1.7310, -0.5335)` |
| 4 | `guideA2Wrap` | Arc, D-A2 | CCW +28.116 deg, under the guide (-v side contact) |
| 5 | `carryLine` | Line, **carry leg (lane A)** | `(1.7970, -0.5500) -> (14.8041, -0.5500)`, straight at `v = -0.5500 m` |
| 6 | `returnWrap` | Arc, return | CCW 180 deg, bottom `(14.8041, -0.5500)` to top `(14.8041, +0.5500)` |
| 7 | `returnLine` | Line, **return leg (lane B)** | `(14.8041, +0.5500) -> (1.4340, +0.5500)`, straight at `v = +0.5500 m` |
| 8 | `guideB1Wrap` | Arc, D-B1 | CCW +23.151 deg, over the guide (+v side contact) |
| 9 | `guideB1ToB2Line` | Line | internal tangent `(1.3790, 0.5387) -> (1.1510, 0.4413)` |
| 10 | `guideB2Wrap` | Arc, D-B2 | CW -29.628 deg, under the guide (-v side contact) |
| 11 | `guideB2ToBullLine` | Line | external tangent `(1.0802, 0.4309) -> (0.0620, 0.5465)` |

### Downhill over/under routing (per lane)

Both lanes leave the lower bull wheel / return leg, pass **over** the first
routing guide and **under** the second before continuing toward the bull wheel:

| Lane | Guide | Centre `(u, v)` m | Contact | Sense | Wrap deg | Meaning |
|---|---|---|---:|---:|---:|---|
| A | D-A1 | `(1.390, -0.510)` | +v side | -1 CW | -35.744 | over |
| A | D-A2 | `(1.797, -0.410)` | -v side | +1 CCW | +28.116 | under |
| B | D-B1 | `(1.434, 0.410)` | +v side | +1 CCW | +23.151 | over |
| B | D-B2 | `(1.096, 0.570)` | -v side | -1 CW | -29.628 | under |

The solved tangencies and contact arcs keep the rope seated on the guide pitch
circles (`r = 0.14 m`) without cutting through the wheel solids; the guides
clear the bull wheel (`0.545 m` minimum surface gap) and each other (`0.617 m`
minimum non-consecutive wheel gap; illustrative visual clearance only, not a
manufacturing tolerance). This routing is conceptual until validated.

### Uphill straight support rollers

Four guide wheels sit beside the upper station at `v = -0.690 m` (lane A) and
`v = +0.690 m` (lane B), i.e. one guide radius outside the straight rope legs
at `v = ±0.550 m`:

| Guide | Lane | `(u, v)` m | Sense | Wrap | Role |
|---|---|---|---:|---:|---|
| U-A1 | A | `(13.3041, -0.690)` | -1 | 0 | zero-wrap tangent support roller |
| U-A2 | A | `(13.8241, -0.690)` | -1 | 0 | zero-wrap tangent support roller |
| U-B1 | B | `(13.3041, +0.690)` | -1 | 0 | zero-wrap tangent support roller |
| U-B2 | B | `(13.8241, +0.690)` | -1 | 0 | zero-wrap tangent support roller |

They touch the straight legs tangentially (no wrap, no zigzag); the moving
haul rope is not routed around them. Their shafts, bearings and portal yokes
are fixed; only the wheels rotate. The stationary track ropes sit at normal
offset `w = 0.38 m`, which clears the wheel axial stack (`0.072 m`) by
`0.308 m` axially, so the track ropes are not routed around or through the
guide wheels.

## 5. Parallel-lane proof and stop alignment

- Lane A track rope: `v = -0.550 m` for all `u`; lane B track rope:
  `v = +0.550 m` for all `u`. Both are stationary; lateral separation is
  constant **1.100 m** and both share the same normal offset and sag profile
  `w(u) = 0.380 - sag(u)` (0.12 m illustrative sag over the free span starting
  beyond the downhill routing cluster at `u = 2.28 m`).
- Carry leg leaves the bull wheel at its bottom contact `(0, -R)` and enters
  the return wheel at its bottom contact `(D, -R)` with `R = laneOffset =
  0.550 m`, so it is exactly straight.
- Return leg leaves the return wheel at its top contact `(D, +R)` and reaches
  guide D-B1's bottom contact at `v = +R`, making that leg exactly straight
  too (internal tangent between opposite-sense circles).
- Travel range: `lowerStopU = 2.80 m`, `upperStopU = 12.8541 m`. Both legs
  span the travel range, so both carts remain on straight parallel track ropes
  over the full travel.
- Travel length per lane: `10.057050 m` (`10.05705010835011 m`, includes the
  sag path); carrier vertical travel `1.653566 m`.
- Lower stop clears the downhill routing cluster outer edge (`1.97 m`, margin
  `0.83 m`); upper stop clears the first uphill support roller inner edge
  (`13.13 m`) and stays inside the return-wheel edge (`14.254 m`).
- Stop sag: `0.0023 m` at the lower stop (`2.80 m`) and `0.0128 m` at the
  upper stop (`12.854 m`).
- Guide-wheel rotation angles are derived from rope travel and each wheel's
  own contact-side sense: `guideAngles[id] = sense * ropeTravel / radius`;
  bull/return angles are `ropeTravel / pitchRadius`. Supports stay fixed.

## 6. Clearance and validation checks

All **31** checks in `geometryChecks()` pass (printed by
`tests/geometry.test.ts`):

- wheel radii match the lane offset (bull and return = 0.550 m);
- rope groove seating: groove bottom = pitch radius minus one rope radius
  (bull `0.544 m`, guide `0.134 m`, rope centreline at pitch radius `0.550 /
  0.140 m`; return groove bottom `0.544 m`);
- wraps: bull `194.1 deg`, return `180.0 deg`; routing wraps `-35.7 / 28.1 /
  23.2 / -29.6 deg`; total signed wrap `+360.0 deg`;
- guide counts: 4 downhill routing + 4 uphill straight = 8 guide wheels and 8
  individual support assemblies;
- downhill over/under contact sides and senses as tabulated above;
- carry leg straight `v = -0.5500 m`, return leg straight `v = +0.5500 m`;
- two parallel track lanes at `v = ±0.550 m` (separation 1.100 m);
- track ropes axially clear the wheel discs: normal offset `0.380 m` vs axial
  stack `0.072 m`, clearance `0.308 m` (axial, not lateral);
- uphill support rollers tangent to the straight legs;
- routing guides clear each other (`0.617 m`) and the bull wheel (`0.545 m`);
- lower stop `2.80 m` vs routing guide outer edge `1.97 m`; sag starts at
  `2.28 m` beyond the guides;
- upper stop `12.854 m` vs first support roller inner edge `13.13 m` and
  return wheel `14.804 m`;
- bull-wheel flange underside `z = 1.09 m` above the `0.92 m` lower deck;
- return-wheel flange underside `z = 3.54 m` above the `3.10 m` upper deck;
- travel length `10.06 m`; lower basket floor `1.74 m` above the `0.92 m`
  deck (built cart floor `1.7438 m` at the lower stop); upper basket floor
  `3.40 m` above the `3.10 m` deck; both floors include the `0.087 m`
  basket-rig drop; stop sag `0.0023 m` (lower) / `0.0128 m` (upper);
- midpoint carrier clearance: lateral basket gap `0.66 m` at the midpoint
  (lane separation `1.10 m`, basket width `0.44 m`);
- haul-loop length `33.15 m` continuous closed loop.

The sampled loop is simple/non-self-intersecting (minimum non-adjacent
sampled distance exceeds the `0.05 m` test bound in
`tests/geometry.test.ts`), and never cuts through a wheel pitch disc.

## 7. Parametric behaviour

`laneOffset`, `bullPitchRadius`, `returnWheel.pitchRadius`,
`guidePitchRadius` and the guide centres are parameters in
`src/config/parameters.ts`; the solver computes circles, tangents, sweeps,
track samples and checks from them. Geometry tests construct a second
mixed-sense loop with different radius/lane values (`R = 0.52 m`,
`r = 0.14 m`, `D = 13.0 m`) and verify straight legs at `+/-R` and total
turning `360 deg`, confirming the solution is not hard-coded to the current
`0.55 m` layout.

## 8. Illustrative assumptions and limitations

- The `0.55 m` bull/return pitch radius (= lane offset), `0.14 m` guide pitch
  radius, `0.12 m` wheel axial width, `0.06 m` bull flange height, `0.035 m`
  guide flange height, spoke counts (8 bull/return, 5 guides), rim inner
  radii, hub/shaft/bearing sizes and guide positions are **illustrative
  (`ILL`) enlarged concept geometry only**. They are not selected hardware or a
  validated mechanical design.
- Spoke counts and fastener placement are scene assumptions chosen so the
  wheels read as industrial machinery; no manufacturing drawing, grade,
  tolerance, load rating or fatigue life is implied.
- The two retaining flanges help locate the rope in the groove but are not by
  themselves a validated derailment-prevention system; final rope retention
  and derailment protection remain `ENG`/`PVAL`.
- The downhill over/under routing is a kinematic/visual solution pending
  mechanical validation (wrap angles, bearing loads, rope bend fatigue,
  clearance under load and rope tensioning).
- Tensioning arrangement, drive sizing, brake sizing, bearing life, structural
  design of the eight supports, rope grade/tension and payload safe working
  load remain unresolved engineering items.
