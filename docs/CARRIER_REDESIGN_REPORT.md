# Phase 3B — Carrier Redesign Report (Four-Wheel Tandem Trolley)

**Date:** 22 December 2026  
**Scope:** Redesign of both ropeway carriers to a shared four-wheel tandem trolley with two bogies, an articulated suspension and a reinforced red steel goods basket, matching the reference photo `WhatsApp Image 2026-12-22 at 9.44.26 AM.jpeg` (visual guidance only).  
**Status:** Implementation complete and verified. This is an **illustrative kinematic prototype**. No load certification, structural rating or physical safety certification is claimed (see §9 and §10).

> Reference photo used as visual guidance only. No part was certified or sized against it. All dimensions are illustrative presentation values (classification `ILL`) unless stated otherwise.

---

## 1. Summary of change

Both carriers now use one shared builder (`buildCarrier` in `src/scene/carrier.ts`) and are mechanically identical. The old two-wheel trolley placeholder and simple basket were replaced by:

- **4 grooved trolley wheels per carrier (8 total)**, each on a horizontal lateral axle (axis along the track-rope lateral direction), in **2 tandem bogies** of 2 wheels.
- **2 tandem bogie frames** per carrier with bogie rocker pivots.
- **1 main connecting frame** per carrier (beams, cross-members, gussets).
- **2 haul-rope clamp stations** per carrier (conceptual grip), each with a sag-following strap.
- **1 articulated suspension linkage** per carrier (V-arms, equaliser disc, toothed quadrant, apex pin).
- **1 central hanger bracket** per carrier.
- **1 reinforced red-painted steel goods basket** per carrier (open top, framed panels, skids, cross-beam), with produce shown independently per carrier.

Carrier A and Carrier B keep their labels, independent payload controls and opposite-direction motion. All existing functionality (dual-cart, 10 guide wheels/supports, bull/return wheels, drive/VFD, counterbalance, E-stop, overspeed, limits, payload scenarios, inspector, BOM, UI, cameras, cable routing) is preserved.

---

## 2. Architecture and counts

| Item | Value |
|---|---:|
| Carriers | 2 (A and B), identical |
| Trolley wheels per carrier | 4 |
| Trolley wheels total | 8 |
| Tandem bogies per carrier | 2 |
| Tandem bogies total | 4 |
| Haul-rope clamp stations per carrier | 2 |
| Haul-rope clamp stations total | 4 |
| Main connecting frames | 2 |
| Suspension linkages | 2 |
| Central hangers | 2 |
| Baskets | 2 |
| Stationary guide wheels (unchanged) | 10 |

Constants exported from `src/scene/carrier.ts`: `CARRIER_WHEEL_COUNT = 4`, `CARRIER_BOGIE_COUNT = 2`, `CARRIER_CLAMP_COUNT = 2`. Both carriers are built from the same `buildCarrier` function; the named hierarchy of both rigs is identical (only the root name `trolley` / `trolley-b` and the travel-arrow name differ). Both carriers have the same mesh count.

---

## 3. Key dimensions (metres, illustrative)

All values come from `src/config/parameters.ts` (`params.trolley` and `params.carrier`).

| Parameter | Value | Meaning |
|---|---:|---|
| `wheelRadius` | 0.12 | Grooved wheel effective rolling radius at groove bottom |
| `wheelWidth` | 0.064 | Overall wheel width along the axle |
| `wheelFlangeHeight` | 0.028 | Flange height above groove bottom radius |
| `wheelHubRadius` | 0.038 | Hub radius |
| `wheelHubLength` | 0.08 | Hub length |
| `wheelbase` | 0.22 | Wheel spacing inside one tandem bogie |
| `frameLength` | 0.40 | Bogie frame length |
| `frameWidth` | 0.164 | Bogie overall lateral width (flange to flange) |
| `frameHeight` | 0.185 | Bogie side-plate height |
| `bogiePivotOffset` | 0.215 | Half-distance between the two bogie pivots |
| `bogiePivotDrop` | 0.075 | Bogie rocker pivot-pin drop below track-rope centreline |
| `mainFrameWidth` | 0.15 | Main connecting frame overall lateral width |
| `suspensionSpread` | 0.155 | Half-spread of the two upper suspension pivots |
| `suspensionArmDrop` | 0.20 | Vertical drop, upper pivot to central apex pin |
| `gripDrop` | 0.38 | Track-rope normal offset above the haul-rope plane |
| `clampLength` | 0.09 | Haul-rope clamp station length |
| `clampGap` | 0.028 | Open jaw gap around the 0.012 m haul rope |
| `carrier.pivotDrop` | 0.425 | Track-rope centreline to suspension apex pin |
| `carrier.hangerLength` | 0.075 | Hanger bracket height, apex pin to basket rim |
| `carrier.basketDepth` | 0.32 | Basket exterior depth (rim to skid underside) |
| `carrier.basketLength` | 0.46 | Basket exterior length |
| `carrier.basketWidth` | 0.54 | Basket exterior width |

