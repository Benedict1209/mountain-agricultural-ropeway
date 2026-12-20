# Test & acceptance checklist — recorded results

**Project:** Mountain Agricultural Goods Ropeway — interactive 3D prototype
**Recorded:** 16 December 2026, evening session (Phase 1/2); Phase 3A final run 18 December 2026; Phase 3B final run 20 December 2026
**Workspace:** `C:\Hardware Project\mountain-ropeway`

> **Note on scope.** Sections 1–6 preserve the Phase 1 and Phase 2 sign-off records (50 tests,
> 27 screenshots, 40 registry entries at those points). Section 7 and the Phase 3A remediation
> section preserve the Phase 3A records (66 tests in 5 files / 32 screenshots, then 89 tests in
> 6 files / 36 screenshots / 30/30 QA gates). The **current final results for the Phase 3B
> mechanical-refinement build** are at the end of this file under **Phase 3B final verification**:
> 118 tests in 7 files, 31/31 geometry checks, 53 PNG files, 36/36 QA gates, 7/7
> production-surface gates, 0 console lines, BOM totals unchanged.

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
| Full browser-QA log (final run) | `docs/screenshots/qa-log.txt` — **stale intermediate Phase 3B transcript; carries a notice only.** Use the structured files below. |
| Browser-QA gate results (current) | `docs/screenshots/qa-gates.json` (36/36 gates true) |
| Browser-QA structured report (current) | `docs/screenshots/report.json` (travel 10.057050 m) |
| Production-surface gate (current) | `docs/screenshots/prod-gate.json` (7/7 gates true) |
| Screenshots (current) | `docs/screenshots/` — 53 PNG files (39 numbered, 10 `07-preset-*`, 4 responsive) |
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

## 6. Phase 2 verification (Phase 2 sign-off; superseded for current counts by §7)

### 6.1 Automated checks

| Check | Command | Result |
| --- | --- | --- |
| Typecheck | `npm run typecheck` (`tsc --noEmit`) | **PASS** — 0 errors |
| Unit tests | `npm run test` (`vitest run`) | **PASS** — 50 / 50 in 4 files: `geometry` 11, `simulation` 12, `terrain` 5, `phase2` 22 |
| Production build | `npm run build` (`tsc --noEmit && vite build`) | **PASS** — `dist/index.html` 19,365 B, `assets/index-BV1F3-l4.js` 790,766 B, `assets/index-Ds0AMMUk.css` 20,140 B, `favicon.svg` 549 B |
| Doc generation | `node scripts/gen-docs.mjs` | **PASS** — 3 documents regenerated from source |
| Browser QA | `node scripts/qa-cdp.mjs http://127.0.0.1:4173/ docs/screenshots` | **PASS** — all probes true, **0 console lines**, 27 screenshots |

### 6.2 New Phase 2 unit tests (`tests/phase2.test.ts`, 22 tests)

- Registry completeness: every entry fully populated (function, principle, material,
  advantages, disadvantages, validation), unique ids, resolvable BOM links, budget text
  derived (not hard-coded), mandatory components present (`limit-switches`,
  `emergency-stop`, `earthing`, `machine-guards`, `vfd`…), no `vfd-note` placeholder,
  search across full entries, modelled components have scene selectors.
- BOM: 10 ordered categories with low = target = high, totals **9.00 / 9.50 / 10.00 lakh**
  inside the INR 9–10 lakh framework with a 9.5 target, helper text derived from categories.
- Mountain consistency: `mountainMetrics()` equals the geometry parameters, nominal height
  inside 10–15 ft, and the unresolved width discrepancy still asserted to exist.
- Safety semantics: E-stop latch blocks commands; safety reset refused while moving; safety
  reset clears latch without moving the carrier and keeps the speed preset; Return to home
  travels exactly to s = 0 with brake applied; Reset demo restores IDLE / s = 0 / trips = 0 /
  speed 1×.
- Working principle: exactly 8 steps, every highlighted id exists in the registry, every step
  preset is real.

### 6.3 Browser QA probes added in Phase 2 (all PASS)

