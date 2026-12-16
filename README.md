# Mountain Agricultural Goods Ropeway — Interactive 3D Prototype

An offline, browser-based, real-time 3D working prototype of a **single-span, reversible bicable agricultural goods ropeway** set on a compact artificial mountain. It was built as an illustrative kinematic demonstration for a presentation on 16 December 2026.

![Overview — idle](docs/screenshots/01-overview-idle.png)

> **Safety boundary — read first.**
> This is an **illustrative kinematic prototype only**. It carries **goods only — never passengers**. It is **not certified**, **not engineering-validated**, and **not for real hardware**. Nothing here is a design for construction, and the controls must never be connected to physical machinery. Payload, motor power, brake torque, gearbox rating, rope tensions, foundation loads and rope certification are deliberately left undefined (`null`) in the parameter registry.

---

## 1. Quick start (presentation laptop)

**Requirements:** Node.js 20+ and npm (already installed on this laptop), a WebGL2-capable browser (Edge or Chrome). No network connection is needed at presentation time.

### One-click launch (Windows)

Double-click **`start-demo.bat`** in this folder. It:

1. checks that `dist/index.html` exists (builds it locally from `node_modules` if it is missing),
2. starts the Vite preview server bound to `127.0.0.1` on port **4173**,
3. opens the app in Edge (or the default browser if Edge is not found).

Close the minimised **“Ropeway demo server”** console window to stop the server. If port 4173 is busy, run `set ROPEWAY_PORT=4180` in a terminal and then `start-demo.bat`, or pass another port manually as shown below.

### Manual launch

```bat
:: one-time setup on a fresh machine (needs internet once)
npm ci

:: build (also runs the TypeScript check)
npm run build

:: serve the production build locally (no internet needed)
npm run preview -- --host 127.0.0.1 --port 4173
```

Then open <http://127.0.0.1:4173/>.

### Development server

```bat
npm run dev -- --port 5180
```

`vite.config.ts` defaults to port 5173 for `dev`; pass `--port` to avoid collisions with anything else on the laptop. The dev server hot-reloads `src/` and `index.html`.

### Quality fallback

Rendering defaults to **High**. Click **Quality** in the header (or press <kbd>Q</kbd>) to switch to **Performance** (lower pixel ratio, 1024 px shadow map, reduced effects). For a low-power projector or battery-backed laptop you can also start the URL with `?quality=low` appended, e.g. `http://127.0.0.1:4173/?quality=low`. The fallback is selected automatically on devices reporting fewer than 6 logical CPUs or a mobile user agent.

---

## 2. What the prototype shows

The scene is a complete single-span bicable ropeway on an artificial agricultural hill, rendered procedurally with Three.js:

| Area | Content |
|---|---|
| **Artificial mountain** | Irregular, asymmetric hill (nominal 3.35 m / 11.0 ft; ridges reach ≈ 3.85 m / 12.6 ft, inside the stated 10–15 ft band; ≈ 6.7 × 5.9 m base) with rock outcrops, grass/soil blending, stepped cultivation terraces, leafy crop rows, a winding maintenance path, a cut upper bench and a vertical site sign. It is a heightfield, not a cone, prism or disguised tower. |
| **Lower terminal** | Loading deck 0.90 m (≈ 3.0 ft) above ground, stairs, shelter frame, control pedestal, and a driven **bull wheel** mounted on a concrete plinth under the deck. |
| **Drive train** | Horizontal electric motor, coupling, gearbox, vertical output shaft and flange, brake disc with caliper, bearings and bearing housings, mounting skid and guards — an illustrative power path from motor to bull wheel. |
| **Guide sheaves** | Two grooved idler/deflection sheaves on the return leg of the haul-rope loop (computed wrap 6.9° and 8.7°), with individual axle brackets. |
| **Upper terminal** | Unloading deck 3.00 m above ground on a cut bench, return sheave on its carriage, rock-anchored plinth, railings, access stair and a short shelter. |
| **Simplified upper return support** | The return wheel is carried on a tensioner/carriage frame; the track rope terminates in saddles beyond both wheel stations. |
| **Ropes** | **Fixed track rope** — stationary, dark galvanised strand, anchored at both ends with a small illustrative sag. **Moving haul rope** — continuous closed loop: straight carry leg under the track rope, return leg through both guide sheaves, bearing moving strand markers and travelling over the bull wheel and return wheel. |
| **Trolley & carrier** | Two-roller grooved trolley riding the track rope, an adjustable grip onto the haul rope below, a hanger that stays world-vertical (with a small damped swing), and a produce basket loaded with crates, sacks and straps. |

