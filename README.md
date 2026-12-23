# Mountain Agricultural Goods Ropeway — Interactive 3D Prototype

An offline, browser-based, real-time 3D working prototype of a **single-span, reversible bicable agricultural goods ropeway** set on a compact artificial mountain. It was built as an illustrative kinematic demonstration for a presentation on 16 December 2026. **Phase 3A** extended the simulation to a **two-track-rope, two-cart counterbalanced** prototype: two stationary, exactly parallel track ropes carry Cart A and Cart B in synchronised opposite directions, with simulated overspeed protection and a debug fault-injection control. **Phase 3B** refines the mechanics: spoked grooved bull wheels, ten guide wheels (six vertical-axle downhill vertical-dip routing guides and four uphill support rollers) on ten individual support assemblies, revised travel geometry, a payload/counterbalancing dashboard, reverse-direction control and gravity-assisted E-stop behaviour. The 3D cable-routing correction is recorded in [`docs/CABLE_ROUTING_VERIFICATION.md`](docs/CABLE_ROUTING_VERIFICATION.md); earlier Phase 3B results are in [`PHASE_3B_FINAL_REPORT.md`](PHASE_3B_FINAL_REPORT.md).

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
| **Lower terminal** | Loading deck 0.92 m (≈ 3.0 ft) above ground, 4.3 × 2.4 m (`uA = −1.3 … uD = 3.0`), stairs, shelter frame, control pedestal, and a driven **bull wheel** mounted on a concrete plinth under the deck. |
| **Drive train** | Horizontal electric motor, coupling, gearbox, vertical output shaft and flange, brake disc with caliper, bearings and bearing housings, mounting skid and guards — an illustrative power path from motor to bull wheel. |
| **Guide wheels** | Ten individual vertical-axle (ROPE_V) grooved guide wheels, each on its own fixed support assembly: six downhill vertical-dip routing wheels (three per lane, wraps +20° / −40° / +20° on lane A and −20° / +40° / −20° on lane B) and four uphill zero-wrap support rollers. |
| **Upper terminal** | Unloading deck 3.10 m above ground on a cut bench, 3.2 × 2.4 m, return wheel on its carriage, rock-anchored plinth, railings, access stair and a short shelter. |
| **Simplified upper return support** | The return wheel is carried on a tensioner/carriage frame; both track ropes terminate in saddles beyond both wheel stations. |
| **Ropes** | **Two fixed track ropes** — stationary dark galvanised strands on exactly parallel lanes at ±0.55 m from the centreline (separation 1.10 m), each anchored at both ends with the same illustrative sag (`track-rope` / `track-rope-b`). **Moving haul rope** — continuous closed loop solved in 3D with mixed-sense guidance: straight carry leg at v = −0.55 m, w = 0, straight return leg at v = +0.55 m, w = 0, loop around the lower bull wheel, the six downhill vertical-dip routing guide wheels (three per lane, all axles ROPE_V), the upper return wheel and the four uphill support rollers, bearing moving strand markers. |
| **Trolleys & carriers** | Two counterbalanced carts: **Cart A** (`trolley`) rides lane A and **Cart B** (`trolley-b`) rides lane B in the opposite direction, with `s_B = travelLength − s_A`. Each has two-roller grooved trolley wheels (illustrative enlarged flanged wheels, radius 0.12 m, wheelbase 0.38 m), placeholder retention keeper plates, an adjustable grip onto the haul rope below, a world-vertical hanger with a small damped swing, and a produce basket loaded with crates, sacks and straps. |

All geometry and textures are generated at runtime from code (no image, model or font files are downloaded).

---

## 3. Controls

### Drive controls (left panel)

| Control | Behaviour |
|---|---|
| **Start** | Arms the drive and runs in the direction implied by Cart A's position (uphill if Cart A is in the lower half of travel, otherwise downhill). Both carts move together in counter-motion and stop at opposite terminals with the brake applied. |
| **Uphill ▲ / Downhill ▼** | Commands that direction for Cart A (Cart B mirrors it on lane B). If moving the other way, both carts decelerate to zero first and only then reverse. If already at the target terminal, the button is disabled. |
| **Stop** | Controlled stop to zero speed with the brake applied. |
| **Emergency stop** | Applies emergency braking (2.0 m/s² simulated) to zero, applies the brake and **latches** the `ESTOP` state. While latched, Start, Uphill, Downhill, Stop, Auto and Simulate overspeed are disabled in the HUD and ignored by the controller. |
| **Simulate overspeed (QA only)** | Present only in a development build or with `?qa=1` / `?debug`; hidden on a production page. Phase 3A simulated-supervision test control. Injects an unscaled runaway speed target (1.6× nominal × current time-scale). When the monitored nominal line speed exceeds the 1.25× nominal threshold (0.375 m/s at 1×), the controller latches `FAULT`, applies emergency braking and blocks all drive commands until `Safety reset`. It is a debug/simulation control, **not** a physical governor. |
| **Reset / acknowledge** | Enabled only while `ESTOP` or overspeed `FAULT` is latched **and** the machine is at rest (`|v| ≤ 0.01 m/s`). Clears the latch and returns to `STOPPED` with the brake applied, keeping both carts where they stopped. While the machine is still moving the command is refused and the status line says so. The overspeed trip counter is retained until Reset demo. |
| **Speed preset 0.5x / 1x / 2x / 4x** | **Time-scaling only**: the integrator advances by `dt × scale`, so the same physical trajectory is completed in 1/scale of the wall-clock time. Monitored speed is unscaled, wheel/rpm/flow readouts stay physical, and overspeed supervision therefore never sees a preset change as a speed change. Changing preset mid-run re-bases speed continuously and cannot trip supervision. Nominal line speed is 0.30 m/s (illustrative). |
| **Auto demonstration** | Runs a complete sequence: travel uphill → dwell 1.6 s → travel downhill → dwell 1.6 s → repeat, until switched off or interrupted. Starting it at the upper terminal begins with the downhill leg rather than deadlocking against the terminal stop. Any drive/stop command cancels the remaining dwell and acts immediately. Its current stage is shown on the button. |