| Probe | Assertion |
| --- | --- |
| Rich inspector | name/category/status/classification correct; 16 spec rows incl. *How it works*, *Budget allowance*, *Validation still required*; camera preset `bull`; scene highlight `bull-wheel` |
| Searchable directory | At Phase 2 sign-off: `emergency` → 2 hits incl. E-stop; `copper` → 2 hits; multi-term `limit switch` → 4 hits; category filter `Electrical & safety` → 4 rows; clearing restored 40 rows. **After Phase 3A** registry addition: `emergency` → 3 hits (incl. simulated overspeed protection), category filter 5 rows, clearing restores 41 rows — see §7.3 |
| BOM browser | modal opens, exactly 10 categories, totals ?9.00 L / ?9.50 L / ?10.00 L, framework verdict `INR 9–10 L ?`, 10 status notes |
| Working principle | Next starts at *Step 1 of 8* (motor preset, mode `principle`, dot 0); seven more Next clicks reach *Step 8 of 8* with Next disabled; Exit returns to `realistic` |
| Dimensions mode | mode `dimensions`, dimension group visible, screenshot captured |
| Exploded view | slider at 60 % ? `viewer.explode === 0.6`; back to 0 ? exact restore `0` |
| Isolate | mountain hidden + label change; second click restores |
| Extra presets | Isometric, Front, Side, Return wheel, Cargo close-up, Terminations all reached |
| Return to home | s 7.67 m ? 0.000 m, brake applied, arrival reported |
| Reset demo | speed 4× mid-run ? after reset: s = 0, phase IDLE, trips 0, speed 1× |
| Regression probes | invalid-command guard, E-stop latch + HUD disabling, safety reset, presets, keyboard `T`/`3`, orbit/zoom/pan, technical mode, auto demo, notes modal — all still PASS |

### 6.4 Screenshot set at Phase 2 sign-off (27 files in `docs/screenshots/`)

Phase 1 set (01–10, refreshed) plus Phase 2: `06b-inspector-bull-wheel.png`,
`11-bom-browser.png`, `12-principle-step1.png`, `13-principle-step8.png`,
`14-dimensions.png`, `15-exploded.png`, `16-isolate.png`, `17-preset-terminations.png`,
and the full `report.json` with every probe value.

---

## 7. Phase 3A verification (final run — two-track-rope / two-cart prototype)

**Recorded:** 18 December 2026. Branch `phase-3a-dual-cart` (uncommitted at time of writing;
no commit, push, deploy or Phase 3B work performed).

### 7.1 Automated checks

| Check | Command | Result |
| --- | --- | --- |
| Typecheck | `npm run typecheck` (`tsc --noEmit`) | **PASS** — 0 errors |
| Unit tests | `npm run test` (`vitest run`) | **PASS** — **66 / 66** in 5 files: `terrain` 5, `simulation` 12, `phase2` 22, `dualCart` 12, `geometry` 15 |
| Production build | `npm run build` (`tsc --noEmit && vite build`) | **PASS** — 25 modules, built in 2.52 s; `dist/index.html` 23.48 kB (gzip 6.68), CSS `assets/index-B11xNZfg.css` 21.29 kB (gzip 5.34), JS `assets/index-S5teaCTB.js` 804.41 kB (gzip 218.22) |
| Doc generation | `node scripts/gen-docs.mjs` | **PASS** — `ENGINEERING_COMPONENT_REPORT.md` (41 entries), `MATERIAL_SELECTION_REPORT.md`, `BILL_OF_MATERIALS.md` regenerated; BOM totals remain **Low ₹9.00 L / Target ₹9.50 L / High ₹10.00 L** with zero Phase 3A BOM lines |
| Browser QA | `node scripts/qa-cdp.mjs http://127.0.0.1:5180/ docs/screenshots` | **PASS** — exit 0, all probe flags true, **0 console lines**, **32 screenshots** against production preview |

Selected geometry output from the final Vitest run:

