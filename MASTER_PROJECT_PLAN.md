# MASTER PROJECT PLAN — Mountain Agricultural Goods Ropeway Interactive Working 3D Prototype

**Document status:** Approved planning baseline for Build Agent handoff (awaiting explicit implementation approval)  
**Planning date:** 15 December 2026  
**Demonstration target:** 16 December 2026  
**Project workspace:** `C:\Hardware Project\mountain-ropeway`  
**Project type:** Interactive working 3D digital prototype for a proposed college-ground artificial-mountain agricultural goods ropeway

> **Important boundary:** This document and the digital prototype describe an illustrative, goods-only material ropeway concept. The prototype is a digital kinematic demonstration, not an engineered, certified, or passenger-carrying ropeway. No construction-ready structural, mechanical, electrical, or safety specifications are established here.

---

## Table of contents

1. Executive summary
2. Complete understanding of the user's requirements
3. Requirement traceability matrix
4. Confirmed requirements
5. Approximate and unconfirmed requirements
6. Assumption registry
7. Artificial mountain concept
8. College-ground site layout
9. Mechanical architecture recommendation
10. Detailed component breakdown
11. Supporting wheel interpretation
12. Rope routing diagram
13. Mechanical power transmission diagram
14. Trolley and hanger assembly diagram
15. Upper and lower terminal layout
16. Ground clearance considerations
17. Recommended technology stack
18. Fallback technology stack
19. Development environment inspection results
20. Proposed 3D scene hierarchy
21. Geometry generation strategy
22. Material and lighting strategy
23. Configurable parameter registry
24. Simulation mathematics and motion relationships
25. Simulation state machine
26. UI layout and controls
27. Camera and inspection system
28. Technical visualisation modes
29. Proposed folder and file structure
30. P0, P1, and P2 priority matrix
31. Hour-by-hour implementation roadmap
32. Preliminary hardware budget framework
33. Engineering and safety limitations
34. Testing and acceptance checklist
35. Offline demonstration strategy
36. Presentation sequence
37. Technical risks and fallback strategies
38. Questions requiring user confirmation
39. Build Agent handoff specification
40. Final recommendation and readiness assessment

---

## 1. Executive summary

Build a single-page, offline-capable Three.js application that presents a **single-carrier, reversible bicable material ropeway** on a compact artificial mountain inside an approximately 100 ft-radius college ground. The provisional arrangement uses:

- One **fixed track rope** with two anchor ends and illustrative midspan sag.
- One **continuous haul-rope loop** in an inclined working plane: drive bull wheel at the lower station, return bull wheel at the upper station, and two functional guide sheaves beside the drive bull wheel.
- One **fixed-grip trolley** whose grooved wheels roll along the fixed track rope while its grip arm attaches to the uphill-moving haul-rope leg.
- A gravity-aligned **hanger, cargo basket, vegetable crates, sacks, and securing straps**, clearly marked goods-only.
- A **lower-station drive train**: motor → brake → coupling → right-angle gearbox → inclined shaft and bearings → drive bull wheel.
- A **procedurally generated artificial mountain** with terraces, crops, rock, paths, an upper terminal bench, and separate engineered equipment supports.

All motion comes from one shared simulation state, so wheels, rope markings, trolley travel, and cargo motion remain synchronized in both directions. Recommended stack: **Option D — direct Three.js + TypeScript + Vite + minimal vanilla-DOM UI**, with procedural geometry and textures only. The approved scope is P0 plus selected P1 features; P2 items are deferred.

This plan is mechanically coherent as a **digital kinematic illustration**, not an engineered or certified ropeway design.

---

## 2. Complete understanding of the requirements

| Area | Requirement | Planning treatment |
|---|---|---|
| Purpose | Interactive working 3D prototype for a mountain agricultural goods ropeway | Presentation-first local web application; 3D viewport is primary |
| Cargo | Bidirectional agricultural goods transport only | Uphill and downhill cycles; explicit "Goods only — no passengers" labelling |
| Site | College ground, approximately 100 ft radius, artificial mountain | Radius treated as site boundary, not span; configurable metres |
| Mountain | Mandatory, believable artificial hillside inside the ground | Procedural terrain, terraces, crops, rock, access path, upper bench, independent equipment supports |
| Hardware baseline | Reversible bicable system with fixed track rope and moving haul rope | Separate geometries and functions; stationary track rope, moving endless haul loop |
| Drive | Motor, gearbox, coupling, shaft, bearings, bull wheel, two additional wheels, guards, brake | Inclined-plane drive at lower station; two guide sheaves with defined purpose |
| Trolley | Grooved wheels on track rope, haul-rope grip, hanger, anti-derailment concept | Parametric rolling trolley with fixed grip, hanger, and gravity-aligned cargo |
| Interaction | Orbit, zoom, pan, start/stop/reverse/E-stop/reset, camera presets, inspection modes | Camera rig, transport console, inspector panel, technical/dimension overlays |
| Reliability | Offline local launch, production build, stable laptop performance | No runtime CDN, backend, auth, or external assets |
| Budget | INR 9.0 lakh minimum, 9.5 lakh balanced target, 10.0 lakh maximum | Preliminary framework only; no invented quotes; digital development cost separate |
| Deadline | Ready for demonstration on 16 December 2026 | Overnight hour-by-hour plan with frozen MVP, testing, and recording fallback |

---

## 3. Requirement traceability matrix

| Ref | Requirement | Where addressed | Priority | Verification |
|---|---|---|---|---|
| R-01 | Artificial mountain inside college ground | §7, §8, §21 | P0 | Overview renders believable compact hillside; no floating edges |
| R-02 | Site radius ≈100 ft, configurable | §23 | P0 | Parameter change updates boundary ring; display in m/ft |
| R-03 | Fixed track rope remains stationary | §10, §11, §24 | P0 | Track mesh has no motion; technical colour distinct |
| R-04 | Moving haul rope with visible motion | §10, §24 | P0 | Texture flow on carry leg matches trolley direction; return leg opposes |
| R-05 | Drive bull wheel, return wheel, two extra wheels | §9, §11 | P0 | All rotate from shared ropeTravel; guide sheaves have contact wrap |
| R-06 | Motor visibly drives bull wheel through transmission | §13 | P0 | Motor, coupling, gearbox shaft, and bull wheel rotate at related rates |
| R-07 | Trolley wheels roll on track rope; no floating/sliding | §14 | P0 | Wheel contact at stops and midspan; ω = v/r |
| R-08 | Hanger and cargo stay below trolley, gravity aligned | §14, §16 | P0 | Hanger remains vertical at incline; no platform collision |
| R-09 | Controlled uphill and downhill transport | §24, §25 | P0 | Uphill/downhill runs; acceleration, deceleration, terminal stops |
| R-10 | Start, stop, reverse, E-stop, reset, speed, auto demo | §25, §26 | P0/P1 | Functional test matrix; E-stop requires Reset |
| R-11 | Emergency stop and terminal limit protection | §25 | P0 | E-stop overrides commands; s clamped to stops |
| R-12 | Camera orbit, zoom, pan, presets, follow, reset | §27 | P0/P1 | Manual check of all 15 presets + constraints |
| R-13 | Labels, component inspection, technical highlighting | §28 | P0/P1 | Click selection updates info card and highlight |
| R-14 | Modes A, B, C, D, F; E optional | §28 | P0/P1/P2 | Mode toggles do not break simulation; E deferred if needed |
| R-15 | Dimension and ground-clearance inspection | §16, §28 | P1 | Overlay shows classification and computed clearance values |
| R-16 | Professional materials, lighting, UI | §22, §26, §15 | P1 | Screenshot review checklist |
| R-17 | No runtime internet dependency; local build | §35 | P0 | Production build passes after network disabled |
| R-18 | Preliminary hardware budget within 9–10 L | §32 | P0 | Budget table sums correctly; no quotes claimed |
| R-19 | Safety and validation boundaries explicit | §33 | P0 | In-app disclaimer and documentation |
| R-20 | Build handoff ready | §39 | P0 | Module specs, gates, and hour-by-hour roadmap |

---

## 4. Confirmed requirements

- Digital interactive working 3D prototype for a goods-only mountain ropeway; demonstration on 16 December 2026.
- Artificial mountain built within the college ground is mandatory; standalone steel tower substitute is unacceptable.
- Proposed site radius approximately 100 ft; actual usable boundary and station span unconfirmed.
- Artificial mountain height approximately 10 ft, with earlier range 10–15 ft; exact width measurement unconfirmed.
- Lower terminal proposed height 3–4 ft above ground to maintain ground clearance.
- Fixed track rope must remain stationary; haul rope must move and pull the trolley.
- Two additional supporting/guiding wheels specifically requested; function to be defined.
- Reversible uphill and downhill operation with synchronized animations, shared state, emergency stop, reset, and auto demonstration.
- Combined two-project hardware budget INR 15,00,000; this project allocated INR 9–10 lakh.
- Offline, laptop-based demonstration without relying on college Wi-Fi.
- The project owner's intended components: fixed load-bearing track rope, moving haul rope, hanging rope/hanger, rope termination and anchoring, rope tensioning, guide/deflection sheaves where required; main drive bull wheel; return bull wheel or return sheave; two additional supporting/guiding wheels; electric motor, reduction gearbox, coupling, drive shaft, bearings, bearing housings, mounting frame, mechanical guards, braking assembly; trolley frame, grooved pulley wheels, axles, bearings, track-rope engagement, haul-rope attachment/grip, hanger attachment, retention/anti-derailment concept, cargo attachment; hanger rope, cargo basket/goods platform, structural carrier frame, vegetable crates, produce sacks, cargo securing concept; upper and lower terminal assemblies with platforms, equipment support, anchoring, tensioning, limit switches, operator controls, and guards.

---

## 5. Approximate and unconfirmed requirements

| Item | Current status | Handling |
|---|---|---|
| 100 ft radius | Approximate | `30.48 m`; boundary only; drawn as circular ring; stations fitted well inside |
| Mountain height 10 ft | Approximate current value | `3.05 m` illustrative; earlier 10–15 ft range remains a configurable alternative |
| Mountain width 10–15 ft | Meaning unclear | Base footprint provisionally 6.6 × 5.8 m; top bench ≈2.5–3.0 m. Requires confirmation (§38) |
| Lower terminal 3–4 ft | Reference elevation unclear | Interpreted as track-rope working elevation near lower bull wheel: `1.10 m = 3.61 ft`; deck at 0.30 m; clearance checked separately |
| Ropeway span | Unconfirmed | Illustrative `14.6 m` horizontal between wheel centres; ≈47.9 ft |
| Mountain footprint/slope | Unconfirmed | Asymmetric compact hill with rock face and terraced agricultural flank |
| Motor location | Unconfirmed | Provisional lower-station drive; upper-station alternative evaluated |
| Rope diameters, sag, tension | Engineering unknown | Illustrative 24 mm track rope, 12 mm haul rope, 0.12 m sag, 0.22 m normal offset |
| Payload, motor power, gear ratio, brake torque | Engineering unknown | Gear ratio 20:1 is illustrative for visuals only; all real values flagged for calculation |
| Supporting wheel function | Not finalized | Proposed as drive-station deflection/guide sheaves (§11) |
| Actual site electrical supply and permissions | Unknown | Outside MVP; listed for confirmation |

---

## 6. Assumption registry

| ID | Assumption | Why selected | Classification | Change impact |
|---|---|---|---|---|
| A-01 | Single fixed-grip carrier on an endless haul-rope loop | Simplest mechanically coherent reversible arrangement; avoids detachable grip complexity | Illustrative digital assumption; engineering confirmation required | High if dual carrier later required |
| A-02 | Drive bull wheel at lower station; return wheel + tensioner uphill | Keeps heavy drive on ground-level independent plinth; upper station lighter; easier demo and maintenance | Provisional selection; requires mechanical confirmation | High |
| A-03 | Rope loop lies in a plane inclined at 11.42° | Gives exact rope-to-wheel tangency without extra vertical deflection sheaves; simpler overnight | Digital simplification; real stations often use horizontal planes plus deflection sheaves | Medium |
| A-04 | Two extra wheels are idler guide/deflection sheaves | Gives real function: lane alignment, increased bull-wheel wrap, fleet-angle control | Proposed interpretation; requires confirmation | Medium |
| A-05 | Lanes at ±0.16 m; bull wheel pitch radius 0.32 m; return pitch radius 0.16 m; guides radius 0.10 m | Matches return wheel directly to lane spacing; drive guides deflect lanes to bull wheel tangents | Illustrative | Medium |
| A-06 | Track rope single span with 0.12 m illustrative sag; no intermediate towers | Avoids trolley/support-collision complexity overnight; clean silhouette | Illustrative; real line likely needs supports | Medium |
| A-07 | Track rope anchored at both stations; haul rope tensioned by upper return-wheel carriage | Clear, conventional-looking termination and tensioning concept | Concept only; ENG/PVAL required | Medium |
| A-08 | Gravity-vertical hanger with small damped swing | Communicates hanging cargo plausibly without full multibody dynamics | Illustrative | Low |
| A-09 | All numerical mechanical values are scene definitions in SI metres | Consistency, configurability, feet display | ILL unless noted | Low |
| A-10 | All displayed speeds/RPM are "simulated/illustrative" | Avoid implying real sensor or hardware data | Mandatory labelling | Low |

**Classification codes used throughout this plan:**

- `UPR` — user-provided requirement
- `UPA` — user-provided approximate value
- `UNC` — unconfirmed requirement
- `ILL` — illustrative digital-model assumption
- `ENG` — engineering calculation required
- `PVAL` — professional validation required

---

## 7. Artificial mountain concept

**Form:** Compact asymmetric artificial hillside centred near `(x = 5.0 m, y = 0)` with base radii `3.3 m` along the ropeway axis and `2.9 m` lateral, maximum height `3.05 m`, and a cut upper bench at `z = 2.70 m` for the upper terminal. The gentler flank carries 3–4 curved agricultural terraces, crops, and a winding maintenance path; the steeper opposite flank is rock-faced. A residual crest rises behind the upper station to the full 3.05 m so the station reads as part of the mountain rather than a tower on a mound.

**Procedural construction:**

1. Warped superellipse footprint with irregular natural boundary.
2. Polar-grid heightfield (about 96 angular × 44 radial divisions) with dome profile, seeded value-noise ridges, and slope-dependent flattening.
3. Upper-bench flattening around the station; smooth path corridor cut.
4. Terrace transformation on the agricultural flank: stepped benches at roughly 0.55, 1.05, 1.55, 2.05, and 2.45 m with soil/stone risers.
5. Separate scene objects: terrain mesh with vertex colours, instanced deformed-rock clusters, stone retaining blocks, path ribbon (draped slightly above terrain), instanced crop rows, grass tufts/shrubs, and a perimeter blend skirt extending 0.15 m below grade so nothing floats.
6. Independent steel equipment supports and concrete pads pass through or sit visibly on dedicated footings; decorative cladding is never modelled as carrying rope or machinery loads.

**Mountain visual requirements to satisfy:** realistic sloped terrain; natural-looking rock surfaces; soil and grass materials; agricultural terrace farming sections; small agricultural plants and vegetable cultivation areas; natural-looking contours; upper terminal platform; lower terminal platform; maintenance access path; visible relationship between mountain and ropeway. Avoid a floating mountain, a simple triangular prism, or a standalone steel tower disguised as a mountain. It must read as a believable compact artificial hillside proposed for a college-ground hardware demonstration.

**Construction alternatives (concept comparison only):**

| Alternative | Relative cost | Construction complexity | Stability/drainage considerations | Maintenance | Appearance | Digital fit |
|---|---|---|---|---|---|---|
| Engineered earth mound | Lowest | Moderate: compaction, erosion control, drainage | Slope stability and erosion are main risks | Grass/erosion upkeep | Natural grassy hill; harder to make steep and compact | Shows grass flank and terraces |
| Masonry/retaining structure | Medium–high | High: foundation, wall design, drainage, weep holes | Durable if engineered; differential settlement and water pressure need design | Low–moderate | Good for terraces and steep faces | Retaining walls along terraces |
| Artificial rock cladding over engineered structure | Highest | High: structural frame, cladding system, detailing | Frame design governs; cladding must not be assumed load-bearing | Coating repairs, inspection | Most realistic sculpted rock; can look artificial if poorly detailed | Rock outcrops and steep face |
| Hybrid (recommended concept) | Medium–high | High, but flexible | Engineered core/footings + masonry on steep flank + topsoil/grass on gentle flank; positive drainage | Moderate | Best balance of natural hillside and compact steepness | Matches intended 3D mountain |