### Machine state panel

Shows **State**, **Direction**, **Terminal**, **Brake** (Applied/Released), **overspeed supervision** status (Armed / TRIPPED and trip count), a status message, both carts' **positions** in metres and feet, both **progress** bars, both carts' on-line/terminal status, **monitored nominal line speed** and overspeed **threshold**, **bull-wheel rpm**, **motor-shaft rpm** and completed **trips**. Every speed and rpm value is derived from the simulation and is labelled as simulated/illustrative telemetry.

### Keyboard shortcuts

| Key | Action |
|---|---|
| <kbd>U</kbd> / <kbd>D</kbd> | Uphill / Downhill |
| <kbd>Space</kbd> | Stop — only when focus is not on a button or link, so Space still activates focused controls |
| <kbd>E</kbd> | Emergency stop |
| <kbd>R</kbd> | Reset / acknowledge |
| <kbd>A</kbd> | Toggle Auto demonstration |
| <kbd>1</kbd> – <kbd>0</kbd> | Camera presets in panel order: 1 Overview, 2 Mountain, 3 Lower station, 4 Upper station, 5 Motor, 6 Bull wheel, 7 Guide sheaves, 8 Trolley, 9 Follow carrier, 0 Cart A (the remaining presets are pointer-only) |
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

Eighteen presets, each with a smooth tween and a matching button. Keys `1`–`0` cover the first ten in panel order; the rest are reached from the preset list:

1. **Overview** — whole installation: mountain, both ropes, both carts and both terminals.
2. **Mountain** — the artificial hillside, terraces, crops and path.
3. **Lower station** — loading deck, drive skid and bull wheel.
4. **Upper station** — bench, unloading deck and return wheel.
5. **Motor / gearbox** — motor, brake disc, coupling, gearbox and shaft.
6. **Bull wheel** — grooved drive sheave, rope contact and guide sheaves.
7. **Guide sheaves** — the two return-leg deflection sheaves.
8. **Trolley / hanger** — track rope, trolley wheels, grip, hanger and basket.
9. **Follow carrier** — tracking camera on the moving Cart A trolley; you can still orbit while following.
10. **Top / site plan** — overhead plan view of the installation, both stations and the hill footprint. (No site-boundary ring is drawn; the ≈ 100 ft site radius is a reference value only, recorded in the parameter registry and Notes.)
11. **Isometric**, 12. **Front elevation**, 13. **Side elevation**, 14. **Return wheel**, 15. **Cargo close-up**, 16. **Terminations** (added in Phase 2).
17. **Cart A** — close tracking view of Cart A on lane A (added in Phase 3A).
18. **Cart B** — close tracking view of Cart B on lane B (added in Phase 3A).

Deep links: `?preset=motor`, `?mode=technical`, `?quality=low`, or a hash such as `#mountain` select a starting view. `?debug` shows draw-call, triangle and shadow diagnostics. Debug and QA surfaces are opt-in: a production page exposes no `window.ropewayViewer` handle and no fault-injection button unless it is opened with `?qa=1` or `?debug` (a development build always has them).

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
- **Drive control** now includes `Safety reset` (clears the E-stop or overspeed latch without moving either cart), `Return to home` (controlled travel of Cart A to the lower terminal, Cart B to the upper terminal) and `Reset demo`
  (restores the complete initial state: positions, trips, overspeed trip count, faults, speed preset).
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
- **Eighteen camera presets** (keys `1`–`0` cover the first ten): Phase 2 added
  Isometric, Front elevation, Side elevation, Return wheel, Cargo close-up and Terminations;
  Phase 3A appended **Cart A** and **Cart B**, leaving the key mapping unchanged.
- **Direct 3D selection**: clicking any tagged mesh highlights it in the scene and opens its
  registry entry; the highlight uses cloned materials and restores the originals on clear.

