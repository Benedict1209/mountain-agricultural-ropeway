# Mountain Agricultural Goods Ropeway

An interactive, real-time 3D prototype of a **single-span, reversible bicable agricultural goods ropeway**, built as a browser-based engineering demonstration.

The scene combines a procedural mountain landscape with two counterbalanced goods carriers, two parallel stationary track ropes, a continuous moving haul rope, grooved drive and return wheels, guide wheels, terrain terraces, stations and an illustrative drive train. Users can run the ropeway, inspect its components, study the working principle, explore an exploded view and review a preliminary bill of materials.

**Live demo:** [https://mountain-agricultural-ropeway.vercel.app](https://mountain-agricultural-ropeway.vercel.app)

> **Safety notice:** This is an illustrative kinematic and presentation prototype only. It carries goods only, never passengers. It is not certified, not engineering-validated and not intended for construction, procurement or control of real machinery.

---

## Screenshots

### Desktop overview

![Desktop overview of the mountain agricultural goods ropeway](docs/screenshots/live-production/live-desktop-idle.png)

### Counterbalanced transport in motion

![Both carriers moving in opposite directions along the parallel track ropes](docs/screenshots/live-production/live-desktop-running.png)

### Mobile layout

<img src="docs/screenshots/live-production/live-mobile-390x844.png" width="390" alt="Mobile layout of the ropeway prototype at 390 by 844 pixels" />

More verification screenshots are available in [`docs/screenshots/`](docs/screenshots/), including close-ups, exploded views, the bill of materials, responsive layouts and component inspection.

---

## Features

### Ropeway and carrier mechanics

- **Two counterbalanced goods carriers** — Cart A operates on Lane A and Cart B on Lane B. Their positions are coupled (`s_B = travelLength - s_A`), so they move simultaneously in opposite directions and meet the opposite terminal stops together.
- **Shared four-wheel tandem carrier design** — both carriers are generated from the same builder and include four grooved trolley wheels, two tandem bogies, a main frame, two haul-rope clamp stations, an articulated suspension linkage, a hanger and a reinforced goods basket with procedural produce.
- **Parallel track ropes** — two stationary galvanised track ropes support the carriers on separate lanes at a constant separation.
- **Moving haul-rope loop** — a continuous closed haul rope routed around the drive bull wheel, the return wheel, four downhill routing guide wheels (two per lane) and four uphill support rollers, with illustrated vertical-dip routing in each lane.
- **Synchronised animation** — bull wheel, return wheel, guide wheels, trolley wheels, haul-rope strand flow and carrier hanger swing are driven from the same simulated travel state. Wheel and flow directions reverse for downhill travel.
- **Procedural mountain site** — irregular heightfield hill with terraces, crop rows, a winding path, rock outcrops, stations, loading decks, railings and a shelter, all generated in code.

### Operation and safety simulation

- Start, uphill, downhill, controlled stop, reverse direction, return to home and reset demonstration controls.
- Latched emergency stop with safety reset, overspeed supervision simulation, fault injection for QA and controlled braking.
- Adjustable speed presets, automatic uphill/downhill demonstration mode and payload scenarios.
- Per-cart payload controls with a counterbalancing dashboard. Payload figures are provisional and are not a validated load capacity.

### Engineering exploration

- Four visual modes: **Realistic**, **Technical**, **Principle** tour and **Dimensions**.
- Interactive camera with orbit, zoom, pan, touch support, fullscreen and **35 camera presets** for stations, wheels, carriers, routing, clearances, gearbox, tensioning, counterbalancing and more.
- **Click-to-inspect** selection in the 3D scene with component highlighting and a detailed inspector card.
- **Searchable component directory** with category filtering and live result counts.
- **Eight-step working-principle tour** with step-by-step camera positions and explanations.
- **Assembly tools** including an exploded-view slider, mountain isolation and dimension annotations.
- **Preliminary bill-of-materials browser** with budget categories, allowance status and delta notes.
- Responsive desktop, tablet and mobile layouts with accessible dialog behavior and keyboard operation.

---

## Technology stack

| Layer | Technology |
| --- | --- |
| Language | TypeScript 5.9 |
| 3D rendering | Three.js 0.187 |
| Build tool and dev server | Vite 7.3 |
| Tests | Vitest 3.2 |
| UI | Semantic HTML, CSS and TypeScript |
| Assets | Procedural Three.js geometry, canvas textures and inline SVG — no external models, fonts, textures or CDNs |
| Deployment | Vercel static production build |

The simulation layer is pure TypeScript with no Three.js or DOM dependencies. Geometry and rendering read the simulation state each frame, and all displayed parameters are generated from source rather than downloaded at runtime.

---

## Getting started

### Prerequisites

- Node.js 20 or newer
- npm
- A WebGL2-capable modern browser such as Microsoft Edge, Google Chrome or Firefox

### Clone and run locally

```bash
git clone https://github.com/Benedict1209/mountain-agricultural-ropeway.git
cd mountain-agricultural-ropeway
npm ci
npm run dev -- --port 5180
```

Open <http://127.0.0.1:5180/>.

### Production build and local preview

```bash
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Then open <http://127.0.0.1:4173/>. The production build is written to `dist/` and requires no network connection at runtime.

### Windows one-click local demo

After installing dependencies once with `npm ci`, double-click `start-demo.bat`. It checks for the production build, starts the Vite preview server on `127.0.0.1:4173` and opens Microsoft Edge or the default browser. Set `ROPEWAY_PORT` before launching to use a different port.

---

## Using the prototype

### Drive controls

| Control | Action |
| --- | --- |
| **Start** | Runs the ropeway in the direction implied by Cart A's position. |
| **Uphill / Downhill** | Commands the selected travel direction for Cart A, with Cart B moving oppositely on its lane. |
| **Stop** | Performs a controlled stop and applies the brake. |
| **Reverse direction** | Reverses the commanded travel direction after a controlled stop. |
| **Emergency stop** | Applies emergency braking and latches the E-stop state until reset at rest. |
| **Safety reset** | Clears a latched E-stop or overspeed fault once the machine is stationary. |
| **Return to home** | Drives both carriers in a controlled manner back to their lower/upper home positions. |
| **Reset demo** | Restores the complete initial state, including positions, trips, faults and speed preset. |
| **Auto demo** | Repeats a complete uphill and downhill demonstration cycle. |
| **Speed presets** | Change simulation time scale only; monitored physical speed is unchanged. |

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| <kbd>U</kbd> / <kbd>D</kbd> | Uphill / downhill |
| <kbd>Space</kbd> | Controlled stop (when focus is not on a button or link) |
| <kbd>E</kbd> | Emergency stop |
| <kbd>R</kbd> | Safety reset / acknowledge |
| <kbd>A</kbd> | Toggle auto demonstration |
| <kbd>1</kbd>–<kbd>0</kbd> | First ten camera presets in panel order |
| <kbd>T</kbd> | Toggle Technical / Realistic mode |
| <kbd>Q</kbd> | Toggle rendering quality |
| <kbd>F</kbd> | Fullscreen |
| <kbd>H</kbd> | Open the notes and assumptions dialog |
| <kbd>Esc</kbd> | Close a dialog or exit fullscreen |

### Mouse and touch

- **Left-drag** to orbit the camera.
- **Mouse wheel or pinch** to zoom.
- **Right-drag or two-finger drag** to pan.
- **Click a machine part or the terrain** to highlight and inspect it.
- Use the **Views** panel or **Components** directory to jump to a component or camera preset.

### Deep links and query options

| Option | Effect |
| --- | --- |
| `?quality=low` | Start in the lower-cost rendering mode. |
| `?mode=technical` | Start in Technical mode. |
| `?preset=overview` | Start at a named camera preset, such as `motor`, `bull`, `guides` or `cartA`. |
| `?qa=1` or `?debug` | Enable opt-in QA/debug handles and fault-injection controls. |
| `#mountain` | Open a hash-selected view. |

Debug and QA surfaces are hidden on the normal production page unless explicitly requested.

---

## Verification

Run the local quality gates from the repository root:

```bash
npm run typecheck
npm run test
npm run build
```

Expected current results:

- TypeScript check: clean.
- Unit tests: **9 test files, 138 tests passing**, covering geometry, cable routing, carrier clearances, dual-cart simulation, terrain, registry and regressions.
- Production build: succeeds and emits `dist/index.html`, a CSS asset and a JavaScript asset.

The repository also contains browser QA harnesses under `scripts/`:

- `scripts/qa-cdp.mjs` — full interactive Edge CDP verification against a running URL.
- `scripts/mandatory-qa.mjs` — carrier, rendering and console checks.
- `scripts/carrier-qa.mjs` — focused carrier reconstruction checks.
- `scripts/prod-gate-qa.mjs` — production-gate checks.
- `scripts/gen-docs.mjs` — regenerates engineering, material and BOM documents from source.

Live production verification evidence and screenshots from the latest public deployment are stored in [`docs/screenshots/live-production/`](docs/screenshots/live-production/).

---

## Project structure

```text
mountain-ropeway/
├── index.html                     Application shell, controls, panels and dialogs
├── src/
│   ├── main.ts                    UI wiring, keyboard controls, deep links and modals
│   ├── styles.css                 Responsive application styling
│   ├── config/
│   │   ├── parameters.ts          Central classified parameter registry
│   │   └── derived.ts             Incline frame, rope routing and geometry checks
│   ├── simulation/                Deterministic dual-cart state machine and motion model
│   ├── scene/                     Procedural terrain, mechanics, carriers, ropes and materials
│   ├── engineering/               Component registry and preliminary BOM
│   └── ui/                        Inspector, directory, presets and formatting helpers
├── tests/                         Geometry, simulation, carrier, terrain and regression tests
├── scripts/                       Browser QA and documentation generation tools
├── docs/                          Engineering reports, verification evidence and screenshots
├── public/                        Favicon
├── start-demo.bat                 One-click offline Windows preview launcher
├── vercel.json                    Vercel build and output configuration
├── vite.config.ts
├── tsconfig.json
└── package.json
```

Additional documentation:

- [`docs/CARRIER_REDESIGN_REPORT.md`](docs/CARRIER_REDESIGN_REPORT.md) — shared tandem carrier reconstruction.
- [`docs/CABLE_ROUTING_VERIFICATION.md`](docs/CABLE_ROUTING_VERIFICATION.md) — 3D haul-rope routing and guide-wheel verification.
- [`docs/ENGINEERING_COMPONENT_REPORT.md`](docs/ENGINEERING_COMPONENT_REPORT.md) — component registry report.
- [`docs/MATERIAL_SELECTION_REPORT.md`](docs/MATERIAL_SELECTION_REPORT.md) — material and selection report.
- [`docs/BILL_OF_MATERIALS.md`](docs/BILL_OF_MATERIALS.md) — preliminary bill of materials.
- [`docs/test-checklist.md`](docs/test-checklist.md) — verification checklist and evidence.
- [`docs/VIVA_QUESTIONS_AND_ANSWERS.md`](docs/VIVA_QUESTIONS_AND_ANSWERS.md) — presentation and viva preparation.
- [`docs/presentation-script.md`](docs/presentation-script.md) — demonstration cue sheet.

Some documents under `docs/` and the build reports in the repository root are historical records of earlier design iterations. The current implementation is defined by the source code and validated by the test suite.

---

## Deployment

The live site is deployed as a static Vite application on Vercel:

- **Production URL:** [https://mountain-agricultural-ropeway.vercel.app](https://mountain-agricultural-ropeway.vercel.app)
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Framework preset:** Vite

The repository contains no environment files, credentials, API keys or server-side secrets. Local environment files (`.env*`) and Vercel project configuration (`.vercel/`) are ignored by Git.

---

## Scope and limitations

- This is a kinematic demonstration, not a validated engineering design. It does not model loads, rope stretch, tensions, friction, motor dynamics, braking-distance physics, wind, structural capacity or geotechnical conditions.
- The site is a single illustrative span. Real installations normally require intermediate supports and a detailed engineering study.
- The bull wheel, return wheel, guide wheels, trolley wheels, clamps, suspension, basket and support assemblies are illustrative procedural geometry, not manufacturer models or fabrication drawings.
- Payload values, speed, forces and energy figures are provisional simulation inputs. The payload dashboard is not a safe-working-load or motor-sizing calculation.
- Overspeed protection, emergency braking and fault handling exist only inside the software simulation. No physical governor, independent brake or safety certification is represented.
- The bill of materials and budget envelope are context for the demonstration, not supplier quotations or procurement documents.
- Rendering verification was performed with headless browser software WebGL; it does not represent measured GPU frame rates on a specific machine.

See the in-app **Notes** dialog and the documentation under `docs/` for further assumptions and disclosures.

---

## License

No open-source license has been declared for this repository. All rights are reserved by the author unless a license is added.
