# Phase 3B — 3D Cable-Routing Verification

**Date:** 22 December 2026  
**Scope:** Correction of the Phase 3B downhill guide-wheel rope routing so the haul rope actually lies in the grooves of the vertical-axle guide wheels, plus validation evidence.  
**Status:** Simulation/animation geometry corrected and verified; this is **not** a physical safety certification (see §9 and §10).

> This record supersedes the earlier Phase 3B geometry statements (four downhill guides, six-circle planar loop, 8 guide wheels, 33.15 m loop) in `README.md`, `PHASE_3B_FINAL_REPORT.md`, `HANDOFF.md`, `docs/DUAL_CART_GEOMETRY_DERIVATION.md` and related legacy notes. Those documents are retained as historical records and were not rewritten wholesale.

---

## 1. Defect found

In the previous Phase 3B layout the four downhill routing guide wheels were **vertical** wheels: their axle was `ROPE_V` (lateral), so each wheel plane was the vertical (`u`–`w`) plane of its lane. The haul-rope solver, however, was still a 2D working-plane solver and placed the guide arcs in the horizontal `u`–`v` plane, i.e. as if their wrap axis were `ROPE_W`.

Consequences:

- The rope centreline did not lie in the vertical wheel plane of the downhill wheels, so the rope did not run in their grooves and did not touch them at pitch radius.
- Wheel spin about the vertical axle could not be consistent with the rope tangent for a wrap lying in a perpendicular plane.
- The bull-wheel wrap, loop length and clearances reported by the old 2D loop were internally consistent with the wrong geometry, not with the rendered vertical wheels.
- Making the wheels look horizontal, or canting their axles, would hide the defect rather than fix it; that was not done.

The correction therefore had to be a genuine 3D re-solve. All guide-wheel axles remain `ROPE_V`, including the new downhill routing wheels.

---

## 2. Feasibility mathematics

Work in the rope-aligned frame `(u, v, w)` where `u` runs along the incline, `v` is lateral, `w` is the working-plane normal, and `(u, v, w)` is right-handed (`u × v = w`). The lower bull wheel and upper return wheel have radius `R = 0.55 m`, axis `+w` (`ROPE_W`), centres `(0, 0, 0)` and `(D, 0, 0)`, and lie in the plane `w = 0`.

### 2.1 Why a straight leg cannot use a vertical guide wheel

For a vertical-axle guide wheel its axle is `±v`, so its wheel plane is `v = v_i` with normal `v`. A straight rope span that is simultaneously:

1. tangent to the horizontal bull/return wheel in the plane `w = 0` (so the span must be the line `v = ±0.55, w = 0`, direction `±u`), and
2. tangent to the vertical guide wheel in the plane `v = v_i` (so the span must lie in `v = v_i`)

must lie in the intersection of those two planes. If `v_i = ±0.55` the line is `v = ±0.55, w = 0`. Such a line meets the guide wheel at its extreme `w` point (`w = centre_w ± r`). At that point the radius is along `w`, the tangent is along `u`, and the tangent line grazes the wheel with **zero wrap**. It cannot leave the line and be deflected by the wheel, because any deflected segment would leave the plane `w = 0` and the straight leg would no longer be tangent to the vertical wheel plane.

If `v_i` differs from the lane `v`, the two planes are parallel and distinct, so they have no common straight tangent at all.

### 2.2 Why a two-wheel vertical dip is impossible

A single vertical guide wheel can only be grazed by the `w = 0` line (zero wrap). A two-wheel chain in the same vertical plane cannot both enter from and return to the `w = 0` line with the same travel direction and `w = 0` offset: the first wheel's outgoing tangent and the second wheel's returning tangent would have to be the same straight line, which again has zero departure from the `w = 0` line. Any actual deflection below `w = 0` requires at least **three** vertical-axis wheels per lane: an entry wheel, a bottom wheel that wraps the rope on the opposite side, and an exit wheel. This is the minimum coherent vertical-plane dip chain.

Horizontal transition sheaves alone were not assumed to fix the problem: they would either introduce a different wheel orientation (changing the approved vertical-axle constraint) or leave the same perpendicular-plane tangency conflict at the vertical guides. They were not added.

### 2.3 Chosen configuration — Option C (vertical dip chain)

The approved resolution is a **three-wheel vertical dip per lane** in the lane plane `v = ±0.55 m`:

- Entry wheel A1/B1: outer wheel, centre at `w = -r`, rope arrives at the top contact (`w = 0`), tangent `±u`.
- Bottom wheel A2/B2: centre raised to `w = w₂`, rope passes **under** the wheel with wrap `∓2α`.
- Exit wheel A3/B3: outer wheel, centre at `w = -r`, rope returns to the top contact (`w = 0`), tangent `±u`.

The dip is therefore a genuine 3D deflection out of the `w = 0` haul plane and back into it, with every arc lying in its own vertical wheel plane and every span a true 3D common tangent.

---

## 3. Geometry and parameters

### 3.1 Frame and fixed parameters

- Incline `θ = atan2(2.45, 14.60) = 9.53°` (unchanged).
- Lane offset `v = ±0.55 m` (unchanged; lane separation 1.10 m).
- Lower bull wheel: `R = 0.55 m`, centre `(0, 0, 0)`, axis `+w`.
- Upper return wheel: `R = 0.55 m`, centre `(D, 0, 0)`, axis `+w`, with `D = 14.804137935050456 m`.
- Track ropes: stationary, parallel, `w = 0.38 − sag(u)`, lane A `v = −0.55`, lane B `v = +0.55` (unchanged).
- Guide pitch radius `r = 0.14 m`; flange radius `0.175 m` (`+0.035 m`); wheel width `0.07 m`; haul-rope radius `0.006 m`; groove bottom radius `0.134 m`.
- Dip sweep `α = 20° = 0.34906585 rad`; tangent span `L = 0.30 m`; entry position `entryU = 1.04 m` (shifted from the earlier 1.15 m to keep the lower-stop cart clear of the new entry flange).

Derived dip parameters (computed in `src/config/derived.ts`):

| Quantity | Value |
|---|---:|
| `entryU` (outer wheel centre, A1/B3) | `1.040000000 m` |
| `middleU` (bottom wheel centre, A2/B2) | `1.417673426 m` |
| `exitU` (outer wheel centre, A3/B1) | `1.795346853 m` |
| `middleW` | `+0.020507891 m` |
| dip bottom `guideDipBottomW = middleW − r` | `−0.119492109 m` |
| dip depth below `w = 0` | `0.119492 m` |
| outer flange `u` extent | `0.865 … 1.970 m` |
| lower carrier stop | `u = 2.80 m` (unchanged) |
| upper carrier stop | `u = 12.854138 m` (unchanged) |
| travel length | `10.057050 m` (unchanged) |
| haul loop length | **`33.144287836028575 m`** (≈ 33.14 m) |

Loop-length check (16 pieces, 8 circles):

```
L_loop = 2πR + 2·entryU + 2·(D − exitU) + 4L + 8rα
       = 2π(0.55) + 2(1.04) + 2(13.008791082) + 4(0.30) + 8(0.14)(0.34906585)
       = 33.144287836 m
```

This matches the node-sampled/analytic solver value to floating-point precision. The applicable loop length changed only slightly (the previous 2D loop was `33.147859558 m`); bull/return angular velocities are unchanged (radius 0.55 m), and guide angular velocities use the same radius 0.14 m with the new per-wheel senses.

### 3.2 Solved 3D wheel circles

| Index | Wheel | Centre `(u, v, w)` m | Axis (plane normal) | Pitch radius m | Sense | Signed wrap |
|---:|---|---|---|---:|---:|---:|
| 0 | Bull | `(0, 0, 0)` | `+w` = `(0,0,1)` | 0.55 | +1 | **+180.0°** |
| 1 | D-A1 (lane A entry) | `(1.040000, −0.55, −0.14)` | `+v` = `(0,1,0)` | 0.14 | +1 | **+20.0°** |
| 2 | D-A2 (lane A bottom) | `(1.417673, −0.55, +0.020508)` | `+v` = `(0,1,0)` | 0.14 | −1 | **−40.0°** |
| 3 | D-A3 (lane A exit) | `(1.795347, −0.55, −0.14)` | `+v` = `(0,1,0)` | 0.14 | +1 | **+20.0°** |
| 4 | Return | `(14.804138, 0, 0)` | `+w` = `(0,0,1)` | 0.55 | +1 | **+180.0°** |
| 5 | D-B1 (lane B entry) | `(1.795347, +0.55, −0.14)` | `+v` = `(0,1,0)` | 0.14 | −1 | **−20.0°** |
| 6 | D-B2 (lane B bottom) | `(1.417673, +0.55, +0.020508)` | `+v` = `(0,1,0)` | 0.14 | +1 | **+40.0°** |
| 7 | D-B3 (lane B exit) | `(1.040000, +0.55, −0.14)` | `+v` = `(0,1,0)` | 0.14 | −1 | **−20.0°** |