The mountain is proposed to be built with involvement of local construction workers or masons under appropriate professional engineering supervision. No structural sections, reinforcement, bearing capacities, or construction-ready specifications are proposed here. Decorative mountain surfaces must not be assumed capable of supporting rope tension or equipment loads; the real ropeway requires independently engineered foundations, anchoring systems, and equipment supports.

---

## 8. College-ground site layout

- **Ground:** flat site plane about 72 × 72 m, with a circular boundary ring at radius `30.48 m` (100 ft). Only the central ropeway zone is densely detailed.
- **Engineering coordinate system:** `+X` along the line uphill toward the mountain, `+Y` lateral, `+Z` up; metres internally. Three.js maps engineering `(x, y, z)` to `(X = x, Y = z, Z = -y)`.
- **Lower station zone:** `x ≈ -12.6` to `-8.6 m`, `y ≈ -1.6` to `+1.8 m`, containing the drive skid on its own concrete plinth, a side loading deck at `z = 0.30 m`, anchor block, operator control pedestal, and safety barrier.
- **Span zone:** between the stations, mostly open above the ground; a mown/service strip or marked corridor visually connects both terminals.
- **Mountain zone:** `x ≈ 1.4` to `8.6 m`, `y ≈ -3.2` to `+3.2 m`; terraced flank facing the lower station/southwest; path climbing around the lateral flank to the upper bench.
- **Upper station zone:** upper deck `z = 2.70 m` around `x ≈ 1.7–4.4 m`, return-wheel support frame and carriage, anchor block uphill of the wheel, railings, and steps to the path.
- **Surroundings:** low perimeter safety barrier around operating zones, small vegetable demonstration plot and crates near the lower station, scattered shrubs and a few low-poly trees near the ground boundary, a site sign reading "Agricultural Goods Ropeway — Physical Proof-of-Concept Site (Concept Visualisation)". Avoid filling the site with unrelated buildings.
- **Configurability:** all station positions derive from the wheel-centre positions and mountain profile parameters. Moving the span or mountain updates the scene and annotation positions without scattered literals.

**Site interpretation warning:** 100 ft is the proposed site radius. It does not mean a 100 ft ropeway span or 100 ft total rope length. A circular site with 100 ft radius has a 200 ft diameter. The actual usable boundary and station-to-station distance require confirmation.

---

## 9. Mechanical architecture recommendation

### Terminology

Use **track rope** (or carrying rope) for the stationary load-bearing rope; "trail track rope" is not standard. Use **haul rope** (traction rope) for the moving rope, **trolley** (carrier) for the wheeled frame, **grip/clamp** for the haul-rope attachment, and **hanger assembly** for the rope/sling supporting the cargo basket. "Bicable" here refers to separate track and haul ropes, not two track ropes.

### Selected configuration

- **Single fixed track rope**, anchored at both ends, with sagging free span. It carries the trolley wheel loads vertically and remains stationary in normal operation.
- **Single endless haul-rope loop** in the inclined working plane. It circulates around a lower drive bull wheel and an upper return bull wheel. The trolley is fixed to the carry leg and moves at haul-rope speed (1:1, not a 2:1 movable-pulley arrangement).
- **One carrier**: fixed-grip, non-detachable; it stops before entering the wheel zones. No carrier circulation through stations.
- **Lower-station drive**: ground-level motor/gearbox skid driving the bull wheel through an inclined output shaft; brake on the input side.
- **Upper station**: return bull wheel on a sliding carriage with screw/spring take-up (illustrative tensioning), supported by an independent steel frame.
- **Single track-rope span and no intermediate supports** for the MVP, because an intermediate support would require a trolley-compatible rocker saddle and haul-rope sheave train, adding high collision/routing risk overnight.
- **Single carrier vs dual carrier:** single carrier is preferred for the overnight MVP because it is the simplest mechanically coherent arrangement. A dual-carrier reversible layout (one carrier on each leg moving in opposite directions) would double throughput and improve balance but adds two-sided attachment, station passing/dwell logic, collision risk, and more complex tensioning; defer to P2/future after engineering review.
- **Winch alternative rejected:** a drum winch would introduce spooling/fleet-angle issues and would not show the return leg clearly; the endless-loop arrangement better communicates the reversible haul principle.

### Upper-station drive vs lower-station drive

| Criterion | Drive at lower station (selected) | Drive at upper station (alternative) |
|---|---|---|
| Equipment mass on artificial mountain | None; drive on its own ground plinth | Heavy motor/gearbox/bull wheel frame and foundations on/through the mound |
| Access/maintenance | Simple at ground level | Difficult on 2.7 m bench; needs stairs/railings |
| Structural independence | Easy to keep separate from decorative mountain | Requires clear independent frame/foundations; risk of appearing supported by cladding |
| Rope tension behaviour | Acceptable for illustrative loop; tension carriage uphill | Often preferred in real installations for tension/traction control |
| Overnight model complexity | Lower | Higher |
| Decision | **Provisional for digital prototype** | Re-evaluate with mechanical engineer before physical build |

---

## 10. Detailed component breakdown

| Assembly | Components | Digital form | Function / notes |
|---|---|---|---|
| Drive train | Induction-style motor, brake disc + caliper, flexible coupling, right-angle gearbox, inclined output shaft, two bearing housings, drive bull wheel | Procedural cylinders, lathe/extruded housings, ribs, bolts, nameplates | Motor drives bull wheel at reduced speed; gear ratio illustrative 20:1 |
| Drive bull wheel | Grooved rim, web/spokes, hub, flange, bolts | Lathe-profile rim plus extruded spokes/hub | Rotates about normal to working plane; pitch radius 0.32 m; rope wraps around downhill side; friction lining/groove shown |
| Guide sheaves A/B | Grooved rims, hubs, stub axles, bearing brackets | Lathe-profile disks + small brackets | Deflect two haul-rope legs from ±0.16 m lanes to bull-wheel tangents; idlers |
| Drive frame | Welded RHS/channel skid, baseplate, plinth, anchor bolts, guards | Box/extruded profiles, mesh guard panels | Independent concrete plinth; guards partly reveal internals |
| Return assembly | Return bull wheel (pitch radius 0.16 m), stub shaft, bearing flanges, sliding carriage, rails, threaded tension rod, spring, locknuts | Lathe rim, plates, cylinders, spring helix | Completes loop; provides illustrative haul-rope take-up |
| Ropes | Fixed track rope (Ø 24 mm illustrative), endless haul rope (Ø 12 mm illustrative), rope terminations | Tube geometries with strand/marker canvas textures | Track rope stationary; haul rope texture scrolls along loop |
| Anchors/saddles | Spelter/wedge sockets, shackles, pins, turnbuckles, anchor plates, concrete anchor blocks, rope saddles | Simplified but recognisable fittings | Track rope fixed and tensioned at both ends; not proof-loaded in model |
| Trolley | Frame, two grooved wheels, axles, small bearing caps, grip arm, fixed rope clamp, hanger pivot, guide horns/retaining bracket | Procedural plates, wheels, clamp blocks, bolts | Wheels roll on track rope; grip attached to carry leg; fixed-grip concept |
| Hanger/cargo | Hanger rope, thimble eyes, yoke/spreader, basket frame and mesh/slats, three crates, two produce sacks, two straps, "GOODS ONLY" plate | Tube/rope, frames, box crates with vegetable contents | Gravity-aligned; damped swing; total drop 0.72 m illustrative |
| Lower terminal | Plinth, skid, loading deck, steps, railings, control pedestal with Start/Stop/E-stop, limit switch, anchor block, safety barrier, sign | Site-built boxes/plates | Operator side platform offset laterally from carrier path |
| Upper terminal | Bench deck, stairs, railings, independent steel frame, return carriage, anchor block, limit switch, safety barriers | Steel profiles + concrete pads | Lightweight upper station; equipment frame visibly founded independently |
| Site/mountain | Terrain, terraces, crops, rocks, path, ground cover, boundary posts/ring, plots, vegetation | Procedural meshes + instancing | Establishes agricultural hillside identity |

**Materials and visual treatment:** galvanised steel and grey painted structural steel; dark cast-iron motor/gearbox housings with subtle blue-grey finish; machined silver shafts; dark rope-groove liners; yellow guards; green/red brake caliper accents; weathered timber crate slats; burlap sacks; green vegetables with orange/red accents; natural soil/stone/grass palette. No neon, chrome overload, or cartoon proportions.

**Detailed mechanical working principle (for UI text and animation sequencing):**

*Forward/uphill:* motor starts rotating forward → power transfers through brake/coupling/gearbox/shaft → drive bull wheel rotates → haul rope travels around loop → carry leg pulls trolley uphill via grip → trolley pulley wheels roll along fixed track rope → carrier moves lower to upper → decelerates and stops at upper terminal. *Reverse/downhill:* after controlled stop, motor reverses → bull wheel rotates opposite → haul rope moves opposite → trolley rolls upper to lower → decelerates and stops at lower terminal. The fixed track rope remains stationary in both directions. Terminals show loading/unloading platforms, equipment supports, return wheel support, rope anchoring, tensioning equipment, limit switches, operator controls, and mechanical guards.

---

## 11. Supporting wheel interpretation

**Recommended interpretation:** two **vertical-axis idler guide/deflection sheaves** (axes parallel to the bull-wheel axis, normal to the working plane), one on each haul-rope leg, immediately uphill of the drive bull wheel. They are part of the drive assembly and have a measurable purpose:

1. The span lanes run at `y = ±0.16 m`, directly matching the upper return wheel pitch radius.
2. The bull wheel pitch radius is larger, `0.32 m`, for a longer traction wrap and a mechanically credible drive wheel.
3. Each guide sheave, radius `0.10 m`, sits outside its lane at local `(u ≈ 0.62 m, v = ±0.26 m)`, so the rope contacts its outer side.
4. From each guide sheave the rope leaves along the external tangent to the bull wheel, shifting from lane `±0.16 m` to bull-wheel contact and wrapping the bull wheel by about `180° + 2α`, with `α ≈ 19°` from `sin α = (R_b − r_g)/L`, where `L` is the distance between guide-sheave and bull-wheel centres.
5. Each guide sheave wraps the rope by about `α ≈ 19°` and rotates as an idler at `ω_g = v / r_g`, **opposite in sense** to the bull wheel.

This is a proposed, mechanically meaningful arrangement, **not a confirmed design**. Alternatives rejected for MVP: decorative traction wheels (no defined purpose), track-rope support rollers (not associated with the bull wheel), or extra traction sheaves (unnecessary complexity and load path ambiguity). The exact wrap angle and guide positions are computed parametrically from the registry so they remain consistent if radii or lane spacing change.

---

## 12. Rope routing diagram

**Local inclined working plane:** origin at lower bull-wheel centre; `+u` uphill along the plane, `+v` lateral, `+w` normal. Incline `θ = 11.42°`, normal `n = (−sinθ, 0, cosθ)` in engineering coordinates. All loop wheels rotate about `n`.

```mermaid
flowchart LR
  subgraph DRIVE["Lower drive station (plan view)"]
    GA["Guide sheave on carry leg: idler, CW when uphill"]
    BW["Drive bull wheel: R 0.32 m, wraps downhill side"]
    GB["Guide sheave on return leg: idler, CW when uphill"]
  end
  CARRY["Carry leg at v = -0.16 m: moves UPHILL, trolley grip attached"]
  RW["Upper return bull wheel: R 0.16 m, wraps uphill side, CCW when uphill"]
  RET["Return leg at v = +0.16 m: moves DOWNHILL"]

  BW -->|tangent arc| GA
  GA --> CARRY
  CARRY --> RW
  RW --> RET
  RET --> GB
  GB -->|tangent arc| BW
```

| Loop segment | Geometry | Motion in uphill mode | Wheel contact |
|---|---|---|---|
| Bull wheel wrap | Arc around `−u` side, ≈218° wrap | CCW viewed from `+w` | Rope sits in grooved rim |
| Tangents to guides | External tangents between bull wheel and each guide sheave | Carried with loop | Both sheave and bull wheel contact |
| Guide A deflected exit | Short arc around lower guide sheave, wrap ≈19° | CW viewed from `+w` | Rope on outer side |
| Carry leg | Straight lane `v = −0.16 m` from guide exit to upper wheel; sag overlay in span | `+u`, uphill at speed `v` | Gripped by trolley; free elsewhere |
| Upper return wheel | Half-circle around `+u` side, 180° wrap | CCW viewed from `+w` | Rope sits in grooved rim |
| Return leg | Straight lane `v = +0.16 m` from upper wheel to upper guide | `−u`, downhill at speed `v` | Free |
| Guide B deflected exit | Short arc around upper guide sheave, wrap ≈19° | CW viewed from `+w` | Rope on outer side |

**Track rope:** one continuous geometry generated from the haul-rope carry-leg curve in the free span, shifted `+0.22 m` along `w`, with sag `0.12 m` decreasing `w` over the span. It extends past the trolley stops to support saddles at local `u ≈ −0.95 m` and `u ≈ D + 1.05 m` (`D = 14.895 m`), then into anchor sockets. It never touches the bull wheels or the trolley grip.

**Grip arm:** the trolley is on the track rope at `w = +0.22 m`; its rigid arm extends laterally to `v = −0.16 m` and down to `w = 0`, where the clamp encloses the carry-leg rope. Because both curves use the same `(u, sag)` profile, this arm stays in contact along the full travel path.

**Sag and loop closure:** sag is applied only to the long span portions, tapered smoothly to zero at the tangency regions; the wheel arcs stay exactly on their pitch circles. Total loop length is constant and computed from the sampled closed polyline. The two straight lanes enter the upper return wheel tangentially at `u = D` and wrap around its `+u` side.

**Rope-termination and tensioning relationships:** the track rope is a single continuous rope from the lower anchor, over the lower support saddle, across the free span with sag, over the upper support saddle, to the upper anchor. At each anchor: rope socket → shackle/pin → turnbuckle (at least one end) → anchor plate/eyebolt embedded in a concrete anchor block. The endless haul rope has no terminations; its illustrative tension is maintained by the upper return-wheel carriage (sliding on rails along local `u`, adjusted by threaded rod/spring with locknuts). This is a visual concept only; real tensioning, take-up travel, and anchoring require engineering.

**Rope routing requirements checklist:**

- Ropes must not pass through solid objects or terminate in empty space without visible explanation.
- Mechanically plausible sheave alignment and rope entry/exit directions.
- Continuous haul-rope loop with correct wheel rotation axes and rope–pulley contact.
- Track-rope and haul-rope separation, trolley path constraints, and terminal stopping positions.
- Visual sag representation where appropriate (parabolic illustrative sag).
- Trolley stops remain outside guide-sheave/bull-wheel/return-wheel zones so the grip arm never collides with rotating wheels.
- The upper return wheel is smaller and directly matched to the lane half-spacing; the lower bull wheel uses the two guide sheaves to deflect lanes outward to its larger tangents.

**What the model represents vs. what requires calculation:** the model represents topology, tangency, continuity, wheel contact, separation of ropes, and kinematic ratios. Rope tensions, true catenary with a moving point load, fleet angles under load, groove pressure, rope stretch, splice strength, and clearance under wind/swing require engineering calculation. Visually plausible rope routing is not engineering certification.

## 13. Mechanical power transmission diagram

```mermaid
flowchart LR
  MOT["Electric motor: horizontal shaft, illustrative visuals only"] --> BRK["Fail-safe brake disc and caliper on input shaft"]
  BRK --> CPL["Flexible jaw coupling with guard"]
  CPL --> GBX["Right-angle helical-bevel gearbox, illustrative 20:1 reduction"]
  GBX --> SHF["Inclined output shaft along plane normal"]
  SHF --> BRG["Two bearing housings on welded frame"]
  BRG --> BLW["Drive bull wheel, pitch R 0.32 m"]
  BLW --> ROPE["Haul-rope loop"]
```

- The gearbox sits on an inclined wedge plate so its output shaft aligns with the working-plane normal; the motor sits horizontally on the skid beside it.
- The brake is engaged whenever the system is idle, stopped, or in E-stop, and released during commanded motion. Visual caliper gap is driven by simulation state.
- Gearbox ratio `20:1` is illustrative for motion differentiation only; motor power, torque, service factor, and brake rating remain engineering unknowns.
- Guards: coupling/brake guard, gearbox-shaft guard, and a partial perforated panel around the bull wheel that still leaves the rope contact visible.
- Bearings: two bearing housings on the drive frame support the inclined output shaft between gearbox and bull wheel; bearing caps/bolts shown. A vertical/right-angle power path gives the skid a recognisable mechanical silhouette rather than decorative spinning parts.