All geometry and textures are generated at runtime from code (no image, model or font files are downloaded).

---

## 3. Controls

### Drive controls (left panel)

| Control | Behaviour |
|---|---|
| **Start** | Arms the drive and runs in the direction implied by the current position (uphill if the carrier is in the lower half of travel, otherwise downhill). Stops at the terminal with the brake applied. |
| **Uphill ▲ / Downhill ▼** | Commands that direction. If the carrier is moving the other way, it decelerates to zero first and only then reverses. If already at the target terminal, the button is disabled. |
| **Stop** | Controlled stop to zero speed with the brake applied. |
| **Emergency stop** | Applies emergency braking (2.0 m/s² simulated) to zero, applies the brake and **latches** the `ESTOP` state. While latched, Start, Uphill, Downhill, Stop and Auto are disabled in the HUD and ignored by the controller. |
| **Reset / acknowledge** | Enabled only while latched. Clears the latch and returns to `STOPPED` with the brake applied, keeping the carrier where it stopped. |
| **Speed preset 0.5× / 1× / 2× / 4×** | **Time-scaling only** — wheel speeds, haul-rope flow and travel time scale together; nothing else changes. Nominal line speed is 0.30 m/s (illustrative). |
| **Auto demonstration** | Runs a complete sequence: travel uphill → dwell 1.6 s → travel downhill → dwell 1.6 s → repeat, until switched off or interrupted. Its current stage is shown on the button. |

### Machine state panel

Shows **State**, **Direction**, **Terminal**, **Brake** (Applied/Released), a status message, carrier **position** in metres and feet, a **progress** bar, **line speed** in m/s and ft/min, **bull-wheel rpm**, **motor-shaft rpm** and completed **trips**. Every speed and rpm value is derived from the simulation and is labelled as simulated/illustrative telemetry.

### Keyboard shortcuts

| Key | Action |
|---|---|
| <kbd>U</kbd> / <kbd>D</kbd> | Uphill / Downhill |
| <kbd>Space</kbd> | Stop |
| <kbd>E</kbd> | Emergency stop |
| <kbd>R</kbd> | Reset / acknowledge |
| <kbd>A</kbd> | Toggle Auto demonstration |
| <kbd>1</kbd> … <kbd>0</kbd> | Jump to camera preset 1–10 in panel order |
| <kbd>T</kbd> | Toggle Technical / Realistic mode |
| <kbd>Q</kbd> | Toggle High / Performance quality |
| <kbd>F</kbd> | Fullscreen (browser fullscreen API) |
| <kbd>H</kbd> | Open the Notes & assumptions dialog |
| <kbd>Esc</kbd> | Close the dialog / exit fullscreen |

### Mouse and touch

- **Left-drag** — orbit around the current target.
- **Wheel / pinch** — zoom (clamped so the camera cannot reach or pass through the target).
- **Right-drag / two-finger drag** — pan (target constrained above ground and inside the site bounds).
- **Click a part of the machine or terrain** in the 3D scene, or pick it from the **Components** list, to highlight it and read its purpose and classification in the inspector card. **Focus this component** moves the camera to its preset.
- **Orbit: on/off** suspends pointer orbiting (useful while presenting a close-up); **Reset view** returns to Overview.

### Camera presets

Ten presets, each with a smooth tween and a matching button:

