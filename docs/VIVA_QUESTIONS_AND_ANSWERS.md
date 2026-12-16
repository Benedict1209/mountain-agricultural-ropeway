# Viva Questions and Answers — Mountain Agricultural Goods Ropeway Prototype

*58 questions with answers drawn from the actual prototype, its tests and its documentation.
Nothing here invents a hardware rating, a vendor price or a certification.*

---

## Part A — Concept and scope

**Q1. What exactly is this project?**
An interactive 3D digital prototype of a single-span, reversible **bicable material ropeway**
that carries agricultural produce from a lower collection terminal to an upper hillside
terminal. It demonstrates kinematics, layout, safety behaviour and presentation — it is not a
design for construction.

**Q2. What does "reversible bicable" mean?**
*Bicable* means two ropes: a stationary **track rope** that carries the load and a moving
**haul rope** that provides traction. *Reversible* means the same single carrier travels up,
dwell-loads/unloads, and travels back down — there is no circulating rope loop with multiple
cars.

**Q3. Why a ropeway instead of a road or conveyor on the hillside?**
A single span clears the cultivated terraces without cutting a road up the slope, needs no
intermediate supports on the cultivated ground, and handles the steep grade in one hop. These
are concept arguments only — no feasibility study has been done.

**Q4. What is the payload?**
**200 kg is a provisional goods-payload target only** — pending confirmation and engineering
validation. It excludes the carrier, hanger and rigging dead mass, and it is never presented as
a validated load rating. Goods only, never passengers.

**Q5. What is deliberately NOT defined?**
Thirteen engineering values are `null` by design: payload rating, carrier dead weight, motor
power, motor torque, brake holding torque, gearbox rating, track-rope tension, haul-rope
tension, foundation loads, tower/footing design, slope-stability FoS, wind load and rope
certification. See `docs/ENGINEERING_CALCULATION_REQUIREMENTS.md`.

**Q6. Why leave so many values undefined instead of estimating them?**
Because inventing a motor rating, rope diameter or tension would create false credibility.
The prototype proves *behaviour and layout*; sizing requires site data, load cases and a
qualified engineer. The UI labels every such value as ENG/PVAL/UNC.

**Q7. What do the classification tags mean?**
UPR = fixed user requirement; UPA = user-provided approximate value; UNC = unconfirmed and
deliberately unresolved; ILL = illustrative scene assumption; ENG = engineering calculation
required before any real build; PVAL = professional validation required.

**Q8. Who is the intended audience?**
A review panel or viva audience evaluating the prototype: it must show working motion,
honest engineering status, and a believable but clearly-labelled preliminary budget.

---

## Part B — Geometry and layout

**Q9. What is the incline of the line?**
9.53°, from a 14.60 m horizontal wheel-centre span and a 2.45 m rise, giving a 14.8041 m
distance along the inclined plane.

**Q10. How do the engineering coordinates map to the 3D scene?**
Engineering model: +X uphill, +Y lateral, +Z up. Three.js scene: x = X, y = Z, z = −Y. Every
mechanical part is authored in a rope frame (u along the incline, v lateral, w normal to the
working plane) and placed by one matrix, so the incline is applied exactly once.

**Q11. What are the wheel radii?**
Bull wheel and return wheel: 0.30 m pitch radius. Guide sheaves: 0.16 m, located at
A(0.60, 0.30) and B(1.35, 0.40) on the return leg.

**Q12. What wrap angles does the haul rope develop?**
165.5° on the bull wheel, 178.9° on the return wheel, and 6.9° / 8.7° on the two guide
sheaves. These are **computed by the loop solver**, not copied from the source plan.

**Q13. The source plan showed about 19° of wrap on a straight leg — why is your answer
different?**
Geometrically, a straight lane tangent to two equal wheels at the same offset cannot wrap an
intermediate sheave at all. The prototype therefore places both guide sheaves on the *return*
(unloaded) leg where they develop measurable wrap, solves the closed loop numerically, and
documents this as a correction.

**Q14. What is the closed-loop length and how far does the carrier travel?**
Loop ≈ 31.52 m of rope; carrier travel is 12.007 m between the lower stop (u = 1.80 m) and the
upper stop (u = 13.8041 m).