## 4. Simulation model

A single `SimulationController` owns all motion state; the 3D scene, the HUD and the technical overlay only *read* it. Nothing in the scene animates on its own timer.

- **Working plane** — the long straight haul legs and the bull/return wheel planes lie in the working plane inclined at **9.53°** (rise 2.45 m over 14.60 m horizontal, 14.80 m along the plane) — the approved illustrative simplification. The downhill guide-wheel arcs leave this plane into a vertical dip in each lane plane and return to it.
- **Haul-rope loop (Phase 3B 3D vertical-dip routing)** — a closed 3D loop solved numerically from **eight circles** with mixed wrap senses: lower bull wheel R **0.55 m** at (0, 0, 0) about +w, three vertical-axle (axis +v) lane-A guide wheels r **0.14 m** at centres (1.04, −0.55, −0.14), (1.41767, −0.55, +0.02051), (1.79535, −0.55, −0.14) with senses +1/−1/+1, upper return wheel R **0.55 m** at (D, 0, 0) about +w, and three mirrored lane-B guide wheels at v = +0.55 with senses −1/+1/−1, with `D = 14.804137935050456 m`. Signed wraps about each wheel's own axis: bull **+180.0°**, return **+180.0°**, lane A guides **+20° / −40° / +20°**, lane B guides **−20° / +40° / −20°**; total signed wrap **+360.0°**; loop length **33.144287836028575 m** (≈ 33.14 m). The dip bottom is at `w = −0.11947 m`, below the w = 0 haul plane and well below the track ropes at w = +0.38 m. The four uphill support rollers (U-A1/U-A2/U-B1/U-B2 at `u = 13.3041 / 13.8241 m`, `v = ±0.69 m`) touch the straight legs with zero wrap. Full derivation and test evidence: [`docs/CABLE_ROUTING_VERIFICATION.md`](docs/CABLE_ROUTING_VERIFICATION.md).
- **Two parallel track ropes** — Lane A at `v = −laneOffset = −0.55 m`, Lane B at `v = +laneOffset = +0.55 m` (constant separation 1.100 m), both stationary at normal offset 0.38 m with the same illustrative 0.12 m sag over the free span starting at `u = 2.28 m`. They are modelled as two separate meshes (`track-rope`, `track-rope-b`) with no motion update.
- **Counterbalanced dual-cart travel** — Cart A runs on lane A and Cart B on lane B; both cover the same **10.057050 m** travel per lane (`carrierVerticalTravel = 1.653566 m`) between the lower stop (`lowerStopU = 2.80 m`) and upper stop (`upperStopU = 12.854138 m`, i.e. D − 1.95 m). Stop sag is 0.0023 m (lower) and 0.0128 m (upper). Their stations are coupled by `s_B = travelLength − s_A`, so the carts are always at mirror positions and move in opposite directions. When Cart A arrives at the upper terminal, Cart B arrives at the lower terminal (and vice versa).
- **Motion profile** — trapezoidal speed profile: acceleration and deceleration 0.25 m/s², nominal speed 0.30 m/s (the 2×/4× presets scale elapsed time, not this monitored speed), terminal approach caps speed so the carts stop exactly at the stops. The simulation delta is clamped to 50 ms per step.
- **Synchronised motion** — bull wheel, return wheel, all ten guide wheels (each spinning with its own solved contact-side sense about its +v axle, so the dip entry and dip bottom wheels counter-rotate), motor shaft, brake disc, both carts' trolley wheels (opposite rotation signs), both hangers' damped swing and the signed haul-rope texture flow are all driven from the same signed net rope travel. `ropeTravel` is signed, so wheel rotation reverses correctly on downhill runs. Neither fixed track rope moves.
- **Trolleys and hangers** — each trolley stays aligned to the inclined plane at its lane offset on its track rope; each basket group counter-rotates so its hanger hangs vertically, and a damped pendulum model gives a small lateral swing (clamped to 5°) during acceleration and braking. Wheel radius 0.12 m, wheelbase 0.38 m, frame/clamp envelope and placeholder retention keeper plates are illustrative `ILL/ENG` geometry pending final mechanical design.
- **Simulated overspeed protection (Phase 3A)** — the controller divides actual speed by the time-scale to obtain **monitored nominal line speed** `|v| / speedScale` and compares it with `nominalSpeed × 1.25 = 0.375 m/s`. On trip it latches `overspeedLatched`, enters `FAULT`, flashes the HUD pill, applies emergency braking at 2.0 m/s² and blocks all drive commands until `Safety reset`. `Simulate overspeed` injects a runaway target of `nominalSpeed × 1.6 × speedScale` (unscaled 1.6× nominal, so 0.48 m/s at 1×), which crosses the threshold in roughly 1.5 s. Normal operation at 1×, 2× and 4× never trips because the monitor divides out the time-scale. This is a software supervision simulation only; no physical governor, overspeed counterweight, second brake or certification is modelled or implied (hardware realisation remains an engineering-validation item).
- **Brake** — spring-applied / released when running; caliper pads visibly close on the disc when applied.
- **Auto demonstration** — up → dwell → down → dwell; interrupted by any manual command, Stop or E-stop. After E-stop or an overspeed fault, Safety reset is required before anything moves again.