1. **Overview** — whole installation: mountain, ropes, both terminals.
2. **Mountain** — the artificial hillside, terraces, crops and path.
3. **Lower station** — loading deck, drive skid and bull wheel.
4. **Upper station** — bench, unloading deck and return wheel.
5. **Motor / gearbox** — motor, brake disc, coupling, gearbox and shaft.
6. **Bull wheel** — grooved drive sheave, rope contact and guide sheaves.
7. **Guide sheaves** — the two return-leg deflection sheaves.
8. **Trolley / hanger** — track rope, trolley wheels, grip, hanger and basket.
9. **Follow carrier** — tracking camera on the moving trolley; you can still orbit while following.
10. **Top / site plan** — overhead plan view of the installation, both stations and the hill footprint. (No site-boundary ring is drawn; the ≈ 100 ft site radius is a reference value only, recorded in the parameter registry and Notes.)

Deep links: `?preset=motor`, `?mode=technical`, `?quality=low`, or a hash such as `#mountain` select a starting view. `?debug` shows draw-call, triangle and shadow diagnostics.

### Realistic vs Technical mode

- **Realistic** — presentation rendering: sky and haze, sun shadows, natural materials, two ropes with distinct appearance.
- **Technical** — brighter, desaturated analysis rendering that:
  - highlights the **fixed track rope** in steel blue and the **moving haul rope** in safety amber (with moving strand markings),
  - draws **direction arrows** along the moving rope legs and around the bull wheel that flip automatically with travel direction (never on the stationary track rope),
  - shows the **power path** (motor → coupling → gearbox → shaft → bull wheel) and the **load path** (grip → trolley → track rope → anchors),
  - adds dimension lines (incline, span, heights, rope offsets), clearance probes, legend and 3D-anchored callout labels with automatic decluttering and leader lines.

---

### Phase 2 controls and panels

- **Four visual modes** in the top bar: `Realistic`, `Technical`, `Principle` (guided tour) and
  `Dimensions` (measured annotations derived from `mountainMetrics()`), plus `BOM` to open the
  preliminary bill-of-materials browser.
- **Drive control** now includes `Safety reset` (clears the E-stop latch without moving the
  carrier), `Return to home` (controlled travel to the lower terminal) and `Reset demo`
  (restores the complete initial state: position, trips, speed preset).
- **Assembly tools**: an `Exploded view` slider (0–100 %, exact restore), `Isolate` (hides the
  mountain for unobstructed inspection) and `Run principle tour` (automatic 8-step walkthrough).
- **Working principle stepper**: `Prev` / `Next` / `Exit` with eight step dots; each step pins
  the camera, highlights the parts involved and shows one sentence of explanation.
- **Component directory**: live text search across the *entire* engineering registry entry
  (name, material, function, principle, advantages, maintenance…), a discipline-category
  filter, and a live result count.
- **Rich inspector**: function, principle of operation, material, grade status, why this
  choice, advantages, disadvantages, alternatives, comparison, maintenance, outdoor exposure,
  quantity, budget allowance/status, validation checklist, 3D-representation status and the
  classification tags — plus `Focus in 3D` and `Clear selection`.
- **Sixteen camera presets** (keys `1`–`0` cover the first ten): the original ten plus
  Isometric, Front elevation, Side elevation, Return wheel, Cargo close-up and Terminations.
- **Direct 3D selection**: clicking any tagged mesh highlights it in the scene and opens its
  registry entry; the highlight uses cloned materials and restores the originals on clear.

## 4. Simulation model

A single `SimulationController` owns all motion state; the 3D scene, the HUD and the technical overlay only *read* it. Nothing in the scene animates on its own timer.