**Drive-assembly visual details to include:** realistic motor housing (ribbed cylindrical body, fan cowl, terminal box, feet, nameplate, bolts); brake disc with caliper and pad movement on engage/release; flexible coupling with hub and spider; detailed gearbox housing with bolted inspection cover, cooling ribs, input bearing cap and output flange; machined inclined shaft with collar; bearing housings; mounting frame with anchor bolts on concrete plinth; mechanical guards in safety yellow; visible nameplates such as "ILLUSTRATIVE DRIVE — NOT FOR HARDWARE CONTROL". Labels in technical mode name Motor, Brake, Coupling, Gearbox, Drive shaft, Bearings, Bull wheel, Guide wheel A, Guide wheel B.

---

## 14. Trolley and hanger assembly diagram

```mermaid
flowchart TD
  TR["Fixed track rope at y = 0, w = +0.22 m (stationary)"] --- WA["Trolley wheel A: grooved, rolls on top"]
  TR --- WB["Trolley wheel B: grooved, rolls on top"]
  WA --> FR["Trolley frame: side plates, axles, bearing caps, guide horns"]
  WB --> FR
  FR --> GR["Grip arm: lateral to v = -0.16 m, down to w = 0"]
  GR --> CL["Fixed rope clamp around moving haul rope"]
  FR --> PV["Hanger pivot below frame"]
  PV --> HR["Hanger rope with thimbles and sleeve"]
  HR --> YK["Yoke and basket frame"]
  YK --> BS["Basket, crates, sacks, securing straps"]
```

| Parameter (illustrative) | Value |
|---|---|
| Trolley wheel pitch radius | 0.075 m |
| Wheelbase | 0.28 m |
| Frame envelope | ≈0.44 × 0.22 × 0.16 m |
| Lateral grip offset | −0.16 m |
| Normal grip drop from track rope | 0.22 m |
| Hanger pivot below track rope centre | ≈0.10 m |
| Hanger rope length | 0.30 m |
| Basket dimensions | ≈0.56 × 0.42 × 0.32 m |
| Total drop, track rope centre to basket bottom | 0.72 m |

- **Motion:** both trolley wheels roll on the track rope with `ω = v / r_tw` about the lateral axis, with signs chosen so uphill travel rotates them correctly. The frame follows the rope tangent.
- **Orientation:** the trolley frame tilts with the rope; the hanger and cargo group is positioned in world space at the hanger pivot and rotated to remain vertical, with a small damped pendulum swing about the lateral axis driven by trolley acceleration. Clamp swing to about ±6° for visual plausibility. At uniform speed the swing settles to zero so the hanger hangs vertically.
- **Anti-derailment concept:** small guide horns/retaining brackets beside the rope groove and a keeper bolt at the wheel; labelled conceptual only.
- **Grip concept:** fixed rope clamp bolted around the carry leg; no detachable grip, no station circulation. The trolley's grip arm stays clear of wheels because the travel stops are outside the wheel zones.
- **Cargo:** three timber crates with vegetable contents, two tied sacks, and two straps over the basket; a small plate on the basket reads "GOODS ONLY". Include structural carrier frame/yoke and cargo attachment so the basket does not look like a single floating box. The model is not a passenger cabin and must never show seats, harnesses, people, or passenger icons.
- **Hanger assembly:** wire rope from trolley pivot to yoke with visible thimble eyes, ferrule/sleeve, and spreader bar; central hanger plus bridle legs to the basket corners is acceptable if simple. Hanger length and total drop are registry parameters.

---

## 15. Upper and lower terminal layout

| Element | Lower terminal | Upper terminal |
|---|---|---|
| Position | Around `x ≈ −11.0 m`, ground `z = 0` | Around `x ≈ 3.6 m`, bench `z = 2.70 m` |
| Wheel | Drive bull wheel centre local `(0, 0)`, world height `z_hL ≈ 0.88 m` | Return bull wheel centre local `(D, 0)`, world height `z_hU ≈ 3.83 m` |
| Extra wheels | Guide sheaves A and B at local `u ≈ 0.62 m` | None (keep simple, symmetrical with return radius) |
| Rope elevation at wheel | Track rope ≈ `1.10 m` (3.61 ft) above ground at the lower bull wheel | Track rope ≈ `4.05 m`; ≈1.13 m above upper deck |
| Support | Welded skid on concrete plinth; independent of mountain | Two-post steel frame with crossbeam and braces on separate foundation pads through bench |
| Platform | Side loading deck at `z = 0.30 m`, lateral `y ≈ 0.55–1.6 m`, steps, railings | Bench deck at `z = 2.70 m`, lateral offset so carrier has clear path, railings and stairs to path |
| Tensioning | Not here | Sliding carriage under return wheel on twin rails; threaded rod with compression spring/handwheel, locknuts; ±0.10 m illustrative take-up |
| Anchoring | Track-rope socket → shackle → turnbuckle → anchor plate in concrete block; support saddle at span start | Same arrangement uphill of the return frame; saddle at span end |
| Safety/control | Operator pedestal with Start/Stop/E-stop; lower limit switch near stop; barriers | Upper limit switch; barrier around bench edge; no operator station required for MVP |
| Carriers/loads | Trolley stops at lower stop `s = 0`; cargo hangs beside deck edge | Trolley stops at upper stop `s = L_travel`; cargo hangs clear above deck/edge |

The upper equipment frame, carriage, return wheel, and anchors are modelled as an independent engineered support system passing down to concrete pads; rock cladding is merely fitted around it. The lower equipment skid is similarly independent on its own concrete plinth, not resting on decorative landscape finishes. Lower terminal proposal (3–4 ft) is met approximately by the 1.10 m (3.61 ft) track-rope elevation at the lower bull wheel; the upper station is intentionally lighter and simpler to keep the mound free of heavy drive loads.

---

## 16. Ground-clearance considerations

Define the carrier's lowest point from the track-rope centre at parameter `s`:

```text
z_bottom(s) = z_track(s) − totalDrop                                     (illustrative model)
clearance(s) = z_bottom(s) − z_surface(s) − swingAllowance
totalDrop = frameDropBelowRopeCentre (0.10 m) + hangerLength (0.30 m) + basketDepth (0.32 m) = 0.72 m
```

- `z_surface(s)` is flat ground near the lower stop, a notional raised deck envelope where the carrier overhangs the upper platform, and mountain terrain elsewhere; the inspection tool should use the actual deck/ground collider envelope.
- **Illustrative results:** lower stop clearance ≈ 0.84 m above ground; upper stop clearance ≈ 0.60 m above the upper deck; midspan clearance is larger because the ground falls away. These values are computed from the registry example and must be re-evaluated whenever parameters change.
- **Why 3–4 ft alone is insufficient:** the carrier envelope below the track rope is about 0.72 m; at a 3.0 ft (0.91 m) track-rope height, static clearance would be only ~0.19 m, leaving almost nothing for hanger extension, swing, sag, or deck thickness. The chosen interpretation (`1.10 m` track-rope elevation at the bull wheel, rising to ≈1.35 m at the lower trolley stop) yields a visibly safe illustrative margin.
- **Inspection mode:** a "Clearance" overlay draws vertical measurement lines from the basket bottom to ground/deck at lower stop, midspan, and upper stop, with values labelled "Illustrative — engineering calculation pending". It also flags negative or under-threshold clearances in amber/red.
- Real clearance analysis must include dynamic rope sag, carrier swing, trolley/hanger tolerance, platform deflection, wind, and worst-case loading. A 3–4 ft terminal height does not automatically guarantee sufficient clearance; the clearance must be computed from the full stack.

---

## 17. Recommended technology stack — Option D

**Three.js + TypeScript + Vite + minimal vanilla-DOM UI.**

- Renderer: `WebGLRenderer` with `antialias`, `powerPreference: 'high-performance'`, ACES Filmic tone mapping, sRGB output, `PCFSoftShadowMap`.
- Controls: `OrbitControls` and `CSS2DRenderer` from `three/addons`.
- UI: static `index.html` skeleton + typed DOM controllers; CSS dark industrial theme; system fonts only.
- Tests: pure TypeScript simulation modules tested with Vitest.
- Dependencies only: `three`, `vite`, `typescript`, `@types/three`, `vitest` (plus transitive packages). No React, no R3F, no Drei, no UI framework, no physics engine, no post-processing framework, no backend, no CDN.

**Why:** fewest dependencies, one render/update loop, trivial synchronization of scene and simulation, no React reconciliation or library-version risk, direct control over draw calls and geometry generation, fast production build, and completely local runtime. The UI is bounded (one viewport, one console, one sidebar), which vanilla DOM handles comfortably.

### Stack comparison (Options A–E)

| Criterion | A. Blender Python procedural | B. FreeCAD parametric | C. Vite + React + TS + Three + R3F + Drei | D. Direct Three.js + minimal overhead | E. Hybrid Blender→Three.js |
|---|---|---|---|---|---|
| Overnight feasibility | Medium: geometry generation is scriptable, interactive app is not | Low: not installed; CAD workflow and export add time | Medium–high: productive but more moving parts/version matching | **Highest**: minimal surface, fully scriptable, fast iteration | Medium: export/material pipeline adds risk |
| Existing installed tools | Blender 5.1.2 installed | FreeCAD not found | Node/npm available | Node/npm available | Blender + Node available |
| 3D modelling quality | High for baked/organic assets; manual-quality dependent | High for parametric parts; poor for organic mountain | Same as D, depends on procedural Three.js code | High enough via procedural primitives; strong for industrial silhouettes | Highest visual ceiling if Blender assets are good |
| Mechanical geometry control | Good via Python | Excellent for CAD parts | Good via Three.js primitives | Good via Three.js primitives and math | Good but split between two tools |
| Real-time animation | Poor native interactivity; baked or Python-driven playback | Poor for real-time interactive control | Excellent | Excellent | Good once in Three.js |
| Interactive controls/camera | Weak without adding web layer | Very weak | Excellent declarative | Excellent, direct | Excellent |
| Development complexity | Medium–high for presentation controls | High, plus missing install | Medium–high: more libraries/abstractions | **Low–medium** | High: two pipelines, exports, transforms |
| Dependency requirements | Blender only for asset generation | FreeCAD + export tooling | React, R3F, Drei, Three, Vite, etc. | Three, Vite, TypeScript, Vitest | Blender + Three + export/loader pipeline |
| Offline operation | Local Blender files; web viewer still needed | Local CAD; viewer still needed | Yes after build | **Yes after build, simplest** | Yes after build |
| Asset export capability | BLEND, GLB, PNG, MP4 renders | STEP, STL, GLB | GLB optional | GLB/PNG possible; not CAD | BLEND, GLB, possibly STL |
| Performance | Baked video/native uncertain | N/A | Good, but reconciler overhead for complex UI | **Best control**, predictable | Good if mesh complexity managed |
| Maintainability | Split workflow | Poor for this use | Good if React preferred | **Good for a focused single app** | More complex handoff |
| Cost | Free/open source | Free/open source | Free/open source | **Free/open source** | Free/open source |
| Role in decision | Optional asset generator only, not on critical path | Rejected for MVP | Fallback stack 1 | **Primary stack** | Not chosen for MVP due to pipeline time |

Do not introduce unnecessary libraries or architectural complexity. Do not automatically select a hybrid CAD workflow if it cannot reasonably be completed before tomorrow.

---

## 18. Fallback technology stack

| Level | Fallback | Trigger | Trade-off |
|---|---|---|---|
| 1 | **Option C: React + R3F + Drei** on the same module contracts | Team strongly prefers React for UI; Option D scaffold blocked but R3F installs | More dependencies and version-matching risk; declarative scene less direct for custom rope/kinematics code |
| 2 | **Static vendored Three.js ES module + plain HTML/JS served by a tiny local server** | Vite/TypeScript build tooling fails | No type checking/bundling; slower to maintain; still needs local static server |
| 3 | **Blender 5.1 baking + interactive HTML shell** | Three.js app cannot be made to run interactively in time | Blender Python can generate geometry, but Python-side interactivity is not browser-native; only suitable as supplementary asset source |
| 4 | **Recorded demo video + screenshots + this plan** | Catastrophic failure on demo day | Not interactive; preserves most presentation value |

**Blender role:** installed and available, but not on the critical path. It may be used only if a specific asset is easier to generate there and export as GLB; for tomorrow, procedural Three.js geometry is faster and avoids export/material pipeline risk. Raw polygon/mesh exports from any tool are not a validated engineering CAD model; BLEND, STEP, STL, and GLB exports are future deliverables only if time and tooling permit.

**Asset/export strategy summary:**

| Asset/export | Plan |
|---|---|
| Procedural mountain geometry | Generated in Three.js for MVP |
| Mechanical component geometry | Procedural Three.js primitives/lathes/extrusions |
| Rope curves | Computed from `RopePath` solver, built as tubes |
| Agricultural cargo assets | Procedural crates, vegetables, sacks, straps, basket |
| Structural/platform/vegetation geometry | Procedural + instanced |
| Technical annotations | CSS2D labels and line overlays in Three.js |
| GLB/glTF | Optional future export; not required |
| BLEND | Optional future editable model via Blender; not required |
| STEP | Future parametric CAD exchange via FreeCAD/other tools; not available now |
| STL | Future miniature fabrication only; not required |
| PNG screenshots | Capture for presentation/fallback |
| MP4/video recording | Fallback demo if practical, using OS/OBS recorder; ffmpeg not installed |

For tomorrow, prioritize the interactive working prototype and presentation screenshots. Treat advanced CAD exports as future deliverables if they require additional tools or significant development time. Never claim a polygon mesh exported from Three.js is equivalent to a validated engineering CAD model.

---

## 19. Development environment inspection results

Read-only inspection on 15 December 2026:

| Item | Result |
|---|---|
| Workspace | `C:\Hardware Project\mountain-ropeway` — empty; not a git repository |
| Node.js / npm | Node `v24.16.0`; npm `12.2.1`; `npx` available |
| Git | `2.55.0.windows.2` |
| Package registries | npm registry reachable; `three` latest observed `0.187.0` (pin resolved versions at install) |
| Blender | Installed: `C:\Program Files\Blender Foundation\Blender 5.1\blender.exe`, version `5.1.2`; CLI `--version` worked |
| FreeCAD | Not installed (`freecad`, `FreeCADCmd` not found; no FreeCAD directory) |
| Python | No standalone Python; `py`/`python3` resolve to Windows Store stubs. Blender bundles its own Python if needed |
| Browsers | Microsoft Edge `159.0.4402.55`; Opera GX `141.0.6089.72`; Chrome and Firefox not found |
| GPU | NVIDIA GeForce RTX 4050 Laptop GPU + AMD Radeon 740M iGPU. Windows reported ~4.0 GB adapter RAM for the RTX (`4,293,918,720` bytes), not 6 GB — verify with `nvidia-smi` before relying on VRAM assumptions |
| CPU / RAM | AMD Ryzen 7 7445HS (reported; prompt said 7445H); 15.27 GB usable RAM (16 GB class) |
| Disk | ~414 GB free on `C:` |
| Other tools | VS Code present; `ffmpeg`, `pnpm`, `yarn`, `bun` not found |
| Changes made during planning | None. No packages installed, no files created |

No frame rate is claimed. Target ~60 FPS is a verification goal only; the laptop has a capable RTX 4050 but reported adapter memory differs from the prompt, and integrated/discrete GPU selection in Edge should be confirmed during H0.

---

## 20. Proposed 3D scene hierarchy