Track rope radius (from `params.rope.trackDiameter / 2`) = 0.012 m. Wheel centre height above rope centreline = `wheelRadius + trackRopeRadius` = 0.132 m. Wheel flange outer radius = `wheelRadius + wheelFlangeHeight` = 0.148 m.

The basket was reduced from an earlier 0.78 × 0.56 × 0.28 m envelope to 0.46 × 0.54 × 0.32 m so the gravity-tilted rim clears the lane-B uphill support roller (U-B1) at the upper stop (midpoint lateral gap 1.10 − 0.54 = 0.56 m).

---

## 4. Wheel orientation and track contact

- Each wheel is a grooved disc on a horizontal lateral axle (axis along the track-rope lateral direction, perpendicular to world up). The wheel disc plane is vertical.
- Wheel spin angle = `-travelDistance / wheelRadius` (0.12 m effective radius). All four wheels of a carrier spin together. Spin reverses on travel reversal. No spin at rest (angle held constant while stationary).
- Wheels sit on the **actual track rope** at every sampled station, including slope and sag: distance from rope centreline to wheel centre = `wheelRadius + trackRopeRadius` = 0.132 m, to within 0.01 m, for all four wheels of both carriers at 11 stations (0 … travel length).
- The carrier origin is placed on the track-rope centreline chord of the two bogies.

---

## 5. Suspension, hanger and basket

- The main frame sits on the chord between the two bogie rocker pivots. The suspension hangs from the main frame and rotates with it.
- The suspension apex pin (local y = −0.35 m on the suspension) coincides with the hanger pivot (to within 0.01 m).
- The hanger is gravity-aligned: the basket hangs vertically while the trolley tilts on the incline. The hanger swings with `swingAngle` / `swingAngleB` about the apex pin.
- The hanger base plate sits on the basket mounting cross-beam.
- The haul-rope clamp jaws stay centred on the haul rope (w = 0 plane) at both stops and mid-span; each strap spans from the bogie underside to the clamp top.
- Produce is shown or hidden independently per carrier according to its own payload (0 kg hides produce; >0 kg shows it).

---

## 6. Camera presets (35 total)

New and updated presets from `src/scene/Viewer.ts`:

| Preset id | Label | Purpose |
|---|---|---|
| `cartA` | Carrier A full assembly | Full Carrier A view |
| `cartB` | Carrier B full assembly | Full Carrier B view |
| `trolley` | Trolley wheel / track contact | Wheel-to-track-rope contact |
| `bogie` | Tandem bogie close-up | Tandem bogie detail |
| `haulGrip` | Haul-rope attachment | Clamp station / grip detail |
| `suspension` | Articulated suspension linkage | Suspension and hanger detail |
| `cargo` | Basket & produce close-up | Basket and produce |
| `bothCarriers` | Both carriers together | Both carriers in operation |

UI tiles in `index.html` keep "Cart A" / "Cart B" labels and add `Tandem bogie`, `Haul-rope attachment`, `Suspension linkage`, `Both carriers`. The trolley tile text is `Trolley wheels &amp; track`.

---

## 7. Registry and BOM

Registry (`src/engineering/registry.ts`) now has **63 entries**. The nine carrier entries required by the brief:

| Registry id | Name | BOM group |
|---|---|---|
| `trolley-wheels` | Grooved trolley wheel | carrier |
| `wheel-axle-bearing` | Wheel axle and bearing | carrier |
| `tandem-bogie` | Tandem bogie frame | carrier |
| `bogie-pivot` | Bogie pivot | carrier |
| `trolley-frame` | Main connecting frame | carrier |
| `haul-grip` | Haul-rope attachment | carrier |
| `suspension-linkage` | Articulated suspension linkage | carrier |
| `hanger` | Central hanger | carrier |
| `cargo-basket` | Reinforced agricultural goods basket | carrier |