```text
wraps: bull 155.2deg return 180.0deg guideA 57.4deg guideB -32.6deg loop 32.57m
PASS bull-radius-matches-lane: bull R 0.450 m vs lane 0.450 m
PASS return-radius-matches-lane: return R 0.450 m vs lane 0.450 m
PASS guide-b-return-tangent: guide B v 0.610 m vs lane+guideR 0.610 m
PASS bull-wrap: 155.2 deg
PASS return-wrap: 180.0 deg
PASS guide-a-wrap: 57.4 deg (CCW)
PASS guide-b-wrap: -32.6 deg (CW)
PASS closed-loop-turning: total signed wrap 360.0 deg (must be +360)
PASS carry-leg-straight: v -0.4500 -> -0.4500, u 0.00 -> 14.80
PASS return-leg-straight: v 0.4500 -> 0.4500, u 14.80 -> 1.00
PASS parallel-track-lanes: two stationary parallel ropes at v = -0.450 and +0.450 m (separation 0.900 m)
PASS track-rope-clears-wheels: normal offset 0.380 m clears axial stack 0.050 m by 0.331 m
PASS lower-stop-clear-of-guides: stop u 1.80 m vs guide B outer edge 1.16 m
PASS upper-stop-inside-return-wheel: stop u 13.80 m vs return wheel 14.80 m
PASS sag-starts-beyond-guides: sag start u 1.90 m vs guide B outer edge 1.16 m
PASS guides-separated: guide centres 0.50 m apart, need 0.32 m
PASS guide-a-clear-of-bull: 0.74 m vs 0.61 m
PASS guide-b-clear-of-bull: 1.17 m vs 0.61 m
PASS bull-wheel-clears-deck: wheel underside z 1.17 m vs deck 0.90 m
PASS travel-length: 12.01 m of carrier travel per lane
PASS lower-basket-above-deck: basket floor 1.65 m vs deck 0.90 m
PASS upper-basket-above-deck: basket floor 3.64 m vs deck 3.00 m
```

### 7.2 Unit-test coverage (`geometry` 15, `dualCart` 12)

- `tests/geometry.test.ts` (15, up from 11): incline consistency; matching wheel radii/lane
  offset; total signed turning 360°; mixed-sense topology (CW guide B, CCW guide A); straight
  carry lane A at `v = −laneOffset`; straight lane B at `v = +laneOffset` spanning travel;
  both lanes parallel with identical normal offset/sag; a different wheel-radius/lane-spacing
  parameter set solved coherently; signed arcs and point tangents consistent with travel
  direction; non-self-intersection; axial track-rope clearance from wheel discs; zero sag
  outside the free span; all structural checks; monotonic travel parameterisation on both
  lanes; guides on the positive-v side only.
- `tests/dualCart.test.ts` (12): starts with cart A lower / cart B upper; `sB = travelLength − s`
  on every step; cart B opposite motion and exact terminal swap; both cart wheel angles from
  their own lane travel; damped swing simulated on both carts within clamp; no overspeed trip
  at any speed preset including the 4× demo; monitored speed is unscaled nominal speed;
  injected runaway trips, brakes to rest, latches and blocks drive commands; injected runaway
  still trips at 4×; safety reset refused while overspeed braking is in progress; service stop
  clears fault injection before any trip; `resetDemo` clears overspeed and E-stop state and
  re-parks both carts.
- Existing `simulation` (12), `phase2` (22) and `terrain` (5) tests remain green.

### 7.3 Browser QA probes added/updated in Phase 3A (all PASS)