- **Working plane** — the rope loop lies in a plane inclined at **9.53°** (rise 2.45 m over 14.60 m horizontal, 14.80 m along the plane) — the approved illustrative simplification.
- **Haul-rope loop** — a closed loop solved numerically from four circles (bull wheel R 0.30 m, return wheel R 0.30 m, guide sheaves r 0.16 m) with exact external tangents. Both lanes are at ±0.30 m from the machine centreline. Per-piece wrap: bull **165.5°**, return **178.9°**, guide A **6.9°**, guide B **8.7°**; total turning **360.0°**.
- **Carrier travel** — 12.01 m along the track rope between the two stops (u = 1.80 m to u = 13.80 m in rope coordinates). Both stops lie on the straight, sag-free part of the track rope, clear of the wheels and sheaves.
- **Motion profile** — trapezoidal speed profile: acceleration and deceleration 0.25 m/s², nominal speed 0.30 m/s (higher with 2×/4× presets), terminal approach caps speed so the carrier stops exactly at the stop. The simulation delta is clamped to 50 ms per step.
- **Synchronised motion** — bull wheel, return wheel, guide sheaves, motor shaft, brake disc, trolley wheels and haul-rope texture flow are all driven from the same travelled-rope length. The fixed track rope has no motion update at all.
- **Trolley and hanger** — the trolley stays aligned to the inclined plane at the fixed grip point on the haul rope; the basket group counter-rotates so the hanger hangs vertically, and a damped pendulum model gives a small lateral swing (clamped to 5°) during acceleration and braking.
- **Brake** — spring-applied / released when running; caliper pads visibly close on the disc when applied.
- **Auto demonstration** — up → dwell → down → dwell; interrupted by any manual command, Stop or E-stop. After E-stop, Reset is required before anything moves again.

Simulated state machine: `IDLE` → `ACCEL_UP` ↔ `MOVING_UP` ↔ `DECEL_UP` → `UPPER_ARRIVAL` → (auto dwell) → `ACCEL_DOWN` ↔ `MOVING_DOWN` ↔ `DECEL_DOWN` → `LOWER_ARRIVAL` → (auto dwell) → …, with `STOPPED`, `ESTOP` and `READY` as required. Reversal from a moving state always passes through zero velocity before the opposite direction begins.

---

## 5. Parameter registry and unit conventions

All values live in **`src/config/parameters.ts`**; derived geometry lives in **`src/config/derived.ts`**. Internal units are **metres, radians, seconds, m/s, m/s²**; feet are produced only at the display boundary (`1 ft = 0.3048 m`). Each registry entry is classified in its doc comment / group (the inspector cards and dialog carry the visible tags):

| Code | Meaning |
|---|---|
| `UPR` | User-provided requirement (fixed) |
| `UPA` | User-provided approximate value |
| `UNC` | Unconfirmed — deliberately **not** resolved |
| `ILL` | Illustrative digital assumption (scene definition, not hardware) |
| `ENG` | Engineering calculation required before any real build |
| `PVAL` | Professional validation required |

Key registry values:

| Item | Value | Class |
|---|---|---|
| Site radius (boundary only, **not** the span) | 30.48 m (≈ 100 ft) | UPA |
| Wheel-centre span, horizontal / rise / along incline | 14.60 m / 2.45 m / 14.80 m | ILL |
| Incline angle | 9.53° | derived |
| Mountain height | 3.35 m (≈ 11.0 ft) | UPA/ILL (inside stated 10–15 ft range) |
| Mountain base footprint / centre | ≈ 6.7 × 5.9 m at (5.0, 0.0) m | ILL with **UNC** note |
| Upper bench | elevation 2.80 m, ≈ 3.9 × 3.4 m | ILL |
| Lower terminal deck | 0.90 m (≈ 3.0 ft) | UPA/ILL (inside stated 3–4 ft range) |
| Upper terminal deck | 3.00 m | ILL |
| Bull / return wheel pitch radius | 0.30 m / 0.30 m | ILL |
| Guide sheaves (return leg) | r 0.16 m at (u,v) = (0.60, 0.30) and (1.35, 0.40) m | ILL |
| Track-rope offset above haul plane | 0.38 m | ILL |
| Track-rope visual sag (free span only) | 0.12 m | ILL |
| Rope diameters (track / haul) | 24 mm / 12 mm | ENG (illustrative sizes, not selected) |
| Carrier travel | ≈ 12.01 m | derived |
| Simulated nominal speed / accel / emergency decel | 0.30 m/s / 0.25 m/s² / 2.0 m/s² | ILL |
| Gearbox ratio (visual only) | 20 : 1 | ILL |
| Combined budget / allocation / target | ₹15.0 L / ₹9–10 L / ₹9.5 L | UPR / UPA |
| Payload, dead weight, motor power & torque, brake torque, gearbox rating, rope tensions, foundation loads, slope stability, wind load, certification | **`null`** | ENG / PVAL |