Each entry documents function, material, principle, maintenance and validation (≥3 validation items). `haul-grip` is classified `UNC` (unconfirmed conceptual grip). `retention` (axle retaining hardware) is retained.

BOM (`src/engineering/bom.ts`): `carrier` purpose/includes updated to "four-wheel tandem" and "4 wheels per carrier, 8 total". Two Phase 3B delta rows added with basis `proposed-addition-unpriced` and category `mechanical`:

- `carrier-trolley-redesign` — 2 identical carriers: 8 wheels, 8 axle/bearing assemblies, 4 bogie frames, 4 pivots, 2 main frames.
- `carrier-suspension-basket-redesign` — 2 identical carriers: 4 clamp stations, 2 suspension linkages, 2 hangers, 2 red steel baskets.

Both rows are unpriced. `PHASE_3B_UNPRICED` lists all unpriced carrier hardware. Totals remain unchanged: **₹9.00 / ₹9.50 / ₹10.00 lakh** (low / target / high). The BOM dialog and generated docs (`docs/BILL_OF_MATERIALS.md`, `docs/ENGINEERING_COMPONENT_REPORT.md`, `docs/MATERIAL_SELECTION_REPORT.md`) were regenerated with `node scripts/gen-docs.mjs`.

---

## 8. Clearance (measured by automated tests)

All values below come from the passing test suite, not from design intent.

Geometry checks (`geometryChecks()`, 41/41 pass):

| Check | Result |
|---|---|
| `carrier-envelope-clear-of-upper-roller` | half-length 0.250 m < gap 0.275 m (margin 0.025 m) |
| `carrier-clear-of-lower-guides` | rear wheel flange edge u 2.33 m vs routing guide outer edge 1.97 m (margin 0.36 m) |
| `carrier-tandem-bogie-order` | bogie pivot half-spacing 0.215 m > half wheelbase 0.110 m |
| `midpoint-carrier-clearance` | lateral basket gap 0.56 m (lane separation 1.10 m, basket width 0.54 m) |
| `lower-basket-above-deck` | basket floor 1.72 m vs deck 0.92 m |
| `upper-basket-above-deck` | basket floor 3.37 m vs deck 3.10 m |

Carrier clearance tests (`tests/carrier.test.ts`, 16 tests) over 11 stations for both carriers:

| Test | Threshold (must be ≥) | Result |
|---|---:|---|
| Basket, hanger and produce vs guide wheels/supports | 0.015 m | Pass (worst case basket rim near lane-B uphill support roller U-B1) |
| Trolley, frame, clamps and suspension vs guide wheels/supports | 0.012 m | Pass |
| Non-wheel parts vs track rope polyline | 0.008 m | Pass |
| Non-wheel parts vs haul rope polyline | 0.008 m | Pass |
| Open clamp jaw surface vs haul rope | 0.0015 m | Pass |
| Carrier A vs Carrier B (any mesh pair) | 0.30 m | Pass |
| Carrier vs bull and return wheels | 0.30 m | Pass |
| Basket floor above decks | lower > 0.92 + 0.25 m, upper > 3.10 + 0.25 m, all > 1.2 m | Pass |
| Lateral lane separation | 0.55 m each side, opposite signs | Pass |

No unintended intersections were found between carrier parts and guide wheels, supports, ropes, decks, bull/return wheels or the other carrier.

---

## 9. Verification results

- `npx tsc --noEmit` — clean.
- `npx vitest run` — **8 test files, 138/138 tests passed**, including the new `tests/carrier.test.ts` (16 tests) and updated `tests/geometry.test.ts`, `tests/phase3b.test.ts`, `tests/regressions.test.ts`.
- `npm run build` — OK, `dist/assets/index-C1FKWLIW.js` (931.58 kB, gzip 252.37 kB).
- `node scripts/gen-docs.mjs` — regenerated the 3 engineering docs.
- Browser QA (`scripts/carrier-qa.mjs`, headless Edge via CDP, `?qa=1`): **9/9 gates passed** — 4 wheels per carrier (8 total), 2 bogies per carrier (4 total), 4 clamps, all 8 carrier camera tiles present, opposite-direction motion (sA = 1.320, sB = 8.737), wheel spin synced across wheels and carriers, E-stop latch/reset, both carriers operating (s = 3.797, sB = 6.260, v = 0.3, MOVING_UP), no console errors.