| Probe | Observed in final run |
| --- | --- |
| Two stationary track ropes | `track-rope` and `track-rope-b` both present with strand maps and separate geometry; both texture offsets remain **0** before and after motion; haul-rope offset advances (0.0019 → 0.0433) |
| Wheel/guide rotation | guide A and guide B quaternions both change during travel with mirrored local Y (opposite sense); guide axes align with the plane normal `[−0.1655, 0.9862, 0]`; trolley wheel deltas **−11.289 / +11.289 rad** (opposite spin) |
| Dual-cart midpoint | `sA = 6.036 m`, `sB = 5.971 m`, sum **12.007 m = travelLength**; cart-centre separation **0.902 m** (lateral Δz = −0.900 m); HUD Cart A “On line · Uphill ▲”, Cart B “On line · Downhill ▼” |
| Cart construction | two `trolley-wheel` meshes per cart, placeholder `retainer-plate` present on both carts; Cart A at scene z = +0.45, Cart B at −0.45 |
| 4× speed preset | 4× run does not trip supervision (`overspeedLatched: false`, `overspeedTripCount: 0`); runs to the upper terminal; HUD monitored speed at capture 0.28 m/s (inside 1.2 m/s actual decel envelope / 4) |
| Terminal swap | upper arrival: `sA = 12.007`, `sB = 0.000`, speed 0, brake applied, trips 1; downhill lower arrival: `sA = 0.000`, `sB = 12.007`, speed 0, brake applied, trips 2; no overspeed trips |
| Overspeed fault injection | at 1×, clicking **Simulate overspeed**: `FAULT`, `overspeedLatched: true`, `overspeedTripCount: 1`, brake applied, HUD state “Overspeed fault — braking”, overspeed “TRIPPED · 1 trip”, live pill “OVERSPEED”, `btn-reset` enabled; all drive buttons (`btn-start`, `btn-up`, `btn-down`, `btn-stop`, `btn-auto`, `btn-fault-overspeed`) disabled |
| Fault latch & recovery | settles at `sA = 1.276 m` (`sB = 10.731 m`), speed 0, still latched; direct `uphill`/`start` controller commands ignored at the same position; `Safety reset` → `STOPPED`, `overspeedLatched: false`, trip counter retained at 1, HUD “Armed · 1 trip” |
| New presets | 18-preset order ends `…,terminations,cartA,cartB`; screenshots `17a-preset-cart-a.png`, `17b-preset-cart-b.png` |
| Regression probes | all prior flags true: invalid-command guard, E-stop latch + HUD disabling + direct-command blocking, safety reset, inspector (`inspectorOk`), directory (`directoryOk`), keyboard `T`/`3`, orbit/zoom/pan, technical mode, auto demo progression, Notes modal, BOM browser, principle tour, dimensions, exploded view, isolate, Return to home, Reset demo |
| Directory after 41-entry registry | `emergency` → 3 hits (VFD, simulated overspeed protection, E-stop); `copper` → 2; fuzzy → 4; category `Electrical & safety` → 5 rows all electrical/safety; clearing restores **41** rows |
| BOM browser | unchanged: 10 categories, summary Low ₹9.00 L / Target ₹9.50 L / High ₹10.00 L, verdict `INR 9–10 L ✓`, 10 status notes |
| Console | **0 lines** during the complete run |

### 7.4 Screenshot set (32 PNG files in `docs/screenshots/`)

Phase 1 and Phase 2 screenshots refreshed against the Phase 3A build (01–10, 06b, 11–17),
plus Phase 3A additions:

- `17a-preset-cart-a.png` — Cart A tracking preset
- `17b-preset-cart-b.png` — Cart B tracking preset
- `18-dual-cart-midpoint.png` — both carts passing at the travel midpoint on parallel lanes
- `19-fault-overspeed-braking.png` — overspeed fault latched, emergency braking in progress
- `20-fault-overspeed-latched.png` — fault settled and latched until Safety reset

`report.json` and `qa-log.txt` were regenerated by this run and include the Phase 3A fields
(`positionB`, `overspeedLatched`, `overspeedTripCount`, `faultInjection`, `hudPositionB`,
`hudOverspeed`, `hudCartAStatus`, `hudCartBStatus`, `trolleyWheelAngleB`) and probe objects.

### 7.5 Assumptions, limits and deferred Phase 3B items

- Geometry is illustrative kinematic geometry only: pitch radius 0.45 m = lane offset 0.45 m,
  guide radius 0.16 m, track normal offset 0.380 m, sag 0.12 m, wheel radius 0.12 m,
  wheelbase 0.38 m and retention keeper dimensions (`gap 0.03`, `thickness 0.016`,
  `width 0.05 m`) are `ILL/ENG` scene values, not hardware specifications.
- The retention geometry is explicitly a placeholder; final offset retention guide-wheel
  detail requires mechanical confirmation (Phase 3B).
- Overspeed protection is a simulation-only software monitor with debug fault injection; no
  mechanical governor, overspeed counterweight, independent brake hardware or certification
  is modelled or implied.