The registry is presentational only: no value in it is a hardware specification.

---

## 6. Disclosures and documented corrections

1. **Mountain width discrepancy (unresolved, not hidden).** The brief referenced a mountain width of 10–15 ft (3.05–4.57 m) alongside a 10–15 ft height. The illustrative base footprint is ≈ 6.7 × 5.9 m so that the hill reads as natural terrain rather than a cone. Height is inside the stated range — nominal parameter 3.35 m (≈ 11.0 ft), sampled terrain maximum 3.85 m (≈ 12.6 ft), Technical-overlay tag ≈ 3.7 m (12.1 ft) — but the footprint is **not** reconciled with the unconfirmed width reference. This is flagged in the in-app Notes dialog and in `BUILD_REPORT.md`.
2. **Haul-loop correction.** The source plan sketched two guide sheaves with ≈ 19° wrap on the straight carrier leg. A straight lane tangent to two equal wheels at the same offset cannot wrap an intermediate sheave. In this prototype both guide/deflection sheaves are placed on the **return (unloaded) leg**, where the solver gives them a real 6.9° and 8.7° wrap; the carry leg stays exactly straight at v = -0.30 m so the trolley grip tracks the haul rope without lateral error. The plan’s printed wrap figures (≈ 19°, ≈ 218°) are not used.
3. **Lower-terminal interpretation.** The “3–4 ft lower terminal” reference was interpreted as the working deck height: the deck sits at 0.90 m (≈ 3.0 ft) and the bull-wheel centre at 1.62 m. This is an illustrative reading, not a confirmed dimension.
4. **No invented ratings.** Motor power, payload, rope tensions, brake torque, gearbox rating and certifications do not appear anywhere as numbers.
5. **Budget is context, not a quotation.** INR 9–10 lakh (target 9.5) inside a combined INR 15 lakh programme is shown as allocation only; no supplier pricing, capacity or physical feasibility is claimed.

---

## 7. Project structure

