# Test & acceptance checklist — recorded results

**Project:** Mountain Agricultural Goods Ropeway — interactive 3D prototype
**Recorded:** 16 December 2026, evening session
**Workspace:** `C:\Hardware Project\mountain-ropeway`

## Environment used for verification

| Item | Value |
|---|---|
| OS / shell | Windows, PowerShell |
| Node / npm | Node v24.16.0 |
| Pinned packages | `three` 0.187.0, `@types/three` 0.187.0, `vite` 7.3.8, `typescript` 5.9.3, `vitest` 3.2.7 (`package-lock.json` present) |
| Browser for QA | Headless Microsoft Edge (`--headless=new`, `--use-angle=swiftshader --enable-unsafe-swiftshader`), driven through the Chrome DevTools Protocol by `scripts/qa-cdp.mjs` |
| App under test | **Production build** in `dist/` served by `vite preview` on `http://localhost:5180/` (bound to `127.0.0.1`) |
| QA viewport | 1600 × 950 window (≈ 1600 × 862 CSS px stage) |

> Software WebGL (SwiftShader) renders at only a few frames per second, so the browser QA script performs real clicks and real rendered frames for timing-sensitive checks, and fast-forwards the deterministic simulation (`sim.update(0.02)` loops) for multi-second travel checks. No real-GPU frame rate was measured.

## Evidence files

| Evidence | Location |
|---|---|
| Full browser-QA log (final run) | `docs/screenshots/qa-log.txt` |
| Browser-QA structured report (final run) | `docs/screenshots/report.json` |
| Screenshots (final run) | `docs/screenshots/01-overview-idle.png` … `10-notes.png`, `06b-inspector-bull-wheel.png`, `07-preset-*.png` |
| Earlier debug/probe screenshots | Deleted — only the final run is kept in `docs/screenshots/` |

---

## 1. Build & automated checks

| Command | Result | Evidence |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS** — no errors | clean exit, no `error TS` output |
| `npm run test` (`vitest run`) | **PASS** — 50 / 50 tests in 4 files | `tests/geometry.test.ts` 11, `tests/simulation.test.ts` 12, `tests/terrain.test.ts` 5 |
| `npm run build` (`tsc --noEmit && vite build`) | **PASS** — 23 modules, built in 1.79 s | `dist/index.html` 14.08 kB (gzip 4.39), `dist/assets/index-DmBDdUDN.css` 15.74 kB (gzip 4.35), `dist/assets/index-BfLqLZVj.js` 667.46 kB (gzip 175.94), `dist/favicon.svg` |
| `node scripts/qa-cdp.mjs http://localhost:5180/ docs/screenshots` | **PASS** — full run completed, console lines: 0 | `docs/screenshots/qa-log.txt`, `report.json` |

Selected numeric results printed by Vitest (see test sources in `tests/`):

```text
PASS bull-radius-matches-lane: bull R 0.300 m vs lane 0.300 m
PASS return-radius-matches-lane: return R 0.300 m vs lane 0.300 m
PASS bull-wrap: 165.5 deg
PASS return-wrap: 178.9 deg
PASS guide-a-wrap: 6.9 deg
PASS guide-b-wrap: 8.7 deg
PASS closed-loop-turning: total wrap 360.0 deg (must be 360)
PASS carry-leg-straight: v -0.3000 -> -0.3000
PASS track-rope-clears-wheels: track v -0.300 m vs wheel half-width 0.037 m
PASS lower-stop-clear-of-guides: stop u 1.80 m vs guide B outer edge 1.51 m
PASS upper-stop-inside-return-wheel: stop u 13.80 m vs return wheel 14.80 m
PASS sag-starts-beyond-guides: sag start u 1.90 m vs guide B outer edge 1.51 m
PASS guides-separated: guide centres 0.76 m apart, need 0.32 m
PASS guide-a-clear-of-bull: 0.67 m vs 0.46 m
PASS guide-b-clear-of-bull: 1.41 m vs 0.46 m
PASS travel-length: 12.01 m of carrier travel
PASS lower-basket-above-deck: basket floor 1.65 m vs deck 0.90 m
PASS upper-basket-above-deck: basket floor 3.64 m vs deck 3.00 m
wraps: bull 165.5deg return 178.9deg guideA 6.9deg guideB 8.7deg loop 31.52m
mountain max 3.853 m (12.6 ft) at 5.75, 0.45
upper deck terrain: 0.66, 2.50, 0.76, 2.97, 2.55 vs deck 3
terrace flat samples: 788
```