```text
SceneRoot
├─ EnvironmentRoot
│  ├─ SkyDome / Background / Fog
│  ├─ Lights: HemisphereLight, DirectionalLight (sun, shadows), subtle fill
│  └─ Ground: SiteGround, SiteBoundaryRing, PerimeterFence, DemoPlot
├─ SiteRoot
│  ├─ ArtificialMountain: Terrain, RockOutcrops, TerraceWalls, Vegetation, CropRows, AccessPath, MountainSkirt
│  ├─ LowerTerminal: Plinth, SupportSkid, LoadingDeck, Railings, ControlPedestal, LimitSwitchLower, Barrier
│  ├─ UpperTerminal: BenchDeck, Stairs, Railings, EquipmentFrame, AnchorPad, AnchorLowerAndUpper, SaddleLowerAndUpper
│  └─ Signs
├─ RopewayFrame (inclined working frame; origin at lower bull wheel, local +X uphill, +Y lateral, +Z normal)
│  ├─ DriveAssembly: MotorRotor, BrakeDisc, BrakeCaliper, Coupling, Gearbox, OutputShaft, BearingHousings, BullWheel, GuideWheelA, GuideWheelB, Guards
│  ├─ ReturnAssembly: ReturnWheel, Carriage, TensionRod, Spring, Rails, UpperFrame
│  └─ RopeSystem: FixedTrackRope, MovingHaulRope, FlowMarkers (texture), LoopPathDebug (hidden)
├─ CarrierAssembly
│  ├─ TrolleyRoot (positioned in RopewayFrame coords on track rope): TrolleyFrame, TrolleyWheelA, TrolleyWheelB, Axles, GripArm, GripClamp, GuideHorns, HangerPivotMarker
│  └─ CargoSwingGroup (world-positioned at hanger pivot; swing rotation only): HangerRope, Yoke, CargoBasket, Crates, Sacks, Straps, GoodsOnlyPlate
├─ AnnotationRoot: ComponentLabels, DimensionAnnotations, ClearanceProbes, DirectionArrows, PowerPathOverlay
└─ ScreenSpaceUI: Header, TransportConsole, SideInspector, Toast/Alerts, Disclaimer
```

This extends the user's illustrative hierarchy where needed: `RopewayFrame` carries the inclined working frame; `CarrierAssembly` is split into a trolley group in the rope frame and a world-space cargo swing group so the cargo stays gravity-aligned; guide wheels are named `GuideWheelA/B`.

**Frames, origins, pivots, constraints, selection metadata:**

| Object | Origin / pivot | Rotation axis / degrees of freedom |
|---|---|---|
| `RopewayFrame` | Lower bull-wheel centre | Fixed incline about world lateral axis; `local +X → (cosθ, 0, sinθ)` with θ = 11.42° |
| Bull wheel | Own centre | Local Z (plane normal); spin from `ropeTravel`, pitch radius 0.32 m |
| Return wheel | Own centre | Local Z; spin from `ropeTravel`, pitch radius 0.16 m |
| Guide sheaves A/B | Own centres `(u ≈ 0.62, v ≈ ±0.26)` | Local Z; idler spin from `ropeTravel`, opposite sense, radius 0.10 m |
| Motor rotor/coupling/brake disc | Own shaft axis | Axis parallel to motor shaft; driven by `ω_bull × 20`; brake disc stops when brake engaged |
| Brake caliper/pads | Caliper bracket | Small linear offset when brake releases/applies |
| Tension carriage | Rail datum | Translates only along local u; static illustrative pre-tension position for MVP |
| Trolley root | Track-rope point at arc length `s` | Position on curve; orientation aligned to tangent and plane normal |
| Trolley wheels A/B | Wheel centres | Lateral local axis; `ω = ±v / r_tw` |
| Grip arm/clamp | Child of trolley root | No independent motion; fixed offset to carry leg at `v = −0.16, w = 0` |
| Cargo swing group | Hanger pivot in world space | Lateral-axis swing angle; stays gravity aligned otherwise |
| Labels/annotations | Anchor offsets on components | Visibility toggled by mode |

Each selectable sub-object carries `userData.componentId` resolving to an inspection registry entry: `{ id, name, category, purpose, technicalNote, illustrativeFlags, focusPreset, highlightMeshes }`. Mechanical constraints: trolley `s` clamped to stops; rope–wheel contact fixed by construction; cargo/arm clear of wheel zones; hanger pivot position derived from trolley; track rope has no animated transforms. Camera focus points are stored in world space and updated from anchors when derived geometry changes.

---

## 21. Geometry generation strategy

- **Reusable procedural primitives:** shared cylinder, torus, box, bolt, and wheel builders; `LatheGeometry` for grooved wheel rims and motor end-bells; `ExtrudeGeometry` for plates and gearbox covers; simple stacked cylinders/boxes for cooling fins and ribs; `TubeGeometry` for ropes, hoses, and spring-like shapes.
- **Parametric transformations:** every build function takes parameters from the registry/derived geometry; no hardcoded placement in builders. Use shared geometry/material instances wherever practical.
- **Grooved wheel builder:** lathe profile for rim with groove sized to rope diameter, web/spokes, hub with flange and bolt circle; bull wheel, return wheel, guide sheaves, and trolley wheels reuse the builder with different parameters.
- **Rope curves:** sample wheel arcs and tangent segments into a closed polyline with cumulative arc length; build `TubeGeometry` with modest radial segments (6–8) and enough tubular segments for smooth curvature (≈500–800 for haul loop, ≈220 for track rope). Keep separate materials for stationary track rope and moving haul rope.
- **Mountain:** polar-grid heightfield with seeded deterministic noise (small custom PRNG so no external noise library is needed); compute normals; vertex colours for grass/soil/rock blends; separate geometry or instanced meshes for terrace risers, rocks, crops, grass tufts, and path ribbon. Use a warped superellipse footprint with smooth falloff, not a triangle or cone.
- **Vegetation/crops:** instanced rosette/leaf clusters for vegetables, grass tuft crosses/planes or low-poly blades, small shrubs, a few low-poly trees near boundary; random rotation/scale variation with deterministic seed.
- **Instancing:** `InstancedMesh` for rocks, crop plants, grass tufts, shrubs, fence posts, bolts, and crate contents where useful. Avoid hundreds of separate meshes.
- **Geometry budgets (targets, not measured):** ≤200 render calls, ≤300k triangles, ≤80 unique materials; shadow casters limited to mountain, terminals, drive assembly, trolley/cargo, and larger environment objects; instanced vegetation does not cast shadows. Budget is adjustable after profiling.
- **Texture strategy:** procedural `CanvasTexture`s generated once at startup — strand pattern for ropes, brushed/painted metal variation, wood grain, burlap weave, grass/soil speckle, basket mesh alpha, label plates. No downloaded textures or HDRIs. Keep textures 256–512 px, set anisotropy modestly, reuse across instances.
- **Procedural detail priority:** recognizable mechanical silhouettes and correct component relationships first; bolts, ribs, nameplates, and micro-detail second. Avoid low-effort cube assemblies; use lathes, extrusions, chamfer-like layered parts, and consistent industrial proportions.

---

## 22. Material and lighting strategy

| Material family | Intended look | Implementation notes |
|---|---|---|
| Painted structural steel | Satin industrial grey or deep green-grey | `MeshStandardMaterial`, roughness ~0.55, metalness ~0.25; subtle canvas noise/roughness variation |
| Galvanised parts/ropes | Cool grey, brighter highlights | roughness ~0.35, metalness ~0.85; strand bump/normal via canvas texture |
| Machined shafts/couplings | Polished steel | roughness ~0.2, metalness ~0.95 |
| Cast housings | Dark graphite/blue-grey motor & gearbox | roughness ~0.6, metalness ~0.35; ribs, bolts, nameplate |
| Rubber/groove liners | Matte charcoal | roughness ~0.9, metalness 0 |
| Guards | Safety yellow | roughness ~0.5, metalness ~0.2; keeps machinery readable |
| Concrete/stone/soil | Warm grey, earth brown, natural variation | canvas textures + vertex colours; roughness ~0.9 |
| Vegetation/crops | Natural greens with restrained variation | low-poly leaf/rosette instanced meshes; avoid saturated neon green |
| Crates/sacks | Weathered timber, jute | canvas grain/weave, slight roughness variation |
| Technical colours (Mode B) | Track rope cyan/blue; haul rope amber/orange; hanger green; power path highlight | Emissive accents or overlay lines; do not permanently neon-recolour realistic mode |

**Lighting:** hemisphere sky/ground light for ambient fill; one warm directional sun at roughly 35–45° elevation with soft shadows; low-intensity cool fill/rim light if needed; no heavy bloom or lens effects. Tight directional shadow camera around the ropeway and mountain (roughly 26 × 20 m) with 2048² map; limit shadow casters. Background: soft procedural sky gradient/dome with distance fog blending the ground edge; optional generated environment map via `PMREMGenerator` and `RoomEnvironment` from three addons for metallic reflections (local, no HDRI download).

**Renderer settings:** cap device pixel ratio at `min(devicePixelRatio, 1.75)` or `1.5` if frame time rises; use `ACESFilmicToneMapping` with exposure around 1.0; `outputColorSpace = SRGBColorSpace`. No shadow on tiny bolts, rope strands, grass, or distant trees. Provide a `?quality=low` switch that disables shadows for small parts and lowers DPR to 1 as an emergency fallback.

**Visual quality prohibitions:** no low-effort cube mechanical assemblies, floating components, disconnected ropes, random geometry, oversized cartoon wheels, unrealistic terrain, excessive neon, distracting animations, generic dashboard templates, or poorly readable labels. Use soft shadows, clear visual hierarchy, and restrained post-processing (none for MVP other than tone mapping).

**Laptop performance budget (ASUS TUF A16, Ryzen 7 7445HS, RTX 4050 Laptop, 16 GB RAM, Windows 11):** reusable geometry, instancing, efficient shared materials, controlled shadow resolution, limited post-processing, capped pixel ratio, efficient per-frame updates without per-frame allocations, minimal React overhead by not using React, and fast startup with generated-in-code assets. No measured FPS is claimed before testing.

---

## 23. Configurable parameter registry

All values live in `src/config/parameters.ts` with typed sections and classification codes. Internal units are metres, radians, seconds, m/s, m/s². Display conversions use `1 ft = 0.3048 m`. Provide a helper such as `ft(100)` for clarity. Do not scatter hardcoded dimensions throughout the application; UI slider/control for m/ft display is optional P2, but dimension labels should show both where appropriate.

| Parameter | Illustrative MVP value | Class | Notes |
|---|---|---|---|
| `site.radius` | 30.48 m (100 ft) | UPA | Boundary only, not rope length |
| `site.groundExtent` | 72 × 72 m | ILL | Gives margin outside boundary ring |
| `mountain.height` | 3.05 m (10 ft) | UPA | Earlier 10–15 ft range remains configurable |
| `mountain.baseRadiusX / baseRadiusY` | 3.3 m / 2.9 m | ILL | Compact artificial hill; width meaning UNC |
| `mountain.crownWidth` | ≈2.4–3.0 m bench | UNC/ILL | Likely interpretation of 10–15 ft "width"; confirm |
| `mountain.upperBenchElevation` | 2.70 m | ILL | Cut below full 3.05 m crest |
| `terminal.lower.trackRopeElevation` | 1.10 m (3.61 ft) at lower bull wheel | UPA interpretation | Brackets 0.91–1.22 m; must confirm reference point |
| `terminal.lower.platformDeckElevation` | 0.30 m | ILL | Operator side deck |
| `terminal.upper.platformDeckElevation` | 2.70 m | ILL | Bench deck |
| `ropeway.wheelCentreSpanHorizontal` | 14.60 m (47.9 ft) | ILL | Not the 100 ft site radius |
| `ropeway.haulPlaneRise` | 2.95 m | ILL | Results in θ = 11.42°, D = 14.895 m |
| `ropeway.gripDropNormal` | 0.22 m | ILL | Track rope above haul-rope plane |
| `ropeway.laneOffset` | ±0.16 m | ILL | Carry leg negative v, return leg positive v |
| `ropeway.trackRopeSag` | 0.12 m | ILL | Parabolic, free span only; ENG |
| `ropeway.trolleyStopLowerU / upperU` | 1.55 m / D − 1.0 m | ILL | Keep grip outside wheel zones |
| `rope.trackDiameter` / `rope.haulDiameter` | 0.024 m / 0.012 m | ILL | Diameters require ENG |
| `drive.bullPitchRadius` | 0.32 m | ILL | Groove pitch radius |
| `return.pitchRadius` | 0.16 m | ILL | Matches lane offset |
| `guide.pitchRadius`, `u`, `v` | 0.10 m, 0.62 m, ±0.26 m | ILL | Tangent/contact solved in derived geometry |
| `trolley.wheelRadius`, `wheelbase` | 0.075 m, 0.28 m | ILL | Two wheels |
| `carrier.hangerLength`, `basket` | 0.30 m; 0.56 × 0.42 × 0.32 m | ILL | Total drop 0.72 m including frame |
| `sim.nominalSpeed` | 0.30 m/s | ILL | Simulated/illustrative |
| `sim.accel`, `sim.decel`, `sim.emergencyDecel` | 0.25, 0.25, 2.0 m/s² | ILL | Demo values |
| `sim.speedScalePresets` | 0.5×, 1×, 2×, 4× | ILL | Time scaling only |
| `sim.dwellSeconds` | 1.5 s | ILL | Loading/unloading pause |
| `sim.gearboxRatio` | 20:1 | ILL | Visual rotation only; real ratio ENG |
| `engineering.payloadCapacity`, `carrierDeadWeight` | null (TBD) | ENG | No invented ratings |
| `engineering.motorPower`, `brakeTorque`, `ropeTensions` | null (TBD) | ENG/PVAL | Never displayed as validated |
| `engineering.foundationLoads`, `mountainSlopeStability` | null (TBD) | PVAL | Outside digital prototype |

**Derived geometry (in `derived.ts`, not duplicated):**

- Incline `θ = atan2(haulPlaneRise, wheelCentreSpanHorizontal) = 11.42°`; plane distance between wheel centres `D = sqrt(14.60² + 2.95²) = 14.895 m`.
- World origin for rope frame: lower bull wheel at `x = −11.0 m, y = 0`, with local `w=0` plane passing through `z = 0.88 m` (one interpretation: `z_hL = trackRopeElevationAtBull − gripDropNormal = 1.10 − 0.22 = 0.88 m`). Upper wheel height `z_hU = z_hL + haulPlaneRise = 3.83 m`; track rope there is ≈`4.05 m`.
- Local coordinates of further items: lower saddle `u ≈ −0.95 m` (world `x ≈ −11.93 m`, rope `z ≈ 1.13 m`); upper saddle `u = D + 1.05 ≈ 15.945 m` (world `x ≈ 4.63 m`, rope `z ≈ 4.47 m`); free track-rope span ≈16.9 m; lower stop `u = 1.55 m` (world `x ≈ −9.48 m`, carrier bottom ≈0.84 m above ground after sag); upper stop `u = D − 1.0 ≈ 13.895 m` (world `x ≈ 2.66 m`, carrier bottom ≈0.60 m above 2.70 m deck after sag). Travel `L ≈ 12.3 m` along path (compute exact arc length from sampled path and use it for s_max).
- Guide/bull-wheel tangency and wrap angles are computed from radii and centres; do not hardcode the rope path as arbitrary points.

**Startup validation checks (dev console and dev badge):** positive dimensions; stops inside straight lanes and outside wheel zones; guide sheaves do not overlap bull wheel; loop polyline closes; rope clearance to ground/deck above threshold; travel length positive; registry classification present for every parameter. Warnings must be visible during development and must not crash the app.

---

## 24. Simulation mathematics and motion relationships

**State variables (single source of truth):**

```text
mode, s (carrier arc position, m), v (carrier/rope speed, m/s),
ropeTravel (signed accumulated distance along loop, m),
bullAngle, returnAngle, guideAngle, motorAngle, trolleyWheelAngle (derived or accumulated from ropeTravel),
swingAngle, swingRate, brakeEngaged, directionWanted, dwellTimer, speedScale, message
```

**Travel profile:** trapezoidal acceleration/deceleration in `s`.

```text
Target speed magnitude = nominalSpeed × speedScale (scale simulation time dt or target speed consistently; choose one and keep all visuals consistent)
Acceleration phase: a = +accel; Deceleration: a = −decel
Terminal approach: v_max_remaining = sqrt(2 · decel · max(s_max − s, 0)); v ≤ v_max_remaining
Clamp: s_min ≤ s ≤ s_max; on reaching limit with v ≈ 0 → arrival state
Manual stop: decelerate at service decel; E-stop: decelerate at emergencyDecel (2.0 m/s²) then engage brake and latch ESTOP/FAULT
```

At nominal speed `0.30 m/s`, simulated time scaling 1×: time to accelerate `t_acc = v/a = 1.2 s` over `0.18 m`; deceleration symmetric; with `L ≈ 12.3 m`, one leg takes about `42.2 s` (cruise ≈39.8 s). Auto dwell of 1.5 s at each end. This gives a roughly 1.5-minute auto cycle plus transitions, suitable for a 3–5 minute presentation.