```text
mountain-ropeway/
├─ index.html                  UI shell: header, viewport, drive console, camera/inspector panels, disclaimer, notes modal
├─ MASTER_PROJECT_PLAN.md      Approved planning baseline (kept, unchanged)
├─ start-demo.bat              One-click offline preview launch (builds if needed, opens Edge)
├─ README.md                   This file
├─ BUILD_REPORT.md             Full build/handover report (18 sections)
├─ docs/
│  ├─ test-checklist.md        Acceptance checklist with recorded evidence
│  ├─ presentation-script.md   3–5 minute demonstration cue sheet
│  └─ screenshots/             Final browser-QA screenshots, report.json and QA log (offline fallback)
├─ public/
│  └─ favicon.svg
├─ src/
│  ├─ main.ts                  Composition: HUD wiring, keyboard, modal, deep links, error fallback
│  ├─ styles.css               Industrial dark UI, responsive layout
│  ├─ types.ts                 SimState, Command, component and preset types
│  ├─ config/
│  │  ├─ parameters.ts         Centralised classified parameter registry
│  │  └─ derived.ts            Incline frame, rope-loop solve, travel parameterisation, geometry checks
│  ├─ simulation/
│  │  ├─ math.ts               clamp/lerp/easing/deterministic RNG helpers
│  │  ├─ loop.ts               Exact tangent + wrapped-circle closed-loop solver
│  │  ├─ terrain.ts            Mountain heightfield, terraces, bench mask, path centreline
│  │  └─ SimulationController.ts  State machine, motion profile, swing, auto demo, E-stop latch
│  ├─ scene/
│  │  ├─ frame.ts              Engineering (x,y,z) ↔ Three.js (x,z,−y) conversion
│  │  ├─ textures.ts           Procedural canvas textures (rope strands, metal, produce, labels)
│  │  ├─ materials.ts          Shared material library
│  │  ├─ terrainMesh.ts        Mountain mesh + triplanar shader, ground, far relief, trees, crops, rocks, path
│  │  ├─ ropeway.ts            Stations, drive train, sheaves, ropes, trolley, basket, anchors
│  │  └─ Viewer.ts             Renderer, lights, shadows, OrbitControls, presets, modes, labels, raycast selection
│  └─ ui/
│     ├─ components.ts         Component registry for the inspector and preset order
│     └─ format.ts             Metre / feet / speed formatting
├─ tests/
│  ├─ geometry.test.ts         Loop closure, wrap angles, straight carry lane, clearances, stop positions
│  ├─ simulation.test.ts       Motion profile, terminal stops, reversal at v=0, E-stop latch, reset, auto demo
│  └─ terrain.test.ts          Height band, terraces, upper bench clearance, path
├─ scripts/
│  └─ qa-cdp.mjs               Headless-Edge (CDP) browser QA harness against a running server
├─ public/favicon.svg
├─ vite.config.ts, tsconfig.json, package.json, package-lock.json
└─ dist/                       Production build (generated by `npm run build`)
```

### Architecture in one paragraph

`parameters.ts` → `derived.ts`/`loop.ts` compute every coordinate, radius, tangent point, travel sample and validation check. `SimulationController` is pure TypeScript with no Three.js or DOM imports; it consumes parameters and commands and emits `SimState`. `Viewer` owns the Three.js renderer, scene, camera rig and technical overlay, and each frame reads the simulation state to drive wheel rotations (`spinWheel()` composes plane-normal tilt with spin so tilted wheel axes stay correct), haul-rope UV flow, trolley translation, hanger counter-rotation and brake caliper position. `main.ts` binds buttons and keys to commands and paints the HUD from the same state.

---

## 8. Verification

All commands below are run from this folder. The results recorded here and in `docs/test-checklist.md` refer to the final build.

```bat
npm run typecheck    :: tsc --noEmit
npm run test         :: vitest run (50 tests in 4 files)
npm run build        :: tsc --noEmit && vite build
npm run preview -- --host 127.0.0.1 --port 5180
node scripts/qa-cdp.mjs http://localhost:5180/ docs/screenshots
```

- **Type check** — no errors.
- **Unit tests** - 50 passing tests in `tests/geometry.test.ts` (11), `tests/simulation.test.ts` (12), `tests/terrain.test.ts` (5) and `tests/phase2.test.ts` (22). They cover loop closure, wrap angles, straight carry leg, guide separation, travel stops, basket clearances, the trapezoidal motion profile, terminal auto-stop, reversal only through zero velocity, speed scaling, E-stop latch/ignore, Reset and auto-demo sequencing.
- **Production build** — succeeds; output is a single HTML file plus one CSS and one JS asset under `dist/assets/` (≈ 668 kB JS / 176 kB gzip). No external URLs are referenced by the build.
- **Browser QA** — `scripts/qa-cdp.mjs` drives a real headless Microsoft Edge (WebGL via SwiftShader) through the Chrome DevTools Protocol against the **production preview** server. It clicks the real buttons, fast-forwards the deterministic simulation where software WebGL is too slow, captures screenshots, and checks console output. Results and screenshots are stored in `docs/screenshots/` with the full log in `docs/screenshots/qa-log.txt`.

The QA run covers: initial idle state → Start → uphill acceleration/cruise → 4× preset → exact upper-terminal stop → Downhill → exact lower-terminal stop → E-stop settles, latches and ignores direct controller commands → Reset → all 10 camera presets → real mouse orbit/zoom/pan input → Technical mode → Auto demonstration progression → Notes modal; console output remains clean.