Terrain-test evidence: the sampled heightfield maximum is 3.853 m (12.6 ft), inside the stated 10–15 ft band; all five sampled upper-deck terrain heights are below the 3.00 m deck elevation; 788 terrace-flat samples support the crop terraces; the maintenance path lies on the surface; ground away from the hill is flat.

Vitest test titles (28):

- `tests/geometry.test.ts` (11): incline consistent with coordinates; matching wheel radii and lane offset; closed loop with 360° turning; sensible non-zero wrap on every wheel; straight carrier lane at v = −0.30; no self-intersection; track rope clear of wheel discs; zero sag outside the free span; all structural validation checks; monotonic travel parameterisation; guide sheaves on the return side only.
- `tests/simulation.test.ts` (12): starts parked and braked at the lower terminal; smooth acceleration to nominal speed; bounded acceleration; stops exactly at upper terminal without over-travel; returns and stops exactly at lower terminal; never reverses without passing through zero velocity; service stop; E-stop latch ignores drive commands until reset; speed preset scales travel time; haul rope advances with carrier while track rope fixed; auto demonstration full return trip; frame delta bounded against teleport.
- `tests/terrain.test.ts` (5): genuine hill inside the 10–15 ft height band; upper terminal deck clear of terrain; terraced approach ground for crops; maintenance path on the surface; flat site ground away from the hill.

---

## 2. Plan §34 acceptance checklist — browser QA (final run)

Browser QA facts (from `docs/screenshots/qa-log.txt` / `report.json`):