Signed wrap sum: `+180° + 180° + (+20 − 40 + 20) + (−20 + 40 − 20) = +360°`. Total loop turning is exactly one full turn.

Lane B is the `u`-mirrored dip: its entry wheel is D-B1 at `u = exitU` (return travel is along `−u`), D-B2 is at the same middle `u`, and D-B3 is at `entryU`. Both dips share the same `u` span and dip into `−w` (away from the track ropes at `w = +0.38`).

### 3.3 Per-wheel plane, contact and tangent definition

For every wheel the authoritative `GuideWheelDef` (`src/config/derived.ts`) records centre, unit axis, wheel-plane point and normal, pitch radius, flange radius, signed wrap, sense, entry/exit contact points and unit tangents. The 16 loop pieces alternate arc/line around the loop:

| # | Piece | Start → end |
|---:|---|---|
| 0 | Bull arc (+180°) | `(0,+0.55,0)` → `(0,−0.55,0)` |
| 1 | Bull → A1 line (1.040 m) | `(0,−0.55,0)` → `(1.04,−0.55,0)`, dir `+u` |
| 2 | A1 arc (+20°) | entry `(1.04,−0.55,0)`, tangent `+u`; exit `(1.08788,−0.55,−0.00844)`, tangent `(cos20°, 0, −sin20°)` |
| 3 | A1 → A2 line (0.300 m) | `(1.08788,−0.55,−0.00844)` → `(1.36979,−0.55,−0.11105)` |
| 4 | A2 arc (−40°) | entry `(1.36979,−0.55,−0.11105)`, tangent `(cos20°, 0, −sin20°)`; exit `(1.46556,−0.55,−0.11105)`, tangent `(cos20°, 0, +sin20°)` |
| 5 | A2 → A3 line (0.300 m) | `(1.46556,−0.55,−0.11105)` → `(1.74746,−0.55,−0.00844)` |
| 6 | A3 arc (+20°) | entry `(1.46556,−0.55,−0.11105)`, tangent `(cos20°, 0, +sin20°)`; exit `(1.79535,−0.55,0)`, tangent `+u` |
| 7 | Carry line A3 → return (13.008791 m) | `(1.79535,−0.55,0)` → `(14.80414,−0.55,0)`, `v = −0.55`, `w = 0` |
| 8 | Return arc (+180°) | `(14.80414,−0.55,0)` → `(14.80414,+0.55,0)` |
| 9 | Return → B1 line (13.008791 m) | `(14.80414,+0.55,0)` → `(1.79535,+0.55,0)`, `v = +0.55`, `w = 0` |
| 10 | B1 arc (−20°) | entry `(1.79535,+0.55,0)`, tangent `−u`; exit `(1.74746,+0.55,−0.00844)`, tangent `(−cos20°, 0, −sin20°)` |
| 11 | B1 → B2 line (0.300 m) | `(1.74746,+0.55,−0.00844)` → `(1.46556,+0.55,−0.11105)` |
| 12 | B2 arc (+40°) | entry `(1.46556,+0.55,−0.11105)`, tangent `(−cos20°, 0, −sin20°)`; exit `(1.36979,+0.55,−0.11105)`, tangent `(−cos20°, 0, +sin20°)` |
| 13 | B2 → B3 line (0.300 m) | `(1.36979,+0.55,−0.11105)` → `(1.08788,+0.55,−0.00844)` |
| 14 | B3 arc (−20°) | entry `(1.08788,+0.55,−0.00844)`, tangent `(−cos20°, 0, +sin20°)`; exit `(1.04,+0.55,0)`, tangent `−u` |
| 15 | B3 → bull line (1.040 m) | `(1.04,+0.55,0)` → `(0,+0.55,0)`, dir `−u` |

The two outer contact points of each dip at `w ≈ −0.00844 m` are the tangent points leaving/entering the outer wheels (`−r(1 − cos α)`), and the bottom wheel contact is at `w ≈ −0.119 m`.