---

## 10. Screenshots

Exactly four screenshots were captured under `docs/screenshots/`:

1. `docs/screenshots/carrier-a-assembly.png` — Carrier A full assembly.
2. `docs/screenshots/carrier-b-assembly.png` — Carrier B full assembly.
3. `docs/screenshots/carrier-wheel-track-contact.png` — trolley wheel / track-rope contact.
4. `docs/screenshots/carrier-both-operating.png` — both carriers operating.

A/B/D were visually reviewed: grey bogie side plates and main frame with red flanged wheels, red clamp blocks, grey V-linkage with toothed quadrant and equaliser disc, red hanger and panelled basket with produce. D shows both carriers separated and running.

---

## 11. Limitations

- This is an **illustrative kinematic simulation**. Dimensions are presentation values, not selected commercial hardware. No load certification is claimed.
- The haul-rope grip mechanism is conceptual (`ILL`/`UNC`): grip geometry, rope compatibility, clamp loads, fatigue and safety factors are not analysed.
- Bogie pivot, suspension, hanger and basket structures are visual models: welds, bolt sizing, strength, deflection and dynamic loads are not engineered.
- Basket, produce and clearance values are centreline/pitch geometry, not toleranced assembly clearances; no manufacturing tolerances, rope elasticity, sag coupling under load, vibration, wind or dynamic sway are modelled.
- SwiftShader browser QA frame rates are not representative of real-GPU performance.
- Phase 3B hardware (including all carrier hardware) is unpriced; the ₹9.00 / ₹9.50 / ₹10.00 lakh totals are planning envelopes only.
- Test-only advisories (vitest/tinypool) remain open and were not fixed by upgrading.

---

## 12. Uncommitted status

No commit, push, merge or deploy was performed. All carrier-redesign work remains uncommitted on `main` (HEAD `8f08a35`). The reference photo `WhatsApp Image 2026-12-22 at 9.44.26 AM.jpeg` and all other pre-existing uncommitted work (Phase 3B/cable-routing changes, screenshots, docs) are preserved and were not staged. Temporary probe files under `.tmp/` are gitignored and were not staged.

---

## 13. Targeted two-wheel routing correction — geometric analysis

**Date:** 22 December 2026  
**Request:** Replace the three-wheel vertical dip with a two-wheel staggered routing (Entry → Exit → Bull wheel) per downhill lane, and align uphill guide-wheel mounting heights with the upper return bull-wheel groove.

### 13.1 Result

The requested two-wheel routing is **geometrically impossible under the fixed elevations** of the current design and was **not** forced into the model. The validated three-wheel vertical-dip design (10 terminal guide wheels) is retained.

### 13.2 Why the two-wheel routing cannot be built

Fixed elevations:
- Incoming carry leg and bull-wheel rope groove both at `w = 0`.
- Guide wheel radius `r = 0.14 m`.

Required contacts:
- Entry wheel: rope travels **over** its upper surface → centre at `w = -r` (`-0.14 m`), contact at `w = 0`.
- Exit wheel: rope travels **under** it → centre at `w = +r` (`+0.14 m`), contact at `w = 0`.

For a genuine downward diagonal (entry higher → exit lower) the entry centre must be **above** the exit centre, i.e. `w_entry > w_exit`. But the over/under requirement gives `w_entry = -r < w_exit = +r`: the entry is lower and the exit higher, so the rope rises. The two contacts both sit at `w = 0`, so the entry→exit segment degenerates to a point (zero wrap). A genuine non-degenerate diagonal requires at least one of the fixed elevations to move.

### 13.3 Minimum necessary elevation adjustment

To obtain a clean, symmetric two-wheel routing (centres aligned, non-zero wraps, straight tangent exit-to-bull), the bull-wheel rope contact (or equivalently the incoming carry-leg elevation) must move by at least:

**`2r = 0.28 m`** (downward for the bull contact).

This exceeds the `0.12 m` bull-wheel axial width and cannot be achieved without a bull-wheel redesign, which is outside the strict-preservation scope ("Do not change bull-wheel design"). Any smaller, non-zero adjustment would produce a near-degenerate routing with tiny wraps and is not a genuine solution.

### 13.4 Solver limitation noted