| Step | Observed |
|---|---|
| Initial state | `IDLE`, dir `none`, `s = 0.000 / 12.01 m`, `v = 0`, trips 0, brake applied, HUD “Idle” |
| Invalid command guard: `downhill` sent straight to controller at lower stop | State unchanged (`IDLE`, `s = 0`); message “Carrier is already at the lower terminal.” shown in the HUD; `invalidOk: true` |
| Click **Start**, real animation loop | `ACCEL_UP`, dir up, `s = 0.011`, `v = 0.07 m/s`, HUD “Accelerating uphill” |
| Fast-forward 4.5 s | `MOVING_UP`, `s = 1.425`, `v = 0.30 m/s`, bull angle 4.75 rad, HUD bull rpm **9.5 rpm**, brake released |
| Rope-flow probe | haul texture offset **0.0022 → 0.0452**; track-rope texture offset stays **0** (`trackHasMap: true`); wheel local Y axes for bull, return, guide A, guide B all `[−0.1655, 0.9862, 0]` (= plane normal); trolley at `[−7.88, 2.515, 0.3]`; hanger rotation Z `−0.1496` |
| Click **4×** then +4 s | `MOVING_UP`, `s = 4.98`, `v = 1.20 m/s`, HUD bull rpm **38.2 rpm** (motor shaft 764 rpm in screenshot `09-auto-demo.png`) |
| Run to upper terminal | `UPPER_ARRIVAL`, `s = 12.007 / 12.007`, `v = 0`, trips **1**, brake applied, HUD “Upper terminal arrival” — stopped exactly at travel end: **true** |
| Click **Downhill**, run 40 s | `LOWER_ARRIVAL`, `s = 0.000`, `v = 0`, trips **2**, brake applied, HUD “Lower terminal arrival” — stopped exactly at lower end: **true** |
| Click **Uphill**, let it accelerate (0.878 m at 0.66 m/s), click **Emergency stop** | After 1.6 s: `ESTOP`, dir none, `s = 0.988` (braked to rest, not teleported), `v = 0`, trips 2, brake applied, HUD “Emergency stop” |
| While latched: HUD button disabled flags | `btn-start`, `btn-up`, `btn-down`, `btn-stop`, `btn-auto` all `disabled = true` |
| While latched: direct `sim.dispatch({kind:'uphill'})` then `{kind:'start'}` + 3 s | Still `ESTOP`, `s = 0.988`, `v = 0`, trips 2, `estop = true`, HUD “Emergency stop” — **latch holds: true** |
| Click **Reset / acknowledge** | `STOPPED`, `estop = false`, brake applied, `s` remains 0.988, HUD “Stopped” — reset cleared latch: **true** |
| Component inspector: click “Bull wheel (drive sheave)” in list | Card updates (name “Bull wheel (drive sheave)”, category includes `ILL`, purpose mentions 165.5°, note, classification), one active list row, Focus button visible, camera preset switches to **bull**; screenshot `06b-inspector-bull-wheel.png` |
| All 10 camera presets clicked | No errors; camera returns to Overview; screenshots for 9 presets (`07-preset-*.png`, including the new `07-preset-guide-sheaves.png`); Overview is covered by the main views |
| Keyboard: <kbd>T</kbd>, <kbd>T</kbd>, <kbd>3</kbd> | mode `technical` → `realistic`; preset becomes `lower` and its button becomes active |
| Real mouse left-drag on canvas | Camera position moved from `[-14.2, 6.9, 22]` to `[-22.172, 3.297, 15.938]` (target unchanged) — **orbit: true** |
| Real mouse wheel zoom | Distance `25.318 → 21.64` (`[-20.793, 2.164, 11.594]`) — **zoom: true** |
| Real mouse right-drag | Target moved from `[-2.4, 1.75, 0.2]` to `[-2.054, 1.98, 0.798]` — **pan: true** |
| Click **Technical**, screenshot | mode `technical`, HUD unchanged; screenshot `08-technical.png`; then Realistic restored |
| Click **Auto demonstration**, +8 s and +53 s sim | +8 s: `MOVING_UP`, `s = 7.828 m`, `v = 1.20 m/s`, `bullAngle = 106.14 rad`, HUD 38.2 rpm, trips 2, stage `toUpper`; +53 s: `MOVING_DOWN`, `s = 7.663 m`, `v = −1.20 m/s`, `bullAngle = 214.61 rad`, HUD 38.2 rpm, trips **5**, stage `toLower`; switching Auto off enters `DECEL_DOWN` at `s = 7.064 m`, `v = −1.175 m/s`, `bullAngle = 216.61 rad`, HUD 37.4 rpm, auto stage `none`, auto button state off |
| Click **Notes**, screenshot, close | Modal opens (`modalOpen: true`); `10-notes.png` |
| Browser console during whole run | **0 lines** (no errors, no warnings) |

---

## 3. Plan §34 checklist — item-by-item status

Status key: **PASS** (verified as stated) · **PASS-V** (visual check of screenshots) · **PASS with note** · **PARTIAL / NOT VERIFIED**.