### 3.4 Uphill support rollers (unchanged)

Four vertical-axle zero-wrap support rollers remain at `u = 13.304138 m` and `u = 13.824138 m`:

- U-A1/U-A2 on lane A: centre `w = +0.14 m`, contact `(u, −0.55, 0)`.
- U-B1/U-B2 on lane B: centre `w = −0.14 m`, contact `(u, +0.55, 0)`.
- All axis `+v`, wrap `0°`, sense `−1` per positive loop travel, route `straight`; they touch the straight legs laterally at pitch radius with no wrap. They are not loop circles (they do not alter loop length).

---

## 4. Actual component count and BOM impact

| Item | Before correction (Phase 3B) | After correction | Change |
|---|---:|---:|---:|
| Horizontal bull/return wheels | 2 | 2 | 0 |
| Downhill routing guide wheels | 4 | **6** (D-A1/A2/A3, D-B1/B2/B3) | **+2** |
| Uphill support rollers | 4 | 4 | 0 |
| Total guide wheels | 8 | **10** | **+2** |
| Individual guide-wheel support assemblies | 8 | **10** (6 lower + 4 upper) | **+2** |
| Guide-wheel bearings (2 per guide) | 16 | **20** | **+4** |
| Guide-wheel shafts | 8 | **10** | **+2** |
| Loop circles / pieces | 6 / 12 (2D) | **8 / 16 (3D)** | +2 / +4 |

All guide-wheel axles (downhill and uphill) remain `ROPE_V`; no guide wheel was made horizontal, canted or shrunk to hide the defect.

**BOM implications:** two additional guide wheels, two additional individual fixed support assemblies (each with base plates, yoke, pedestal/bearings, gussets, anchor bolts), four additional guide bearings and two shafts. These appear in the BOM/registry as Phase 3B additions. Phase 3B hardware is **not priced** in the prototype: the planning totals remain the existing ₹9.00 / 9.50 / 10.00 lakh placeholders and the unpriced delta is shown explicitly. No fabricated cost was inserted; supplier quotations are required.

**Support geometry correction:** because the new/second downhill wheels are vertical-axle wheels near the lower deck, `buildWheelSupportAssembly` was corrected so bearings are derived from the actual wheel axle rather than assumed. Vertical-guide supports now place both bearings at `±0.09 m` along the lateral axle (bearing body nearest face `0.0675 m` > wheel half-width `0.035 m`), place the yoke beam below the flange (beam top local `y = −0.235 m` vs flange bottom `−0.175 m`), and carry posts/pedestals down to the lower deck (`deckTopWorld = 0.92 m`; downhill wheel centres are at world `z ≈ 1.73–1.96 m`). Bull/return support paths are unchanged. Support tests were tightened accordingly and use a physically consistent fixture (`wheelCentreZ = 1.735 m`).

---

## 5. Authoritative representation and animation

- `src/simulation/loop.ts` is the single 3D loop solver: circles have centre, radius, unit axis and sense; straight spans are true 3D common tangents; arcs are constructed in the wheel plane via an orthonormal basis (`e1 × e2 = axis`); `sampleLoop`, `pointAtLength`, arc/line start/end/tangent helpers feed rendering, collision/clearance checks and tests.
- `src/config/derived.ts` derives all 8 loop circles, 16 pieces, loop length, `GuideWheelDef` records, stops/travel and `geometryChecks()` from the solver. No second hand-written geometry exists for the scene.
- `src/scene/ropeway.ts` builds all 10 guide rigs with axle-aligned wheel orientation (`guideWheelQuat`: local `+Y` → `ROPE_V`) and samples the haul-rope tube from `sampleLoop(loop.pieces, 0.015)` in 3D (`u, v, w`). Support groups sit at the wheel centre (`ropeLocalToWorld` → scene) and remain static.
- Guide-wheel rotation: `guideAngles[g.id] = g.sense * ropeTravel / g.radius`, applied about the wheel's local axle. Dip entry and dip bottom wheels counter-rotate (verified forward and reverse); uphill rollers use sense `−1`; bull and return use `ropeTravel / 0.55` with unchanged sign conventions.
- Travel, stops, track ropes, carts, payload/safety simulation and camera presets are preserved. Camera labels for the downhill cluster identify DIP ENTRY / DIP BOTTOM / DIP EXIT.

