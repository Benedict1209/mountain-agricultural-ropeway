# BUILD REPORT — Mountain Agricultural Goods Ropeway

**Interactive 3D working prototype — build and handoff report**

| Item | Record |
|---|---|
| Build date | 16 December 2026 (evening session; presentation is 16 December 2026) |
| Workspace | `C:\Hardware Project\mountain-ropeway` |
| Baseline | `MASTER_PROJECT_PLAN.md` — present and unmodified during implementation (136,580 bytes) |
| Deliverable state | Production build current (`dist\` matches source), browser QA passed, documentation complete |
| Safety status | **Illustrative kinematic prototype only — goods only, not certified, not for real hardware, no passenger use** |
| Deployment | Nothing deployed, published, pushed or committed; the workspace is not a git repository |

> This report is written to be read with `docs/test-checklist.md` (item-by-item evidence) and `README.md` (operator instructions). Every number below is either measured in this workspace or explicitly marked as an illustrative parameter / unverified item.
>
> **Phase 3B final update (20 December 2026).** This document is the original 16 December 2026 Phase 1 build record. The Phase 3B revision (branch `phase-3b-mechanical-refinement`, all uncommitted) supersedes the Phase 1/2/3A geometry values below. Final geometry: `lowerStopU = 2.8 m`, `upperStopU = 12.854138 m`, `travelLength = 10.057050 m`, `carrierVerticalTravel = 1.653566 m`, `hangerLength = 0.325 m`, `deckLength = 4.3 m` (lower deck `uA = -1.3 … uD = 3.0`, deck elevation 0.92 m; upper deck elevation 3.10 m, `3.2 × 2.4 m`), `hangerSideOffset = 0.1 m`, `basketRigDrop = 0.087 m` (`0.052 + 0.035 m`), stop sag 0.0023 m (lower) / 0.0128 m (upper), basket floors 1.74 m (lower) / 3.40 m (upper), built lower basket floor 1.7438 m, lane offset 0.55 m / separation 1.10 m, bull/return pitch radius 0.55 m, six-circle loop length 33.14785955810443 m, 8 guide wheels on 8 individual support assemblies. Final verification: 118/118 tests, 31/31 geometry checks, 36/36 browser QA gates, 7/7 production gates, 53 PNG files, `dist/assets/index-BYNZ63-h.js` (891.38 kB, gzip 242.31 kB). Current verified record: [`PHASE_3B_FINAL_REPORT.md`](PHASE_3B_FINAL_REPORT.md). Tables in §12 below are the historical Phase 1 record.

---

## 1. Executive summary

An offline, browser-based, real-time 3D working prototype of a **single-span, reversible bicable agricultural goods ropeway** on a compact artificial mountain was completed for the 16 December 2026 presentation.

**What is ready**

- A procedurally generated 3D scene: mobile artificial mountain with terraces, crops, rocks, path and cut bench; lower loading station with deck and underground-style drive skid; electric motor, coupling, brake disc/caliper, gearbox, vertical shaft, bull wheel; two return-leg guide sheaves; upper unloading station on a battered concrete pier with return wheel and track-rope saddles; fixed track rope with free-span sag; continuous moving haul rope solved as a closed tangent loop; two-roller trolley, kinematic grip, gravity-aligned hanger and a basket carrying agricultural produce.
- A pure TypeScript `SimulationController` as the single source of truth: Start, Uphill, Downhill, Stop, latching Emergency stop, Reset / acknowledge, time-scaling speed presets 0.5× / 1× / 2× / 4×, automatic demonstration, exact terminal stops, reversal only through zero speed and a bounded frame delta.
- HUD and inspection UI: live state / direction / terminal / brake / status message / position (m, ft) / progress / line speed (m/s, ft/min) / bull-wheel rpm / motor-shaft rpm / trips; 13 inspectable components; 10 camera presets; keyboard shortcuts; mouse orbit / zoom / pan; deep links; fullscreen API; Notes & assumptions dialog.
- **Realistic** and **Technical** modes: Technical adds rope colour separation, directional arrows, power/load path overlays, dimension and clearance callouts with automatic label decluttering and leader lines.
- Performance-minded rendering for the ASUS TUF A16 / RTX 4050 laptop (capped pixel ratio, single directional shadow map, instanced/merged static geometry, shared materials, no post-processing), with a Quality toggle / `?quality=low` fallback.

**What was verified in this workspace**

| Check | Result |
|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS** — exit 0, no errors |
| `npm run test` (`vitest run`) | **PASS** — 50 / 50 tests in 4 files (~2.5 s) |
| `npm run build` (`tsc --noEmit && vite build`) | **PASS** — 23 modules transformed, built in 1.79 s |
| Headless-Edge browser QA against the production preview (`scripts/qa-cdp.mjs`) | **PASS** — all scripted steps completed, **0 console lines** |
| `start-demo.bat` live launch | **PASS** — HTTP 200 on `127.0.0.1:4173`, Edge opened the app; port override `4180` also tested |
| Favicon / asset serving | **PASS** — `/favicon.svg` 200 `image/svg+xml`; build references only local assets |

**What is deliberately not claimed**

- No real-GPU frame-rate reading was taken. Browser QA ran on headless Edge with SwiftShader software WebGL; frame rate there is not representative of the RTX 4050.
- No screen recording exists (no recorder or ffmpeg available). The screenshot set in `docs/screenshots/` is the offline fallback.
- Payload, dead weight, motor power/torque, brake torque, gearbox rating, rope tensions, foundation loads, geotechnical data and certification are **not defined** (`null` in the registry).
- The brief's 10–15 ft **mountain width** reference is **unresolved**: the illustrative hill footprint is ≈ 6.7 × 5.9 m (disclosed in the app and this report).
- The reference layout's guide-sheave arrangement was corrected: both sheaves sit on the return leg. P1 gaps remain: 10 of 15 presets; Working Principle and separate Close-up / Exploded modes not built; real-GPU FPS not measured; fullscreen, 3D mesh click-picking and caliper animation not automated.

**Presentation readiness:** the prototype is ready to demonstrate live via `start-demo.bat`, with all limits above stated up front. If the browser or projector fails, `docs/screenshots/` plus `docs/presentation-script.md` provide the fallback.

---

## 2. Deliverables and file map

### 2.1 Required handoff files

| File / folder | State | Purpose |
|---|---|---|
| `README.md` | Present (24 kB) | Presenter-facing guide: launch, controls, shortcuts, camera presets, modes, simulation model, parameter registry, disclosures, architecture, verification and limitations |
| `start-demo.bat` | Present, tested | One-click Windows launcher: checks Node and the build, serves `dist\` on `127.0.0.1:4173`, waits for HTTP 200 and opens Edge (or default browser). Supports `ROPEWAY_PORT` override |
| `docs/test-checklist.md` | Present (20 kB+) | Environment, evidence files, automated test output, browser-QA facts, 45-row plan §34 acceptance checklist, launcher checks, non-claims |
| `docs/presentation-script.md` | Present | 3–5 minute cue sheet with pre-session setup, timeline, short 90-second version, likely Q&A, failure handling |
| `docs/screenshots/` | Present (20 PNGs + `qa-log.txt` + `report.json`) | Final-run evidence and offline fallback: overview, running, arrivals, E-stop, inspector, every camera preset (including Guide sheaves), orbit drag, Technical mode, Auto demo, Notes dialog |
| `BUILD_REPORT.md` | This file | 18-section build, verification and handoff report |
| `MASTER_PROJECT_PLAN.md` | Unchanged | Approved planning baseline (not modified during implementation) |

### 2.2 Application source

| Path | Lines (approx.) | Role |
|---|---:|---|
| `index.html` | 264 | UI shell: top bar, left drive/state/telemetry panel, right camera + components panel, inspector card, footer disclaimer, loading overlay, WebGL fallback, Notes dialog |
| `src/main.ts` | 479 | Composition root: WebGL detection, quality decision, HUD wiring, keyboard shortcuts, modal, deep links, error fallback, `window.ropewayViewer` debug handle |
| `src/styles.css` | 768 | Industrial dark UI, responsive layout, height-adaptive compression, panels, labels, modal |
| `src/types.ts` | 105 | Shared types: `SimState`, `Command`, `Phase`, `Direction`, component/preset/visual-mode types |
| `src/config/parameters.ts` | 211 | Central classified parameter registry; engineering values are `null` |
| `src/config/derived.ts` | 361 | Incline frame, rope-loop instances, travel parameterisation, sag, stop positions, `geometryChecks()` |
| `src/simulation/math.ts` | 69 | Deterministic helpers (clamp, lerp, easing, seeded RNG) |
| `src/simulation/loop.ts` | 247 | Closed haul-loop solver: wrapped circles + exact external tangents |
| `src/simulation/terrain.ts` | 164 | Artificial mountain heightfield, terraces, upper bench mask, maintenance-path centreline |
| `src/simulation/SimulationController.ts` | 508 | State machine, motion profile, swing, auto demonstration, E-stop latch, progress/rpm getters |
| `src/scene/frame.ts` | 60 | Engineering `(x, y, z)` ↔ Three.js `(x, z, −y)` mapping |
| `src/scene/textures.ts` | 300 | Procedural canvas textures (rope strands, metal, produce, labels, sky) |
| `src/scene/materials.ts` | 179 | Shared material library, Realistic/Technical material switching |
| `src/scene/terrainMesh.ts` | 912 | Terrain mesh, ground, terraces, crops, trees, rocks, maintenance path, site sign |
| `src/scene/ropeway.ts` | 998 | Stations, drive train, bull/return wheels, guide sheaves, ropes, trolley (two grooved rollers), hanger, cargo, anchors; per-frame synchronisation from `SimState` |
| `src/scene/Viewer.ts` | 942 | Renderer, lights, shadows, environment, OrbitControls, 10 presets, follow camera, technical overlay, label layout/leader lines, raycast picking |
| `src/ui/components.ts` | 166 | 13-component registry (name, category, classification, purpose, note, focus preset) and `PRESET_ORDER` |
| `src/ui/format.ts` | 22 | Unit formatting at the display boundary (m → ft, m/s → ft/min) |

### 2.3 Tests, tooling and build outputs

| Path | Purpose |
|---|---|
| `tests/geometry.test.ts` (11 tests) | Loop closure, 360° turning, individual wraps, straight carry lane, lane/clearance checks, stop placement, basket clearances, travel parameterisation |
| `tests/simulation.test.ts` (12 tests) | Motion profile, terminal stops, reversal through zero, speed scaling, haul/track rope behaviour, E-stop latch & reset, auto demo, bounded frame delta |
| `tests/terrain.test.ts` (5 tests) | Height band, upper-deck clearance, terrace flats, maintenance path on surface, flat ground away from the hill |
| `scripts/qa-cdp.mjs` | Dependency-free Node CDP driver for headless Edge; default URL `http://localhost:5180/`, default output `docs/screenshots` |
| `public/favicon.svg` | Local brand favicon (549 bytes) |
| `package.json`, `package-lock.json` | Pinned dependencies and lockfile |
| `vite.config.ts`, `tsconfig.json` | `base: './'`, server/preview ports, strict TS config |
| `dist/` | Production build: `index.html`, `favicon.svg`, `assets/index-BfLqLZVj.js`, `assets/index-DmBDdUDN.css` |

Temporary debug artefacts used during development (root `dev-server.log`, `shadow-probe.html`, `scripts/probe.ts`, the `shots/` tree with probe and superseded QA images) were deleted; only `docs/screenshots/` remains.

---

## 3. How to run (presentation laptop and manual commands)

### 3.1 One-click launcher (`start-demo.bat`)

Double-clicking `start-demo.bat` (or running it from a terminal) does the following:

1. Switches to the script folder and checks that `node` is on `PATH`.
2. If `dist\index.html` is missing, runs `npm run build` from the installed `node_modules` (if `node_modules` is also missing it explains that one-time `npm ci` needs internet).
3. Starts `npx vite preview --host 127.0.0.1 --port <port> --strictPort` in a minimised window titled “Ropeway demo server”.
4. Polls `http://127.0.0.1:<port>/` until it answers (≈ 12 s limit) and reports a clear error with override instructions if the port is blocked.
5. Opens Edge at the URL if Edge is installed, otherwise the default browser.
6. Prints how to stop the server (close the minimised server window).

- Default port: **4173**. Override: `set ROPEWAY_PORT=4180` before launching.
- The `dev` script in `vite.config.ts` defaults to port 5173. On the build laptop that port was already occupied by an unrelated application, so browser QA used `vite preview` on port **5180** and the launcher uses **4173**.

### 3.2 Manual commands

```bat
:: one-time setup on a fresh machine (needs internet once)
npm ci

:: static check, unit tests, production build
npm run typecheck
npm run test
npm run build

:: serve the production build locally
npm run preview -- --host 127.0.0.1 --port 4173

:: QA harness against a running preview (optional)
node scripts/qa-cdp.mjs http://localhost:5180/ docs/screenshots
```

Requirements: Node.js 20+ and npm, plus a WebGL2-capable browser (Edge or Chrome). After `npm ci` and `npm run build`, no network connection is required.

### 3.3 Deep links and fallbacks

- `?quality=low` (or `?quality=performance`) forces Performance quality; Quality in the header or <kbd>Q</kbd> toggles High/Performance.
- Starting view: `?preset=<id>` or `#<id>` (e.g. `?preset=motor`, `#mountain`); `?mode=technical` starts in Technical mode; `?debug` shows a render-statistics overlay (draw calls, triangles, shadow).
- If WebGL is unavailable or `Viewer` construction throws, the loading overlay is replaced by a readable message in `#scene-fallback` rather than a blank page.

---

## 4. Stack and architecture

### 4.1 Approved stack (pinned)

| Package | Version | Role |
|---|---|---|
| `three` | 0.187.0 | Direct WebGL rendering (no React / R3F / Drei) |
| `@types/three` | 0.187.0 | TypeScript types |
| `vite` | 7.3.8 | Dev server and production bundler (`base: './'`, target ES2022) |
| `typescript` | 5.9.3 | Strict type checking (`noEmit`, `strict`, unused checks) |
| `vitest` | 3.2.7 | Unit tests (Node environment, no DOM) |

No backend, database, authentication, API, CDN, web font or runtime download exists. All geometry, materials, textures and sky are generated in code at startup.

### 4.2 Data flow and single source of truth

```text
parameters.ts ─┬─► derived.ts / loop.ts / terrain.ts ──► geometry, stops, sag, checks
               │
               └─► SimulationController ◄── Command (Start, Uphill, Downhill, Stop, E-stop, Reset, speed, Auto)
                         │
                         ▼  SimState (position, speed, direction, phase, brake, latch, trips, angles…)
          ┌──────────────┴───────────────┐
          ▼                              ▼
   Viewer per-frame sync           main.ts HUD paint
   • ropeway.applyState(state)     • buttons, state/direction/terminal/brake
   • wheel angles from rope travel • position/progress, speed, rpm, trips
   • haul-rope UV offset           • auto stage, message, toast
   • trolley translation + hanger  • keyboard shortcut actions
   • brake caliper, arrows         • inspector / deep links / modal
```

- `SimulationController` imports only parameters, derived helpers, math and types — no Three.js and no DOM. It can therefore be unit-tested headlessly (and is).
- `Viewer` owns the renderer, scene, camera/controls, modes, labels and raycast picking. Its `onFrame` callback paints the HUD from the same state the 3D scene consumes, so the HUD and scene cannot disagree.
- No mesh builder contains a self-incrementing animation timer. Wheel rotation uses accumulated haul-rope travel from `SimState`; the fixed track rope receives **no** motion update at all.
- `window.ropewayViewer` (Viewer instance) is the only debug/QA handle. Its `sim` property is the live `SimulationController`; software-WebGL QA steps the deterministic simulation with `window.ropewayViewer.sim.update(0.02)` in fixed 0.02 s loops (there is no separate `ropewaySim` global or `advance()` shortcut).

### 4.3 Coordinate and unit conventions

- Engineering coordinates: `+X` uphill (left → right), `+Y` lateral, `+Z` up; all internal lengths in metres, angles in radians, time in seconds.
- Three.js mapping in `frame.ts`: `(X, Y, Z) → (x, z, −y)`.
- Display conversion only at the UI boundary: `1 ft = 0.3048 m`, `m/s × 196.85 → ft/min`.
- One parameter registry (`src/config/parameters.ts`, `as const`); mechanical values are illustrative scene definitions, not specifications.

---

## 5. Parameter registry and classifications

The registry defines the six classification codes required by the plan:

| Code | Meaning |
|---|---|
| `UPR` | User-provided requirement (fixed) |
| `UPA` | User-provided value, approximate |
| `UNC` | Unconfirmed — deliberately **not** resolved or hidden |
| `ILL` | Illustrative digital assumption (scene definition, not hardware) |
| `ENG` | Engineering calculation required before any real build |
| `PVAL` | Professional validation required |

Classifications are recorded against entries and groups in `parameters.ts` doc comments, and surfaced to the user through component cards (`category` and classification tag, e.g. “Drive · ILL”), the Notes dialog and dimension labels. They are not a machine-checked field on every scalar; the only runtime `Classification` type alias is in `parameters.ts`.

### 5.1 Principal registry values

| Group | Parameter | Value | Class |
|---|---|---:|---|
| `site` | Site radius (boundary only, **not** span) | 30.48 m (≈ 100 ft) | UPA |
| `site` | Ground plane extent | 700 m | ILL |
| `mountain` | Centre (X, Y) | (5.0, 0.0) m | ILL |
| `mountain` | Base radii X / Y | 3.35 / 2.95 m (≈ 6.7 × 5.9 m footprint) | ILL, with **UNC** width note |
| `mountain` | Nominal height parameter | 3.35 m (≈ 11.0 ft) | UPA/ILL (inside stated 10–15 ft) |
| `mountain` | Upper bench elevation; centre; radii | 2.80 m; (3.55, 0.10) m; 1.95 × 1.72 m | ILL |
| `terminal.lower` | Station X; deck height; deck length × width; bull centre Z | −11.0 m; **0.92 m** (Phase 3B final; was 0.90 m); **4.3 × 2.4 m** (`uA = −1.3 … uD = 3.0`); **1.70 m** | ILL / UPA |
| `terminal.upper` | Station X; deck elevation; deck length × width | 3.6 m; **3.10 m**; **3.2 × 2.4 m** | ILL |
| `ropeway` | Wheel-centre horizontal span; rise; incline | 14.60 m (47.9 ft); 2.45 m; 9.53° | ILL / derived |
| `ropeway` | Haul-rope lane offset (= bull / return pitch radius) | **0.55 m** (separation 1.10 m) | ILL |
| `ropeway` | Track-rope offset above haul plane; free-span sag | 0.38 m; 0.12 m | ILL |
| `ropeway` | Sag start U; sag end margin | **2.28 m**; 0.70 m | ILL |
| `ropeway` | Lower / upper track-rope saddle U | −1.15 m / span + 1.15 m | ILL |
| `ropeway` | Lower stop U; upper stop margin | **2.80 m**; **1.95 m** (upper stop 12.854138 m) | ILL |
| `rope` | Track / haul rope diameters; marker period; lay period | 24 mm / 12 mm; 1.8 m; 0.09 m | ENG (illustrative sizes) / ILL |
| `drive` | Bull wheel pitch radius; width | **0.55 m**; revolved grooved rim with retaining flanges | ILL |
| `drive` | Guide wheels | **8 wheels**: 4 downhill routing guides D-A1/D-A2/D-B1/D-B2 + 4 uphill zero-wrap rollers U-A1/U-A2/U-B1/U-B2 (r **0.14 m**, `u = 13.3041 / 13.8241`, `v = ±0.69 m`), each on its own fixed support assembly | ILL |
| `drive` | Motor shaft radius / length / body radius; gearbox width × height; gearbox ratio | 0.085 / 0.66 / 0.17 m; 0.30 × 0.28 m; 20 : 1 | ILL (ratio visual only) |
| `drive` | Brake disc radius × thickness; coupling radius | 0.15 × 0.022 m; 0.075 m | ILL |
| `returnWheel` | Pitch radius; width | **0.55 m**; revolved grooved rim with retaining flanges | ILL |
| `trolley` | Wheel radius; wheelbase; frame length × width × height; grip drop | 0.072 m; 0.30 m; 0.46 × 0.20 × 0.19 m; 0.38 m | ILL |
| `carrier` | Pivot drop; hanger length; hanger lateral offset; basket depth / length / width | 0.10 m; **0.325 m**; **0.1 m**; 0.28 / 0.58 / 0.44 m | ILL |
| `carrier` | Swing clamp; damping; effective pendulum length | 5°; 0.32; 0.50 m | ILL |
| `sim` | Nominal speed; accel; decel; emergency decel | 0.30 m/s; 0.25 m/s²; 0.25 m/s²; 2.0 m/s² | ILL |
| `sim` | Speed scales; dwell; max frame delta; swing gain | 0.5 / 1 / 2 / 4; 1.6 s; 0.05 s; 0.55 | ILL |
| `budget` | Combined programme / this project's minimum / target / maximum | ₹15.0 L / ₹9.0 L / ₹9.5 L / ₹10.0 L | UPR (combined) / UPA |
| `engineering` | 13 items: payload, dead weight, motor power, motor torque, brake holding torque, gearbox rating, track-rope tension, haul-rope tension, foundation loads, tower/footing design, slope-stability FoS, wind load, rope certification | **`null`** | ENG / PVAL |

### 5.2 Deliberately undefined engineering values

`engineering.payloadCapacityKg`, `carrierDeadWeightKg`, `motorPowerKw`, `motorTorqueNm`, `brakeHoldingTorqueNm`, `gearboxRatingNm`, `trackRopeTensionKn`, `haulRopeTensionKn`, `foundationLoadsKn`, `towerFootingDesign`, `slopeStabilityFos`, `windLoad` and `ropeCertification` are `null`. No number for any of these appears anywhere in the UI, scene or documentation as a claimed specification. Gearbox ratio 20 : 1 and rope diameters are visual/illustrative only and are labelled as such.

---

## 6. Geometry and haul-loop corrections

### 6.1 Working plane and wheel layout

- Working plane inclined at **9.53°** (atan 2.45 / 14.60). Wheel centres horizontal span 14.60 m, rise 2.45 m, along-plane distance 14.80 m (≈ 47.9 ft between wheel centres).
- **Phase 3B final (supersedes the Phase 1 bullets that follow):** lower bull wheel and upper return wheel R = **0.55 m** with spoked, grooved rims and retaining flanges; **8 guide wheels** r = 0.14 m (4 downhill over/under routing guides + 4 uphill zero-wrap support rollers), each on its own fixed support assembly; haul-rope lanes at ±0.55 m (separation 1.10 m); track ropes at normal offset 0.38 m with 0.12 m sag starting at u = 2.28 m. Carrier travel is **10.057050 m** (`carrierVerticalTravel = 1.653566 m`) from lower stop u = **2.80 m** (stop sag 0.0023 m) to upper stop u = **12.854138 m** (stop sag 0.0128 m). Basket floors 1.74 m / 3.40 m vs decks 0.92 m / 3.10 m, including the 0.087 m basket-rig drop and 0.325 m hanger. Six-circle loop length 33.14785955810443 m.
- *(Phase 1 historical record)* Lower bull wheel: R = 0.30 m; upper return wheel: R = 0.30 m; return-leg guide sheaves: r = 0.16 m.
- Both haul-rope lanes sit at ±0.30 m from the machine centreline. Because each lane is offset by the wheel radius, the straight legs are exact 180° external tangents to the two wheel circles.
- Fixed track rope is offset **0.38 m** above the haul-rope plane at lateral v = −0.30 m, so it clears the wheel rims (wheel half-width shown as 0.037 m in the check text). It is straight except for a **0.12 m cosine-bell sag** over u = 1.90 m → 14.10 m (0.70 m margin before the upper wheel centre); the sag region starts beyond the guide-sheave outer edge (u = 1.51 m).
- Carrier travel was **12.007 m** (samples along the sagging track), from lower stop u = 1.80 m to upper stop u = 13.804 m. The lower stop is 0.10 m before the sag start and the track is straight there; the upper stop lies **inside** the sag region, where the sag has fallen to ≈ 0.0007 m (0.7 mm). Travel is therefore slightly longer than the 12.004 m u-span.

### 6.2 Solved loop results (unit-tested)

| Item | Computed value |
|---|---:|
| Bull wheel wrap | 165.5° |
| Return wheel wrap | 178.9° |
| Guide sheave A wrap | 6.9° |
| Guide sheave B wrap | 8.7° |
| Total closed-loop turning | 360.0° (bull + return + guides) |
| Haul-loop centreline length | 31.52 m (Phase 1); **33.14785955810443 m** (Phase 3B final, 6-circle loop) |
| Carrier travel length | 12.01 m (Phase 1); **10.057050 m** (Phase 3B final) |
| Guide centre spacing | 0.76 m (needs ≥ 0.32 m) |
| Guide A / B clearance to bull wheel | 0.67 m / 1.41 m (vs 0.46 m required) |
| Lower stop clearance from guide B outer edge | stop u = 1.80 m vs outer edge 1.51 m (Phase 1); **stop u = 2.80 m vs routing guide outer edge 1.97 m** (Phase 3B final) |
| Upper stop vs return wheel | stop u = 13.80 m vs return wheel 14.80 m; full margin 1.0 m from end (Phase 1); **stop u = 12.85 m vs return wheel 14.80 m, first support roller inner edge 13.13 m** (Phase 3B final) |
| Track-rope lane vs wheel half-width | v = −0.30 m vs 0.037 m (Phase 1; Phase 3B final: v = ±0.55 m, normal offset 0.380 m clears the 0.072 m axial wheel stack by 0.308 m) |
| Lower basket floor vs lower deck | 1.65 m vs 0.90 m (Phase 1); **1.74 m vs 0.92 m** (Phase 3B final; built cart floor 1.7438 m) |
| Upper basket floor vs upper deck | 3.64 m vs 3.00 m (Phase 1); **3.40 m vs 3.10 m** (Phase 3B final) |

### 6.3 Documented corrections to printed plan figures

1. **Guide sheaves placed on the return leg.** The approved provisional interpretation called for two guide/deflection sheaves. A straight carrier lane tangent to two equal wheels at the same offset cannot wrap an intermediate wheel without a lateral kink, which would break the “grip point equals haul-rope carry-leg point at every s” rule. In the implementation both guide sheaves (r = 0.16 m) are on the **unloaded return leg** at rope-frame centres A(0.60, 0.30) and B(1.35, 0.40), giving real computed wraps of 6.9° and 8.7°. The carry leg remains exactly straight at v = −0.30 m.
2. **Wrap figures recomputed.** The plan's printed approximate wrap figures (≈ 19° for guide sheaves and ≈ 218° for the bull wheel) are not geometrically consistent with its own coordinates and are not used. The solver's values (165.5° / 178.9° / 6.9° / 8.7°; total 360.0°) are reported in the UI, tests and docs.
3. **Equal wheel radii.** The plan's §34 MECH-03 wording expects the return wheel to rotate at ≈ 2× the bull wheel (which would correspond to a smaller return wheel). To keep both lanes at ±0.30 m as true tangents, the return wheel was sized R = 0.30 m equal to the bull wheel. Its computed wrap is 178.9° and its rotation rate equals the bull wheel's. This is a deliberate, disclosed geometric choice; `docs/test-checklist.md` records MECH-03 as “PASS with note”.
4. **Lower-terminal interpretation.** The brief's “3–4 ft lower terminal” is read as the working deck height: deck top at 0.90 m (≈ 2.95 ft), bull-wheel centre at 1.62 m above ground. The plan itself contained conflicting 1.10 m / 0.30 m references; the registry marks 0.90 m as UPA/ILL.

---

## 7. Artificial mountain and agriculture

The artificial mountain is a mandatory, prominent part of the scene and is built as a procedural heightfield (`src/simulation/terrain.ts`), not a primitive or disguised tower.

- **Form and footprint:** elliptical base radii 3.35 m (X) × 2.95 m (Y), centred at engineering (5.0, 0.0) m → footprint ≈ 6.7 × 5.9 m. Polar-grid mesh (148 radial rings × 224 angular segments) with an irregular, multi-lobe height profile and local ridges.
- **Height:** nominal registry parameter 3.35 m (≈ 11.0 ft). The sampled procedural maximum in `tests/terrain.test.ts` (0.05 m grid) is **3.853 m (≈ 12.6 ft) at (5.75, 0.45) m**. The Technical-mode mountain-height tag reads “≈ 3.7 m · 12.1 ft”. All values lie inside the stated 10–15 ft band.
- **Upper bench:** cut bench at elevation 2.80 m centred (3.55, 0.10) m with radii 1.95 × 1.72 m. All five sampled upper-deck terrain points (0.66, 2.50, 0.76, 2.97, 2.55 m) sit below the 3.00 m upper deck elevation. A battered concrete pier carries the upper station to the ground.
- **Terraces and crops:** stepped cultivation terraces with riser walls and terraced approach ground (788 terrace-flat samples in the test grid); leafy crop rows with fruit/leaf instancing on the terraces and the hill’s gentler slopes.
- **Maintenance path:** winding centreline on the terrain surface, verified on the surface along its sampled length.
- **Rock, soil and vegetation:** slope- and patch-driven procedural colouring (grass / dry grass / soil / rock), instanced rock outcrops, terrace riser instancing, low-poly broadleaf trees around the site boundary and on the lower slopes, a site sign, and gently rolling wide ground (700 m extent) fading into fog and the procedural sky.
- **Site radius:** `site.radius` = 30.48 m (≈ 100 ft) is recorded as the site-boundary reference (UPA) and is specifically **not** the ropeway span. **No 100 ft boundary ring is drawn in the scene**; the “Top / site plan” preset is an overhead plan view of the installation and hill footprint.
- **Unresolved width discrepancy (UNC):** the brief also mentioned a 10–15 ft (3.05–4.57 m) mountain width. The 6.7 × 5.9 m numeric footprint exceeds that reference so the hill reads as natural terrain. This is not reconciled; it is stated in the in-app Notes dialog, `parameters.mountain.footprintNote`, the README, the checklist and this report. The stated 10–15 ft height band is met.

Terrain tests (`tests/terrain.test.ts`): (1) heightfield maximum 3.853 m is inside 3.05–4.57 m; (2) upper deck terrain remains below deck elevation + 0.08 m; (3) 788 terrace-flat samples (> 200 required); (4) maintenance path stays on the surface; (5) ground away from the hill is flat (height 0 at three sample points).

---

## 8. Mechanical assemblies

All assemblies are procedural Three.js geometry built in `src/scene/ropeway.ts` and `terrainMesh.ts`; object names (`bull-wheel`, `return-wheel`, `guide-sheave-a/b`, `haul-rope`, `track-rope`, `trolley`, `hanger`, `drive-unit`, `cargo`, `lower-anchor`, `upper-anchor`, etc.) are stable and used by QA, picking and the technical overlay.

| Assembly | Content |
|---|---|
| **Lower terminal** (`terminal.lower`: X = −11.0 m) | Loading deck top at 0.90 m (3.6 × 2.4 m) on a steel frame with legs/braces, access stair, railings, shelter canopy, control pedestal, deck plating, an electrical cabinet, and staged produce (three crates and two sacks). Lighting/technical flags mark it as the lower terminal. |
| **Drive unit** (`drive-unit`) | Concrete plinth under the deck; horizontal electric motor with cooling fins/shroud and visible shaft; coupling; gearbox (visual ratio 20 : 1); vertical output shaft and flange up to the bull-wheel hub; brake disc on the drive line with a caliper whose pads close when the brake is applied; bearing blocks/housings; mounting skid and guards. |
| **Bull wheel** (`bull-wheel`) | Driven sheave with grooved rim, hub, spokes/recesses and shaft, mounted at bull centre z = 1.62 m, tilted to the working plane. Rotates from accumulated haul-rope travel. |
| **Guide / deflection sheaves A and B** (`guide-sheave-a`, `guide-sheave-b`) | Two grooved return-leg sheaves (r = 0.16 m), each on an individual axle bracket mounted to the lower station structure; counter-rotating at haul-travel / 0.16 rad with plane-normal axes. |
| **Upper terminal** (`terminal.upper`: X = 3.6 m) | Unloading deck at 3.00 m (2.8 × 2.4 m) resting on the cut bench and a battered concrete pier reaching ground; access stair/ladder, railings, short shelter canopy, deck details and three staged produce crates. |
| **Return wheel and tensioner carriage** (`return-wheel`) | Undriven(**) grooved sheave R = 0.30 m at z = 4.07 m, carried in a carriage/tensioner frame with guide rails/rod detail and upper structure, rotating with the haul-rope travel. |
| **Track-rope anchors** (`lower-anchor`, `upper-anchor`) | Saddle/anchorage assemblies outboard of both wheel stations (u = −1.15 m and span + 1.15 m) with fixed track-rope termination geometry. |
| **Fixed track rope** (`track-rope`) | Dark, stationary galvanised-strand rope running through both anchor saddles and carrying the trolley; free-span sag 0.12 m; **never** rotated or UV-scrolled. |
| **Moving haul rope** (`haul-rope`) | Closed-loop tube following the solved loop: straight carry leg at the trolley grip, around the bull wheel, along the return leg through guide sheaves A and B, around the return wheel. Textured with moving lay/markers driven by cumulative haul travel; no independent timer. |
| **Trolley and grip** (`trolley`) | Frame aligned to the inclined plane/track tangent: **two grooved rollers** built as lathed profiles (groove bottom at pitch radius 0.072 m, raised flanges, hub) on a 0.30 m wheelbase, axle brackets, body, cross-members and cap; a grip arm with clamp engaging the haul rope 0.38 m below the track rope at the same point as the carry-leg rope sample; a rear cantilever and pivot post carrying the hanger; and a technical-mode travel-arrow cone that flips with direction. Roller spin angle = travel / 0.072 rad. |
| **Hanger and cargo** (`hanger`, `cargo`) | Hanger group counter-rotates by −θ relative to the trolley so the basket hangs vertically; a damped pendulum model adds small lateral swing (clamped to 5°, gain 0.55, effective length 0.50 m) during acceleration/braking. Slatted timber basket with skids, **two produce crates with banding, three sacks and tie-down straps**. |

(**) The return wheel is not driven; its rotation is kinematic, derived from haul-rope travel like every other wheel.

**Component inspector registry (13 entries):** lower terminal & loading deck; upper terminal & return wheel; bull wheel (drive sheave); motor, brake, coupling & gearbox; guide / deflection sheaves; moving haul rope; fixed track rope; trolley & haul-rope grip; hanger & produce basket; track-rope anchors; agricultural mountain & terraces; maintenance path; terrace crops. Each entry has a category, classification tag, purpose text, illustrative note and a focus preset. Clicking a tagged mesh in the scene calls the same `select()` path as clicking the list.

---

## 9. Simulation and state machine

`SimulationController` (508 lines, pure TypeScript) holds all dynamic state.

### 9.1 Motion profile and rules

- Nominal line speed: **0.30 m/s**; acceleration and service deceleration **0.25 m/s²**; emergency deceleration **2.0 m/s²**; dwell **1.6 s**; per-frame simulation delta clamped to **0.05 s**.
- Speed presets **0.5× / 1× / 2× / 4×** are time-scaling only: they scale commanded line speed and hence every wheel speed, haul-rope flow and trip duration together. QA confirmed 1.20 m/s at 4× (HUD 38.2 rpm bull / 764 rpm motor).
- Trapezoidal speed profile with terminal-approach speed capping so the carrier arrives exactly at the stop (no over-travel; travel is clamped to **10.057050 m** in the Phase 3B final build; it was 12.01 m in Phase 1).
- **Start:** arms the drive and selects direction from position — uphill if the carrier is in the lower half of travel, otherwise downhill. **Uphill / Downhill** buttons override direction; if moving the opposite way, speed decelerates to zero **before** the new direction begins (unit-tested). Commands that make no sense (e.g. Downhill at the lower stop) leave the state unchanged and show an explanatory HUD message (“Carrier is already at the lower terminal.”).
- **Stop:** service deceleration to zero, brake applied, state `STOPPED`.
- **Emergency stop:** from any running state, decelerates at 2.0 m/s² to zero, applies the brake and **latches** `ESTOP`. While latched, Start/Uphill/Downhill/Stop/Auto are disabled in the HUD and ignored by the controller. **Reset / acknowledge** is enabled only while latched; it clears the latch and returns to `STOPPED` with the brake applied, **keeping the carrier where it stopped** (see §17 for the checklist deviation note).
- **Auto demonstration:** toggled with the Auto button or <kbd>A</kbd>; runs uphill → dwell → downhill → dwell → repeat, reporting its stage (`toUpper`, `toLower`, etc.) in `autoStage` and on the button. Any manual command, Stop, E-stop or toggling Auto off interrupts it; turning Auto off during motion decelerates under the current direction to a stop.
- **Swing:** basket sway is driven from simulated acceleration with damping and a 5° clamp; it settles to zero at rest.

### 9.2 State phases

Active phases: `IDLE` → (`READY_LOWER` / `READY_UPPER` immediately after Start) → `ACCEL_UP` ↔ `MOVING_UP` ↔ `DECEL_UP` → `UPPER_ARRIVAL` (auto dwell) → `ACCEL_DOWN` ↔ `MOVING_DOWN` ↔ `DECEL_DOWN` → `LOWER_ARRIVAL` (auto dwell) → …; at rest the controller reports `STOPPED` (after Stop, Reset or Auto off) or `ESTOP` (while latched). The full `Phase` union in `src/types.ts` is `IDLE`, `READY_LOWER`, `LOADING`, `ACCEL_UP`, `MOVING_UP`, `DECEL_UP`, `UPPER_ARRIVAL`, `UNLOADING_UP`, `READY_UPPER`, `ACCEL_DOWN`, `MOVING_DOWN`, `DECEL_DOWN`, `LOWER_ARRIVAL`, `STOPPED`, `ESTOP`, `FAULT`; `LOADING`, `UNLOADING_UP` and `FAULT` are declared for completeness but are not entered by the current controller, which holds the auto-demo dwell inside the arrival phase. There is no `READY` phase. The terminal-arrival trip counter increments once per arrival (QA: trips 0 → 1 → 2 → … → 5 across the run).

### 9.3 Synchronisation relationships (all verified by unit tests or QA probes)

Let `p` = carrier position along the straight travel segment, `L_haul` = accumulated haul-rope travel.

| Quantity | Relationship |
|---|---|
| Carrier position `s` | `p`; progress = `s / 12.01`; `ds/dt = v` |
| Bull wheel | angle = `L_haul / 0.30` rad; rotates about the plane-normal-tilted local axis |
| Return wheel | angle = `L_haul / 0.30` rad (equal radius) |
| Guide sheaves A/B | angle = `L_haul / 0.16` rad = 1.875 × bull-wheel angle |
| Motor shaft / coupling / brake disc | motor angle = bull-wheel angle × 20 (visual gearbox ratio) |
| Haul-rope texture | `map.offset.x = L_haul / loopLength` (0.0022 → 0.0452 over 4.5 s at 1× in QA); direction reverses with negative velocity |
| Track rope | no transform, texture-offset or rotation updates anywhere |
| Trolley translation | `trackLocal(u(s))` including track-rope offset; grip point equals carry-leg haul-rope sample at the same `s` |
| Trolley wheels | angle = travel / 0.072 rad (shared helper) |
| Hanger | rotation cancels plane tilt by −θ; world-vertical with damped swing |
| Brake caliper | pad offset follows `brakeApplied` |

QA probe during an uphill run (1× after 4.8 s simulated travel): `bullAngle = 4.750 rad`, `returnAngle = 4.750 rad`, `guideAngle = 8.906 rad`, `motorAngle = 95.0 rad`; world local-Y axes of bull, return and both guide wheels `[-0.1655, 0.9862, 0]`; trolley at `[-7.88, 2.515, 0.3]`; hanger Z-rotation `-0.1496 rad`; haul-texture offset `0.0452`, track offset `0`.

---

## 10. UI, inspection, camera and modes

### 10.1 HUD and controls

- **Top bar:** brand/title, live state pill (STANDBY / RUNNING / E-STOP), **Realistic | Technical** toggle, **Quality: High/Performance**, **Notes**, **Fullscreen**.
- **Left panel — Drive control:** Start; Uphill ▲; Downhill ▼; Stop; Emergency stop (red); Reset / acknowledge (enabled only when latched); speed preset segmented control (0.5×, 1×, 2×, 4×) labelled “time scaling only”; Auto demonstration toggle with current stage. Buttons disable contextually (e.g. Downhill at lower stop, Uphill at upper stop, drive buttons while latched).
- **Left panel — Machine state:** State, Direction, Terminal, Brake, status message, carrier position in metres and feet, progress bar and percent, and simulated telemetry (line speed m/s, line speed ft/min, bull-wheel rpm, motor-shaft rpm, trips). A caption states: “Kinematic figures derived from simulated motion, not hardware ratings.”
- **Right panel — Camera views:** 10 preset buttons in two columns (`Overview`, `Mountain`, `Lower station`, `Upper station`, `Motor / gearbox`, `Bull wheel`, `Guide sheaves`, `Trolley / hanger`, `Follow carrier`, `Top / site plan`), plus `Reset view` and an `Orbit: on/off` toggle.
- **Right panel — Components:** 13-row component list grouped by category; clicking a row selects it, focuses its camera preset, highlights the scene object and fills the inspector card (name, category · classification tag, purpose, illustrative note, and a focus button where applicable). Clicking a tagged part in the 3D scene selects through the same path; clicking empty space clears.
- **Footer:** persistent safety disclaimer (“Illustrative kinematic prototype only. Goods-only. Not certified, not for real hardware, and not for passenger use.”), rope colour legend, unit convention (“1 unit = 1 m · displays ft / m”) and an **Assumptions & budget** link opening the Notes dialog.
- **Notes dialog:** scope, classification key, site/geometry table, **Unresolved width discrepancy**, **Deliberately undefined engineering values**, **Haul-loop engineering correction**, budget allocation, rendering notes and safety boundary. Closable by button, backdrop or Escape.
- **Keyboard shortcuts:** <kbd>U</kbd> uphill, <kbd>D</kbd> downhill, <kbd>Space</kbd> stop, <kbd>E</kbd> emergency stop, <kbd>R</kbd> reset, <kbd>A</kbd> auto, <kbd>1</kbd>–<kbd>9</kbd>/<kbd>0</kbd> presets in panel order, <kbd>T</kbd> mode, <kbd>Q</kbd> quality, <kbd>F</kbd> fullscreen, <kbd>H</kbd> notes, <kbd>Esc</kbd> close dialog / exit fullscreen. Typing in an input is ignored.
- **Responsive and height-aware layout:** compact rules for narrower viewports; under 900 px viewport height panel spacing/font sizes compress; under 720 px the telemetry block hides — all tested at 1600 × 950 window size. At 1600 × 950 the 13-row component list and the inspector heading, classification, purpose and focus controls are visible, but the inspector card's longer note is clipped by the bottom of the scrollable right panel and is read by scrolling inside that panel.

### 10.2 Camera system

- Direct Three.js `OrbitControls` with left-drag orbit, wheel/pinch zoom (`minDistance 1.1 m`, `maxDistance 70 m`), right-drag/two-finger pan, and orbit suspension toggle. Controls are constrained so the target stays above ground and inside the site.
- 10 presets with smooth eased tweens (`Viewer.setPreset`), plus reset. **Follow carrier** and **Trolley / hanger** track the moving trolley target from offset camera positions while still allowing orbit; switching to any other preset exits follow cleanly.
- Deep links `?preset=<id>`, `#<id>`, `?mode=technical`, `?quality=low`, `?debug`.
- Default view shows the complete installation on the hillside; “Top / site plan” is an overhead view of both stations, ropes and hill footprint (no site-boundary ring is drawn).

### 10.3 Realistic and Technical modes

- **Realistic:** natural presentation look — procedural sky and haze, PMREM environment, sun with soft shadows, natural material palette, the two ropes distinguished by diameter/texture/darker vs warmer strand colour.
- **Technical:** brighter, desaturated analysis view. `setTechnicalMode()` switches shared materials; the technical overlay and dimension group become visible. It provides:
  - colour separation of the **fixed track rope** (steel blue) and **moving haul rope** (safety amber), with markers/lay moving along the haul rope in the travel direction and a direction-arrow helper that flips with the real travel direction (never applied to the track rope);
  - power-path and load-path callouts/overlays (motor → coupling → gearbox → shaft → bull wheel; trolley/grip → track rope → anchors);
  - dimension and clearance labels: wheel-centre span **14.60 m · 47.9 ft**, rise **2.45 m · 9.5° working plane**, deck **0.90 m · 3.0 ft**, mountain-height tag **≈ 3.7 m · 12.1 ft** (hard-coded illustrative value consistent with the sampled terrain maximum of 3.853 m / 12.6 ft), rope, terminal, drive and anchor tags;
  - CSS2D labels with automatic **screen-space decluttering** (`Viewer.layoutLabels()`): priority is dimension lines, then primary labels, then small tags; greedy box placement avoids the left/right panels and viewport edges; nudged labels get leader lines and anchor dots in an SVG layer behind the labels. Label state is cleared outside Technical mode.
- **Not built:** a Working Principle guided mode, separate Close-up or Exploded modes, and a 15-preset set. Dimensions and clearance tags are integrated into Technical mode rather than a separate mode. These are reported in `docs/test-checklist.md` (INT-04, INT-11) and §17.

---

## 11. Rendering and performance approach

- **Renderer:** `THREE.WebGLRenderer` with antialias, `powerPreference: 'high-performance'`, ACES Filmic tone mapping (exposure 1.06), `PCFShadowMap`.
- **Pixel ratio:** capped at `min(devicePixelRatio, 1.6)` in High quality and 1.0 in Performance quality.
- **Lighting:** one shadow-casting directional sun with a tight shadow camera (2048 px shadow map in High; 1024 px in Performance), a non-shadow fill directional light, low ambient, PMREM environment generated from a procedural sky texture; scene fog ties the horizon haze to the sky.
- **Geometry and materials:** procedural geometries; shared materials from `materials.ts`; static heavy-repeat elements use `InstancedMesh` (terrace risers, crop leaves/fruit, rocks/outcrops, tree foliage and trunks); some foliage geometry is merged with `mergeGeometries`; rope textures are procedurally generated at startup and shared.
- **No post-processing stack** (no EffectComposer/SMAA/bloom); no runtime texture or model downloads.
- **Quality fallback:** Performance is selected when the URL includes `?quality=low` or `?quality=performance`, when `navigator.hardwareConcurrency < 6`, or when the UA matches mobile/tablet patterns; the user can toggle High/Performance at any time with the header button or <kbd>Q</kbd>. There is no automatic FPS-based switching.
- **Measured render statistics** (from `docs/screenshots/report.json`, High quality, 1600 × 950 headless Edge window):

| View | Draw calls | Triangles |
|---|---:|---:|
| Overview / initial (also Lower station, Top / site plan, most full-scene states) | 532 | 260,286 |
| Mountain | 323 | 246,764 |
| Upper station | 323 | 246,764 |
| Motor / gearbox | 528 | 260,170 |
| Bull wheel | 471 | 256,550 |
| Guide sheaves | 447 | 183,862 |
| Trolley / hanger | 449 | 183,886 |
| Follow carrier | 454 | 183,946 |
| Technical mode (Overview) | 545 | 239,598 |
| Auto demonstration (4×) | 530 | 239,014 |

- **Assessment against plan targets:** triangles are within the plan's ≤ 300k target; **draw calls are above the plan's ≤ 200 target** (323–545 observed). The scene uses many separate procedural sub-meshes for recognisable machinery; reducing calls further (more merging/instancing of station parts) is the main remaining optimisation if real-GPU profiling shows CPU-bound behaviour.
- **Not measured:** real-GPU FPS on the ASUS TUF A16 / RTX 4050. The headless SwiftShader runs are not a valid FPS proxy (software rendering is very slow, requiring deterministic simulation fast-forward in QA). Suitability for the laptop rests on the design measures above, not a measurement. `docs/test-checklist.md` REL-08 is marked PARTIAL for this reason.

---

## 12. Static checks and unit tests

All commands were run from `C:\Hardware Project\mountain-ropeway` with Node v24.16.0.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run typecheck` (`tsc --noEmit`) | 0 | No output errors. Run again after all source edits: PASS. (The only extra lines are npm's `npm notice` banner on stderr, not diagnostics.) |
| `npm run test` (`vitest run`) | 0 | **4 test files passed, 50 tests passed**; durations 2.41–2.56 s in the last runs. `tests/geometry.test.ts` 11, `tests/simulation.test.ts` 12, `tests/terrain.test.ts` 5, `tests/phase2.test.ts` 22 |
| `npm run build` (`tsc --noEmit && vite build`) | 0 | 23 modules transformed, built in 1.79 s (final run) |

### 12.1 Production build contents (final run)

| File | Size | Gzip | SHA-256 (first 16 hex) |
|---|---:|---:|---|
| `dist/index.html` | 14.08 kB (14,084 B) | 4.39 kB | `EF61FCD8F87DCADF` |
| `dist/assets/index-DmBDdUDN.css` | 15.74 kB (15,738 B) | 4.35 kB | `2622E9049616AD79` |
| `dist/assets/index-BfLqLZVj.js` | 667.46 kB (667,458 B) | 175.94 kB | `6523E10331695337` |
| `dist/favicon.svg` | 549 B | — | `2EF446B2DC2CDDBD` |

`dist/index.html` references `./assets/index-BfLqLZVj.js`, `./assets/index-DmBDdUDN.css` and `./favicon.svg` (relative paths because of `base: './'`). The same JS/CSS hashes were rebuilt unchanged after the final browser QA run, so the QA evidence and this final build are the same artefacts.

### 12.2 Printed test evidence (final run)

```text
wraps: bull 165.5deg return 178.9deg guideA 6.9deg guideB 8.7deg loop 31.52m
mountain max 3.853 m (12.6 ft) at 5.75, 0.45
upper deck terrain: 0.66, 2.50, 0.76, 2.97, 2.55 vs deck 3
terrace flat samples: 788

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
```

### 12.3 Test coverage summary

- **`tests/geometry.test.ts` (11):** incline consistency with the wheel-centre coordinates; bull and return radii match the lane offset; closed loop with 360° turning; non-zero sensible wraps on every wheel; guide sheaves on the return side only; straight carry lane at v = −0.30 m; no self-intersection; track rope clears wheel discs; free-span-only sag (zero outside); full `geometryChecks()` list; monotonic travel parameterisation.
- **`tests/simulation.test.ts` (12):** starts parked and braked at the lower terminal; smooth acceleration to nominal speed; bounded acceleration; stops exactly at upper terminal without over-travel; returns and stops exactly at lower terminal; never reverses without passing through zero velocity; service stop; E-stop latch ignores drive commands until reset; speed preset scales travel time; haul rope advances with carrier while track rope stays fixed (texture offset and rotation checks); automatic demonstration completes a full return trip; frame delta bounded against teleport on long stalls.
- **`tests/terrain.test.ts` (5):** genuine hill inside the 10–15 ft band (max 3.853 m); upper terminal deck clear of terrain; terraced ground for crops; maintenance path on the surface; flat ground away from the hill.

Not configured: ESLint/Prettier or any lint gate; no code-coverage report was generated; no browser-based unit/component test framework (Playwright etc.) is installed — browser verification is performed by `scripts/qa-cdp.mjs`.

---

## 13. Real-browser QA (headless Edge via CDP)

### 13.1 Method

- **Harness:** `scripts/qa-cdp.mjs` (dependency-free Node script, 441 lines) launches headless Microsoft Edge (`--headless=new`, `--use-angle=swiftshader --enable-unsafe-swiftshader`, 1600 × 950 window, fresh temporary profile), connects over the DevTools Protocol and drives the **production preview** page at `http://localhost:5180/` (preview bound to `127.0.0.1`).
- **Real interaction:** clicks go through Input.dispatchMouseEvent at the element's bounding-box centre, keys through Input.dispatchKeyEvent, and orbit/zoom/pan through real mouse drag/wheel events on the canvas. HUD text is read back from the DOM.
- **Deterministic timing:** software WebGL frames are slow, so multi-second travel is fast-forwarded by calling `window.ropewayViewer.sim.update(0.02)` in fixed 0.02 s steps, and waits use rendered-frame counts (`waitFrames`) rather than wall-clock sleeps.
- **Evidence:** `docs/screenshots/qa-log.txt` (console log of the final run), `docs/screenshots/report.json` (structured results, render stats, rope-flow probe, orbit test) and 20 screenshots. The script completed with `console lines: 0` (no console errors, warnings or uncaught exceptions).

### 13.2 Observed results (final run)

| Step | Observed (final run) |
|---|---|
| Initial state | `IDLE`, direction none, `s = 0.000 / 12.007 m`, `v = 0.00`, trips 0, brake applied, `estop = false`, mode realistic, HUD “Idle”; screenshot `01-overview-idle.png` |
| Invalid command guard: dispatch `downhill` at lower stop | State unchanged (`IDLE`, `s = 0`); message “Carrier is already at the lower terminal.”; `invalidOk = true` |
| Click **Start** (real button, real animation loop running) | `ACCEL_UP`, uphill, `s = 0.011 m`, `v = 0.07 m/s`, HUD “Accelerating uphill”; screenshot `02-uphill-running.png` |
| Fast-forward +4.5 s simulation | `MOVING_UP`, `s = 1.425 m`, `v = 0.30 m/s`, bull angle 4.75 rad, HUD bull **9.5 rpm**, trips 0, brake released, HUD “Running uphill” |
| Rope-flow probe during motion | Haul texture offset **0.00223 → 0.04520**; track texture has map but offset stays **0**; sim angles bull 4.750, return 4.750, guide 8.906, motor 95.0 rad; wheel axes `[−0.1655, 0.9862, 0]`; trolley `[−7.88, 2.515, 0.3]`; hanger rot Z −0.1496; screenshot `03-uphill-mid.png` |
| Click **4×** and fast-forward +4 s | `MOVING_UP`, `s = 4.980 m`, `v = 1.20 m/s`, bull angle 16.60 rad, HUD **38.2 rpm** (motor-shaft HUD reads **764 rpm** at 4× in `09-auto-demo.png`) |
| Upper arrival | `UPPER_ARRIVAL`, `s = 12.007 m` (travel end), `v = 0.00`, trips **1**, brake applied, HUD “Upper terminal arrival”; `stopped exactly at travel end: true`; screenshot `04-upper-arrival.png` |
| Click **Downhill**, fast-forward to lower stop | `LOWER_ARRIVAL`, `s = 0.000 m`, `v = 0.00`, trips **2**, brake applied, HUD “Lower terminal arrival”; `stopped exactly at lower end: true`; screenshot `05-lower-return.png` |
| Click **Uphill**, let it accelerate (0.878 m at 0.66 m/s), click **Emergency stop**, fast-forward 1.6 s | After 1.6 s: `ESTOP`, direction none, carrier braked from 0.878 m to **0.988 m** and held at zero speed (not teleported), trips 2, brake applied, `estop = true`, HUD “Emergency stop”; screenshot `06-estop.png` |
| While latched: HUD disabled flags and direct dispatch of uphill then Start, +3 s sim | `btn-start`, `btn-up`, `btn-down`, `btn-stop`, `btn-auto` all `disabled = true`; state stays `ESTOP`, `s = 0.988`, `v = 0`, trips 2; `latchHolds: true` |
| Click **Reset / acknowledge** | `STOPPED`, `estop = false`, brake still applied, trips 2, `s = 0.988` retained, HUD “Stopped”; `reset cleared latch: true` |
| Component inspector: click **Bull wheel (drive sheave)** in list | Inspector card shows name, “Drive · ILL”, purpose with 165.5° wrap, note, focus button visible; one active list row; camera preset switches to **bull**; `inspectorOk = true`; screenshot `06b-inspector-bull-wheel.png` |
| Click all 10 camera preset buttons | Each returns the same stopped state without error; screenshots `07-preset-*.png` for Mountain, Lower station, Upper station, Motor / gearbox, Bull wheel, Guide sheaves, Trolley / hanger, Follow carrier, Top / site plan (the tenth button, Overview, is covered by the main views); then Overview |
| Keyboard: <kbd>T</kbd>, <kbd>T</kbd>, <kbd>3</kbd> | mode technical → realistic; preset `lower` and its button active; `keyboardOk = true` |
| Real canvas interaction | Left-drag orbited camera `[-14.2, 6.9, 22] → [-22.172, 3.297, 15.938]` (target unchanged); wheel zoom changed camera–target distance **25.318 → 21.64 m** (camera `[-20.909, 2.09, 11.407]`); right-drag pan moved target `[-2.4, 1.75, 0.2] → [-2.059, 1.98, 0.801]`; `orbitTest.dragMoved / zoomChangedDistance / panMovedTarget = true`; screenshot `07-preset-orbit-drag.png` |
| Click **Technical** | mode `technical`, HUD unchanged; 545 draw calls / 239,598 triangles; screenshot `08-technical.png` (labelled overlay and leader lines; panel layout intact) |
| Click **Auto demonstration**, fast-forward +8 s and +53 s (4× preset still active) | +8 s: `MOVING_UP`, `s = 7.828 m`, `v = 1.20 m/s`, `bullAngle = 106.14 rad`, HUD 38.2 rpm, trips 2, stage `toUpper`; +53 s: `MOVING_DOWN`, `s = 7.663 m`, `v = −1.20 m/s`, `bullAngle = 214.61 rad`, HUD 38.2 rpm, trips **5**, stage `toLower`; screenshot `09-auto-demo.png` |
| Switch Auto off during descent | `DECEL_DOWN`, `s = 7.064 m`, `v = −1.175 m/s`, `bullAngle = 216.61 rad`, HUD 37.4 rpm, stage `none`, auto button off; trips 5 |
| Click **Notes**, screenshot, close | Modal opened (`modalOpen = true`); screenshot `10-notes.png` |
| Console for whole run | **0 lines** |

### 13.3 Screenshot review

The final screenshots were opened and inspected at full resolution: `01-overview-idle.png` (layout fits at 1600 × 950; both panels show full content; footer disclaimer and both rope legend entries visible), `08-technical.png` (labels decluttered around both panels with leader lines; most labels legible; technical overlay matches the description), `07-preset-guide-sheaves.png` (close-up of the two return-leg sheaves with the haul rope routed around them), `09-auto-demo.png` (HUD shows Running downhill, 1.20 m/s / 236 ft/min, bull 38.2 rpm, motor 764 rpm, trips 5, carrier at 7.48 m / 24.6 ft, 62 %, “Auto demo: descents to the lower terminal.”), `06b-inspector-bull-wheel.png`, `07-preset-motor-gearbox.png`, `07-preset-trolley-hanger.png`, `07-preset-top-site-plan.png` (overhead plan of both stations/hill), and `10-notes.png` (notes dialog text and unresolved-width warning readable). The inspector card’s lower note text is clipped at the bottom of the right panel at 1600 × 950 and scrolls into view via the panel scrollbar, which is expected behaviour of the scrollable panel. All 20 final PNGs are in `docs/screenshots/`.

### 13.4 QA scope and non-claims

- QA ran on headless Edge with SwiftShader software rendering; **no real-GPU FPS was measured**, and the run is not a performance benchmark.
- The harness verifies the HUD and simulation states, real button/key/mouse input, DOM text, canvas pointer orbit/zoom/pan and screenshots. It does not assert fullscreen entry, the visual animation of the brake caliper at every frame, or direct 3D click-picking (list selection and the shared `select()`/raycast code path were exercised/reviewed).
- Network traffic was not captured with a DevTools network log and the network adapter was not disabled during QA. The offline claim rests on the source/build URL scan and local-only serving (§14).

---

## 14. Offline and production readiness

### 14.1 Self-contained runtime

- `vite.config.ts` sets `base: './'`, so `dist/index.html` references `./assets/index-BfLqLZVj.js`, `./assets/index-DmBDdUDN.css` and `./favicon.svg`.
- A search of `dist/` and `src/` for external URLs finds only XML namespace strings (`http://www.w3.org/2000/svg`, used by `createElementNS` and SVG namespace attributes in bundled Three.js helpers). The SVG favicon also uses `xmlns="http://www.w3.org/2000/svg"`. None of these is a network request.
- No web fonts (system font stack), no remote textures/HDRIs/models, no analytics, no API calls, no telemetry, no service worker.
- The production preview serves only local files. Verified on preview port 5180: `/` → 200 and references the final JS/CSS; `/favicon.svg` → 200 `image/svg+xml` (549 bytes); `/favicon.ico` → 404 (the page declares the SVG icon, and the QA run recorded no console error or failed icon request; the old missing-favicon console noise was eliminated by adding the link and file).

### 14.2 Launcher verification

| Check | Observed |
|---|---|
| `cmd /c start-demo.bat` with `dist\` present, default port (re-run after final build) | Started preview on `127.0.0.1:4173`; `http://127.0.0.1:4173/` answered HTTP 200 with the final page (`./assets/index-BfLqLZVj.js` and `./assets/index-DmBDdUDN.css` links present, `favicon.svg` link present); `/favicon.svg` → 200 `image/svg+xml` (549 bytes); Edge processes opened; server and Edge closed after the check |
| `ROPEWAY_PORT=4180` override (re-run after final build) | Batch started preview on `127.0.0.1:4180`; `http://127.0.0.1:4180/` answered HTTP 200 with the final bundle and links; `/favicon.svg` → 200 `image/svg+xml`; Edge opened the app window (title “Mountain Agricultural Goods Ropeway - Interactive Prototype - Profile 1 …”); server and Edge closed after the check |
| Batch file hygiene | CRLF line endings, ASCII only, no non-ASCII characters (2623 bytes, 65 CR / 65 LF) |
| Build-if-missing branch | Not exercised live because `dist\` was present; the branch invokes the same `npm run build` that passed here and reports errors with a pause |
| Port notes | Dev default 5173 was occupied by an unrelated application on the build laptop; preview QA used 5180 and the launcher uses 4173 with override support |

### 14.3 Offline caveat and fallback package

- The physical network adapter was **not** turned off during verification in this environment. The claim “no mandatory internet during demonstration” therefore rests on: local-only serving on loopback, no external URLs in source or build, procedural assets only, and the successful launch/QA runs using loopback. It is not backed by an adapter-disabled fresh-boot test.
- **Offline fallback:** `docs/screenshots/` contains the complete visual walkthrough (overview, running, upper arrival, lower return, E-stop, inspector, all presets, orbit-drag view, Technical mode, auto demo, Notes dialog) and can be presented from any image viewer per `docs/presentation-script.md`.
- **No video recording:** no screen recorder or ffmpeg is installed/available in this environment, so no `.webm`/`.mp4` was produced. This is a known fallback gap against plan §35/REL-09 (“screenshots and, if practical, a video”); screenshots satisfy the minimum fallback.

---

## 15. Budget context

Budget values are recorded in the registry (`params.budget`) and shown in the Notes dialog and presentation cue sheet; they are **planning shares, not quotations**.

| Item | Value | Class |
|---|---|---|
| Combined hardware programme (this ropeway + the other hardware project) | INR 15.0 lakh | UPR |
| This ropeway's allocation | INR 9.0–10.0 lakh (min / max); target INR 9.5 lakh | UPA |
| Float retained by the other project | ≈ INR 5–6 lakh of the combined ₹15 lakh (per plan §32) | plan context |
| Digital prototype paid software | None — Three.js, Vite, TypeScript, Vitest are open-source; no paid assets or services | build fact |

Plan §32's preliminary planning framework allocates the target ₹9.50 lakh across the lines below (percentages straight from the plan; reproduced for traceability, not re-derived):

| Budget line | Share | Indicative at ₹9.5 L |
|---|---:|---:|
| Artificial mountain & landscape | 18% | ₹1.71 L |
| Civil works, foundations, anchoring civil | 9% | ₹0.855 L |
| Ropes (fixed track + moving haul) | 6% | ₹0.57 L |
| Rope anchoring, terminations, saddles & tensioning | 4% | ₹0.38 L |
| Structural fabrication & erection | 11% | ₹1.045 L |
| Drive machinery | 15% | ₹1.425 L |
| Braking & safety systems | 4% | ₹0.38 L |
| Trolley, hanger & carrier | 5% | ₹0.475 L |
| Electrical & control systems | 7% | ₹0.665 L |
| Installation, assembly & commissioning | 5% | ₹0.475 L |
| Engineering validation & permissions | 4% | ₹0.38 L |
| Testing & inspection | 3% | ₹0.285 L |
| Contingency | 9% | ₹0.855 L |
| **Total** | **100%** | **₹9.50 L** |

The prototype makes no claim that the physical installation is feasible within this budget; the plan itself notes that physical feasibility has not been assessed and requires engineering, site measurement and vendor quotations. Safety and validation scopes must not be descoped to meet the budget.

---

## 16. Requirements traceability

### 16.1 Requirement-level summary

| Requirement / objective | Status | Evidence / notes |
|---|---|---|
| Stack: Vite + TypeScript + direct Three.js, minimal DOM, Vitest; no React/R3F/Drei, no Blender pipeline | Delivered | `package.json`, `src/`, `tests/`; versions in §4 |
| Procedural geometry/materials/textures; no runtime external assets | Delivered | No image/model/font files in project; URL scan §14; `textures.ts` |
| Single-carrier reversible bicable ropeway, fixed track rope + moving haul-rope loop | Delivered | Loop solver + geometry tests; QA rope-flow probe; renders in all presets |
| Lower-station drive: motor, brake, coupling, gearbox, shaft, bull wheel | Delivered | `07-preset-motor-gearbox.png`, `07-preset-bull-wheel.png`, inspector card, QA wheel angles |
| Two functional guide sheaves | Delivered (layout corrected) | Return-leg sheaves with 6.9° / 8.7° computed wrap; §6.3; close-up screenshot `07-preset-guide-sheaves.png` |
| Grooved trolley rollers, haul-rope grip, gravity-aligned hanger, agricultural basket | Delivered | Two lathed grooved rollers + clamp grip; `07-preset-trolley-hanger.png`, `07-preset-follow-carrier.png`, `09-auto-demo.png`; swing model |
| Upper/lower stations, anchors/tensioner | Delivered | `07-preset-lower-station.png`, `07-preset-upper-station.png`, checklists VIS-03/05/06 |
| Artificial mountain mandatory and prominent (terrain, rock, soil/grass, terraces, crops, path, bench) | Delivered (with UNC width) | §7; terrain tests; screenshots |
| Preserve ~100 ft site radius (boundary, not span); ~10 ft mountain height; 3–4 ft lower terminal; ₹9–10 L (9.5) within ₹15 L combined | Preserved as registry values | Site radius 30.48 m UPA (no ring drawn); height nominal 3.35 m with sampled max 3.853 m (inside 10–15 ft); lower deck 0.90 m (≈ 2.95 ft, inside 3–4 ft); budget values in registry/Notes |
| Unconfirmed 10–15 ft width discrepancy not concealed | Disclosed | Notes dialog warning, registry `footprintNote`, README, checklist, this report (§7, §17) |
| No invented engineering values/certifications | Enforced | 13 `engineering` fields are `null`; UI/docs state what is illustrative |
| Shared simulation state; bounded delta; auto-stop; latching E-stop; reversal through zero; no over-travel | Delivered & tested | 12 simulation tests; QA §13 |
| Controls: Start, Uphill, Downhill, Stop, E-stop, Reset, 0.5–4× speed presets, Auto; status/telemetry display | Delivered & tested | HUD screenshots; QA steps; keyboard shortcuts |
| Camera: orbit/zoom/pan, presets, reset, fullscreen, smooth transitions, no terrain trapping | Delivered; fullscreen not automated | Presets, follow, orbit/zoom/pan tested; INT-13 not verified in headless automation |
| Realistic and Technical modes (rope colours, hanger, power path, direction, labels; optional dimensions/clearance) | Delivered (subset of optional modes) | `08-technical.png`; no Working Principle/Close-up/Exploded mode |
| Professional visual quality: detailed machinery, natural mountain, soft shadows, restrained industrial UI | Delivered | Screenshot set; subjective visual judgement recorded as PASS-V |
| Laptop optimisation / fallback | Implemented; real-GPU FPS not measured | DPR cap, shadow map sizes, instancing/merging, Quality toggle, `?quality=low`; stats in §11; REL-08 PARTIAL |
| Deliverables: registry, lockfile, build, README, `start-demo.bat`, checklist, cue sheet, report; screenshots/recording if tooling permits | Delivered; no video | All files present; screenshots only |
| Never deploy/push; work autonomously | Followed | No deployment, no push, no remote configured |

### 16.2 Plan §34 checklist outcome (45 rows, full detail in `docs/test-checklist.md`)

| Status marking | Count | Items |
|---|---:|---|
| PASS | 26 | Majority of VIS, MECH, INT, REL checks |
| PASS-V (visual evidence) | 6 | VIS-01, 02, 03, 04, 07, 08 |
| PASS with note | 8 | MECH-03 (equal-radius return wheel), MECH-05 (trolley rolling test), MECH-09 (direction flow proven by parameterisation/test, not measured on both legs), INT-06, INT-10, REL-03, REL-04, REL-09 |
| PASS with deviation | 1 | MECH-13 (Reset acknowledges E-stop without relocating the carrier; unit tests cover full initial state) |
| PARTIAL / PASS | 2 | INT-04 (10 of 15 presets), INT-11 (Realistic + Technical; Working Principle / Close-up / Exploded not built) |
| PARTIAL | 1 | REL-08 (no real-GPU FPS measurement; draw calls exceed the plan's 200 target) |
| NOT VERIFIED | 1 | INT-13 (Fullscreen; API wired, not automated in headless Edge) |

Plan P1 items implemented and evidenced: smooth camera tweens; component click/list selection + inspector; Technical mode with arrows and power/load-path overlays; automatic demo; dimension/clearance annotations; lighting/material polish; fullscreen wiring; label readability tuning with leader lines; Vitest suite. P1 items **not** fully met: full 15-preset set (10 delivered), Working Principle guided sequence and separate Close-up/Exploded modes, recorded video fallback (screenshots delivered; no recorder available).

---

## 17. Unconfirmed values, assumptions and known limitations

### 17.1 Unconfirmed / illustrative inputs

- **Mountain width (UNC):** brief mentions 10–15 ft width; illustrative footprint ≈ 6.7 × 5.9 m. Not reconciled; disclosed everywhere relevant.
- **Mountain height:** registry nominal 3.35 m (≈ 11.0 ft); sampled heightfield maximum 3.853 m (≈ 12.6 ft); Technical overlay tag is a hard-coded “≈ 3.7 m · 12.1 ft”. All inside the stated 10–15 ft range, but the three numbers are not identical — the tag is illustrative, not derived at runtime.
- **Lower terminal 3–4 ft:** interpreted as deck top 0.90 m (≈ 2.95 ft); bull-wheel centre 1.62 m. Illustrative interpretation.
- **Site radius:** 30.48 m (≈ 100 ft) stored as UPA and labelled “boundary, not span”; no boundary ring/marker is drawn in the 3D scene.
- **Working plane:** 9.53° tilted plane — approved illustrative simplification; ropes and wheels lie in this plane rather than horizontal wheel planes with extra deflection geometry.
- **Guide sheaves:** moved to the return leg (see §6.3); the plan's printed wrap approximations are superseded by computed values.
- **Return wheel radius:** 0.30 m equal to bull wheel (so lanes are exact tangents) rather than a smaller wheel rotating ≈ 2× faster; documented deviation from MECH-03 wording.
- **Rope diameters, gearbox ratio 20 : 1, motor/gearbox dimensions, trolley/basket dimensions, nominal speed, accelerations, swing parameters:** all illustrative scene/simulation values, not engineering selections.
- **Cargo:** the basket's two crates (with banding), three sacks and tie-down straps, plus the staged crates/sacks on the two decks, are visual only; payload mass and mix are unspecified.
- **Single span:** no intermediate supports are modelled; physical installations would likely need them.
- **Budget:** shares and allocations are planning figures from the brief/plan; no vendor quotes, capacities or physical feasibility claims.

### 17.2 Functional and verification limitations

- **Kinematics only:** no loads, rope stretch/tension, friction, motor/brake dynamics, braking-distance physics, wind, structural or geotechnical analysis; brake and E-stop are state-machine behaviours with visual animation, not physics simulations.
- **Reset semantics:** Reset clears the E-stop latch to `STOPPED` and leaves the carrier at its stopped position (0.988 m in the final QA run). The plan's MECH-13 wording expects the carrier at the lower stop with progress 0; the unit test for `reset()` covers the initial state, but the interactive Reset button is an acknowledge, not a homing command. Documented deviation.
- **Automatic demo in QA** ran at the persisted 4× speed preset rather than 1×; sequential trip counting (2 → 5) and stage transitions were verified, and the 1× auto sequence is covered by the unit test.
- **Presets:** 10 of the 15 optional P1 presets delivered; every core view (overview, mountain, lower/upper stations, motor/gearbox, bull wheel, guide sheaves, trolley/hanger, follow carrier, top/site plan) exists.
- **Modes:** Realistic and Technical only; no Working Principle guided tour, no separate Close-up or Exploded modes. Dimensions/clearance annotations, labels and arrows are embedded in Technical mode.
- **Fullscreen** is implemented via the browser Fullscreen API with `fullscreenchange` label updates and the <kbd>F</kbd> shortcut, but was not verified by the automated headless run.
- **3D picking** is implemented for tagged meshes and shares the selection path with the component list, but the QA script selected via the list rather than clicking a mesh.
- **Draw calls** observed in QA (323–545) exceed the plan's ≤ 200 target; triangle counts (183,862–260,286) are within the ≤ 300k target. No real-GPU profiling was possible here, so the effect on the RTX 4050 laptop is unmeasured.
- **No network-adapter-disabled run** was performed; no DevTools network log was captured. Offline readiness rests on local-only serving and the URL scan.
- **No screen recording** (no recorder/ffmpeg); screenshot fallback only.
- **Process:** no git repository was initialised, so there is no commit history, branch or diff for review; `MASTER_PROJECT_PLAN.md` was left untouched. Nothing was deployed or pushed.
- **Accessibility/contrast** was not audited with automated tooling (axe etc.); keyboard operation of the documented shortcuts works in QA, but full keyboard focus trapping in the modal and screen-reader labelling were not separately tested.
- The inspector card at 1600 × 950 sits at the bottom of the scrollable right panel; longer notes require scrolling inside the panel.

---

## 18. Safety boundary, gaps and handoff status

### 18.1 Safety boundary (also shown permanently in the app footer)

> **Illustrative kinematic prototype only. Goods-only. Not certified, not for real hardware, and not for passenger use.**

- The prototype is a software demonstration of layout and kinematics. It is **not** a design for construction, not engineering-validated, and not certified for any purpose.
- It carries **agricultural goods only** in concept — never passengers — and must not be presented as a passenger ropeway.
- There is **no** real-hardware connectivity: no serial/USB/PLC/fieldbus/network device interface, no backend, no authentication, no database, no APIs. The on-screen controls only drive the local JavaScript simulation and must never be connected to physical machinery.
- Payload capacity, dead weight, motor power/torque, brake torque, gearbox rating, rope tensions, foundation loads, footing design, slope stability, wind load and rope certification are deliberately undefined (`null`). No capacities, safety factors or certifications are claimed anywhere.
- Physical implementation would require qualified civil, structural, mechanical and electrical engineering, geotechnical investigation, applicable standards/permissions, certified load-rated hardware and testing. Budget figures are planning shares only.

### 18.2 Gaps carried into handoff

| Gap / caveat | Severity for the presentation | Handling |
|---|---|---|
| No real-GPU FPS measurement; draw calls 323–545 vs ≤ 200 target | Medium (performance risk on venue laptop) | Quality toggle / `?quality=low` fallback documented; test on the presentation laptop before the session; reduce DPR/shadows if needed |
| 10 of 15 camera presets; Working Principle / separate Close-up / Exploded modes not built | Low–medium (scope vs optional P1 list) | Core views and Technical mode cover the required narrative; stated in cue sheet and checklist |
| Fullscreen, 3D mesh picking, and caliper animation not automated | Low | Code reviewed; manual check recommended during pre-session run |
| Reset does not return carrier to lower stop | Low (deliberate acknowledge behaviour) | Documented in README, checklist, this report; presenter should say “Reset acknowledges the E-stop and leaves the system stopped” |
| Mountain footprint ≈ 6.7 × 5.9 m vs unconfirmed 10–15 ft width | Medium (requirement discrepancy) | Disclosed in-app and in all docs; cannot be resolved without user confirmation |
| Offline not tested with network adapter disabled | Low–medium | Local-only build/serve verified; run the pre-session offline proof in plan §35 before presenting if possible |
| No video fallback | Low | 20 final screenshots + QA log + report; cue sheet explains fallback |
| No git history / no commits | Process gap | Workspace delivered as files; no remote configured; nothing pushed |
| Inspector note clipping at 1600 × 950 | Cosmetic | Panel scrolls; text still accessible |

### 18.3 Handoff checklist

- [x] Production build in `dist\` matches the source and QA-served hashes.
- [x] `npm run typecheck` clean; `npm run test` 50/50 green; `npm run build` succeeds.
- [x] Browser QA against the production preview: full demonstration sequence, presets, modes, inspector, keyboard, mouse orbit/zoom/pan, auto demo, modal; zero console lines.
- [x] `start-demo.bat` tested (default 4173 and override 4180) with Edge opening the app.
- [x] `README.md`, `docs/test-checklist.md`, `docs/presentation-script.md`, `docs/screenshots/` and this report present.
- [x] Persistent safety disclaimer in the app and docs; undefined engineering values left `null`; UNC mountain width disclosed.
- [x] Debug/probe artefacts and superseded `shots/` tree removed; preview QA server stopped after verification; no lingering test servers on 4173/4180/5180.
- [ ] Git repository initialised with commits — not done (no repo exists; no commit/push was performed or permitted).
- [ ] Screen recording — not produced (no recorder/ffmpeg available; screenshots are the fallback).
- [ ] Real-GPU FPS reading — not measured.

### 18.4 Final status

The prototype is **complete for its stated purpose as an illustrative, goods-only, interactive kinematic demonstration** and is ready to run from `start-demo.bat` for the 16 December 2026 presentation. All core user-facing behaviours were exercised in a real browser against the final production build, and the remaining gaps and unconfirmed values are explicitly listed above and in `docs/test-checklist.md` rather than concealed. No certification, load rating, construction suitability, real-hardware control capability or physical budget feasibility is claimed or implied.

*End of BUILD_REPORT.md (18 sections).*

---

# PHASE 2 ADDENDUM � engineering layer, verification and delivery

## P2.1 What Phase 2 added

| Area | Delivered |
| --- | --- |
| Engineering registry | `src/engineering/registry.ts` � 40 components � full metadata (function, principle, justification, material, grade, advantages/disadvantages, alternatives, comparison, maintenance, outdoor, quantity, spec status, budget text derived from `bom.ts`, validation checklist) |
| Preliminary BOM | `src/engineering/bom.ts` � 10 categories, low/target/high, totals **9.00 / 9.50 / 10.00 lakh** inside the INR 9�10 lakh framework (target 9.5), exposed through a BOM browser modal |
| Component directory | live search across whole entries + discipline filter + result count |
| Inspector | 16-row rich card incl. material explanation, budget allowance/status and validation list; focus-in-3D and clear-selection |
| 3D selection | registry `sceneSelectors` tagged at build time (`userData.component`), raycast pick ? highlight (cloned materials, restored on clear) ? inspector |
| New scene parts | VFD enclosure, operator console with latching E-stop (both terminals), travel limit switches with over-travel stops, earthing strip/electrode/pit, machine guards (drive, bull, guides, return), tensioning carriage, rope sockets/turnbuckles, drainage channel/grate, hanger shackle/yoke detail |
| Working Principle | guided 8-step tour (motor ? gearbox ? bull wheel ? haul rope ? trolley ? cargo ? arrival ? reverse) with camera pinning, multi-component highlight, captions, manual stepping and auto-run |
| Modes | Realistic / Technical / **Principle** / **Dimensions** + exploded slider (0�100 %, exact restore) + isolate toggle |
| Camera presets | 16 total (added Isometric, Front, Side, Return wheel, Cargo close-up, Terminations); keys `1`�`0` unchanged |
| Controls | Safety reset vs Return to home vs Reset demo, with distinct, unit-tested semantics |
| Tests | +22 in `tests/phase2.test.ts` ? **50 total** |
| Docs | component report, material report, BOM doc (all generated from source), calculation requirements, 58-question viva pack, updated checklist/cue sheet/README |

## P2.2 Final build (Phase 2 production bundle)

| File | Size | SHA-256 (first 16) |
| --- | --- | --- |
| `dist/index.html` | 19,365 B | `09ACC24BF228BB1D�` |
| `dist/assets/index-BV1F3-l4.js` | 790,766 B (gzip � 213.8 kB) | � |
| `dist/assets/index-Ds0AMMUk.css` | 20,140 B (gzip � 5.1 kB) | � |
| `dist/favicon.svg` | 549 B | � |

Commands: `npm run typecheck` ? 0 errors � `npm run test` ? 50/50 � `npm run build` ? success.

## P2.3 Real-browser QA (final run, headless Edge + SwiftShader, `scripts/qa-cdp.mjs`)

- **0 console lines** (no errors, no warnings, no exceptions).
- All Phase 1 probes still pass (invalid-command guard, rope flow vs stationary track rope,
  exact terminal stops, E-stop latch + HUD disabling, presets, keyboard, orbit/zoom/pan,
  technical mode, auto demo, notes modal).
- All Phase 2 probes pass: rich inspector (16 rows, highlight `bull-wheel`), directory search
  (`emergency`?2, `copper`?2, `limit switch`?4, category filter, restore 40), BOM browser
  (10 categories, ?9.00/9.50/10.00 L, framework verdict ?), principle tour (step 1 ? step 8 ?
  exit), dimensions mode, exploded 60 % ? exact restore, isolate toggle, six new presets,
  Return to home (7.67 ? 0.000 m), Reset demo (IDLE, trips 0, speed 1�).
- **27 screenshots** + `report.json` in `docs/screenshots/`.

## P2.4 Documentation set

| File | Status |
| --- | --- |
| `docs/ENGINEERING_COMPONENT_REPORT.md` | generated from registry (67,689 B) |
| `docs/MATERIAL_SELECTION_REPORT.md` | generated from registry (65,539 B) |
| `docs/BILL_OF_MATERIALS.md` | generated from `bom.ts` (9,826 B) |
| `docs/ENGINEERING_CALCULATION_REQUIREMENTS.md` | 13 undefined values + calculation packages A�H |
| `docs/VIVA_QUESTIONS_AND_ANSWERS.md` | 58 Q&A |
| `docs/test-checklist.md` | �6 Phase 2 verification appended |
| `docs/presentation-script.md` | Phase 2 cue addendum appended |
| `README.md` | Phase 2 controls + engineering-layer sections added |
| `DEPLOYMENT_REPORT.md` | written after the Vercel deployment (root) |

## P2.5 Honest non-claims (unchanged)

No motor power, torque, rope diameter/tension, payload rating, gearbox ratio, foundation load,
wind load, slope FoS, rope certification, vendor price or approval has been invented. 200 kg
remains a provisional goods-payload target. The mountain width discrepancy remains disclosed
and unresolved. Budget figures are planning allowances, not quotations.