| ID | Check | Method | Status | Evidence / notes |
|---|---|---|---|---|
| VIS-01 | Artificial mountain clearly visible and grounded | V, T | PASS-V | `01-overview-idle.png`, `07-preset-mountain.png`, `07-preset-upper-station.png`; terrain tests (genuine hill, bench clear, terraces, path on surface, flat surrounding ground) |
| VIS-02 | Installation resembles college-ground proof of concept | V | PASS-V | `01-overview-idle.png`, `07-preset-top-site-plan.png`: hill, terraces, both stations and span visible on the site ground; span 14.6 m (47.9 ft) against the ≈ 30.48 m (100 ft) site-radius reference. No 100 ft boundary ring is drawn in the scene |
| VIS-03 | Upper and lower stations distinguishable | V | PASS-V | `07-preset-lower-station.png` (deck, drive skid, bull wheel, stairs, shelter), `07-preset-upper-station.png` (battered pier, bench, deck, railings, return wheel, shelter) |
| VIS-04 | Major components recognizable | V | PASS-V | `07-preset-motor-gearbox.png`, `07-preset-bull-wheel.png`, `07-preset-trolley-hanger.png`, `07-preset-upper-station.png`, `07-preset-follow-carrier.png` |
| VIS-05 | No floating equipment or disconnected ropes | V, T | PASS | Geometry tests (sag starts beyond guides, stops clear, anchors on station structures); screenshots listed above |
| VIS-06 | No obvious geometry intersections | V, T | PASS | Geometry tests: track rope clear of wheels, guides separated, guides clear of bull wheel, carry lane straight; visual inspection of all presets |
| VIS-07 | Carrier properly suspended; gravity aligned | V, T | PASS | `07-preset-trolley-hanger.png`, `07-preset-follow-carrier.png`; hanger vertical, basket upright with crates/sacks/straps |
| VIS-08 | Track rope and haul rope distinguishable | V, QA | PASS | `08-technical.png` (blue vs amber), `01-overview-idle.png` legend; QA: haul offset advances, track offset stays 0 |
| MECH-01 | Motor rotates during operation | V, T | PASS | QA: motorAngle 95.0 rad vs bullAngle 4.75 rad (20:1 visual gearbox) during run; angles constant at rest; `07-preset-motor-gearbox.png` |
| MECH-02 | Drive bull wheel rotates consistently | V, QA | PASS | QA: bullAngle 4.75 rad after 4.8 s travel at v/R = 1 rad/s; wheel axis `[−0.1655, 0.9862, 0]` = plane normal; HUD bull rpm 9.5 rpm at nominal speed, 38.2 rpm at 4×, 0.0 at rest |
| MECH-03 | Return wheel rotates consistently | V, QA | PASS with note | QA: returnAngle = bullAngle (4.75 rad) and axis = plane normal. Note: both wheels were sized R = 0.30 m to keep lanes ±0.30 m true tangents (the plan’s earlier “≈2× bull wheel” assumed a smaller return wheel; corrected in this build) |
| MECH-04 | Supporting wheels behave per defined function | V, T, QA | PASS | QA: guideAngle 8.906 rad = 1.875 × bullAngle = R/r (0.30/0.16); guide axes plane normal; geometry tests: wrap 6.9° / 8.7°; close-up `07-preset-guide-sheaves.png` |
| MECH-05 | Trolley wheels roll while travelling | V, QA | PASS with note | QA: trolley translates with s; trolley axes and wheels driven from s/wheelRadius in scene code; no slip measurement or dedicated unit test |
| MECH-06 | Cargo moves uphill | I + V | PASS | QA steps: Start → MOVING_UP → UPPER_ARRIVAL at s = 12.007 (exact) |
| MECH-07 | Cargo moves downhill | I + V | PASS | QA steps: Downhill → LOWER_ARRIVAL at s = 0.000 (exact) |
| MECH-08 | Fixed track rope remains stationary | QA, code | PASS | QA `trackOffset = 0` before and during run; no motion update applied to track-rope mesh/texture |
| MECH-09 | Haul-rope movement matches carrier direction | QA, code | PASS with note | QA: haul texture offset advances 0.0022 → 0.0452 during uphill run; texture is mapped along the single closed-loop arc length, so the carry leg flows +u and the return leg −u and both reverse when v < 0. Direction of flow on both legs is not directly measured in the headless run (still screenshots cannot show it); confirmed by loop parameterisation and unit-tested direction sign conventions |
| MECH-10 | Carrier stops within terminal limits | T + V | PASS | Unit tests (exact stops, no over-travel) + QA arrival states; `04-upper-arrival.png`, `05-lower-return.png` |
| MECH-11 | Reverse operation is coherent | I + T | PASS | Unit test “never reverses without passing through zero velocity”; QA Downhill after upper arrival and auto-demo direction change |
| MECH-12 | Emergency stop halts simulated movement | I + T | PASS | Unit test “latches the emergency stop and ignores drive commands until reset”; QA: settles at v = 0, brake applied, buttons disabled, direct commands ignored, HUD “Emergency stop”; `06-estop.png` |
| MECH-13 | Reset restores initial state | I + T | PASS with deviation | QA after Reset: `STOPPED`, latched = false, brake applied, auto off, HUD “Stopped”, carrier **stays at s = 0.988** instead of returning to the lower stop. Deliberate design choice: Reset is an E-stop acknowledge; the carrier is not teleported (documented in BUILD_REPORT §9). Unit tests cover full `reset()` initial state separately |
| MECH-14 | Motion profile is smooth | T + QA | PASS | Unit tests: smooth acceleration to nominal, bounded acceleration, terminal approach; QA states ACCEL → MOVING → arrival, no jumps in position samples (12.007 max ≤ travel 12.007) |
| MECH-15 | Cargo stays suspended and plausible | V, code | PASS | `07-preset-trolley-hanger.png`, `09-auto-demo.png`: hanger vertical, damped swing clamped to 5°; no collision observed |
| INT-01 | Orbit works | I | PASS | QA left-drag moved camera ≥ 0.1 m (`orbitTest.dragMoved: true`); values logged |
| INT-02 | Zoom works | I | PASS | QA wheel changed camera-target distance 25.318 → 21.64 (`zoomChangedDistance: true`) |
| INT-03 | Pan works | I | PASS | QA right-drag moved target (`panMovedTarget: true`) |
| INT-04 | Camera presets focus correctly | I | PARTIAL / PASS | All **10 implemented presets** clicked without error and checked in screenshots (`07-preset-*.png`). The plan’s P1 target of 15 presets was not reached; the 10 cover every named essential view |
| INT-05 | Follow carrier works | I + V | PASS | QA clicked Follow carrier while stopped (screenshot `07-preset-follow-carrier.png`); target tracking is applied each frame in `Viewer` (code review); not separately asserted numerically in QA |
| INT-06 | Controls respond correctly | I | PASS with note | QA clicks Start, Uphill, Downhill, 4× preset, E-stop, Reset, Auto, presets, modes, Notes, and verifies state after each; invalid command message verified. Fullscreen and Orbit-toggle buttons not exercised by the headless harness |
| INT-07 | Speed selector is consistent | I + T | PASS | Unit test “scales travel time with the speed preset”; QA 4× run shows v = 1.20 m/s, HUD 38.2 rpm / 764 rpm, trips progression |
| INT-08 | Automatic demonstration completes | I + T | PASS | Unit test full return trip; QA auto progressed `toUpper` → `toLower`, trips 2 → 5, off → decelerating; E-stop interruption verified separately |
| INT-09 | Component labels readable | V | PASS-V | `08-technical.png`: labels decluttered in screen space with leader lines, none hidden behind side panels; 1600 × 950 window |
| INT-10 | Component selection and info card | I | PASS with note | QA: selecting “Bull wheel (drive sheave)” from the list updates the card and focuses the camera (`inspectorOk: true`); screenshot `06b-inspector-bull-wheel.png`. Direct 3D click-through raycast was not exercised by the automated harness (code path shares the same `select()` function) |
| INT-11 | Modes behave correctly | I | PARTIAL / PASS | Realistic ↔ Technical verified by click and by keyboard <kbd>T</kbd>. Working-principle, Close-up and exploded modes were not built; dimensions, clearance and labels are integrated into Technical mode |
| INT-12 | Dimension and clearance overlays correct | V | PASS-V | `08-technical.png`: span 14.60 m · 47.9 ft, 2.45 m rise · 9.5° working plane and 0.90 m · 3.0 ft deck are computed in `derived.ts` and covered by geometry tests. The mountain-height tag (≈ 3.7 m · 12.1 ft) is a hard-coded illustrative overlay value, consistent with the terrain test's sampled heightfield maximum of 3.853 m (12.6 ft) |
| INT-13 | Fullscreen works | I | **NOT VERIFIED** | Implemented with the browser Fullscreen API plus `fullscreenchange` label update and <kbd>F</kbd> shortcut (code review). Headless Edge cannot meaningfully exercise user-gesture fullscreen |
| REL-01 | Application starts locally | L | PASS | `start-demo.bat` tested: opened the production build in Edge from `http://127.0.0.1:4173/` (HTTP 200, final bundle); `vite preview` also verified on 127.0.0.1:5180 during QA. Details in §4 |
| REL-02 | No critical runtime errors | L + console | PASS | QA console lines: **0** during the complete cycle, presets, modes, auto demo and modal |
| REL-03 | No missing required assets | L + scan | PASS with note | Production build contains only `index.html`, one CSS, one JS, `favicon.svg`; `/favicon.svg` returns 200 with the new `<link rel="icon">`; external-URL scan of `dist/` found only SVG namespace strings. Full DevTools network log not captured |
| REL-04 | No mandatory internet during demonstration | L | PASS with note | Local preview bound to 127.0.0.1; no runtime network calls in source; integration tests/QA ran against local server only. The physical network adapter was **not** disabled during testing in this environment |
| REL-05 | Production build succeeds | L | PASS | `npm run build` exit 0, sizes logged above; QA ran against the built `dist/` |
| REL-06 | Automated logic tests pass | T | PASS | 28 / 28 Vitest tests |
| REL-07 | Type check passes | L | PASS | `tsc --noEmit` clean |
| REL-08 | Performance suitable for laptop | P | **PARTIAL** | No real-GPU FPS measurement was possible here (headless Edge uses SwiftShader software rendering). Observed render statistics from `report.json`: Overview 532 draw calls / 260,286 triangles; Technical 545 / 239,598; close-ups 323–528 calls / 183,862–260,286 triangles; pixel ratio capped at 1.6 (High) or 1.0 (Performance); one 2048 px shadow map (1024 in Performance); no post-processing. RTX 4050 suitability is by design, not measured |
| REL-09 | Offline fallback exists | L | PASS with note | Curated screenshots in `docs/screenshots/` cover overview, running, arrival, return, E-stop, every camera preset, inspector, technical mode, auto demo and Notes. No video recording was produced (no recorder or ffmpeg available) |