---

## 6. Measured validation evidence

All values below are printed by `geometryChecks()` in the test run, not copied from design intent.

### 6.1 Loop closure, containment, tangency

| Check | Measured result |
|---|---|
| Loop topology | 8 circles, 16 alternating pieces |
| Closure gap (max joint gap) | `1.01 × 10⁻¹⁶ m` |
| Joint tangent continuity (min dot) | `1.000000000` |
| Wheel-plane containment (max out-of-plane error) | `0.00 m` |
| Pitch-radius error (max) | `0.00 m` |
| Radial tangency (max `\|t·r\|`) | `1.49 × 10⁻¹⁶` |
| Unit tangent error | `0` |
| Signed wrap sum | `+360.0°` |
| Bull wrap / return wrap | `180.0° / 180.0°` (about `+w`) |
| Downhill wraps | lane A `+20° / −40° / +20°`; lane B `−20° / +40° / −20°` (about `+v`) |
| Loop length | `33.144287836 m` |
| Parallel track lanes | `v = −0.550 / +0.550 m` (separation `1.100 m`) |

### 6.2 Clearances and construction checks

| Check | Measured result |
|---|---|
| Dip depth below `w = 0` | `0.1195 m` (`middleW = +0.0205 m`, `bottomW = −0.1195 m`) |
| Minimum non-consecutive 3D pitch-circle gap | `0.475 m` (illustrative visual clearance) |
| Minimum adjacent vertical-dip flange gap | `0.0604 m` |
| Minimum routing-guide-to-bull flange gap | `0.400 m` |
| Track-rope normal offset vs bull/return axial stack | `0.380 m` vs `0.072 m` → `0.308 m` axial clearance |
| Minimum track-rope surface to vertical-dip flange-top vertical clearance | `0.0477 m` |
| Lower stop vs routing-guide outer flange edge | `u = 2.80 m` vs `1.970 m` (`0.830 m` margin) |
| Sag start vs routing-guide outer flange edge | `u = 2.28 m` vs `1.970 m` |
| Upper stop vs first uphill roller inner edge | `u = 12.854 m` vs `13.129 m` |
| Bull/return flange underside vs decks | `1.09 m` vs `0.92 m`; `3.54 m` vs `3.10 m` |
| Travel length | `10.057 m` |
| Lower / upper basket floors | `1.74 m` / `3.40 m` above datum; decks `0.92 m` / `3.10 m` |
| Midpoint basket lateral gap | `0.66 m` |
| Guide groove seating | rope centreline at pitch radius; groove bottom `0.134 m` (guide), `0.544 m` (bull) |

Additional collision tests check every haul-rope sample against each wheel's pitch sphere, rim, flange, hub and shaft volumes, check the rope never cuts through wheel geometry, verify the track ropes clear every guide wheel, verify carts/hangers clear every guide wheel/support at both stops and the midpoint, and verify the stationary track ropes are preserved during animation.

### 6.3 Automated test evidence

- `npx tsc --noEmit` — clean.
- `npx vitest run` — **7 test files, 122 tests passed**, including:
  - `tests/geometry.test.ts` — 29 tests: 3D closure/C1 continuity, signed vertical-dip wraps, per-wheel centres/axes/planes/contacts/tangents, plane containment, radial tangency, 3D self-intersection, pitch-sphere/rim/flange/hub/shaft collision, groove seating, parametric alternate 3D solve, clearance checks, wheel-spin direction against 3D tangent, forward/reverse simulation wheel angles, lane-B `u`-ordering, support identities, and **negative tests** proving the old horizontal-rope/vertical-wheel configuration fails and that a 2-wheel vertical dip per lane is infeasible.
  - `tests/phase3b.test.ts` — 19 tests: 10 supports/rigs including D-A3/D-B3, six downhill vertical-dip wheels, axle-derived bearing placement at `±0.09 m`, bearings outside the wheel width, beam below the flange, posts reaching the deck, registry/BOM/UI counts and Phase 3B budget placeholders.
  - `tests/dualCart.test.ts` (12), `tests/phase2.test.ts` (22), `tests/regressions.test.ts` (23), `tests/simulation.test.ts` (12), `tests/terrain.test.ts` (5) — all passing unchanged.