**Kinematic relationships — uphill (`v > 0` along loop CCW in local top view):**

| Quantity | Formula / sign | Value at nominal speed |
|---|---|---|
| Haul-rope linear speed on both legs | `v_rope = v` (1:1 with trolley; not 2:1) | 0.30 m/s |
| Drive bull wheel | `ω_b = +v / R_b` about plane normal | 0.9375 rad/s ≈ 8.95 rpm |
| Upper return wheel | `ω_r = +v / R_r` | 1.875 rad/s ≈ 17.9 rpm |
| Guide sheaves A and B | `ω_g = −v / r_g` (idlers, opposite sense) | 3.00 rad/s ≈ 28.6 rpm |
| Trolley wheels A and B | `ω_tw = ±v / r_tw` about lateral axis, sign by rolling direction | 4.00 rad/s ≈ 38.2 rpm |
| Motor shaft, coupling, brake disc | `ω_m = +gearRatio · v / R_b` | 18.75 rad/s ≈ 179 rpm |
| Gearbox output shaft / bull-wheel shaft | Same angle as bull wheel | 8.95 rpm |
| Rope texture UV offset | `offset = ropeTravel / textureWorldPeriod` along loop direction | Continuous; wraps cleanly |
| Cargo swing | `θ'' = −(g/L_h) sin θ − (a_t · cos θ)/L_h − 2ζω_n θ'` | Small; settles to 0 at constant speed |

Where `g = 9.81 m/s²` is used only for illustrative swing visuals, `L_h` is the effective pendulum length (distance from hanger pivot to cargo centre of mass, ≈0.45–0.5 m illustrative), `a_t` is trolley acceleration projected along the local horizontal travel direction, `ω_n = sqrt(g/L_h)`, and damping ratio `ζ ≈ 0.35` is illustrative. Clamp swing to ±6° for visual plausibility. This is a decorative damped pendulum, not a validated dynamic model.

- **Track rope:** never referenced by any motion update; only its lighting/material stays static. Do not put animated markers on it.
- **Downhill:** `v < 0`; all signs reverse automatically through `ropeTravel` and `v`.
- **Angles:** accumulate wheel angles by adding `ω·dt` each frame (not by setting angle = s/R from zero at each stop) so reversing does not snap the visuals. `trolleyWheelAngle += (v / r_tw) * dt` with the correct sign. Reset is the only operation that re-zeroes angles.
- **Texture flow:** set `haulRopeTexture.offset.x = ropeTravel / textureWorldPeriod` (or negated to match UV direction); ensure the pattern is continuous at the UV seam and tile length divides the loop length. Use visible periodic markings/tracers (e.g., dashes every ~1.5–2 m) so motion is obvious on a plain dark rope.
- **Grip/rope coherence:** trolley `s` and haul-rope attachment parameter are the same point on the carry-leg path; `RopePath` provides `pointAtArc(s)` for the track rope, `carryGripAtArc(s)` for the grip clamp, and the closed loop polyline for the rope mesh. Because the carry leg is the track curve shifted by `0.22 m` in the plane normal, the grip arm endpoint coincides with the haul rope at every `s`. Use cumulative arc-length lookup tables sampled densely (e.g., 400–800 points) rather than assuming `s` equals `u`.
- **Follow camera and UI:** all read from the same state; UI displays progress `s / L`, simulated speed, simulated RPMs, and status labels marked "SIMULATED / ILLUSTRATIVE".
- **Speed scaling:** if scaling `dt`, all timers, motion, texture offset, and swing update use scaled time consistently; if scaling target speed, wheel rates/texture flow scale automatically but acceleration values should be documented for the selected preset. Choose one approach and test it.

**What is NOT simulated:** rope tension, elasticity, load-dependent sag, brake torque, motor current/temperature, bearing friction, back-driving/load holding physics, wind, collision with cargo, derailment dynamics, structural deflection, or safety function performance. The model must never present readings as real sensor data.

## 25. Simulation state machine

```mermaid
stateDiagram-v2
  [*] --> IDLE
  IDLE --> READY_LOWER: Reset completes
  READY_LOWER --> LOADING: Start uph. or Auto
  LOADING --> ACCEL_UP: dwell done
  ACCEL_UP --> MOVING_UP: v reaches target
  MOVING_UP --> DECEL_UP: stop or terminal approach
  ACCEL_UP --> DECEL_UP: stop or E-stop handling
  DECEL_UP --> UPPER_ARRIVAL: s reaches s_max, v = 0
  UPPER_ARRIVAL --> UNLOADING_UP: settle
  UNLOADING_UP --> READY_UPPER: dwell done
  READY_UPPER --> ACCEL_DOWN: Start down or Auto
  ACCEL_DOWN --> MOVING_DOWN: v reaches target
  MOVING_DOWN --> DECEL_DOWN: stop or terminal approach
  ACCEL_DOWN --> DECEL_DOWN: stop or E-stop handling
  DECEL_DOWN --> LOWER_ARRIVAL: s reaches s_min, v = 0
  LOWER_ARRIVAL --> LOADING: dwell done / loading
  MOVING_UP --> STOPPED: manual stop at v = 0
  MOVING_DOWN --> STOPPED: manual stop at v = 0
  STOPPED --> ACCEL_UP: resume/choose uphill
  STOPPED --> ACCEL_DOWN: resume/choose downhill
  READY_LOWER --> ESTOP: E-stop
  STOPPED --> ESTOP: E-stop
  ACCEL_UP --> ESTOP: E-stop
  MOVING_UP --> ESTOP: E-stop
  DECEL_UP --> ESTOP: E-stop
  ACCEL_DOWN --> ESTOP: E-stop
  MOVING_DOWN --> ESTOP: E-stop
  DECEL_DOWN --> ESTOP: E-stop
  UPPER_ARRIVAL --> ESTOP: E-stop
  READY_UPPER --> ESTOP: E-stop
  ESTOP --> IDLE: Reset only
  READY_LOWER --> FAULT: simulated fault
  MOVING_UP --> FAULT: simulated fault
  MOVING_DOWN --> FAULT: simulated fault
  FAULT --> IDLE: Reset only
```

**States / phase meanings:** `IDLE` (initial, Reset completes into Ready), `READY_LOWER` / `READY_UPPER` (at terminal, brake engaged, valid departure direction), `LOADING` (lower dwell before departure), `ACCEL_UP` / `MOVING_UP` / `DECEL_UP`, `UPPER_ARRIVAL`, `UNLOADING_UP` (upper dwell), `ACCEL_DOWN` / `MOVING_DOWN` / `DECEL_DOWN`, `LOWER_ARRIVAL`, `STOPPED` (manual stop mid-span, v = 0, brake engaged), `ESTOP` (latched emergency stop, Reset required), `FAULT` (simulated fault, Reset required). `ACCEL_*` may be represented as a phase within a `MOVING_*` mode, but must be observable in status. Loading/unloading are dwell/status labels in the digital demo; cargo stays attached throughout unless a P2 remove/replace animation is implemented. Leaving the lower stop always begins with loading/check dwell; arriving at lower starts the next loading dwell only when a new uphill command is given.

**Command behaviour:**

| Command | Behaviour |
|---|---|
| Start | From Ready at a terminal: starts loading/dwell then moves in the valid direction (lower → uphill; upper → downhill). From Stopped: resumes toward the previously active direction or the selected direction. Ignored in E-stop/Fault with a visible message |
| Uphill | Requests uphill direction. At upper terminal: blocked with "Already at upper terminal". While moving downhill: decelerates to stop, then accelerates uphill after stop |
| Downhill | Symmetric logic: at lower terminal blocked; while moving uphill decelerates to stop then accelerates downhill |
| Stop | Service deceleration to zero, engages brake, enters `STOPPED` mid-span; no direction snap; no instantaneous v change |
| Emergency stop | Highest priority; overrides all commands, emergency deceleration to zero, brake engaged, alarm status, latches `ESTOP`; Start/Uphill/Downhill disabled until Reset |
| Reset | Cancels auto mode and queued commands; resets `s` to lower stop, `v = 0`, `ropeTravel = 0`, wheel angles to initial, swing to zero, brake engaged, cargo present, state `IDLE` → `READY_LOWER` after short settle |
| Speed | Scales time progression or nominal speed consistently; all ω and texture offsets follow automatically; E-stop remains immediate in real time as defined |
| Auto demo | One full cycle: lower dwell → uphill → upper dwell → downhill → lower dwell → Ready at lower; can be stopped/E-stopped at any time; does not loop unless a "Repeat" option is added later |
| Simulated fault | Optional demo-only "Inject fault" control (P1/P2) or triggered by test harness; uses service decel + brake; recover only via Reset |

**Required edge-case behaviours:** carrier never travels beyond terminal limits; motor and carrier animations remain synchronized; direction reversal never produces unrealistic instantaneous velocity change; E-stop overrides ordinary motion commands; Reset returns to a predictable initial state; restart after E-stop requires deliberate Reset/recovery; auto demo performs a complete uphill and downhill sequence. All controls are explicitly labelled **"Demonstration controls — not connected to hardware."** No command interface, protocol, or safety claim is provided for real ropeway control. The simulation controller is not suitable for controlling a real load-bearing ropeway.

---

## 26. UI layout and controls

The 3D viewport is the main focus. Do not build a marketing website, landing page, authentication system, database, or admin dashboard.

- **Header bar (top, ≈52 px):** project title "Mountain Agricultural Goods Ropeway"; subtitle "Interactive Working 3D Prototype — Illustrative Model"; central/right status pill (Idle / Loading / Uphill run / Unloading / Downhill run / Stopped / E-STOP / Fault); fullscreen button.
- **Main viewport:** full-window canvas beneath/behind translucent overlays; 3D remains dominant.
- **Transport console (bottom centre, floating):** Start, Uphill, Downhill, Stop, E-STOP (red, visually distinct, requires Reset to recover), Reset; speed selector 0.5× / 1× / 2× / 4×; Auto Demo toggle; compact status line with direction, progress bar, carrier position `s` / `L`, terminal status, brake state, simulated speed and simulated RPMs.
- **Right sidebar (≈320–340 px, collapsible):**
  - *View presets grid:* Overview, Isometric, Front, Side, Top, Mountain, Upper Terminal, Lower Terminal, Motor & Gearbox, Bull Wheel, Return Wheel, Guide Wheels, Trolley, Hanger & Cargo, Follow Carrier, Reset Camera.
  - *Visualisation modes:* Realistic, Technical, Working Principle, Close-up, Dimensions; Exploded shown only if implemented.
  - *Overlay toggles:* Labels, Motion Arrows, Clearance.
  - *Inspector card:* selected component name, category, purpose, technical explanation, and "Focus" action; default hint when nothing selected.
- **Left/lower-left legend (Technical mode):** colour key for track rope, haul rope, hanger, power path, moving direction.
- **Footer disclaimer (small, persistent):** "Digital kinematic illustration only. Not an engineered, certified, or passenger-carrying ropeway. Dimensions and readings are illustrative unless labelled otherwise."
- **Visual style:** dark graphite translucent panels, restrained amber/teal accents, crisp system sans-serif (Segoe UI/Bahnschrift), high contrast text, no gradients/noise excess, no stock dashboard widgets.
- **Responsive target:** 1366×768 and 1920×1080, with side panel collapsing to icon buttons below ~1200 px width. Touch/mobile is out of scope for the MVP.
- **Accessibility basics:** button labels, keyboard focus styles, keyboard shortcuts optional (Space = Stop, R = Reset, F = fullscreen), not required for P0.

**Information panel content:** current operating direction; carrier position `s` and travel progress; terminal status ("At lower terminal / In transit / At upper terminal / Mid-span stop"); simulated travel speed; illustrative wheel RPMs; selected component name, category, purpose, and technical explanation; brake status; current state. Any speed, load, motor RPM, or electrical reading shown must be clearly labelled as simulated or illustrative unless supported by actual validated input (none exists in the MVP). Do not invent live sensor readings.

**View controls required (by name):** Overview; Technical mode; Motor assembly; Trolley assembly; Upper station; Lower station; Follow carrier; Dimensions; Automatic demonstration. The full preset list extends these names.

---

## 27. Camera and inspection system

| # | Preset | Intended target | Purpose |
|---|---|---|---|
| 1 | Overview | Midpoint of installation, elevated 3/4 view | Full mountain, both terminals, ropes, carrier |
| 2 | Isometric engineering | Ropeway centre, elevated diagonal | Technical presentation of layout |
| 3 | Front elevation | Along −X toward mountain | Slope, span, clearance silhouette |
| 4 | Side elevation | Lateral view | Terminals, drive, upper bench |
| 5 | Top-down | Site centre | Loop lanes, site radius, mountain footprint |
| 6 | Mountain close-up | Upper bench and terraced flank | Artificial mountain quality |
| 7 | Upper terminal | Upper deck and return assembly | Return wheel, carriage, tensioner, anchor |
| 8 | Lower terminal | Drive skid and loading deck | Drive arrangement and operator station |
| 9 | Motor & gearbox | Motor, brake, coupling, gearbox | Power source close-up |
| 10 | Drive bull wheel | Bull wheel, ropes, guide sheaves | Traction and routing |
| 11 | Return bull wheel | Upper wheel and tension carriage | Loop completion |
| 12 | Guide wheels | Guide sheaves A/B and lanes | Additional wheel function |
| 13 | Trolley | Trolley wheels and grip | Rolling on track rope / gripping haul rope |
| 14 | Hanger & cargo | Basket, goods, hanger | Suspension and cargo detail |
| 15 | Follow carrier | Carrier group, offset from behind/side | Track motion during demonstrations |

- **Controls:** `OrbitControls` with damping (~0.08), rotate, zoom, pan; reset-camera button. Support standard mouse controls and ensure orbit/zoom/pan all work on the laptop trackpad/mouse.
- **Safety constraints:** target clamped to a site box (`|x|,|y| ≤ 35 m`, target height ≥ 0.15 m); minimum camera–target distance ≈0.35 m, maximum ≈55 m; polar angle limited to ~85° to avoid going under the ground; camera position clamped above terrain/ground via a simple height probe (`z_cam ≥ max(ground, terrainHeight) + 0.3 m`); smooth preset transitions ≈0.7–0.9 s ease-in-out via a `CameraRig` that animates target and spherical offset; user input cancels the transition. The viewer must not easily become lost inside terrain or mechanical geometry; a Reset Camera action always restores the Overview preset.
- **Follow mode:** target follows the cargo/trolley midpoint; camera offset is preserved; orbiting remains enabled around the moving target; switching preset cleanly exits follow mode.
- **Inspection:** raycast on pointer-up (with small pointer-movement threshold so orbiting does not trigger selection); selected component group gets a highlight (emissive tint or outline-like scaled duplicate/shell) and the inspector updates; clicking empty space clears selection.
- **Close-up mode / isolate:** focus preset plus dim non-selected groups or hide selected large occluders (mountain terrain) while keeping ropes and interacting components visible; "Show all" restores. Allows inspecting individual assemblies without visual obstruction from the mountain.
- **Labels:** `CSS2DRenderer` labels attached to anchor objects; displayed only in Technical mode or when Labels is toggled; per-mode subset (P0: ~10–15 core labels; P1: more). Labels should include component names consistent with the plan: Motor, Brake, Coupling, Gearbox, Drive shaft, Bearing housings, Drive bull wheel, Guide wheel A, Guide wheel B, Haul rope, Fixed track rope, Return bull wheel, Tensioner, Track anchor, Trolley wheel A/B, Grip, Hanger, Cargo basket.
- **Fullscreen presentation mode:** uses Fullscreen API on the app root; canvas and overlays resize correctly; hide nonessential browser chrome.

---

## 28. Technical visualisation modes