**What was not measured:** a real-GPU frame-rate reading on the RTX 4050 laptop. The only browser runs executed here used headless Edge with software WebGL, whose frame rate is not representative of the presentation laptop. Draw-call and triangle counts are recorded in `docs/screenshots/report.json`; rendering is kept moderate by capped pixel ratio (≤ 1.6), a single 2048 px shadow map, shared materials, merged/instanced static geometry and no post-processing stack.

---

## 9. Offline behaviour

- `npm ci` is the only step that needs internet, and only once on a fresh machine. Everything needed at runtime is bundled into `dist/` or generated procedurally.
- No CDN scripts, web fonts, remote textures, HDRIs, analytics, APIs or telemetry are used. The only `http://` strings in the source are the standard SVG XML namespace identifiers (`http://www.w3.org/2000/svg`), which are not network requests.
- `start-demo.bat` binds Vite preview to `127.0.0.1` only.
- The fallback for a misbehaving browser is the screenshot set in `docs/screenshots/` (with `docs/presentation-script.md` as the cue sheet). No screen recording was produced because no recorder or ffmpeg was available in the build environment.

---

## 10. Known limitations

- Kinematics only: no loads, tensions, rope stretch, friction, motor dynamics, braking distance physics, wind, or structural/geotechnical analysis.
- The view along the line is a single span; real installations usually need intermediate supports.
- Component shapes are recognisable procedural approximations, not manufacturer models or CAD.
- Rope diameters, gearbox ratio and all scene dimensions are illustrative.
- Browser QA ran on software WebGL (headless Edge); see `BUILD_REPORT.md` §13–§14 for exactly what was and was not verified.
- The workspace source lives in a private GitHub repository and the production build is published to a public Vercel URL (no viewer authentication); see `DEPLOYMENT_REPORT.md`.

Full details, evidence and disclosures are in **`BUILD_REPORT.md`** and **`docs/test-checklist.md`**.

---

## 11. Phase 2 engineering layer

### Documentation set (all generated from or cross-checked against source)

| Document | Source of truth |
| --- | --- |
| `docs/ENGINEERING_COMPONENT_REPORT.md` | generated from `src/engineering/registry.ts` by `scripts/gen-docs.mjs` |
| `docs/MATERIAL_SELECTION_REPORT.md` | generated from `src/engineering/registry.ts` by `scripts/gen-docs.mjs` |
| `docs/BILL_OF_MATERIALS.md` | generated from `src/engineering/bom.ts` by `scripts/gen-docs.mjs` |
| `docs/ENGINEERING_CALCULATION_REQUIREMENTS.md` | hand-written; lists the 13 undefined values and calculation packages A–H |
| `docs/VIVA_QUESTIONS_AND_ANSWERS.md` | 58 viva Q&A drawn from the actual prototype |
| `docs/test-checklist.md` · `docs/presentation-script.md` · `BUILD_REPORT.md` · `DEPLOYMENT_REPORT.md` | verification, cue sheet, build record, deployment record |

Re-generate the three generated documents with `node scripts/gen-docs.mjs` after any registry
or BOM change — they cannot drift from the code because they are not written by hand.

### Verification status

- `npm run typecheck` — clean (0 errors).
- `npm run test` — **50 / 50 passing** in 4 files (28 Phase 1 + 22 Phase 2: registry
  completeness, BOM totals inside INR 9–10 lakh, mountain-metric consistency, Safety reset vs
  Return to home vs Reset demo, E-stop latch semantics, working-principle integrity).
- `npm run build` — production bundle rebuilt for Phase 2.
- `scripts/qa-cdp.mjs` — real-browser QA green with **0 console errors** and **27
  screenshots**, including probes for the searchable directory, rich inspector, BOM browser,
  8-step principle tour, dimensions mode, exploded view, isolate, the six new presets,
  Return-to-home and Reset-demo behaviour.