- `npm run build` — production build succeeded (`tsc --noEmit && vite build`; 29 modules, `dist/` emitted).
- Browser QA (`scripts/qa-cdp.mjs`, headless Edge CDP/SwiftShader, `?qa=1`) — see §7.

---

## 7. Targeted visual verification

Exactly five essential screenshots were captured from the built production preview (headless Edge via CDP, SwiftShader WebGL; saved 1574 × 857 PNGs). The HUD panels and text labels were hidden for these geometry views so the rope/groove contact and support fit are unobstructed; the 3D scene itself, including decks, railings, supports, carts and terrain, was not altered or hidden. Saved under `docs/screenshots/`:

1. `cable-routing-01-downhill-side.png` — downhill routing side view. All six vertical-axis downhill wheels are visible as two parallel three-wheel dip chains on the lower deck (lane A foreground, lane B behind), each on its own below-wheel support assembly. The bull wheel is at upper left, the lower-stop cart at right, and the haul-rope runs/dips between the wheels. This axial viewpoint shows the wheel arrangement and dip geometry; the flanged faces partly hide the recessed groove interior, which is why the close-up below is included.
2. `cable-routing-02-downhill-top.png` — downhill top view. The two lane rows at `z = ±0.55 m` are clearly separate, with three wheels and three individual support frames per lane. The lower bull wheel and the lower-stop cart are visible for context. The six wheels, base plates and lane spacing match the solved layout.
3. `cable-routing-03-groove-closeup.png` — close-up of the lane A exit region from an inboard, above-lane oblique angle. The full right-hand wheel is D-A3 and the partial wheel at left is D-A2. The dark haul-rope strand is visibly seated in the recessed channel between the two raised flange rings of D-A3: it arrives from the D-A2 side, follows the groove around the upper-left contact arc, and leaves toward the carry span without crossing a flange face or floating off the rim. The support yoke, bearing blocks and base plates sit below/outside the wheel envelope. The D-A2 under-wheel wrap is largely hidden behind its near flange from this viewpoint; its geometric tangency and clearance are verified numerically in §6.
4. `cable-routing-04-uphill-guides.png` — uphill zero-wrap support rollers on the upper deck. All four vertical-axis rollers (two per lane, lane A nearer and lane B behind) are visible with their individual supports below the wheels, alongside the upper return wheel (right), the upper-station cart (left) and the stationary track ropes above.
5. `cable-routing-05-complete-system.png` — complete dual-cart system overview. Both stations, both carts at opposite ends, the inclined span with the two stationary track ropes and the continuous haul loop, and the terrain/hill are all visible, confirming the preserved system layout after the routing correction.

Camera poses used (`eye` → `target`, scene coordinates metres, with vertical FOV): side `[-9.20, 2.38, 1.12] → [-9.56, 1.83, 0.28]`, 62°; top `[-9.40, 4.35, 0.35] → [-9.55, 1.82, 0.10]`, 46°; close-up `[-9.35, 2.36, 0.80] → [-9.29, 1.86, 0.55]`, 32°; uphill `[2.15, 4.55, 1.55] → [2.37, 3.97, 0.15]`, 46°; overview `[-10.40, 5.70, 14.20] → [-3.90, 2.25, 0.0]`, 44°. Additional temporary inspection angles (inboard face-on, low underside, high above A1/A3 and wide high views) were used while choosing the final poses; only the five essential images above were retained in the repository.

**Browser QA harness:** `scripts/qa-cdp.mjs` was updated from the old 8-guide/over-under expectations to the 10-guide vertical-dip layout (10 rigs, six downhill route ids `dip-entry`/`dip-bottom`/`dip-exit`, 50 guide spokes/10 rim meshes, wheel senses `+ − + / − + −` and uphill `−`, vertical guide axles `[0,0,±1]` vs horizontal bull/return axles, label/DOM counts `Guide wheels (10)`). Final run against the built preview: **QA GATE 36/36 checks passed**, exit code 0, 0 browser console errors. Key probe results included 10 guide rigs (6 downhill, 4 uphill), `supportsOk: true`, `labelExact: true`, `oldGuidesGone: true`, rotating guide/bull/return wheels with stationary supports and track ropes, opposite cart motion, all 15 Phase 3B camera presets passing, dialog/tab-trap accessibility checks passing, and mobile/tablet/desktop overflow checks passing at 390×844, 430×932, 834×1194, 1366×768, 1440×900 and 1600×950.