**Q15. How is the fixed track rope shaped?**
It sits in lane v = −0.30 m at a normal offset w = +0.38 m from the working plane, with an
illustrative cosine-bell sag of 0.12 m over u = 1.90 → 14.1041 m — zero slope at both ends so
it stays tangent to the saddle geometry. The track rope never moves.

**Q16. What are the mountain's dimensions?**
Nominal design height 3.35 m (≈ 10.99 ft, inside the stated 10–15 ft range); sampled maximum
3.853 m including local ridges; footprint radii 3.35 × 2.95 m (≈ 6.7 × 5.9 m) centred at
(5.0, 0.0); upper bench at 2.80 m elevation near (3.55, 0.10).

**Q17. There is a width discrepancy in the brief — how do you handle it?**
The brief referenced a 10–15 ft (3.05–4.57 m) mountain *width*, but a 6.7 × 5.9 m illustrative
footprint was used so the hill reads as natural terrain. The discrepancy is **disclosed, not
hidden and not resolved** — it appears in the notes modal, the README, the build report and a
unit test that pins it. All user-facing dimensions derive from `mountainMetrics()` so the UI,
docs and geometry cannot disagree.

**Q18. Where does the lower terminal sit?**
Deck top 0.90 m (2.95 ft) above ground — inside the stated 3–4 ft range. Deck height, access
and building form are illustrative.

---

## Part C — Mechanical behaviour

**Q19. How does the carrier move if the track rope is stationary?**
The trolley's grooved rollers ride the fixed track rope (carrying the vertical load) while a
grip clamps the moving haul rope below. The haul rope's motion drags the trolley along the
span; the rollers simply roll on the stationary rope.

**Q20. What keeps the ropes in their lanes?**
The trolley frame fixes the roller spacing relative to the track-rope lane, and the grip holds
the haul rope at its own lateral offset; guide sheaves deflect the return leg clear of the
deck.

**Q21. How is drive transmitted?**
Motor → coupling → gearbox → vertical output shaft → bull wheel. The haul rope wraps the bull
wheel, and friction (capstan effect) over the 165.5° wrap converts wheel rotation into rope
motion. A spring-applied brake disc sits in the train to hold the line when stopped.

**Q22. Why is there a VFD?**
A variable-frequency drive gives controlled ramps instead of across-the-line starting, enables
slow-speed terminal approaches, and is the natural place for the stop/enable logic. It is shown
as a schematic enclosure — no drive has been sized (motor power is `null`).

**Q23. What happens at each terminal?**
A limit switch ends the normal slow-speed approach at the stopping point; a separate mechanical
over-travel stop lies beyond it as an independent back-up so the trolley cannot leave the
track-rope span.

**Q24. How does the hanger behave during acceleration?**
It is a gravity-hung pendulum with a damped pivot: acceleration and braking make the basket
swing, and the simulation clamps swing to 5° purely for presentation stability (a display
choice, not a design claim).

**Q25. What is the tensioning system?**
A schematic weighted sliding carriage on rails at the upper terminal represents rope tensioning
— a visual concept only; travel, force and capacity are undefined.

---

## Part D — Simulation and controls

**Q26. What are the simulated motion parameters?**
Nominal line speed 0.30 m/s; acceleration/deceleration 0.25 m/s²; emergency deceleration
2.0 m/s²; terminal dwell 1.6 s; frame delta clamped to 0.05 s. These are animation constants,
not equipment ratings.

**Q27. How does the simulation stop at the terminals?**
It integrates a trapezoidal velocity profile and clamps travel exactly at the stop positions —
no over-travel. Arrivals trigger a dwell, a trip count increment and a brake application.

**Q28. What is the difference between Safety reset, Return to home and Reset demo?**
*Safety reset* clears the E-stop latch and stops motion **without moving the carrier** and
while keeping the chosen speed preset — it refuses if the machine is still moving.
*Return to home* performs a controlled downhill travel to the lower terminal.
*Reset demo* restores the complete initial state: position 0, IDLE, trips 0, speed preset back
to 1×. All three are unit-tested.