---

## 4. Launcher and static-host checks

| Check | Result |
|---|---|
| `start-demo.bat` syntax/CRLF/ASCII | Batch file written with CRLF line endings, ASCII only, port override `ROPEWAY_PORT`, builds from local `node_modules` only if `dist\index.html` is missing |
| `start-demo.bat` live launch (re-run after final build) | **PASS** — `start-demo.bat` started the preview on `127.0.0.1:4173`; `http://127.0.0.1:4173/` answered HTTP 200 with the final `index-BfLqLZVj.js` bundle link, the `index-DmBDdUDN.css` link and the `favicon.svg` link; `/favicon.svg` returned 200 `image/svg+xml` (549 bytes); Edge processes opened the app; the preview server and Edge were closed after the check |
| `ROPEWAY_PORT` port override (re-run after final build) | **PASS** — with `ROPEWAY_PORT=4180`, `http://127.0.0.1:4180/` answered HTTP 200 with the final bundle and links; `/favicon.svg` returned 200 `image/svg+xml`; Edge opened the window titled “Mountain Agricultural Goods Ropeway - Interactive Prototype …”; server and Edge closed after the check |
| Port notes | The `dev` default port 5173 was occupied by an unrelated application on the build laptop, so browser QA used the preview build on 5180 and the launcher uses 4173. A blocked port can be bypassed with `set ROPEWAY_PORT=<port>` before `start-demo.bat` |
| `dist/` self-contained | `index.html` references only `./assets/index-*.js`, `./assets/index-*.css`, `./favicon.svg`; `vite.config.ts` uses `base: './'` |
| External URL scan (`dist/`) | Only `http://www.w3.org/2000/svg` namespace strings inside the bundled Three.js code / SVG helpers — not fetched |