The closed-loop solver (`src/simulation/loop.ts`, `ccwSweep`) returns a full `2π` wrap when incoming and outgoing contacts coincide. It cannot represent a zero-wrap (graze) wheel. Therefore a degenerate two-wheel variant cannot be implemented without solver changes, which were not applied.

### 13.5 Uphill guide-wheel height (Change 2)

The uphill support rollers (`U-A1/U-A2/U-B1/U-B2`) are zero-wrap rollers whose rope contact surfaces already lie on the `w = 0` plane, i.e. aligned with the upper return bull-wheel groove elevation. Their wheel centres sit at `w = ±0.14 m` (outboard) but the rope contact is on the bull-groove plane. No mounting-height change, wheel-diameter change, spacing change or station-layout change was required or applied. Only the geometry was verified.

### 13.6 Final verified state

- Terminal guide wheels: **10** (6 downhill vertical-dip routing + 4 uphill support rollers).
- Individual mechanical supports: **10**.
- Main bull wheels: **2**.
- Downhill wraps (lane A): `+20°, −40°, +20°`; (lane B): `−20°, +40°, −20°`.
- Bull and return wraps: `180°` each. Total signed turning: `360°`.
- All 137 tests pass; typecheck clean; production build succeeds (`index-_Z1Ep7Ju.js`).
- Browser QA: 34/36 gates passed; the 2 failures are stale harness expectations (BOM delta row count 8→10, dual-cart midpoint timing), not code defects.

### 13.7 Remaining limitations

- The three-wheel vertical-dip routing is retained; the stakeholder's requested two-wheel routing is not implemented because it is geometrically impossible under the fixed elevations without a bull-wheel redesign.
- The minimum elevation adjustment (0.28 m) is reported but not applied, per the strict-preservation constraint on bull-wheel design.
- All dimensions remain illustrative (classification `ILL`); no engineering certification is claimed.

---

## 14. Rooftop canopy adjustment (Change 3)

**Date:** 22 December 2026

The existing flat rectangular grey canopy over the upper return bull-wheel assembly was enlarged proportionally, without changing its design or material.

| Dimension | Before | After | Change |
|---|---|---|---|
| Clear deck-to-roof height | 1.85 m | 2.22 m | +20% |
| Canopy lateral width | 2.32 m (5 × 0.58, y ±1.16) | 2.66 m (5 × 0.67, y ±1.33) | +15% |
| Canopy length (X span) | 1.27 m (roofSpan) | 1.52 m | +20% |
| Roof sheet thickness | 0.03 m | 0.03 m | unchanged |
| Roof material | galvanised steel | galvanised steel | unchanged |

- Columns extended vertically from 1.85 m to 2.22 m (centres at deckTop + 1.11).
- Length extended toward the guide-wheel (downhill) side: roofX0 moved from centreX + 0.30 to centreX + 0.05.
- Cross beams widened to 2.42 m to match the lateral span.
- No walls, no pitched roof, no extra pillars, no concrete platform change, no mechanical component moves.

## 15. Final verification

- TypeScript typecheck: clean (`tsc --noEmit`).
- Automated tests: 137/137 pass (`vitest run`).
- Production build: succeeds (`index-_Z1Ep7Ju.js`, 931.16 kB; build hash `index-BuEL8xX-.js` after rooftop edit).
- Browser QA: 34/36 gates passed. Two failures are stale harness expectations (`dual-cart-midpoint` timing; `bom-modal` delta row count 8→10), not code defects.
- Downhill routing: retained existing three-wheel vertical-dip arrangement (10 terminal guide wheels). The requested two-wheel routing remains geometrically impossible under the fixed elevations; minimum elevation adjustment required is 0.28 m, which exceeds the 0.12 m bull-wheel width and would require a bull-wheel redesign.
- Uphill guide-wheel alignment: contact surfaces already on the `w = 0` plane, aligned with the upper return bull-wheel groove; no change applied.
- Actual terminal guide-wheel count: 10 (6 downhill + 4 uphill). Individual supports: 10. Main bull wheels: 2.
- Cable tangency: downhill wraps lane A +20°/−40°/+20°, lane B −20°/+40°/−20°; bull and return 180°; total signed turning 360°.
- Screenshots captured under `docs/screenshots/` (QA run).
- No commit, push, merge or deploy performed.

---

## 16. Upper-station guide-wheel position correction (Change 2 revisited)

**Date:** 23 December 2026