---

## 8. Before/after summary

| Aspect | Before (defective) | After (corrected) |
|---|---|---|
| Downhill guide-wheel axles | Vertical (`ROPE_V`) | Vertical (`ROPE_V`) — preserved |
| Downhill arc planes | Horizontal working plane (`u`–`v`, axis `ROPE_W`) | Each wheel's own vertical lane plane (`v = ±0.55`, axis `ROPE_V`) |
| Downhill guide count | 4 (2 per lane) | 6 (3 per lane, vertical dip) |
| Total guide wheels / supports | 8 / 8 | 10 / 10 |
| Loop circles / pieces | 6 / 12 | 8 / 16 |
| Bull / return wraps | 194.1° / 180° (old planar) | 180.0° / 180.0° |
| Downhill wraps | −35.74°, +28.12°, +23.15°, −29.63° (planar) | +20°, −40°, +20° (lane A); −20°, +40°, −20° (lane B) |
| Loop length | 33.147859558 m | **33.144287836 m** |
| Rope–groove contact | Wrong plane; no true vertical-groove contact | Contact points, tangents and arcs in the wheel plane at pitch radius |
| Supports | Schematic axle assumption | Axle-derived bearings; below-wheel vertical-guide frames reaching the lower deck |
| Stops / travel / track ropes / carts | Preserved | Preserved |

---

## 9. Limitations

- This is an **illustrative kinematic simulation**. Geometry values are nominal with no manufacturing tolerances, rope elasticity, bending stiffness, tension-dependent sag coupling, vibration, wind, rope stretch or dynamic rope sway.
- The 47.7 mm track-rope-to-flange vertical clearance, 60.4 mm adjacent flange gap and other clearances are geometric centreline/pitch values, not toleranced assembly clearances.
- The three-wheel dip reverses rope curvature (lane A wraps +20° then −40° then +20°; lane B mirrored), creating reverse bending and additional contact/fatigue duty. D/d ratios, sheave groove profile, fleet angle, contact pressure and rope fatigue life have not been analysed.
- Support frames, bearings, shafts, baseplates and anchors are schematic visual models; structural strength, weld design, bolt sizing, stability and deck loading are not engineered.
- Uphill support rollers are zero-wrap side-contact guides; their lateral contact force and bearing loads are not calculated.
- Phase 3B hardware costs are unpriced; the ₹9.00 / 9.50 / 10.00 lakh planning figures are placeholders only.
- The browser QA uses headless SwiftShader WebGL; frame rate measurements from SwiftShader are not representative of real-GPU performance.
- Test-only dependency advisories (vitest/tinypool CVEs) remain open and were not "fixed" by upgrading in this change.

---

## 10. Engineering validation required before physical use

Before any physical construction or operation, a qualified engineer must at minimum:

1. **Rope and sheave design:** verify rope grade/diameter, MBL and safety factor, sheave D/d ratio, groove profile, fleet angles, bending-over-sheave fatigue including the reversed bends in the dip, and termination/tensioning details.
2. **Loads and dynamics:** calculate rope tensions (loaded, empty, braking, emergency stop, wind, starting), bearing/shaft loads and deflections, bull/return wheel and guide-wheel support reactions, and check dynamic rope sway/cart clearance against the dip and track ropes.
3. **Structure and foundations:** design and check support frames, posts, yokes, welds, baseplates, anchor bolts, decks, guarding and foundations for the actual site and loads.
4. **Safety and compliance:** independent design review, risk assessment, guarding/access provisions, overspeed/overspeed-protection and braking verification, load testing, inspection/maintenance schedule, and compliance with applicable local ropeway/mechanical-handling standards.
5. **Prototype sign-off:** only after the above, plus a measured survey confirming as-built geometry and clearances.

---

## 11. Simulation correctness vs physical safety certification

The test suite, solver checks and browser QA in this document establish **internal geometric and kinematic correctness of the prototype**: the rope is tangent to and wraps on the correct side of every wheel in 3D, the loop is closed and continuous, the wheels spin consistently with rope travel in both directions, and the scene renders the authoritative geometry. They do **not** establish structural strength, fatigue life, braking performance, load capacity, compliance with safety standards, or suitability for carrying goods or people. **No physical safety certification is claimed or implied by this verification.**