- Support-wheel (“transformer-style”) linkage remains undefined (`UNC`), not separately
  modelled and with no BOM line.
- Payload per cart vs payload for the whole system is unresolved (`UNC`); no payload number
  is asserted and no engineering ratings/certifications were invented.
- BOM was not changed by Phase 3A: no new lines, no invented cost allowances, High total
  remains exactly **₹10.00 L**.
- Browser QA still runs on headless Edge software WebGL; no real-GPU frame rate was measured.
- Phase 3B items (final wheel/gauge figures, retention guide-wheel detail, counterweight
  coupling/travel, support-wheel linkage, payload-per-cart clarification, final BOM
  re-baseline) were **not** started.

---

## Phase 3A remediation verification (current run, supersedes the counts above)

The rows above describe the earlier Phase 1/2 run and are kept as history. Everything below was
re-executed after the Phase 3A audit remediation (H1-H6, M1-M10, Lows).

### Commands and results

| Check | Command | Result |
| --- | --- | --- |
| Type check | `npx tsc --noEmit -p tsconfig.json` | clean |
| Unit/integration tests | `npx vitest run` (x3, flake check) | **89 passed / 89**, 6 files, all three runs identical |
| Production build | `npm run build` | success, `dist\` regenerated |
| Browser QA gate | `node scripts/qa-cdp.mjs "http://127.0.0.1:5180/?qa=1" docs/screenshots` | **30/30 gates PASS**, 0 console lines |
| Harness can fail | `node scripts/qa-cdp.mjs --self-test` | exits **1** with an injected failure (by design) |
| Production surface gate | `node scripts/prod-gate-qa.mjs http://127.0.0.1:5180 docs/screenshots` | **7/7 PASS** |
| Docs regeneration | `node scripts/gen-docs.mjs` | 3 documents rewritten from source; BOM totals unchanged |

### What the browser gates prove

`qa-cdp.mjs` is now a real gate: every probe is a named assertion, a single failed assertion or a
single console line makes the process exit non-zero, and the run prints `QA GATE: n/n checks
passed`. Evidence per gate: `docs/screenshots/qa-gates.json`, `docs/screenshots/report.json`,
full transcript `docs/screenshots/qa-log.txt`.

| Gate | Evidence in this run |
| --- | --- |
| Viewer rendered | draw calls 854, triangles 279 922 |
| Dual cart midpoint | lane separation 0.903 m, `s_A + s_B = travelLength` |
| Speed preset | 4x run completes with no false overspeed trip |
| Terminal stops | upper and lower arrivals at travel ends, 0 overspeed trips |
| E-stop | latches, blocks drives, safety reset only at rest |
| Overspeed | trips once; screenshot at the first latched braking frame with the sim clock frozen while the HUD paints `Overspeed fault — braking` (3.59 / 8.42 m, v = 0.38 m/s); reset clears latch |
| Reset demo | refused while moving (message asserted), accepted at rest and restores the initial state |
| Dialog accessibility | `inert` background, focus moved inside, Tab wraps, Escape restores focus |
| Space activation | handled as stop only when focus is not on a button/link |
| Responsive | 390x844, 430x932, 834x1194, 1366x768, 1440x900, 1600x950, 1920x1080: no horizontal overflow; mode, speed, auto and quality controls visible inside the viewport; desktop cart readouts fully on screen; drawers open inside the viewport and are mutually exclusive |
| Disposal | 431 geometries, 17 textures, 21 labels before `viewer.dispose()`; **0 / 0 / 0** after, canvas removed |

`prod-gate-qa.mjs` proves the deployed surface: without `?qa=1` / `?debug` there is no
`window.ropewayViewer`, no fault-injection button and no overlay; with `?qa=1` the handle and the
QA button exist; with `?debug` the diagnostic overlay appears. Evidence:
`docs/screenshots/prod-gate.json`.

### Screenshot set (36 PNGs)

Existing images were regenerated only after the gates passed. New or re-taken for Phase 3A:

- `18-dual-cart-midpoint.png` - both carts at mid-span, grip following the sagged track-rope plane
- `19-fault-overspeed-braking.png` - first latched frame with active braking (v > 0)
- `20-fault-overspeed-latched.png` - latched fault state
- `17a-preset-cart-a.png`, `17b-preset-cart-b.png` - the two cart presets
- `20-mobile-390x844.png`, `20-mobile-430x932.png`, `21-tablet-834x1194.png`,
  `22-desktop-1366x768.png` - responsive evidence with the control bar and an open drawer

### Residual items (unchanged or explicitly out of scope)

- Dependency audit: 1 moderate (`@vitest/mocker`) + 2 critical (`vitest`, `tinypool`) advisories on
  the **test-only** toolchain; the only fix is a semver-major vitest upgrade, so `npm audit fix
  --force` was **not** run. `three` (the runtime dependency) is clean.
- Browser QA runs on headless Edge software WebGL; no real-GPU frame rate was measured.
- Dual-cart hardware implied by Phase 3A is disclosed as **uncosted**; the Phase 2 BOM totals
  (rupee 9.00 / 9.50 / 10.00 lakh) are unchanged and were not re-baselined.
- (Phase 3A record) Phase 3B items were not started in Phase 3A; Phase 3B is now complete and recorded in the final section at the end of this file.

### Independent re-audit residuals (R1–R6, Q1–Q12)

A second independent review pass found residual defects after the first remediation. All
confirmed defects were fixed and re-verified (details and per-item evidence in
`docs/REMEDIATION_LEDGER.md`):

- **Simulation (R1–R6):** reset guards now compare monitored speed at every preset (0.5×
  refused at 0.019 m/s; 4× accepted at 0.0075 m/s); overspeed arrival message no longer claims
  a speed threshold was exceeded; non-finite `dt` is ignored; `elapsed` is documented as
  unscaled wall time; remaining tautological tests replaced with literal expectations and a real
  shared `haulRopeFlowOffset` helper; M1 dwell wording corrected to accepted commands only.
- **Scene/UI/a11y (Q1–Q12):** `#btn-quality` restored and gated at narrow widths; desktop cart
  readouts moved to the panel top and gated on-screen; orphan narrow speed header hidden;
  `aria-pressed` added to the principle-run toggle; reduced-motion snaps the JS camera and cancels any in-flight tween; panel
  preset DOM order guarded by a test; grip/grip-arm removed from explode targets; screenshot 19
  now frozen at active braking with the HUD painted ("Overspeed fault — braking").
- **Accepted limitations:** footer Notes link hidden at ≤940 px (topbar Notes opens the same
  dialog); E-stop/drive controls one drawer tap away at ≤940 px; label overlap/sign clearance
  heuristic with no browser overlap assertion; label nudging still runs under reduced motion;
  marker tiling rounded to 18 tiles (0.5%); headless SwiftShader WebGL cannot measure real-GPU
  FPS; 1 moderate + 2 critical `npm audit` advisories remain in the test-only toolchain.

A final read-only verification audit confirmed these fixes; its four Low documentation/cosmetic
items were fixed (README screenshot count 36, scope pointer to this final section, current midpoint
row 0.903 m, reduced-motion snap clears an in-flight tween), then typecheck, tests, build, QA gate
and prod gate were re-run.

Final counts after these fixes: **89 / 89 tests** in 6 files (`regressions.test.ts` 23),
**build** `index.html` 26.67 kB / `index-BcYuLLfx.js` 809.72 kB (gzip 219.97) /
`index-DA7p_NEE.css` 23.25 kB (gzip 5.78), **QA gate 30/30**, **prod gate 7/7**,
`--self-test` exit 1, **36 screenshots** (Phase 3A).

---

## Phase 3B final verification (20 December 2026, current build)

Branch `phase-3b-mechanical-refinement` (based on `fea640b` = Phase 3A = `main`). **No commit, push, merge or deploy.** Full record: `PHASE_3B_FINAL_REPORT.md`.