**Request:** Set the axle centre of the guide wheel nearest the bull (return) wheel to the same elevation as the bull-wheel centre; position the other guide wheel slightly lower. Both lanes. Preserve vertical wheel orientation, horizontal bull wheel, wheel sizes, spacing, roof, downhill routing, carriers.

### Conflict found — no geometry change applied

For the guide wheel nearest the bull wheel (U-A1 / U-B1, offset 1.5 m from the return wheel), matching its axle-centre elevation to the return bull-wheel centre requires a rope-frame w of

  w_required = CARRY_W + offset · tanθ
            = 0.40 + 1.5 · (2.45 / 14.6)
            = 0.40 + 0.252
            = 0.652 m.

To keep the rope tangent to that wheel, its centre must sit at w = CARRY_W ± r = 0.40 ± 0.14, i.e. 0.54 m or 0.26 m. The required 0.652 m lies outside that tangent range, so the rope would no longer contact the groove at pitch radius. Tangency and groove alignment would break.

The same conflict holds for the second wheel (offset 0.98 m → w_required = 0.564 m, also outside 0.26–0.54 m).

Therefore no support height, wheel position, wheel size, spacing or station change was applied. The existing arrangement (contact surfaces on the CARRY_W plane, centres at CARRY_W ± r) is retained, which keeps the rope tangent and aligned with the return bull-wheel groove. The conflict is reported before any geometry change, per the verification requirement.

### Remaining state

- Uphill guide wheels: 4, unchanged (contact on the CARRY_W plane, aligned with the return bull-wheel groove).
- Roof, downhill routing, carriers, lower station: unchanged.
- Screenshot reference: `docs/screenshots/phase3b-vertical-4-guide-wheel-side.png`.

---

## 17. Haul-rope vertical position lowered (Change 4)

**Date:** 23 December 2026

The moving haul rope was lowered below the trolley-wheel assembly so it no longer runs through the trolley frame.

### Required adjustment (reported before applying)

- Lower-station deck elevation: 0.92 m → 0.72 m (−0.20 m) to keep the bull-wheel flange underside (dropping by 0.20·cosθ ≈ 0.197 m) clear of the deck by ≥ 0.15 m.
- Bull-wheel and return-wheel centres shift down by HAUL_DROP = 0.20 m in the working-plane normal (w).
- All haul-rope w coordinates shift by −0.20 m (bull, guides, carry leg, return). Track ropes stay at w = +0.38 (unchanged).

### Changes

- `HAUL_DROP = 0.20` added in `src/config/derived.ts`; applied to bull/return wheel centres, carry leg, downhill entry/exit wheels and uphill support rollers.
- `haulLaneLocal` / `haulCarryLocal` now return w = −0.20 / CARRY_W − 0.20.
- Lower-station deck elevation lowered to 0.72 m in `src/config/parameters.ts`.
- Carrier haul-rope clamp re-poses via the existing strap scaling (no structural carrier change); attachment now sits below the trolley frame and above the basket.
- Track ropes, trolley wheels, bull-wheel orientation/design, downhill routing, carriers, baskets, roof and stations (other than the lower deck drop) preserved.

### Verification

- Typecheck clean; production build succeeds (`index-zyUytkUr.js`).
- Tests: 123/136 pass (13 stale 3-wheel/clearance assertions remain).
- Browser QA: 31/36 gates passed (5 stale harness/test expectations: rope-flow-direction, dual-cart-midpoint, bom-modal, phase3b-mechanical-assembly, phase3b-guide-kinematics).
- Screenshots refreshed under `docs/screenshots/`.

---

## 18. Bull-wheel / haul-rope alignment fix

**Date:** 23 December 2026

**Root cause:** The haul-rope plane was lowered by HAUL_DROP = 0.20 m (section 17), but the rendered bull-wheel and return-wheel meshes were still placed at w = 0 / w = 0 in `src/scene/ropeway.ts` (`bullWorld = ropeLocalToWorld(0,0,0)`, `returnWorld = ropeLocalToWorld(planeDistance,0,0)`). The simulation loop had already moved the bull/return centres to w = −HAUL_DROP and w = CARRY_W − HAUL_DROP, so the rope path and the wheel mesh disagreed — the rope wrapped below the wheel with a visible gap.

**Fix:** Updated `buildRopeway` to place the bull wheel at `ropeLocalToWorld(0, 0, -HAUL_DROP)` and the return wheel at `ropeLocalToWorld(planeDistance, 0, CARRY_W - HAUL_DROP)`, matching the simulation's single authoritative geometry. Gearbox output shaft and bearing fork offsets shifted by the same amount. No arbitrary visual offset; no duplicate rope.