---

## 5. Known gaps and explicit non-claims

- No real-GPU frame-rate measurement; no claim of a specific FPS.
- No network-adapter-disabled run; offline claim rests on local-only build scan and local-server QA.
- Fullscreen button and orbit-toggle not automated.
- Direct 3D click picking not automated (list selection is).
- ~~Working Principle guided sequence, separate Close-up / exploded modes, and 15-preset full set from the P1 stretch list were not built~~ — **built in Phase 2** (see §6): 8-step principle tour, exploded-view slider, isolate mode, dimensions mode and a 16-preset set.
- Direct 3D click picking is exercised indirectly (select → highlight → inspector round-trip asserted in QA); a raw pointer-pick on one specific mesh is still not scripted.
- No screen recording; screenshots serve as fallback.
- No real-hardware interface, no load/tension/braking physics, no certifications — by design.

---

## 6. Phase 2 verification (final run)

### 6.1 Automated checks

| Check | Command | Result |
| --- | --- | --- |
| Typecheck | `npm run typecheck` (`tsc --noEmit`) | **PASS** � 0 errors |
| Unit tests | `npm run test` (`vitest run`) | **PASS** � 50 / 50 in 4 files: `geometry` 11, `simulation` 12, `terrain` 5, `phase2` 22 |
| Production build | `npm run build` (`tsc --noEmit && vite build`) | **PASS** � `dist/index.html` 19,365 B, `assets/index-BV1F3-l4.js` 790,766 B, `assets/index-Ds0AMMUk.css` 20,140 B, `favicon.svg` 549 B |
| Doc generation | `node scripts/gen-docs.mjs` | **PASS** � 3 documents regenerated from source |
| Browser QA | `node scripts/qa-cdp.mjs http://127.0.0.1:4173/ docs/screenshots` | **PASS** � all probes true, **0 console lines**, 27 screenshots |