### Commands and results

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | **clean** (0 errors) |
| `npx vitest run` | **118/118 pass, 7 files** (`phase3b.test.ts` 19/19) |
| `.tmp/verify3b.ts` geometry probe | **31/31 `geometryChecks()` PASS**, 3-state clearance scans, zero hits; worst rope gap 0.0266 m (A rear-wall slat), worst support gap 0.1242 m |
| `npm run build` | **OK** — `dist/assets/index-BYNZ63-h.js` 891.38 kB / gzip 242.31 kB; CSS `index-DxqI1lyA.css` 25.60 kB; built in 2.18 s |
| `node scripts/qa-cdp.mjs "http://127.0.0.1:5180/?qa=1" docs/screenshots` | **36/36 gates PASS**, 0 console lines, 7 responsive viewports PASS (390/430/834/1366/1440/1600/1920) |
| `node scripts/qa-cdp.mjs --self-test` | 0/1, exit 1 (expected: deliberate injected failure) |
| `node scripts/prod-gate-qa.mjs "http://127.0.0.1:5180" docs/screenshots` | **7/7 PASS**, exit 0 |

All commands were run after the final camera-preset edits on the current build. Evidence: `docs/screenshots/qa-gates.json` (36/36), `docs/screenshots/report.json` (travel 10.057050 m), `docs/screenshots/prod-gate.json` (7/7).

### Final geometry values

`lowerStopU = 2.8 m`, `upperStopU = 12.854138 m`, `travelLength = 10.057050 m`, `carrierVerticalTravel = 1.653566 m`, `hangerLength = 0.325 m`, `deckLength = 4.3 m` (lower deck `uA = -1.3 … uD = 3.0`, elevation 0.92 m), upper deck 3.10 m (3.2 × 2.4 m), `hangerSideOffset = 0.1 m`, `basketRigDrop = 0.087 m` (`0.052 + 0.035 m`), stop sag 0.0023 m (lower) / 0.0128 m (upper), basket floors 1.74 m / 3.40 m, built lower basket floor 1.7438 m, lane offset 0.55 m / separation 1.10 m, bull/return pitch radius 0.55 m, six-circle loop length 33.14785955810443 m, 8 guide wheels on 8 individual support assemblies.

### Screenshot review (manual, filename-labelled montages)

- Reviewed montages `m2`–`m8` (covers `12`, `13`, `15`, `16`, `17`, `17a`, `17b`, `19`, `20-fault-latched`, `09`, `10`, `11`, `30`–`35`, `14`, `08`, `07-preset-*`) and full-size `36-payload-counterbalancing-dashboard.png` and `37-estop-gravity-braking.png`. Earlier review covered `m1` (`02`, `03`, `06`, `06b`), `01`, `04`, `05`, `18`, `23`–`29`, `38`, `39`.
- No visual defect found: bull/return wheels are thick spoked rims with grooves, guide wheels sit on individual supports, no floating or clipped parts seen, payload dashboard shows the idealised disclaimer and consistent values, E-stop screenshot shows latched state.
- Downhill routing `28-preset-downhill-routing.png` compared with both stakeholder sketch JPEGs (preserved in repo root): the sketch is a coarse schematic (big bull wheel, two support wheels per side uphill and downhill, “transformer” supports, track rope both sides) without a labelled over/under order; the screenshot shows the four downhill guide wheels on individual supports at the lower station with the rope routed over A1/under A2 and over B1/under B2 as specified by the solved geometry (locked by `geometryChecks()` and tests). No defect found.
- QA-generated screenshots were not regenerated during this review.

### Limitations and open advisories

- Illustrative kinematic prototype only — goods only; **not certified, no validated load capacity, no physical engineering approval**. Payload figures are idealised point-mass estimates.
- Phase 3B hardware remains unpriced; BOM totals stay ₹9.00 / ₹9.50 / ₹10.00 lakh.
- Headless SwiftShader WebGL gives no real-GPU FPS measurement; label overlap suppression is heuristic; mobile ≤940 px controls are one drawer tap away; footer Notes hidden at narrow widths.
- Test-only `vitest`/`tinypool` advisories remain; no dependency upgrade was made (major version required).
- `docs/screenshots/qa-log.txt` is stale and replaced by a notice; the final run transcript was not saved. The structured JSON evidence is current.
- No known open functional bugs.