| Mode | Purpose | MVP content |
|---|---|---|
| **A — Realistic** | Presentation-quality complete scene | Default; no labels/overlays except optional selection; complete mountain, environment, machinery, moving goods carrier |
| **B — Technical inspection** | Teach components and power/rope paths | Labels; track rope cyan/blue; haul rope amber/orange; hanger green; power path highlighted (motor → brake → coupling → gearbox → shaft → bull wheel) with pulsing emissive accents; loop direction arrows on the ropespace/ground; legend; component selection; consistent colour coding |
| **C — Working principle** | Guided 1→8 narrative | Step chips/panel: 1 Motor operation, 2 Gearbox transmission, 3 Bull wheel rotation, 4 Haul-rope movement, 5 Trolley movement, 6 Cargo transport, 7 Terminal arrival, 8 Reverse transport. Each step sets camera preset, highlights component IDs, shows one-sentence explanation; optional "Run sequence" triggers auto demo. Basic stepper is P1; if time-critical, static step cards with Focus buttons suffice |
| **D — Mechanical close-up** | Unobstructed component inspection | Camera presets + isolate/dim toggle + focus harness; no special deformation |
| **E — Exploded assembly** | Optional teaching aid | Defer to P2 unless ahead of schedule; drive assembly first, trolley second; translate sub-parts along local axes with a 0–1 slider; no need to explode the whole site |
| **F — Site & dimensions** | Distinguish confirmed/illustrative values | Boundary radius 30.48 m (100 ft, approx); mountain height 3.05 m (10 ft, approx); mountain footprint dimensions (illustrative); lower track-rope elevation 1.10 m (3.61 ft, interpretive); span 14.6 m (illustrative); carrier travel ≈12.3 m; sag 0.12 m; clearance probes at stops. Colour-code labels: white/blue = user-provided approx; amber = illustrative assumption; grey = engineering pending |

**Direction arrows:** animated chevrons or arrow sprites along the carry leg (+u uphill in uphill mode) and return leg (−u), plus a bull-wheel rotation arc arrow; they reverse automatically with `v`. **Do not** draw an arrow on the stationary track rope. Direction indicators complement (not replace) moving rope markings.

**Working principle guided sequence mapping (steps 1–8):**

1. Motor operation — focus motor/brake, highlight motor, status Running, caption on electrical-to-mechanical drive (illustrative).
2. Gearbox transmission — focus gearbox/coupling/shaft, highlight power path.
3. Bull wheel rotation — focus bull wheel and guide sheaves, explain traction and wrap.
4. Haul-rope movement — focus technical rope view, highlight carry/return legs and arrows.
5. Trolley movement — focus trolley, explain groove wheels rolling on fixed track rope and grip on carry leg.
6. Cargo transportation — follow carrier, explain hanger and gravity alignment, goods-only.
7. Terminal arrival — focus upper terminal, explain deceleration, limit, stop, anchor/tensioner.
8. Reverse transportation — explain motor reversal, loop circulation reverse, downhill return; optionally start auto/downhill.

---

## 29. Proposed folder and file structure

```text
mountain-ropeway/
├─ MASTER_PROJECT_PLAN.md          # This single source of truth
├─ package.json, package-lock.json
├─ tsconfig.json, vite.config.ts
├─ index.html                      # UI shell: header, canvas host, console, sidebar, disclaimer
├─ start-demo.bat                   # Local launch: npm run preview -- --host 127.0.0.1 --port 4173, open Edge/default browser
├─ README.md                        # Setup, commands, offline demo steps, scope/limitations
├─ public/
│  └─ favicon.svg
├─ src/
│  ├─ main.ts                       # Entry: load App, handle fatal error overlay, start render loop
│  ├─ styles.css                    # Industrial UI theme, responsive layout
│  ├─ app/
│  │  └─ PrototypeApp.ts            # Composition root: build scene, controllers, UI; owns render loop
│  ├─ config/
│  │  ├─ parameters.ts              # Typed registry + classifications + defaults
│  │  └─ derived.ts                 # Compute incline, frames, station/lane/wheel geometry, stops, validations
│  ├─ scene/
│  │  ├─ RendererFactory.ts         # WebGLRenderer, tone mapping, shadow settings, DPR, resize
│  │  ├─ Materials.ts               # Shared material library
│  │  ├─ ProceduralTextures.ts      # Canvas textures: rope strands, metal, grass, soil, rock, wood, sacks, labels
│  │  ├─ Primitives.ts              # Reusable geometry helpers: bolts, grooved wheel, motor, crates, plates, frames
│  │  ├─ EnvironmentBuilder.ts      # Lights, sky, ground, boundary ring, fence, demo plot, vegetation
│  │  ├─ MountainBuilder.ts         # Heightfield, terraces, rocks, path, crops, upper bench cuts
│  │  ├─ TerminalBuilder.ts         # Lower/upper platforms, frames, plinths, anchors, saddles, railings, guard basics
│  │  ├─ DriveAssemblyBuilder.ts    # Motor, brake, coupling, gearbox, shaft, bearings, bull wheel, guide sheaves, guards
│  │  ├─ ReturnAssemblyBuilder.ts   # Return wheel, carriage, rails, tensioner, upper frame
│  │  ├─ RopeBuilder.ts             # Tube meshes for track/haul ropes, UV setup, optional debug line
│  │  ├─ TrolleyBuilder.ts          # Trolley frame, wheels, grip, pivot marker
│  │  └─ CargoBuilder.ts            # Hanger, yoke, basket, crates, vegetables, sacks, straps
│  ├─ simulation/
│  │  ├─ math.ts                    # clamp, lerp, smoothstep, easing, deterministic RNG, units
│  │  ├─ RopePath.ts                # 2D loop/tangent solver, sampled curves, arc-length lookup, track/carry offset curves
│  │  ├─ motion.ts                  # Trapezoid profile, terminal approach, sign conventions (pure functions)
│  │  └─ SimulationController.ts    # State machine, commands, timers, auto demo, E-stop/fault/reset; pure logic
│  ├─ animation/
│  │  └─ AnimationBinder.ts         # Applies simulation state to groups/textures/materials every frame; no independent motion timers
│  ├─ camera/
│  │  └─ CameraRig.ts               # OrbitControls, constraints, presets, tweening, follow, reset
│  ├─ interaction/
│  │  ├─ SelectionController.ts     # Raycasting, highlight management, inspector events
│  │  └─ componentRegistry.ts       # Component IDs, names, purposes, notes, labels, focus mappings
│  ├─ overlays/
│  │  ├─ OverlayController.ts       # Mode switching; labels, arrows, power path, dimensions, clearance
│  │  └─ labels.ts                  # CSS2D label builders and anchor management
│  ├─ ui/
│  │  └─ UIController.ts            # DOM queries, button bindings, status rendering, inspector, toasts, fullscreen
│  └─ types.ts                      # Shared types (SimState, Command, ComponentInfo, CameraPresetId, VisualMode)
├─ tests/
│  ├─ ropePath.test.ts              # Loop closure, tangent continuity, stops inside straight lanes
│  ├─ motion.test.ts                # Accel/decel, terminal stopping, reversal only at v = 0, E-stop
│  └─ kinematics.test.ts            # Wheel angle/rope flow relationships, clearance formulas
└─ docs/
   ├─ test-checklist.md             # Filled acceptance results
   ├─ presentation-script.md        # 3–5 minute cue sheet
   ├─ screenshots/                  # Captured views for fallback
   └─ fallback-demo.(mp4|webm)      # Screen recording if produced
```

Only `MASTER_PROJECT_PLAN.md` is created by the planning step. All other files are for the Build Agent after explicit approval. Do not create a backend service, database, auth system, or external infrastructure.

| Module | Responsibility | Depends on | Inputs → outputs | Priority |
|---|---|---|---|---|
| `main.ts`, `PrototypeApp.ts` | Startup, composition, error overlay, render loop | All controllers, builders | Config → running app | P0 |
| `parameters.ts`, `derived.ts` | Single source of truth and geometric derivation | types, math | Registry → derived frames/positions/validation | P0 |
| `RopePath.ts` | Exact loop and trolley path math | math, derived | Derived geometry → curves, arc tables, tangents | P0 |
| `SimulationController.ts`, `motion.ts` | State machine and kinematic updates | types, params, RopePath length | Commands + dt → SimState | P0 |
| `MountainBuilder.ts` | Artificial mountain and agricultural terraces | params, textures, math RNG | Params → meshes/groups anchored on terrain | P0 |
| `EnvironmentBuilder.ts` | Ground, sky, lights, boundary, vegetation, fence | params, textures | Params → environment groups | P0 (basic) / P1 (detail) |
| `TerminalBuilder.ts`, `DriveAssemblyBuilder.ts`, `ReturnAssemblyBuilder.ts` | Station structures and mechanisms with pivots | derived, primitives, materials | Params → pivot-tagged groups | P0 |
| `RopeBuilder.ts` | Track and haul rope geometry/materials | RopePath, textures | Curves → meshes + UV metadata | P0 |
| `TrolleyBuilder.ts`, `CargoBuilder.ts` | Carrier and goods with gravity-aligned swing group | derived, primitives, materials | Params → groups | P0 |
| `AnimationBinder.ts` | Map SimState to transforms, rotations, UVs, brake gap, swing | SimState, RopePath, object refs | State → updated scene | P0 |
| `CameraRig.ts` | Orbit/pan/zoom, constraints, presets, follow, tweens | OrbitControls, derived | Preset id, carrier pos → camera transform | P0 (basic) / P1 (smooth presets) |
| `UIController.ts`, `styles.css`, `index.html` | Controls, status, inspector, fullscreen, responsive | SimController, CameraRig, overlays | DOM events ↔ commands/UI state | P0 |
| `SelectionController.ts`, `componentRegistry.ts`, `overlays.ts` | Click selection, highlight, labels, arrows, modes, dimensions, clearance | Scene refs, derived, RopePath | Mode/selection → overlay visibility | P1 (basic labels/technical in P0) |
| `tests/*` | Automated logic verification | Vitest | Functions → pass/fail | P1 (valuable, low cost) |

---

## 30. P0, P1, and P2 priority matrix

**Challenge to the requested classification:** technical highlighting of the stationary track rope versus the moving haul rope, the basic camera presets, and automatic terminal stopping should be **P0**, because they are central to understanding the machine and are low-cost once the path and state machine exist. Smooth tweening, full inspection cards, dimension overlays, and polished lighting remain P1. Exploded assembly and all cinematic/advanced features remain P2.

| Priority | Features | Done when |
|---|---|---|
| **P0 — mandatory tomorrow** | Realistic artificial mountain (terraces, crops, rock, path, upper bench); upper and lower terminals; complete recognizable mechanical ropeway assembly: fixed track rope, moving haul rope, drive bull wheel, return wheel, two guide sheaves with contact wrap, motor, brake, coupling, gearbox, shaft, bearings, support frame, guards (basic), anchors/tensioner concept, trolley wheels/frame/grip, hanger, basket with goods; uphill and downhill transport; synchronized wheel rotation and rope-marking flow; terminal limits and auto stop; Start, Uphill, Downhill, Stop, E-stop, Reset; basic speed selector; orbit/zoom/pan; basic labels; track vs haul rope visual distinction and technical highlighting; essential camera presets (overview, motor, bull wheel, trolley, upper, lower, follow); reliable offline local execution; no obvious disconnected ropes/floating parts | Acceptance checklist §34 P0 items pass; production build runs offline |
| **P1 — strongly preferred** | Smooth acceleration/deceleration and camera tweens; full 15 preset set; component click selection + inspector info; full technical mode; directional arrows; automatic demo sequence; working-principle step mode (basic); dimension annotations; clearance probes; lighting/material polish; fullscreen; label readability tuning; vitest suite; recorded fallback | Checklist P1 items pass; no P0 regression |
| **P2 — only if well ahead** | Exploded drive/trolley view; cinematic intro; dense agricultural detail; extra cargo configurations; weather/lighting scenarios; simulated fault injection UI (beyond basic state); advanced kinematics; CAD/GLB/BLEND/STEP/STL exports; full technical documentation; miniatures | Only after P0 + P1 verified, code frozen otherwise |

**Original P0 list from the user brief is preserved:** realistic artificial mountain; upper and lower terminals; complete recognizable mechanical ropeway assembly; fixed track rope; moving haul rope; drive bull wheel; return wheel; two proposed supporting/guiding wheels; motor and gearbox; trolley pulley wheels; hanger; agricultural cargo basket; uphill movement; downhill movement; synchronized wheel rotation; start, stop, reverse, and reset; emergency stop demonstration; camera orbit, zoom, and pan; basic mechanical component labels; reliable local execution; no obvious mechanical disconnections or visual defects. The promoted items above strengthen, rather than remove, this baseline.

---

## 31. Hour-by-hour implementation roadmap

Assumes an immediate evening start at **18:00** for the **16 December** demonstration; ≈12 hours to ~06:00 including buffer. This is aggressive and depends on no tooling surprises; the order and durations should be preserved if the clock shifts. Core motion and verification are deliberately early. Reserve adequate time for testing; do not leave core mechanical functionality until the final phase.

| Slot | Time | Phase and tasks | Deliverable / acceptance gate | Likely failure point → fallback |
|---|---|---|---|---|
| H0 | 18:00–18:30 (0.5 h) | **Phase 0 — Environment & architecture:** create Vite TS project; install pinned `three`, `vite`, `typescript`, `@types/three`, `vitest`; verify blank Three.js canvas in Edge with RTX GPU; init git commits; confirm scope freeze | Dev server runs; blank lit scene with one rotating test box proves WebGL | Install/WebGL failure → switch to Edge flags, verify GPU, use plan fallback stack (§18); test early |
| H1 | 18:30–19:15 (0.75 h) | **Phase 0 — Config, math & hierarchy:** `parameters.ts`, `derived.ts`, `RopePath` solver; frame transforms; unit tests for loop closure/wrap/stops; establish scene hierarchy IDs | Printed derived values match this plan; rope loop closed with tangencies; tests pass | Tangent solver sign errors → debug 2D top-view SVG/canvas plot; hardcode symmetric tangents from formulas |
| H2 | 19:15–20:00 (0.75 h) | **Phase 1 — Mechanical blockout:** ground, boundary, inclined frame, mountain placeholder, terminal markers, both rope tubes, bull/return/guide wheel discs, trolley box | Overview silhouette shows correct mountain–terminals–ropes; no rope passes through terrain/bull wheel; ropes continuous | Rope looks detached → verify curve frame/offset; show debug control points |
| H3 | 20:00–21:15 (1.25 h) | **Phase 1 — Mountain & environment:** heightfield with terraces/bench/path, vertex colours, rocks, crops, grass, boundary, fence, site plot | Mountain reads as compact artificial hillside; terraces/crops visible; grounded edges; no obvious gaps | Heightfield artifacts → simpler radial profile + terraces; reduce noise; skip optional plants |
| H4 | 21:15–22:15 (1.0 h) | **Phase 2 — Drive assembly & lower terminal detail:** motor, brake, coupling, gearbox, shaft, bearings, bull wheel, guide sheaves, skid, plinth, guards, deck, anchor, control pedestal | Motor-to-bullwheel path clearly readable; wheel/rope contact matches; independent plinth visible | Geometry time sink → finish silhouettes first; bolts/ribs optional; use fewer primitives |
| H5 | 22:15–23:00 (0.75 h) | **Phase 2 — Upper terminal, trolley & cargo:** return wheel carriage/tensioner/frame; anchors/saddles; trolley wheels/frame/grip; hanger, basket, crates, sacks, straps | Carrier hangs clear at both stops; grip touches haul rope; wheels contact track rope; no collision with wheels/platform | Upper frame/tensioner detail overrun → simplify carriage to block + rails + rod; keep wheel clearance |
| H6 | 23:00–00:00 (1.0 h) | **Phase 3 — Working motion (core):** `SimulationController`, motion profile, state machine, E-stop/reset, auto demo logic; `AnimationBinder` for all rotations, UV flow, rope motion, carrier, swing, brake; wire temporary buttons | Uphill/downhill/stop/reverse/E-stop/reset all behave correctly; wheel directions consistent; texture flows correct way on both legs; no jumps at reversal | Sign errors/state bugs → unit tests first; disable cargo swing; freeze on one leg then fix signs with debugger; never leave this to later |
| H7 | 00:00–01:00 (1.0 h) | **Phase 4 — Camera & UI:** OrbitControls constraints, presets, follow, reset, tweening; header, console, sidebar, inspector shell, status binding, fullscreen, optional keyboard shortcuts | All controls usable at 1366×768; presets frame intended targets; camera cannot go underground | Layout crowding → collapse sidebar by default; reduce presets shown in grid; prioritize console and 7 core presets |
| H8 | 01:00–01:45 (0.75 h) | **Phase 4 — Inspection & modes:** labels, raycast selection, info registry, highlight/isolate; technical mode colours/arrows/power path; dimensions/clearance overlay; basic working-principle steps if time | Modes A/B/D/F usable; selection updates card; labels readable; technical colours correct | Mode logic sprawl → implement visibility/colour toggles only; guided mode becomes static focus cards |
| H9 | 01:45–02:30 (0.75 h) | **Phase 5 — Visual polish:** lighting/shadows, material tuning, mountain colour blending, cargo/crates detail, guard accents, UI polish, initial screenshot comparison | Looks intentional in overview and key close-ups; track/haul rope visually distinct; no z-fighting | Frame drops → lower DPR, shadow map 1024, fewer shadow casters, disable vegetation shadows, fewer rocks |
| H10 | 02:30–03:30 (1.0 h) | **Phase 6 — Integrated QA & debugging:** execute acceptance checklist; fix P0/P1 defects; edge-case interaction tests (E-stop mid-motion, reverse during motion, reset after fault, rapid clicks); measure FPS/draw calls; test resize | All P0 pass; P1 as complete as possible; no critical console errors; stable ~60 FPS target assessed | Unfixed P1 items → defer to P2 list; performance → quality toggle; preserve known-good commit |
| H11 | 03:30–04:15 (0.75 h) | **Phase 6 — Offline & production hardening:** `npm run build` + preview; verify no external URLs; test with network disabled; fresh launch via `start-demo.bat`; write README; produce failure overlay for WebGL errors | Production build works from a clean process with network off; all assets local | Preview port blocked → change port; missing asset → inline/local file; build error → fix TS strictness/tree-shaking issue |
| H12 | 04:15–05:00 (0.75 h) | **Presentation prep & rehearsal:** write 4-minute cue sheet; capture screenshots of all presets; record screen demo fallback (OS recorder/OBS if present; ffmpeg absent); rehearse full sequence twice; freeze code | Rehearsal completes within 4 minutes; fallback video/screenshots playable offline; P0 checklist signed | Recording tool absent → screenshots + live app; rehearsal bug → fix only P0 defects |
| Reserve | 05:00–05:45 (0.75 h) | **Contingency / final freeze:** critical fixes only; re-run build and offline launch; package folder; optional rest before demo | Frozen build hash and checklist; laptop charged; Edge default browser ready | Any new request → add to post-demo backlog, not tonight |