### 6.2 New Phase 2 unit tests (`tests/phase2.test.ts`, 22 tests)

- Registry completeness: every entry fully populated (function, principle, material,
  advantages, disadvantages, validation), unique ids, resolvable BOM links, budget text
  derived (not hard-coded), mandatory components present (`limit-switches`,
  `emergency-stop`, `earthing`, `machine-guards`, `vfd`�), no `vfd-note` placeholder,
  search across full entries, modelled components have scene selectors.
- BOM: 10 ordered categories with low = target = high, totals **9.00 / 9.50 / 10.00 lakh**
  inside the INR 9�10 lakh framework with a 9.5 target, helper text derived from categories.
- Mountain consistency: `mountainMetrics()` equals the geometry parameters, nominal height
  inside 10�15 ft, and the unresolved width discrepancy still asserted to exist.
- Safety semantics: E-stop latch blocks commands; safety reset refused while moving; safety
  reset clears latch without moving the carrier and keeps the speed preset; Return to home
  travels exactly to s = 0 with brake applied; Reset demo restores IDLE / s = 0 / trips = 0 /
  speed 1�.
- Working principle: exactly 8 steps, every highlighted id exists in the registry, every step
  preset is real.

### 6.3 Browser QA probes added in Phase 2 (all PASS)

| Probe | Assertion |
| --- | --- |
| Rich inspector | name/category/status/classification correct; 16 spec rows incl. *How it works*, *Budget allowance*, *Validation still required*; camera preset `bull`; scene highlight `bull-wheel` |
| Searchable directory | `emergency` ? 2 hits incl. E-stop; `copper` ? 2 hits; multi-term `limit switch` ? 4 hits; category filter `Electrical & safety` ? 4 rows all electrical/safety; clearing restores 40 rows |
| BOM browser | modal opens, exactly 10 categories, totals ?9.00 L / ?9.50 L / ?10.00 L, framework verdict `INR 9�10 L ?`, 10 status notes |
| Working principle | Next starts at *Step 1 of 8* (motor preset, mode `principle`, dot 0); seven more Next clicks reach *Step 8 of 8* with Next disabled; Exit returns to `realistic` |
| Dimensions mode | mode `dimensions`, dimension group visible, screenshot captured |
| Exploded view | slider at 60 % ? `viewer.explode === 0.6`; back to 0 ? exact restore `0` |
| Isolate | mountain hidden + label change; second click restores |
| Extra presets | Isometric, Front, Side, Return wheel, Cargo close-up, Terminations all reached |
| Return to home | s 7.67 m ? 0.000 m, brake applied, arrival reported |
| Reset demo | speed 4� mid-run ? after reset: s = 0, phase IDLE, trips 0, speed 1� |
| Regression probes | invalid-command guard, E-stop latch + HUD disabling, safety reset, presets, keyboard `T`/`3`, orbit/zoom/pan, technical mode, auto demo, notes modal � all still PASS |

### 6.4 Screenshot set (27 files in `docs/screenshots/`)

Phase 1 set (01�10, refreshed) plus Phase 2: `06b-inspector-bull-wheel.png`,
`11-bom-browser.png`, `12-principle-step1.png`, `13-principle-step8.png`,
`14-dimensions.png`, `15-exploded.png`, `16-isolate.png`, `17-preset-terminations.png`,
and the full `report.json` with every probe value.