Simulated state machine: `IDLE` → `ACCEL_UP` ↔ `MOVING_UP` ↔ `DECEL_UP` → `UPPER_ARRIVAL` → (auto dwell) → `ACCEL_DOWN` ↔ `MOVING_DOWN` ↔ `DECEL_DOWN` → `LOWER_ARRIVAL` → (auto dwell) → …, with `STOPPED`, `ESTOP`, `FAULT` (latched overspeed supervision trip) and `READY` as required. Reversal from a moving state always passes through zero velocity before the opposite direction begins. While `ESTOP` or `FAULT` is latched, only `Emergency stop`, `Safety reset` (once at rest) and speed selection are accepted; `Reset demo` is refused while the machine is moving. Commands are validated: a non-finite speed preset is ignored and the scale is clamped to 0.5–4.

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
| Lower terminal deck | 0.92 m (≈ 3.0 ft), 4.3 × 2.4 m (`uA = −1.3 … uD = 3.0`) | UPA/ILL (inside stated 3–4 ft range) |
| Upper terminal deck | 3.10 m, 3.2 × 2.4 m | ILL |
| Bull / return wheel pitch radius | 0.55 m / 0.55 m (spoked, grooved, retaining flanges) | ILL (illustrative Phase 3B enlargement) |
| Lane offset (centreline to each track rope) | 0.55 m (Lane A −0.55 m, Lane B +0.55 m; separation 1.10 m) | ILL |
| Guide wheels (10, each on its own support assembly) | 6 downhill vertical-dip routing guides D-A1/D-A2/D-A3 (lane A) and D-B1/D-B2/D-B3 (lane B) r 0.14 m, all axles ROPE_V, three-wheel dip per lane + 4 uphill zero-wrap rollers U-A1/U-A2/U-B1/U-B2 r 0.14 m at `u = 13.3041 / 13.8241`, `v = ±0.69 m` | ILL |
| Haul-rope loop length | 33.144287836028575 m (≈ 33.14 m, 8-circle 3D loop) | derived |
| Track-rope offset above haul plane | 0.38 m | ILL |
| Track-rope visual sag (free span only) | 0.12 m | ILL |
| Rope diameters (track / haul) | 24 mm / 12 mm | ENG (illustrative sizes, not selected) |
| Trolley wheel radius / wheelbase | 0.12 m / 0.38 m | ILL (enlarged illustrative wheels, not final hardware) |
| Placeholder retention geometry | gap 0.03 m, thickness 0.016 m, width 0.05 m | ILL (placeholder only) |
| Carrier travel per lane | **10.057050 m** (`carrierVerticalTravel = 1.653566 m`; lower stop u = 2.80 m, upper stop u = 12.854138 m; stop sag 0.0023 / 0.0128 m) | derived |
| Hanger length / lateral offset / basket-rig drop | 0.325 m / 0.1 m / 0.087 m (`0.052 + 0.035 m`) | ILL |
| Basket floors vs decks | lower 1.74 m vs 0.92 m; upper 3.40 m vs 3.10 m (built lower floor 1.7438 m) | derived |
| Clearance result | worst rope gap 0.0266 m, worst support gap 0.1242 m, zero hits; 31/31 geometry checks | derived |
| Simulated nominal speed / accel / emergency decel | 0.30 m/s / 0.25 m/s² / 2.0 m/s² | ILL |
| Overspeed simulation | monitor `|v| / speedScale` vs 1.25× nominal (0.375 m/s); fault-injection target 1.6× nominal | ILL (simulated supervision only) |
| Gearbox ratio (visual only) | 20 : 1 | ILL |
| Combined budget / allocation / target | ₹15.0 L / ₹9–10 L / ₹9.5 L | UPR / UPA |
| Payload (per cart / system), dead weight, motor power & torque, brake torque, gearbox rating, rope tensions, foundation loads, slope stability, wind load, support-wheel linkage, certification | **`null` / undefined** | ENG / PVAL / UNC |

The registry is presentational only: no value in it is a hardware specification. Values in this table are the Phase 3B final values; the parameter registry remains classified `ILL`/`ENG`/`UNA` as labelled.

---

## 6. Disclosures and documented corrections