**Dependencies:** H0 → H1 → H2 → H3/H4/H5 → H6 → H7/H8 → H9 → H10 → H11 → H12. H3 and H4/H5 can be partly interleaved, but H6 must start on time. If behind schedule: cut P2 entirely, reduce P1 overlays to Technical + basic Labels, simplify mountain micro-detail, never cut rope continuity or state machine correctness. This is an all-night agent-assisted schedule; if the start is earlier, preserve a 1-hour buffer before presentation rather than adding optional features.

---

## 32. Preliminary hardware budget framework

**Allocation for this project:** minimum ₹9,00,000 · target ₹9,50,000 · ceiling ₹10,00,000. The other hardware project retains ₹5–6 lakh of the combined ₹15,00,000. Figures below are **planning shares, not quotations or commitments**; actual costs require vendor estimates after engineering.

| Budget line | Includes | Planning share | Indicative at ₹9.5 L | Notes |
|---|---|---:|---:|---|
| Artificial mountain & landscape | Concept suitable for engineered core/masonry hybrid, topsoil/grass, terraces, rock finish, crops/landscaping, access path | 18% | ₹1.71 L | Highest visual-cost sensitivity; must retain drainage and stability allowance |
| Civil works, foundations, anchoring civil | Site preparation, drainage, concrete plinths/pads, anchor blocks, platform bases, stairs footings | 9% | ₹0.855 L | Requires geotechnical/structural design before construction |
| Ropes | Fixed track rope and moving haul rope | 6% | ₹0.57 L | Diameters/tensions TBD; do not purchase before calculation |
| Rope anchoring, terminations, saddles & tensioning | Sockets, shackles, pins, turnbuckles, saddles, return carriage/take-up hardware | 4% | ₹0.38 L | Load-rated hardware only; certification needed |
| Structural fabrication & erection | Drive skid/frame, upper support frame, tension carriage rails, platforms, railings, guards, fasteners, painting | 11% | ₹1.045 L | Independent of decorative mountain cladding |
| Drive machinery | Motor, gearbox, coupling, drive shaft, bearings/housings, drive bull wheel, return bull wheel, two guide sheaves, sheave axles/mounts | 15% | ₹1.425 L | Motor/gearbox sizing pending engineering |
| Braking & safety systems | Mechanical fail-safe brake, guards, limit switches, E-stop stations, exclusion barriers/signage | 4% | ₹0.38 L | Safety items not to be descoped |
| Trolley, hanger & carrier | Trolley frame, pulley wheels, axles, bearings, grip/clamp, hanger assembly, basket, crates/sacks/securements | 5% | ₹0.475 L | Fixed-grip demonstrator; payload TBD |
| Electrical & control systems | Panel, motor starter/VFD as specified, operator controls, cabling, earthing, protection, sensors | 7% | ₹0.665 L | Requires electrical design and supply details |
| Installation, assembly & commissioning | Rigging, mechanical/electrical installation, alignment, commissioning | 5% | ₹0.475 L | Qualified installers |
| Engineering validation & permissions | Design review, structural/mechanical/electrical sign-off, geotechnical input, safety review, documentation, applicable permissions | 4% | ₹0.38 L | Essential; do not reduce below 6% combined with testing |
| Testing & inspection | Functional tests, load tests, NDT of critical joints/terminations, brake tests, post-install checks by qualified persons | 3% | ₹0.285 L | Scope defined by engineer |
| Contingency | Price/scope/design-change reserve | 9% | ₹0.855 L | Hold until engineering estimates are available |
| **Total** | | **100%** | **₹9.50 L** | Min scenario scales down ≈5%; max scenario adds ≈5%; line shares must be re-estimated |

At the ₹9.0 lakh minimum, indicative line amounts scale down by about 5%; at the ₹10.0 lakh ceiling, they scale up by about 5%; these are arithmetic starting points only, not quotes. Every requested budget item is represented: artificial mountain construction; civil works; foundations; rope anchoring assemblies; structural fabrication; fixed track rope; moving haul rope; drive bull wheel; return bull wheel; supporting/guiding wheels; motor; gearbox; mechanical transmission; trolley and hanger; agricultural goods carrier; electrical and control systems; braking and safety systems; installation; engineering validation; testing; contingency.

**Budget rules:**

- Do not allocate the entire ₹15 lakh to this project.
- Do not invent supplier quotations or guarantee that physical installation is feasible within this budget.
- Never compromise rope, anchor, brake, foundation, electrical safety, or validation/testing scope to stay under ₹10 lakh; descope optional finish/detail instead and reduce scope formally.
- No supplier name, price, capacity, or feasibility claim is invented here.
- **Digital prototype cost:** ₹0 new paid software required (free/open-source Three.js, Vite, TypeScript, Vitest; existing laptop; Blender if optionally used). No paid 3D assets; optional recording via existing OS tools. Time is the main cost and is kept separate from the physical hardware project budget.

---

## 33. Engineering and safety limitations

**Five levels must remain distinct in the app and in all communication:**

1. **Digital visualisation** — static or animated geometry and materials.
2. **Digital kinematic demonstration** — this prototype; illustrative motion relationships, no load physics.
3. **Engineering-validated simulation** — calculated tensions, loads, dynamics, verified by qualified engineers (future).
4. **Physical proof of concept** — built hardware, tested on the college site after design, permissions, and inspections (future).
5. **Full-scale mountain installation** — not this project deliverable.

**Future validation requirements (non-exhaustive):**

| Hazard / topic | Required future work |
|---|---|
| Rope failure, sag, stretch, splice/grip integrity | Rope selection, tension analysis, safety factors, termination/grip verification, NDT/inspection |
| Anchor or foundation failure | Load cases, anchor/anchorage design, concrete/steel design, pull-out/shear checks, proof testing by qualified persons |
| Artificial mountain stability, slope failure, erosion, drainage | Geotechnical assessment, drainage design, retaining structure design, compaction/quality control, monitoring |
| Soil bearing capacity / settlement | Geotechnical investigation and foundation design for all supports and anchor blocks |
| Structural collapse of frames/platforms | Structural analysis and design by qualified engineer; independent decoupling from decorative cladding |
| Trolley derailment, anti-derailment | Trolley/sheave-train design, guide/retention detailing, track-rope support and geometry review |
| Cargo falling, insecure goods | Basket/carrier design, restraints, operating limits, load verification |
| Carrier swinging, wind, rope contact | Dynamic/swing analysis, damping/clearance, wind limits and weather operating rules |
| Uncontrolled downhill motion, power failure | Fail-safe brake sizing, anti-reverse/backstop consideration, brake testing, emergency procedures |
| Motor overload, electrical faults | Electrical design, protection, earthing, isolation, IP-rated enclosures, competent installation |
| Terminal collision/over-travel | Limit switches, mechanical end stops, over-travel protection, stop-distance verification |
| Overloading | Operationally enforced payload limit and/or load interlock as engineered |
| Operator and public safety | Exclusion fencing, signage ("Goods only — no passengers"), operating procedures, trained operator, emergency plan, public separation |
| Permissions/standards | College approvals; applicable local/national ropeway, structural, electrical, and construction standards interpreted by qualified professionals |

Physical construction requires qualified civil, structural, mechanical, and electrical engineering review, applicable permissions/standards, and appropriate testing. **No certified load capacity, motor rating, rope diameter, structural size, or safety factor is stated or implied by this plan or the prototype.** The 3D model performs no load, tension, braking, or stability simulation. The prototype controls are for digital demonstration only and must not be connected to real hardware or presented as suitable for controlling a real load-bearing ropeway. This is a material transportation system, not a passenger ropeway; it must not be designed or presented as suitable for carrying humans.

## 34. Testing and acceptance checklist

Verification methods: **T** = automated Vitest; **V** = visual/manual inspection at specified camera preset; **I** = interaction test in browser; **L** = launch/offline test; **P** = performance observation (no FPS claim until measured). Record evidence (test output, screenshot path, or manual check note) in `docs/test-checklist.md` during H10–H12. Do not claim a feature is complete merely because code exists.

| ID | Check | Method | Pass criterion |
|---|---|---|---|
| VIS-01 | Artificial mountain clearly visible and grounded | V Overview/Mountain | Believable compact hillside with terraces, rock, grass, path, upper bench; no floating edges; not a prism or disguised tower |
| VIS-02 | Installation resembles college-ground proof of concept | V Overview/Top | Scale reads within 100 ft-radius ground; not an enormous mountain or lone tower |
| VIS-03 | Upper and lower stations distinguishable | V Overview/Upper/Lower | Distinct platforms, equipment, access, labels |
| VIS-04 | Major components recognizable | V presets 9–14 | Motor, gearbox, brake, coupling, shaft, bearings, bull wheel, guide sheaves, return wheel, trolley wheels, hanger, basket visible |
| VIS-05 | No floating equipment or disconnected ropes | V all close-ups | No visible gaps; rope contacts sheaves/saddles/clamp; anchor lines connected; nothing terminates in empty space |
| VIS-06 | No obvious geometry intersections | V all presets | Track rope clear of ground/bull wheel; grip arm clear of wheel zones; basket clear of platforms; ropes do not pass through solids |
| VIS-07 | Carrier properly suspended; gravity aligned | V Trolley/Cargo, follow | Hanger vertical, basket upright, goods visible and secured |
| VIS-08 | Track rope and haul rope distinguishable | V Overview/Technical | Separate colours/textures; track rope visibly stationary; haul-rope markers move |
| MECH-01 | Motor rotates during operation | V Motor, T | Rotor/fan/coupling angles advance only while commanded; stop when v = 0 |
| MECH-02 | Drive bull wheel rotates consistently | V Bull Wheel, T | Direction and rate equal `v / R_b`; CCW viewed from plane normal for uphill |
| MECH-03 | Return wheel rotates consistently | V Return Wheel, T | Same sense as bull wheel; rate `v / R_r` ≈ 2× bull wheel |
| MECH-04 | Supporting wheels behave per defined function | V Guide Wheels, T | Both idlers counter-rotate relative to bull wheel at `v / r_g`; rope contacts their outer sides with visible wrap |
| MECH-05 | Trolley wheels roll while travelling | V Trolley, T | Both wheels rotate at `v / r_tw` with correct rolling sign; no slip; stop when carrier stops |
| MECH-06 | Cargo moves uphill | I + V Follow | Carrier travels from lower stop to upper stop and stops within limits |
| MECH-07 | Cargo moves downhill | I + V Follow | Carrier returns to lower stop and stops within limits |
| MECH-08 | Fixed track rope remains stationary | V Technical, code review | No transform/UV updates on track-rope mesh or material |
| MECH-09 | Haul-rope movement matches carrier direction | V Technical | Markings travel uphill on carry leg and downhill on return leg during uphill run; reverse in downhill run |
| MECH-10 | Carrier stops within terminal limits | T + V | `s` never below `s_min` or above `s_max`; arrival state triggered; visual stop positions match platforms |
| MECH-11 | Reverse operation is coherent | I + T | No direction change until `v = 0`; wheel angles/UV flow reverse without snap |
| MECH-12 | Emergency stop halts simulated movement | I + T | E-stop overrides commands; v reaches 0; brake engages; state latched; Start/Uphill/Downhill ignored; Reset required |
| MECH-13 | Reset restores initial state | I + T | Carrier at lower stop, v = 0, progress 0, direction neutral, swing 0, brake engaged, auto off, state Ready |
| MECH-14 | Motion profile is smooth | V Follow / T | Acceleration/deceleration ramps, no teleporting; terminal approach caps speed |
| MECH-15 | Cargo stays suspended and plausible | V Follow | Hanger remains attached; swing stays within clamp; no platform collision |
| INT-01 | Orbit works | I | Drag rotates around target smoothly |
| INT-02 | Zoom works | I | Wheel zooms within min/max distance; cannot pass through target |
| INT-03 | Pan works | I | Right-drag/shift-drag pans; target stays inside site bounds and above ground |
| INT-04 | Camera presets focus correctly | I | All 15 presets frame their intended target; smooth tween completes; reset camera works |
| INT-05 | Follow carrier works | I | Camera target tracks the carrier; user can still orbit; switching preset exits follow cleanly |
| INT-06 | Controls respond correctly | I | Every button does what its label states; invalid commands show a message and do not corrupt state |
| INT-07 | Speed selector is consistent | I + T | All wheel speeds, travel time, and rope texture rate scale together; no desynchronization |
| INT-08 | Automatic demonstration completes | I | One full uphill + dwell + downhill + dwell sequence returns to Ready at lower; can be interrupted by Stop/E-stop |
| INT-09 | Component labels readable | V Technical | Labels legible at 1366×768 overview and close-ups; no severe overlap; toggle works |
| INT-10 | Component selection and info card | I | Clicking a component highlights it and shows name/purpose/explanation; empty click clears |
| INT-11 | Modes behave correctly | I | Realistic, Technical, Working Principle, Close-up, Dimensions switch without disabling controls; Exploded only if implemented |
| INT-12 | Dimension and clearance overlays correct | V Mode F | Labels match registry; confirmed/illustrative categories visually distinct; clearance values computed from actual geometry |
| INT-13 | Fullscreen works | I | Enters/exits fullscreen; canvas and UI resize correctly |
| REL-01 | Application starts locally | L | `start-demo.bat` or documented command launches the built app in Edge |
| REL-02 | No critical runtime errors | L + console | Console free of uncaught errors and critical warnings during full cycle and mode changes |
| REL-03 | No missing required assets | L + network tab | No 404s; no failed external requests |
| REL-04 | No mandatory internet during demonstration | L | With network disabled, page loads and full cycle, modes, presets work |
| REL-05 | Production build succeeds | L | `npm run build` completes; `npm run preview` serves working app |
| REL-06 | Automated logic tests pass | T | `npm run test` green for RopePath, motion, kinematics |
| REL-07 | Type check passes | L | `npm run typecheck` reports no errors |
| REL-08 | Performance suitable for laptop | P | After warm-up, overview + follow runs smoothly on RTX 4050; record observed FPS/draw calls/triangles in `docs/test-checklist.md`; apply quality fallback if needed |
| REL-09 | Offline fallback exists | L | Screenshots and, if practical, a playable recorded video exist in `docs/` |

**Completion rule:** a feature is complete only when its checklist item is marked pass with evidence (test output, screenshot path, or manual check note). P0 failures block presentation readiness; known P1 gaps are recorded explicitly. Visual checks must be performed in both Overview and relevant close-up views, not inferred from code.

---

## 35. Offline demonstration strategy