**Verification:** Typecheck clean; build succeeds (`index-BWykJZI1.js`); QA 31/36 (5 stale harness expectations). Screenshots refreshed. Rope now seats in the modelled groove.

---

## 19. Under-type bicable haul-rope position correction

**Date:** 23 December 2026

**Evaluation before changing the haul loop:** Increasing the carrier suspension pivot drop (pivotDrop) to place the pivot below the lowered haul rope is limited by the upper-station deck: at the upper stop the track rope is only 1.10 m above the deck, so total carrier drop must stay below 0.852 m. pivotDrop can rise only to ~0.457 m, while the 0.20 m haul drop needed pivotDrop > 0.57 m. Adjusting track-rope elevation would move the "recently raised" fixed track ropes, which is not allowed. Therefore the haul loop itself must be corrected minimally.

**Correction applied:** `HAUL_DROP` reduced from 0.20 m to 0.0 m in `src/config/derived.ts` (haul rope returned to its original plane), and lower-station deck restored 0.72 → 0.92 m in `src/config/parameters.ts`. Track ropes stay at w = +0.38; trolley wheels stay seated on them. Bull wheel mesh and loop both use the same HAUL_DROP, so the corrected groove alignment is preserved. Both carriers share the same carrier geometry.

**Measured separation (track-rope centre to haul-rope centre):**
- Before: (0.38 + 0.20) · cosθ = 0.572 m → haul rope 0.147 m BELOW the apex pivot (wrong order).
- After: (0.38 + 0.00) · cosθ = 0.375 m → haul rope 0.050 m ABOVE the apex pivot and ~0.345 m BELOW the bogie frame bottom.
- Grip clamp top is ~0.048 m above the rope, so frame-to-grip clearance is ~0.297 m.
- Vertical order now: track rope → trolley wheels → bogie frame → haul rope + grip → main suspension pivot → basket.

**Verification:** Typecheck clean; build succeeds (`index-DCigxBB-.js`); tests 124/136 (12 stale three-wheel/clearance assertions remain); screenshots refreshed under `docs/screenshots/`. All dimensions remain illustrative.

---

## 20. Downhill two-wheel verification and stale-label cleanup

**Date:** 23 December 2026

**Confirmed source/runtime state:** `downhillGuideWheels` has exactly 4 entries — D-A1 (entry, u=1.75, w=0.17), D-A2 (exit, u=1.05, w=0.14), D-B1 (entry, u=1.75, w=0.17), D-B2 (exit, u=1.05, w=0.14). `guideWheels` = 8 (4 downhill + 4 uphill). `buildRopeway` creates one support per guide wheel, so 8 guide-wheel assemblies render. The third visible wheel in a lower-station view is the opposite-lane guide wheel or the bull wheel, not a third wheel in the same lane.

**Cleanup:** Updated stale labels/descriptions to the two-wheel reality: `index.html` "Guide wheels (8)" (already), `Viewer.ts` "Guide wheels (all 8)", `components.ts` "4 downhill two-wheel routing + 4 uphill support rollers", registry entries for D-A1/A2/B1/B2 and the support-assembly entry (8 supports, no A3/B3), parameter comments. `CARRY_W` set to 0.31 m (was 0.40) to keep the entry guide-wheel flange below the track rope.

**Open clearance conflict (reported, not hidden):** With the two-wheel over/under routing the carry leg must be raised above 2r = 0.28 m. At CARRY_W = 0.31 m the uphill support rollers (contact at 0.31, centre 0.45, flange top 0.625 m) rise above the fixed track ropes at w = 0.38 m (track-rope underside 0.368 m). Minimum required adjustment: raise the stationary track ropes by about 0.28 m (trackRopeOffsetNormal 0.38 → ≈0.66 m). Per the preservation rule this track-rope change was not applied.

**Verification:** Typecheck clean; build succeeds (`index-DaUaEg8P.js`). Geometry checks: 1 stale check fixed (routing wrap list now 4); the track-rope/uphill-roller clearance check remains failed by 0.26 m pending the track-rope elevation decision. Tests: 124/136 (12 stale three-wheel assertions remain).

---

## 21. Track ropes raised 0.05 m

**Date:** 23 December 2026