**Q29. What does the E-stop actually do in the simulation?**
It latches immediately: commanded motion drops to zero, the brake engages, phase becomes ESTOP,
and every drive command except reset/resetDemo is ignored until a safety reset acknowledges the
latch. The HUD disables the drive buttons while latched.

**Q30. How do you know the E-stop latch really blocks commands?**
Two layers: a unit test dispatches `uphill` while latched and asserts no motion, and the QA
harness pushes commands straight into the controller (bypassing the HUD) and asserts the state
does not change.

**Q31. What is the auto demonstration?**
A scripted round trip: accelerate uphill, dwell at the upper terminal, return downhill, dwell
at the lower terminal, repeat. It is driven by the same command path as the buttons.

**Q32. What keyboard shortcuts exist?**
Space (stop), U/D (uphill/downhill), E (E-stop), R (safety reset), A (auto demo), F
(fullscreen), T (technical mode), Q (quality), H (help/notes), 1–0 (camera presets), Esc
(close dialogs). All verified by the QA harness.

**Q33. How is frame-rate independence handled?**
Real deltas are clamped to 0.05 s, and the QA harness advances the simulation with fixed
0.02 s steps for deterministic travel assertions, after first proving the real animation loop
moves the drive on its own.

---

## Part E — Software architecture

**Q34. What is the tech stack?**
Vite 7 + TypeScript 5.9 + direct Three.js 0.187 (no React), procedural geometry and
canvas-generated textures, Vitest for tests. No external assets, CDNs, backends or runtime
network calls — the production build runs fully offline.

**Q35. Why procedural geometry instead of imported models?**
Every dimension stays traceable to the parameter registry, the bundle stays small and
dependency-free, and the scene is reproducible from code in tests.

**Q36. What is the engineering registry?**
`src/engineering/registry.ts` — a single source of truth with ~40 components, each carrying
discipline, BOM group, classification, 3D model status, scene selectors, material, grade,
function, principle, justification, advantages/disadvantages, alternatives, maintenance,
outdoor exposure, quantity, spec status, budget allowance/status and a validation checklist.
The directory, inspector, BOM mapping and principle tour all read from it.

**Q37. How does clicking a part in 3D find its engineering entry?**
At scene build, every object named by a registry `sceneSelectors` entry is tagged with
`userData.component`. Raycast picks walk up the object tree to the tag and select the registry
entry; the selected meshes get an emissive highlight (cloned materials, originals restored on
clear).

**Q38. What visual modes exist?**
Realistic, Technical (labels, colour-coded ropes, legend, direction arrows), Working Principle
(guided 8-step tour) and Dimensions (measured annotations from `mountainMetrics()`), plus an
Exploded-view slider and an Isolate toggle that hides the mountain for unobstructed inspection.

**Q39. What does the working-principle tour do?**
Eight steps — motor → gearbox → bull wheel → haul rope → trolley → cargo → terminal arrival →
reverse — each pinning a camera preset, highlighting the involved components and showing a
one-sentence explanation. It can be stepped manually or run as an automatic tour.

**Q40. How does the searchable directory work?**
`searchEngineeringComponents()` matches every whitespace-separated term against the *entire*
entry (name, material, function, principle, advantages, alternatives, maintenance…), with an
optional discipline-category filter, and the result count updates live.

**Q41. How are the BOM and the inspector kept consistent?**
The inspector's budget text is *derived* from `bom.ts` through `budgetAllowanceText()` /
`budgetStatusText()` — there are no hard-coded duplicate amounts anywhere.

**Q42. What quality fallbacks exist?**
`?quality=low` (or `performance`) forces the performance profile; fewer than 6 CPU cores or a
mobile user-agent selects it automatically. DPR caps at 1.6/1.0, shadow maps 2048²/1024², no
post-processing. FPS numbers are never claimed from software rendering.

**Q43. How is the app tested?**
50 unit tests across 4 files (geometry/loop solver, simulation, terrain/mountain metrics,
Phase 2 registry/BOM/reset semantics), plus a CDP browser QA harness (`scripts/qa-cdp.mjs`)
running headless Edge with SwiftShader that clicks real buttons, asserts state, and captures 27
screenshots with zero console errors.