- **One-time setup (internet allowed):** `npm install` on the build laptop; `npm run build`; commit `package-lock.json`. All runtime dependencies are bundled into `dist/`.
- **Presentation launch:** `start-demo.bat` runs the local preview server bound to `127.0.0.1` (e.g., port 4173) and opens Edge. No internet, no account, no database, no backend. Document the exact commands and fallback commands in README.
- **No external runtime resources:** no CDN scripts, no Google Fonts, no downloaded textures/HDRI, no analytics, no external APIs. Use system fonts and procedural textures. `RoomEnvironment`/PMREM from the installed Three.js package is local.
- **Pre-demo offline proof:** build, stop dev server, disable network adapters/Wi-Fi, start from a fresh terminal via the launch script, run a complete automatic/manual demonstration, all modes, and fullscreen. Record the result in the test checklist.
- **Laptop preparation:** plug into power, set Windows power mode to best performance, close background apps, launch Edge, set browser zoom to 100%, confirm the correct display resolution, test screen mirroring/projector at the venue if available. Confirm Edge uses the high-performance GPU.
- **Fallback package:** `docs/screenshots/` with overview, mountain, upper/lower terminals, motor/bull wheel, trolley/cargo, technical and dimension views; plus `docs/fallback-demo.webm` or `.mp4` recorded from a successful run if a recorder is available (screen recording, OBS, PowerPoint/Edge capture; `ffmpeg` is not installed). Present live from the app; use the recording only if the laptop, WebGL, or browser misbehaves.
- **Failure handling:** if WebGL initialization fails, the app shows a clear overlay with the likely cause (hardware acceleration disabled/browser) rather than a blank page; keep an alternative browser (Opera GX) available. If frame rate dips, add `?quality=low` to reduce pixel ratio and shadows.
- **Freeze discipline:** after the final offline check, no dependency upgrades, no last-minute visual refactors; code changes require re-running build + full cycle. The only network requirement is the one-time package install during setup; after that the prototype must remain usable offline.

---

## 36. Presentation sequence (3–5 minutes)

| Time | Section | Actions |
|---|---|---|
| 0:00–0:20 | Problem | "Manual carrying of agricultural goods on hillsides is laborious; we are demonstrating a mechanically driven material ropeway concept for a college-ground artificial mountain proof of concept." |
| 0:20–0:50 | Overview & site | Overview preset; Top view briefly; state 100 ft-radius site, 10 ft illustrative mountain height, span/positions are illustrative; show boundary/dimension mode |
| 0:50–1:25 | Layout & rope functions | Front/side view; Technical mode highlight stationary track rope vs moving haul rope; explain loaded trolley rolls on fixed track rope, endless haul loop moves it |
| 1:25–2:10 | Mechanical inspection | Visit Motor/Gearbox → Bull Wheel/Guide Wheels → Upper Return Wheel/tensioner → Trolley/Grip → Hanger/Cargo. Explain power transmission and guide-sheave function; avoid overloading with detail |
| 2:10–2:55 | Uphill demonstration | Reset to lower stop; Start/Auto; follow carrier; point out motor, bull wheel, guide sheaves, rope markings, trolley wheels, stationary track rope; arrive at upper stop and dwell |
| 2:55–3:30 | Downhill demonstration | Start reverse; follow carrier downhill; observe reversed rotation and rope flow; arrive at lower stop |
| 3:30–3:50 | Stop & safety | Mid-run Stop, then brief E-stop press (declare emergency-stop demonstration); show controls locked until Reset; Reset back to Ready. Do not imply real hardware safety |
| 3:50–4:15 | Budget & validation | State ₹9–10 lakh proposed allocation within ₹15 lakh combined two-project budget; engineering validation, site measurement, load/rope/foundation design still pending; goods-only; invite questions |
| 4:15–4:30 | Close | Return to Overview in Realistic mode; leave status Ready |

Rehearse twice against this cue sheet so the first run is not the learner run. Keep narration non-technical where possible: "motor turns gearbox, bull wheel pulls the moving rope, trolley rides on the fixed rope, basket follows." If time slips, shorten component visits rather than omitting uphill/downhill/E-stop/reset/budget caveats. The full 19-step intent from the brief is covered: problem; complete artificial mountain installation; physical proof-of-concept context; mountain height/site dimensions; upper and lower terminals; stationary track rope; moving haul rope; motor and gearbox; bull wheel/supporting wheels; trolley pulley wheels; hanger and goods carrier; start uphill; follow carrier; upper arrival; reverse; downhill; stop/E-stop; overview; ₹9–10 lakh allocation; professional validation clarification.

---

## 37. Technical risks and fallback strategies

| Risk | Likelihood | Impact | Mitigation | Fallback if it occurs |
|---|---|---|---|---|
| Overnight scope overrun | High | High | Frozen P0 list; build core simulation early (H6); no P2 before P1 verified; time gates per phase | Cut P1 overlays/polish first; keep P0 assembly, motion, controls, offline launch |
| Rope routing/tangency errors cause visible gaps or intersections | Medium | High | Compute loop from geometry, not hand-placed tubes; 2D debug view; unit tests for closure/contact; keep stops outside wheel zones | Simplify guides to tangent arcs; hide nonessential debug; reduce sag coarseness while preserving contact |
| Geometry becomes a time sink | Medium | High | Use reusable primitives and silhouettes first; bolts/details last; hard timebox each builder | Reduce micro-detail: smooth housings, fewer ribs/bolts, simpler guards/platforms |
| Frame rate below target on laptop | Medium | Medium | Budget draw calls/triangles; instancing; capped DPR; limited shadows; no post-processing; measure early | Add `?quality=low` (DPR 1, fewer shadow casters, lower shadow map); reduce vegetation/rocks |
| WebGL/browser/GPU issues at presentation | Low | High | Test Edge early; keep Opera GX; `powerPreference` high-performance; verify NVIDIA driver active | Use `?quality=low` or alternate browser; recorded fallback video/screenshots |
| State machine bugs (reversal, E-stop, reset) | Medium | High | Pure `SimulationController` + Vitest tests; route every command through transitions; disable buttons based on state | Freeze motion logic early; fix via tests; worst case restrict auto demo and use manual verified sequence |
| Rope texture flow looks wrong on one leg or jumps at seam | Medium | Medium | Build closed-loop UV mapping; test seam; unit test offset period; inspect both legs | Switch to moving tracer bands/arrow sprites attached to loop parameter instead of UV scroll |
| Cargo/platform visual collision or hanger not vertical | Medium | Medium | Registry-derived clearance checks; world-space swing group; run clearance probes at stops | Increase illustrative lower/upper heights within config; shorten hanger/basket within illustrative limits; recheck |
| UI crowds 1366×768 viewport | Medium | Medium | Collapsible sidebar; compact console; test at target resolutions; progressive disclosure | Default sidebar collapsed with icon tabs; move inspector into console |
| npm install/network issue during setup | Low | High | Start with H0; registry reachable; pin versions; commit lockfile | Retry/mirror; use cached packages; if only registry blocked, fall back to vendored local three build (not currently present) |
| Offline dependence discovered late | Low | High | No CDN/external assets by design; offline test in H11 | Inline any stray external resource; remove Google fonts if accidentally used |
| Presenter unfamiliar with flow | Low | Medium | Cue sheet, three rehearsals, screenshots | Deliver from written script; use auto demo |
| Physical feasibility mistaken for validated | Medium | High | Persistent disclaimer; "illustrative/simulated" labels; budget/validation language in presentation; this plan marks assumptions | Correct during Q&A; never claim certification, passenger suitability, or real load capacity |
| Blender/FreeCAD/CAD export distraction | Medium | Medium | Keep CAD out of MVP critical path; no exports unless P0/P1 done | Defer to post-demo backlog |

---

## 38. Questions requiring user confirmation

Defaults apply if no answer arrives before implementation begins; questions marked **[before physical design]** do not block the digital build.

| # | Question | Why it matters | Provisional default for tomorrow |
|---|---|---|---|
| 1 | What is the measured usable ground boundary and desired station-to-station span? | Replaces illustrative 14.6 m span and confirms 100 ft radius use | 30.48 m boundary; 14.6 m wheel-centre horizontal span |
| 2 | Does "mountain width 10–15 ft" mean base diameter, crest/bench width, or footprint at a specific contour? | Current base footprint is larger than 15 ft; affects mountain believability | Base ≈6.6 × 5.8 m, upper bench ≈2.4–3.0 m; confirm before physical design |
| 3 | Does "lower terminal 3–4 ft" mean track-rope elevation, trolley/rope support height, or platform deck height? | Clearance stack is ≈0.72 m below track rope | Interpret as track-rope elevation ≈1.10 m (3.61 ft) near bull wheel; deck 0.30 m; **[before physical design]** |
| 4 | Approve provisional **lower-station drive** and **two guide-sheave** interpretation? | Defines layout, animation, and focus points | Approve as illustrative baseline; mechanical engineer may revise |
| 5 | Is the tilted-plane wheel arrangement acceptable for the digital model, or must wheels appear strictly horizontal with extra deflection sheaves? | Tilt guarantees rope contact; horizontal planes require more geometry | Tilt 11.42° for MVP; note as digital simplification |
| 6 | Payload type, crate/sack mix, and approximate payload mass/volume? | Basket size and cargo visuals; load calculations | Three vegetable crates + two sacks, 0.72 m total drop; mass unspecified |
| 7 | Single fixed-grip carrier acceptable for the demonstration, or must dual carriers be shown? | Dual carriers add two-sided attachment, station passing, and logic complexity | Single carrier; dual carrier deferred |
| 8 | Is single-span (no intermediate supports) acceptable for the first demonstration? | Trolley-compatible midspan supports are a major routing addition | Single span with illustrative sag; note supports likely needed physically |
| 9 | Which display/browser/resolution will be used at the venue? | UI layout and performance tuning | Edge, 1366×768 or 1920×1080, laptop screen/projector; fullscreen |
| 10 | Any college branding, colours, logos, or required wording for the title/disclaimer? | Visual identity and labels | Neutral industrial palette; title as in this brief; generic "Goods only" disclaimer |
| 11 | Confirm this project's budget envelope (9.0/9.5/10.0 lakh) and that the other project keeps the remainder | Budget framework approval | Balanced target ₹9.5 L; ceiling ₹10 L; other project retains ≥₹5 L |
| 12 | Who are the qualified reviewers/installers for the future physical proof of concept? | Required before construction | Not needed for digital prototype; flag as pending |

**Additional engineering inputs [before physical design]:** rope tensions, payload/dead weight, motor power, gear ratio, brake torque, site geotechnical data, electrical supply, applicable standards, permissions, and operator/emergency plan.

---

## 39. Build Agent handoff specification

**Objective:** implement the frozen P0 scope and as much verified P1 as the timeline permits in `C:\Hardware Project\mountain-ropeway`, starting with H0. Do not repeat planning, do not add a backend, authentication, databases, paid assets, or runtime network dependencies, and do not present the model as engineered or certified. Do not modify `MASTER_PROJECT_PLAN.md` except to correct genuine factual errors discovered during implementation; if the plan changes materially, record the decision in the final handoff summary.

**Ordered first actions:**

1. Confirm workspace contents (only this plan exists at planning handoff); initialize npm project with Vite + TypeScript; install and pin `three`, `vite`, `typescript`, `@types/three`, `vitest`; initialize git; commit scaffold.
2. Implement `types.ts`, `config/parameters.ts`, `config/derived.ts`, `simulation/math.ts`, and `simulation/RopePath.ts`. Write/adjust `tests/ropePath.test.ts` to confirm loop closure, wheel contacts, stop positions inside straight lanes, and loop length ≈ computed travel range.
3. Implement `SimulationController.ts` and `motion.ts` with pure logic and tests for cruise, terminal stopping, Uphill/Downhill reversal only after v = 0, manual Stop, E-stop latch, Reset, and auto sequence.
4. Build scene composition in the order: Renderer/materials/textures → Environment/Mountain → Terminals/Drive/Return → Ropes → Trolley/Cargo → Debug views. Keep a working visual build at each commit.
5. Wire `AnimationBinder` and then UI/camera; add overlays and polish only after the full uphill/downhill/E-stop/reset cycle works.
6. Execute checklist §34 continuously; record evidence in `docs/test-checklist.md`; perform H10–H12 gates before freeze.

**Non-negotiable implementation rules:**

- Internal units are metres/radians/seconds; convert feet only for display; every parameter is classified (`UPR/UPA/UNC/ILL/ENG/PVAL`).
- All wheel, shaft, rope, trolley, brake, and cargo motion derives from `SimState`/`ropeTravel`; no decorative `rotation += …` inside mesh builders; no independent timers. Shared simulation state is the single source of truth.
- Track rope geometry/material must never receive motion updates. Haul rope texture flow follows loop direction; both legs must visibly move opposite in world space.
- Keep the trolley grip point and the haul-rope carry-leg point identical at every `s`; keep the carry/return lanes separated from the track rope and keep stops outside wheel zones.
- Hanger/cargo group uses world-vertical orientation with damped lateral swing; trolley frame follows rope tangent.
- Simulation controller is pure and framework-independent; UI/Three code subscribes to state snapshots or reads state each frame. Avoid per-frame allocations in hot loops.
- Renderer: high-performance preference, DPR capped, tight shadow camera, 2048 shadow map, no post-processing stack. Use `ResizeObserver`/window resize handling.
- Runtime must contain zero external URLs; verify with network disabled.
- Label every numerical operating readout and mechanical specification as **simulated/illustrative** unless it is a user-provided approximate (then say "approx.").
- Persistent in-app footer disclaimer and README safety boundary.
- Do not spend time on P2 unless all P0 and agreed P1 checks pass with evidence.
- Never add real-hardware control, serial/network device interfaces, or claims of certification/passenger suitability.

**Acceptance gate for handoff completion:** production build and offline launch succeed; P0 checklist all pass; zero critical console errors; P1 status reported item-by-item with evidence; screenshots and optional fallback recording saved; `start-demo.bat`, README launch steps, test checklist, and presentation cue sheet present; final summary explicitly lists known gaps and confirms no real-hardware connectivity or engineering certification claim.

**Commands expected (for README verification):**

```text
npm install
npm run dev        # development server during build
npm run typecheck  # tsc --noEmit
npm run test       # vitest run
npm run build      # production build to dist/
npm run preview -- --host 127.0.0.1 --port 4173   # local demo server (also via start-demo.bat)
```

**Where stronger reasoning is worthwhile:** `RopePath` geometry/tangent solver, state-machine correctness, and rope-to-wheel/trolley coherence. Spend model time on those modules and their tests first; use faster/cheaper iteration for visual polish, vegetation placement, and UI styling. No specific model/token savings or benchmark results are claimed.

---

## 40. Final recommendation and readiness assessment

**Recommended path:** approve **Option D** (direct Three.js + TypeScript + Vite + minimal DOM UI), the **provisional lower-station drive** with **tilted working plane**, the **two guide-sheave** interpretation, **single fixed-grip carrier**, and **single-span illustrative ropeway**; freeze P0 now and treat P1 as stretch.

**Readiness:** planning is implementation-ready and consolidated in this file. The workspace is empty with working Node/npm, a capable GPU/browser environment, and an installed Blender that can remain optional. No implementation files or dependencies have been changed by planning. The overnight schedule is tight but feasible for P0 plus most P1 **if implementation starts immediately, the scope stays frozen, and the simulation core is built and tested early**. Mountain/visual polish and optional P2 features are the main schedule risks; the fallback recorded demonstration protects the presentation.

**Feasibility by area:**

- Digital interaction, state machine, kinematics, UI, camera, offline build: **high confidence**.
- Recognizable, well-proportioned mechanical assemblies and rope continuity: **medium–high**, dependent on disciplined use of procedural primitives and timeboxing.
- Presentation-grade mountain/environment polish: **medium**, first candidate for controlled simplification if time slips.
- Physical installation within INR 9–10 lakh: **not assessed as feasible or infeasible here**; requires engineering, site measurement, and quotations.

**Final statement:** this document defines a buildable interactive prototype that communicates the proposed mountain agricultural goods ropeway — its artificial mountain setting, separate fixed and moving ropes, motor-to-bull-wheel drive, guide wheels, trolley and suspended goods carrier, synchronized uphill/downhill operation, and demonstration-only controls — while keeping illustrative digital assumptions clearly separated from future engineering validation.

**STATUS: Planning report consolidated. Awaiting explicit user approval before any implementation begins.**