1. **Mountain width discrepancy (unresolved, not hidden).** The brief referenced a mountain width of 10–15 ft (3.05–4.57 m) alongside a 10–15 ft height. The illustrative base footprint is ≈ 6.7 × 5.9 m so that the hill reads as natural terrain rather than a cone. Height is inside the stated range — nominal parameter 3.35 m (≈ 11.0 ft), sampled terrain maximum 3.85 m (≈ 12.6 ft), Technical-overlay tag ≈ 3.7 m (12.1 ft) — but the footprint is **not** reconciled with the unconfirmed width reference. This is flagged in the in-app Notes dialog and in `BUILD_REPORT.md`.
2. **Haul-loop correction (re-solved in Phase 3A).** The source plan sketched two guide sheaves with ≈ 19° wrap on the straight carrier leg. A straight lane tangent to two equal wheels at the same offset cannot wrap an intermediate sheave. Phase 2 moved both guide sheaves to the return leg, but its all-CCW solver gave a slanted return tangent and only 6.9° / 8.7° wraps. Phase 3A re-solves the loop with mixed wrap senses so that **both** haul-rope lane legs are exactly straight at v = ±0.45 m, which is required for two parallel stationary track ropes. The resulting wraps are guide A **+57.4° CCW** and guide B **−32.6° CW**; both guide sheaves sit on the +v/return side after the return line and before the bull wheel. The plan’s printed wrap figures (≈ 19°, ≈ 218°) are not used.
3. **Lower-terminal interpretation.** The “3–4 ft lower terminal” reference was interpreted as the working deck height: the deck sits at 0.90 m (≈ 3.0 ft) and the bull-wheel centre at 1.62 m. This is an illustrative reading, not a confirmed dimension.
4. **No invented ratings.** Motor power, payload, rope tensions, brake torque, gearbox rating and certifications do not appear anywhere as numbers.
5. **Budget is context, not a quotation.** INR 9–10 lakh (target 9.5) inside a combined INR 15 lakh programme is shown as allocation only; no supplier pricing, capacity or physical feasibility is claimed. **Phase 3A adds zero BOM lines and zero allowances**; BOM totals remain Low ₹9.00 L / Target ₹9.50 L / High ₹10.00 L.
6. **Phase 3B illustrative hardware is not a specification.** The 0.55 m pitch radius (= lane offset), 0.14 m guide wheels, 0.12 m trolley wheel radius, 0.38 m wheelbase and placeholder retention keeper-plate dimensions (`retentionGap`, `retentionThickness`, `retentionWidth`) are classified `ILL/ENG` scene values to show the kinematic arrangement. Phase 3B models the eight guide wheels on eight individual fixed support assemblies (inspector wording uses the stakeholder term “transformer”); the assembly is illustrative `ILL` geometry, not a structural design, and carries no priced BOM line. Final wheel/gauge figures, counterweight purpose/coupling/travel and engineering validation remain open.
7. **Simulated overspeed protection is a software demonstration only.** The monitor, fault-injection button, `FAULT` latch, emergency braking and trip counter exist solely inside the simulation. No mechanical overspeed governor, overspeed counterweight, independent second brake, sensor, wiring or certification is modelled or implied; those require professional design and validation (Phase 3B / ENG / PVAL).
8. **Payload figures are provisional.** Phase 3B adds a payload/counterbalancing dashboard with per-cart inputs 0–200 kg (default 200 kg descending / 150 kg ascending). The 200 kg value is a provisional target, not a verified safe working load; payload-per-cart vs payload-per-system remains unresolved (`UNC`). Gravity force and energy figures are idealised point-mass estimates only, with friction, inertia, wind and drive-train losses ignored, and are not a motor-sizing basis or validated load capacity.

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
│  ├─ DUAL_CART_GEOMETRY_DERIVATION.md  Phase 3A mixed-sense loop re-solve, parallel-lane proof and assumptions
│  ├─ ENGINEERING_COMPONENT_REPORT.md   Generated component registry report (41 entries)
│  ├─ MATERIAL_SELECTION_REPORT.md      Generated material/selection report
│  ├─ BILL_OF_MATERIALS.md              Generated BOM report (totals unchanged at ₹9.00 / ₹9.50 / ₹10.00 L)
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
│  │  ├─ loop.ts               Mixed-sense oriented tangent + wrapped-circle closed-loop solver
│  │  ├─ terrain.ts            Mountain heightfield, terraces, bench mask, path centreline
│  │  └─ SimulationController.ts  Dual-cart state machine, motion profile, swing, auto demo, E-stop and overspeed latches, fault injection
│  ├─ scene/
│  │  ├─ frame.ts              Engineering (x,y,z) ↔ Three.js (x,z,−y) conversion
│  │  ├─ textures.ts           Procedural canvas textures (rope strands, metal, produce, labels)
│  │  ├─ materials.ts          Shared material library
│  │  ├─ terrainMesh.ts        Mountain mesh + triplanar shader, ground, far relief, trees, crops, rocks, path
│  │  ├─ ropeway.ts            Stations, drive train, sheaves, two track ropes, two counterbalanced carts, anchors
│  │  └─ Viewer.ts             Renderer, lights, shadows, OrbitControls, 18 presets, modes, labels, raycast selection
│  ├─ engineering/
│  │  ├─ registry.ts           41-entry engineering component registry (incl. simulated overspeed protection)
│  │  └─ bom.ts                Preliminary BOM categories and totals (unchanged by Phase 3A)
│  └─ ui/
│     ├─ components.ts         Phase 2 component profile copy and preset order
│     └─ format.ts             Metre / feet / speed formatting
├─ tests/
│  ├─ geometry.test.ts         Mixed-sense loop topology, wraps, parallel lanes, tangent/clearance checks, stops
│  ├─ simulation.test.ts       Motion profile, terminal stops, reversal at v=0, E-stop latch, reset, auto demo
│  ├─ dualCart.test.ts         Counter-motion invariant, both carts' wheels/swing, overspeed monitor/latch/fault/reset
│  ├─ phase2.test.ts           Registry completeness, BOM totals, mountain consistency, safety semantics, principle tour
│  └─ terrain.test.ts          Height band, terraces, upper bench clearance, path
├─ scripts/
│  └─ qa-cdp.mjs               Headless-Edge (CDP) browser QA harness against a running server
├─ public/favicon.svg
├─ vite.config.ts, tsconfig.json, package.json, package-lock.json
└─ dist/                       Production build (generated by `npm run build`)
```

### Architecture in one paragraph

`parameters.ts` → `derived.ts`/`loop.ts` compute every coordinate, radius, tangent point, lane offset, travel sample and validation check. `SimulationController` is pure TypeScript with no Three.js or DOM imports; it consumes parameters and commands and emits `SimState` for both carts, including the overspeed monitor/latch and fault injection. `Viewer` owns the Three.js renderer, scene, camera rig and technical overlay, and each frame reads the simulation state to drive wheel rotations (`spinWheel()` composes plane-normal tilt with spin so tilted wheel axes stay correct; guide B rotation is negated), signed haul-rope UV flow, both trolley translations, hanger counter-rotation/swing and brake caliper position. `main.ts` binds buttons and keys to commands and paints the dual-cart/overspeed HUD from the same state.

---

## 8. Verification

All commands below are run from this folder. The results recorded here and in `docs/test-checklist.md` refer to the final build.

```bat
npm run typecheck    :: tsc --noEmit
npm run test         :: vitest run (89 tests in 6 files)
npm run build        :: tsc --noEmit && vite build
npm run preview -- --host 127.0.0.1 --port 5180
node scripts/qa-cdp.mjs "http://127.0.0.1:5180/?qa=1" docs/screenshots
node scripts/qa-cdp.mjs --self-test                 :: must exit 1 (proves the gate can fail)
node scripts/prod-gate-qa.mjs http://127.0.0.1:5180 docs/screenshots
```

- **Type check** — no errors.
- **Unit tests** — **89 passing tests in 6 files**: `tests/geometry.test.ts` (15), `tests/simulation.test.ts` (12), `tests/dualCart.test.ts` (12), `tests/phase2.test.ts` (22), `tests/terrain.test.ts` (5) and `tests/regressions.test.ts` (23). They cover the mixed-sense loop topology and wraps, two parallel straight lanes, clearances, travel stops, basket clearances, the trapezoidal motion profile, terminal auto-stop, reversal only through zero velocity, speed scaling, E-stop latch/ignore, dual-cart counter-motion and wheel/swing behaviour, overspeed monitoring and fault latch/reset, and auto-demo sequencing. `tests/regressions.test.ts` adds the audit regressions: time-scaling invariance, reset-at-rest guards (monitored speed at every preset), non-finite dt handling, dwell/auto handling, fault lifecycle and honest arrival message, grip sag, real haul-rope flow mapping, disposal and preset-order consistency.
- **Production build** — succeeds (27 modules transformed); output is one HTML file plus one CSS and one JS asset under `dist/assets/`: `index.html` 26.67 kB (gzip 7.67), `index-DA7p_NEE.css` 23.25 kB (gzip 5.78), `index-BcYuLLfx.js` 809.72 kB (gzip 219.97). No external URLs are referenced by the build.
- **Docs regeneration** — `node scripts/gen-docs.mjs` regenerated the three engineering/BOM reports from the 41-entry registry; BOM totals remain ₹9.00 L / ₹9.50 L / ₹10.00 L (zero Phase 3A BOM lines).
- **Browser QA** — `scripts/qa-cdp.mjs` drives a real headless Microsoft Edge (WebGL via SwiftShader) through the Chrome DevTools Protocol against the **production preview** server. Final run: exit 0, **30/30 gates passed**, all probe flags true, **0 console lines**, **36 screenshots**, log in `docs/screenshots/qa-log.txt` and structured report in `docs/screenshots/report.json`.

The QA run covers the full Phase 1/2 flow — idle → Start → uphill → 4× → exact upper/lower stops → E-stop latch/blocking → Reset → 18 presets → real mouse orbit/zoom/pan → Technical mode → Auto demo → Notes, plus the searchable directory, rich inspector, BOM browser, 8-step principle tour, dimensions, exploded view, isolate, Return to home and Reset demo — and adds Phase 3A probes: both track ropes present with unchanged texture offsets, guide A/B spinning in opposite senses, opposite cart-wheel spin, midpoint lane separation 0.90 m with `s_A + s_B = travelLength`, 4× time-scale not tripping supervision, `Simulate overspeed` → `FAULT` / HUD `TRIPPED` / drive buttons disabled / commands blocked / emergency stop / `Safety reset` clears latch and keeps trip count, and the Cart A / Cart B presets. Console output remains clean.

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
- **Phase 3A hardware geometry is illustrative**: the enlarged 0.45 m pitch radius (= lane offset), 0.12 m trolley wheel radius, 0.38 m wheelbase and placeholder retention keeper plates are `ILL/ENG` scene values pending final mechanical design. The support-wheel (“transformer-style”) linkage is `UNC` — not separately modelled and with no BOM line.
- **Overspeed protection is simulated only** (software monitor, `FAULT` latch, emergency braking and debug fault injection). No physical governor, overspeed counterweight, independent second brake or certification is modelled; these and the final BOM re-baseline remain Phase 3B / engineering-validation items.
- **Payload deployment basis is unresolved (`UNC`)**: whether the stated payload is per cart or for the whole system is not asserted; Phase 3A adds zero BOM lines and no cost allowance.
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

### Verification status (Phase 2 baseline)

- `npm run typecheck` — clean (0 errors).
- `npm run test` — **50 / 50 passing** in 4 files (28 Phase 1 + 22 Phase 2: registry
  completeness, BOM totals inside INR 9–10 lakh, mountain-metric consistency, Safety reset vs
  Return to home vs Reset demo, E-stop latch semantics, working-principle integrity).
- `npm run build` — production bundle rebuilt for Phase 2.
- `scripts/qa-cdp.mjs` — real-browser QA green with **0 console errors** and **27
  screenshots**, including probes for the searchable directory, rich inspector, BOM browser,
  8-step principle tour, dimensions mode, exploded view, isolate, the six new presets,
  Return-to-home and Reset-demo behaviour.

---

## 12. Phase 3A two-track-rope, two-cart layer

All Phase 2 features, tests and controls are preserved; Phase 3A is additive and remains
uncommitted pending review.

### Geometry first (before scene work)

- `docs/DUAL_CART_GEOMETRY_DERIVATION.md` records the mandatory re-solve of the haul-rope
  loop so that **two stationary track ropes are exactly parallel**:
  - mixed-sense solver in `src/simulation/loop.ts`: bull `(0,0) R 0.45 CCW` → return
    `(D,0) R 0.45 CCW` → guide B `(1.00, 0.61) r 0.16 CW` → guide A `(0.50, 0.55) r 0.16 CCW`
    → bull;
  - wraps +155.2° / +180.0° / +57.4° / −32.6°, signed total +360.0°; loop length 32.566 m;
  - straight carry leg at `v = −0.45 m` and straight return leg at `v = +0.45 m`, giving
    lanes at ±`laneOffset` with constant 0.900 m separation and identical sag;
  - `geometryChecks()` passes all checks; geometry tests cover both lanes, alternate
    parameter sets, signed tangent, clearances and non-self-intersection.
- Parameterised values in `src/config/parameters.ts`: `laneOffset = 0.45`, bull/return pitch
  radius `0.45`, guide A/B centres, `trolley.wheelRadius = 0.12`, `wheelbase = 0.38`,
  placeholder retention dimensions and `sim.overspeedFactor / faultSpeedFactor`.

### Simulation, scene and UI

- **Dual carts**: `s_B = travelLength − s_A`; both carts, wheels, hangers, arrows, cargo and
  technical labels are built and updated. Track ropes are separate stationary meshes
  (`track-rope`, `track-rope-b`); guide B scene rotation is negated; haul-rope UV flow is
  driven by signed net rope travel so it reverses correctly downhill.
- **Overspeed supervision simulation**: monitored speed is the physical speed `|v|` (the preset scales time, not the monitored value) compared with 1.25× nominal (0.375 m/s); `Simulate overspeed` / `injectFault` injects a 1.6× nominal runaway, latches `FAULT`, applies emergency braking and blocks drive commands until `Safety reset` at rest (or `Reset demo` at rest). Normal 4× demo never trips, including across a mid-run preset change.
- **HUD**: overspeed row/status, both carts' position/progress/terminal status, monitored
  speed/threshold rows; drive controls gated on `estopLatched || overspeedLatched`.
- **Presets**: 18 total, ordered by the single `PANEL_PRESET_ORDER` list used by the panel markup (guarded by a DOM-order test), the digit handler, the tests and the documented 1–0 key table; `cartA`/`cartB` sit at positions 10–11 so digit `0` selects Cart A.
- **Registry**: 41 entries (added `overspeed-protection`, `not-separately-modelled`,
  simulated-only disclosures); **BOM untouched** — totals stay ₹9.00 / ₹9.50 / ₹10.00 L,
  zero new BOM lines or allowances.

### Phase 3A verification (final run)

- `npm run typecheck` — **PASS**, 0 errors.
- `npm run test` — **PASS**, **89 / 89** in 6 files (terrain 5, simulation 12, phase2 22,
  dualCart 12, geometry 15, regressions 23), repeated three times with identical results.
- `npm run build` — **PASS** (see §8 sizes).
- `node scripts/gen-docs.mjs` — regenerated 3 docs from source; BOM totals unchanged.
- `node scripts/qa-cdp.mjs "http://127.0.0.1:5180/?qa=1" docs/screenshots` — **PASS**, exit 0,
  **30/30 gates**, **0 console lines**, **36 screenshots** (new: `17a-preset-cart-a.png`,
  `17b-preset-cart-b.png`, `18-dual-cart-midpoint.png`, `19-fault-overspeed-braking.png`,
  `20-fault-overspeed-latched.png`, `20-mobile-390x844.png`, `20-mobile-430x932.png`,
  `21-tablet-834x1194.png`, `22-desktop-1366x768.png`). `--self-test` exits 1 and
  `scripts/prod-gate-qa.mjs` passes 7/7. Follow-up independent re-audits found residual items
  R1–R6 (simulation) and Q1–Q12 (scene/UI/a11y); all confirmed defects were fixed and are
  tracked with per-item evidence in `docs/REMEDIATION_LEDGER.md`.

### Deferred to Phase 3B / unresolved (not implemented in 3A)

- Final wheel/gauge figures and final offset retention guide-wheel detail.
- Counterweight purpose/coupling/travel; mechanical governor / independent overspeed
  protection hardware.
- “Transformer-style” support-wheel linkage (remains `UNC`, not separately modelled, no BOM
  line).
- Payload-per-cart vs payload-per-system clarification and final BOM re-baseline within the
  budget envelope.

No commits, pushes or deployments were performed in Phase 3A.

---

## 13. Phase 3B mechanical refinement — final status (20 December 2026)

Branch `phase-3b-mechanical-refinement` (based on `fea640b` = Phase 3A = `main`). **All Phase 3B work is uncommitted.** Full record: [`PHASE_3B_FINAL_REPORT.md`](PHASE_3B_FINAL_REPORT.md).

- **Final geometry:** `lowerStopU = 2.8`, `upperStopU = 12.8541`, `travelLength = 10.057050`, `carrierVerticalTravel = 1.653566`, `hangerLength = 0.325`, `deckLength = 4.3` (lower deck `uA = −1.3 … uD = 3.0`), `hangerSideOffset = 0.1`, `basketRigDrop = 0.087`, stop sag 0.0023 / 0.0128 m, basket floors 1.74 m / 3.40 m, built lower basket floor 1.7438 m, lane separation 1.10 m.
- **Mechanics:** spoked/grooved bull + return wheels, 10 guide wheels (6 downhill vertical-dip routing + 4 uphill support rollers) on 10 individual fixed support assemblies (inspector wording uses the stakeholder term “transformer”), `buildBullSectionModel` cross-section display, guards, motor/gearbox and tensioning.
- **Payload and safety:** payload/counterbalancing dashboard (`PAYLOAD_SCENARIOS`, `PAYLOAD_DISCLAIMER`; idealised point-mass estimates only, not a validated load capacity), reverse-direction control, gravity-assisted descent/E-stop logic.
- **Camera presets:** 31 total (13 Phase 3B preset views including bull cross-section, bull spokes/hub, uphill/downhill guides, support assembly, downhill/uphill routing, gearbox & shaft, tensioning, midpoint clearance, track vs haul rope, exploded view, counterbalancing).
- **Clearance fix:** stop moved 0.6 m, deck extended to `uD = 3.0`, hanger lengthened to 0.325 m, hanger lateral offset 0.1 m; the 3D vertical-dip entry was later shifted to `entryU = 1.04 m` so the outer dip flange edge (≈ 1.99 m) keeps the parked lower-stop basket and hanger clear. Phase 3B tests cover cart clearance against every guide wheel and support; the 3D routing correction is recorded in [`docs/CABLE_ROUTING_VERIFICATION.md`](docs/CABLE_ROUTING_VERIFICATION.md).
- **Final verification:** `npx tsc --noEmit` clean; `npx vitest run` **118/118** in 7 files; `geometryChecks()` **31/31**; `npm run build` OK (`dist/assets/index-BYNZ63-h.js` 891.38 kB / gzip 242.31 kB, CSS `index-DxqI1lyA.css` 25.60 kB); `scripts/qa-cdp.mjs` **36/36 gates** with 0 console lines and 7 responsive viewports; `scripts/prod-gate-qa.mjs` **7/7**; 53 PNG files in `docs/screenshots/`.
- **Limitations:** illustrative kinematic prototype only — goods only, not certified, no validated load capacity; Phase 3B hardware remains unpriced (BOM totals stay ₹9.00 / ₹9.50 / ₹10.00 lakh); headless SwiftShader gives no real-GPU FPS; test-only `vitest`/`tinypool` advisories remain without upgrade.