**Q44. What does the QA harness prove that unit tests cannot?**
End-to-end wiring: HUD buttons drive the controller, the HUD reflects state, picking and the
inspector round-trip, presets and keyboard shortcuts work, modals open, rope flow texture moves
while the track rope stays still, and the rendered scene has no console exceptions.

**Q45. Is there a debug handle for external inspection?**
Yes — `window.ropewayViewer` exposes the viewer, simulation, camera, renderer info and scene
for manual or scripted inspection.

---

## Part F — Safety and budget

**Q46. What safety features are represented?**
Emergency-stop stations at both terminals (latching), travel limit switches with mechanical
over-travel back-ups, machine guards over coupling/brake/bull wheel/guide/return nips, handrails
with toe boards, earthing/bonding concept, and the safety-reset/interlock behaviour described
above. All are schematic concepts pending a formal risk assessment.

**Q47. Is this a certified safety system?**
No. Nothing is certified, validated or approved. The E-stop is a simulated latching behaviour;
no safety category, SIL rating or rated hardware has been selected — that follows the risk
assessment listed in the calculation requirements.

**Q48. What is the budget framework?**
INR 9–10 lakh for this ropeway with an INR 9.5 lakh balanced target, inside a combined INR 15
lakh programme budget.

**Q49. What are the preliminary BOM totals?**
Low ₹9.00 L, target ₹9.50 L, high ₹10.00 L across ten categories — civil 2.15/2.25/2.35,
structural 1.27/1.35/1.43, rope 1.03/1.10/1.17, mechanical 1.08/1.15/1.22, carrier
0.42/0.45/0.48, electrical 0.80/0.85/0.90, safety 0.28/0.30/0.32, installation 0.76/0.80/0.84,
engineering review 0.53/0.55/0.57, contingency 0.68/0.70/0.72.

**Q50. Are these supplier prices?**
No. They are planning-level budget envelopes (allowances) — not quotations, not rate analysis,
not commitments. Every category carries its own status note, and tests assert the totals stay
inside the 9–10 lakh framework.

**Q51. What is excluded from the BOM?**
Produce payload, electricity supply extension/transformer, land and permissions, certified
safety PLC systems, operator training/PPE, and project-management fees.

---

## Part G — Delivery and honest limitations

**Q52. How is the project delivered?**
A private GitHub repository (`Benedict1209/mountain-agricultural-ropeway`) as source, a public
Vercel deployment of the production build for viewing, and an offline presentation ZIP for
in-room demos without internet.

**Q53. Does the public website expose the source?**
No — the GitHub repository is private; Vercel serves only the built `dist` output. There is no
viewer authentication on the public site by design.

**Q54. What are the biggest honest limitations?**
No site survey or geotechnical data; no load cases or sizing (13 undefined values); the
mountain width discrepancy is unresolved; rope/direction behaviour is kinematic, not dynamic;
materials are candidate concepts without grades; the budget is an allowance, not a quotation;
and no statutory authority or standard has been confirmed for this installation.

**Q55. What would you do next, in order?**
1) site survey and geotechnical investigation, 2) confirm payload duty and electrical supply,
3) load-case definition and Packages A–H of the calculation requirements, 4) formal risk
assessment fixing safety functions, 5) rope and drive selection with certificates, 6) detailed
design and drawings, 7) competitive tendering against the BOM allowances, 8) inspection and
proof-load testing before handover.

**Q56. How do you run it locally?**
`npm ci && npm run build` then `npm run preview` (or `start-demo.bat`, which serves `dist` and
opens a browser). `npm test` runs the 50 tests; `npm run typecheck` must be clean.

**Q57. Can it run without internet?**
Yes — no runtime network calls. The offline ZIP documents the Node prerequisite for the preview
server and includes a dependency-free static-file fallback for machines without Node.

**Q58. What would make this "production ready" as a *prototype*?**
Everything demonstrated here: green typecheck, 50 passing tests, a fresh production build,
browser QA with zero console errors and 27 screenshots, complete Phase 2 features
(registry/inspector/directory/BOM/principle mode/all major components), honest documentation
set, private source control, a verified public URL and an offline backup.