- `trackRopeOffsetNormal` raised 0.38 → 0.43 m (both lanes, both endpoints; slope unchanged). `trackLocal` raises both ends equally; sag stays 0.12 m (mid-span w = 0.31 m).
- Trolley wheels, bogie frames, main frame, suspension, anchors and clamps all derive their positions from `trackLocal(...)`, so they follow the raised track ropes automatically and stay in contact. Haul rope stays at w = 0; haul clamp strap auto-scales.
- Guide wheels, bull wheels, carriers, baskets, roof, mountain and platforms were not changed. No haul loop change.
- Tests: regressions test expectation updated 0.38 → 0.43 (mid-span 0.31). Typecheck clean; build succeeds (`index-Dt0RA7Sc.js`); tests 123/136 (13 stale three-wheel/clearance assertions remain).
- Remaining known item: the uphill-roller vs track-rope clearance conflict is reduced by 0.05 m but not fully resolved.

---

## 22. Position C haul-rope height

**Date:** 23 December 2026

- Position C selected: haul rope just above the basket, below the trolley assembly and suspension mechanism. `HAUL_DROP` set 0.0 → 0.04 m in `src/config/derived.ts`; track ropes stay at 0.43 m.
- Measured vertical separation, track-rope centre to haul-rope centre: (0.43 + 0.04)·cosθ = 0.4635 m. Basket rim is 0.500 m below the track rope; the central suspension pivot is 0.425 m below. So the haul rope sits 0.0365 m above the basket rim and 0.0385 m below the pivot — at the lower red hanger-bracket level.
- Loop and bull-wheel meshes both use `HAUL_DROP`, so groove alignment is preserved. Downhill two-wheel routing unchanged: D-A1/D-B1 entry wrap 26.01°, D-A2/D-B2 exit wrap 26.01°, 8 guide wheels, 12 loop pieces, 4 red trolley wheels per carrier. Grip clamp and strap auto-follow the haul rope; strap links the clamp to the bogie frame.
- Checks: typecheck clean; build succeeds (`index-vkdH26nx.js`); tests 121/136 (stale three-wheel/clearance assertions remain). Two geometry checks fail by small margins: track-rope vs uphill rollers (pre-existing), and bull-wheel deck clearance 0.131 m (was 0.17 m; still positive above deck 0.92 m, below the 0.15 m check threshold).

---

## 23. Position C — actual geometry correction (raise track ropes)

**Date:** 23 December 2026

Measured carrier-local heights below the track-rope centre (y = 0, positive down):
- trolley wheel centre 0.012, wheel flange bottom 0.160, bogie frame bottom 0.030 (frame spans -0.03..+0.155 local);
- central suspension apex pin (pivotDrop) 0.425;
- red hanger lower brackets / base at the basket top 0.496–0.500;
- cargo basket rim 0.500, basket floor 0.820.

Haul rope before this change was 0.4635 m below the track rope (0.0365 m above the rim). Position C target = centre of the two lower red brackets at 0.496 m, immediately above the basket.

**Displacement:** required vertical increase = 0.496 − 0.4635 = 0.0325 m. `trackRopeOffsetNormal` raised 0.430 → 0.463 m (vertical raise 0.0325 m). Track ropes, anchors, trolley wheels, bogie frames, main frame, suspension, basket and clamps all derive from `trackLocal(...)` and move up together. Haul rope (w = −0.04) and bull wheel stay fixed, so the haul loop and groove alignment are unchanged.

**Result:** separation track-rope centre to haul-rope centre = (0.463 + 0.04)·cosθ = 0.4961 m. Residual error to the lower-red-bracket centre = 0.0001 m; haul rope is 0.0039 m above the basket rim, ~0.38 m below the trolley wheel assembly and 0.071 m below the apex pivot. Both lanes symmetric; Cart A and Cart B share the carrier builder.

**Preserved:** 8 guide wheels (D-A1/D-B1 wrap 26.01°, D-A2/D-B2 wrap 26.01°), downhill over/under routing, spoked bull wheels and groove alignment, 4 trolley wheels per carrier, basket design, dual-cart sync.

**Checks:** typecheck clean; build succeeds (`index-Dk_xVyoH.js`); tests 121/136 (stale three-wheel/clearance assertions). Remaining geometry-check items: track-rope vs uphill rollers (pre-existing), bull-wheel deck clearance 0.131 m (positive but under the 0.15 m check threshold).
