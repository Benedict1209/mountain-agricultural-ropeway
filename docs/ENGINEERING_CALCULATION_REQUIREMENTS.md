# Engineering Calculation Requirements — Mountain Agricultural Goods Ropeway

## 1. Why this document exists

The prototype is a **kinematic illustration**. It animates motion, layout and interaction
convincingly, but it deliberately does **not** size anything. Thirteen engineering values sit
as `null` in `src/config/parameters.ts`, and this document lists exactly what must be
calculated, by whom, from what inputs, before a single piece of hardware is bought or a single
member is cut.

**Rule observed throughout the project:** no motor horsepower, cable/rope dimension, payload
rating, torque, gearbox ratio, vendor price, certification or approval has been invented
anywhere — in code, in the UI or in the documentation.

The **200 kg payload figure is a provisional target only** (goods payload, excluding carrier,
hanger and rigging dead mass). It is not a validated load rating.

## 2. The undefined values (source of truth: `parameters.ts` → `undefinedEngineering`)

| # | Field | Unit | What must be calculated | Depends on |
| --- | --- | --- | --- | --- |
| 1 | `payloadCapacityKg` | kg | Rated goods payload after factor-of-safety review; must be confirmed against the 200 kg provisional target or corrected | Carrier structure, basket, straps, hanger, grip, rope capacities |
| 2 | `carrierDeadWeightKg` | kg | Total suspended moving mass: trolley + grip + hanger + basket + rigging | Final component selection and materials |
| 3 | `motorPowerKw` | kW | Power at the motor shaft: rope pull × line speed ÷ efficiencies, plus acceleration and start-under-load allowance | Calculated rope tensions, line speed (0.30 m/s nominal), gearbox/bearing efficiency |
| 4 | `motorTorqueNm` | N·m | Torque curve selection: full-load torque, start torque and breakdown torque margin | Power, speed, duty cycle, VFD ramp behaviour |
| 5 | `brakeHoldingTorqueNm` | N·m | Holding torque for the static rope load on the bull wheel with the required safety factor; plus stopping torque for service and emergency stops | Rope tensions, bull-wheel radius (0.30 m), brake position in the train |
| 6 | `gearboxRatingNm` | N·m | Output torque rating ≥ calculated demand with service factor; ratio from motor speed to bull-wheel speed | Motor torque, bull-wheel speed, service factor policy |
| 7 | `trackRopeTensionKn` | kN | Static sag/tension analysis of the fixed rope under dead + payload load at the worst point, including temperature and terminal conditions | Rope diameter/grade (both undefined), sag profile (0.12 m illustrative), span |
| 8 | `haulRopeTensionKn` | kN | Working tension, tension variation around the loop, capstan traction check at the bull wheel, tensioning-system range | Rope grade, grip behaviour, tensioner design |
| 9 | `foundationLoadsKn` | kN | Vertical, horizontal and overturning moments from rope tensions, equipment weight and accident cases into each plinth and anchor | Rope tensions, equipment masses, structure design |
| 10 | `towerFootingDesign` | — | Footing dimensions, reinforcement, bearing pressure and anchor bolt design for both terminals and any support posts | Foundation loads, soil bearing capacity (unknown), groundwater |
| 11 | `slopeStabilityFos` | — | Factor of safety of the artificial mountain/bench cut under static and seismic conditions | Geotechnical investigation (not carried out), fill properties, pore pressures |
| 12 | `windLoad` | — | Wind forces on the exposed rope span, carrier, basket, structure and mountain surface; plus effects on stopping and sway | Local wind data (not supplied), exposed areas, terrain category |
| 13 | `ropeCertification` | — | Rope construction, grade, diameter, breaking force, test certificates and in-service inspection regime | Calculated tensions, applicable rope standard, supplier data |

## 3. Calculation packages required before any real build

### Package A — Load case definition
- Define dead, payload, acceleration, braking, emergency-stop, wind, temperature and accident
  load cases with applicable load factors.
- Fix the design life, duty cycle and number of trips per day (all currently undefined).

### Package B — Rope system
- Track rope: sag/tension solution for the chosen sag profile, terminal reactions, saddle and
  anchor loads, tensioning travel.
- Haul rope: closed-loop tension distribution (the prototype solves the *geometry* numerically —
  165.5° / 178.9° / 6.9° / 8.7° wraps — but no tensions), traction check at the bull wheel,
  grip holding force vs. rope slip.
- Select rope construction and diameter; obtain certificates. **Currently undefined.**

### Package C — Drive train
- Bull-wheel traction and rope-speed relationships (prototype: 0.30 m/s nominal line speed).
- Motor power and torque, gearbox ratio and rating, coupling torsional capacity, shaft and
  bearing life, brake holding and stopping torque, VFD sizing and ramp strategy.
- **All values currently `null`.**

### Package D — Carrier and payload
- Structural check of trolley frame, rollers, grip, retention device, hanger, shackle and
  basket for the rated payload with safety factors.
- Swing/dynamics review — the prototype uses a damped 5° swing clamp purely for presentation.

### Package E — Civil and geotechnical
- Foundation and plinth design for both terminals, anchor structures, retaining elements.
- Slope stability of the artificial mountain and bench cut (FoS currently undefined).
- Drainage sizing, erosion control and settlement assessment.

### Package F — Electrical and controls
- Confirm supply (voltage, phases, frequency, fault level — **unconfirmed**), cable sizing,
  protection coordination, earthing design with measured soil resistivity, and VFD/EMC review.
- Control philosophy: normal stops at limit switches, over-travel back-up, E-stop latching and
  reset semantics (as demonstrated in the prototype), interlocks, guard monitoring.
- Formal risk assessment determines any required safety category — **not yet performed**.

### Package G — Wind, environment and durability
- Wind load on span, carrier and structure; corrosion protection system; outdoor temperature
  range; lightning/bonding concept (the prototype shows an illustrative earthing strip and pit).

### Package H — Verification and certification
- Proof-load test procedure, inspection and test plan, third-party review, operator and
  maintenance documentation, statutory approvals (which authority regulates a goods ropeway in
  the installation jurisdiction must be confirmed).

## 4. Values that ARE defined (and their status)

| Value | Status | Where |
| --- | --- | --- |
| Provisional 200 kg goods payload target | UPA — pending confirmation, not a rating | `parameters.designInputs` |
| ≈ 48 ft (14.60 m) horizontal wheel-centre span | ILL — illustrative, not surveyed | `parameters.span` |
| ≈ 100 ft site radius | UPA — site boundary, not the span | `parameters.site` |
| 10–15 ft mountain height reference | UNC/ILL — nominal 3.35 m (10.99 ft) sits inside the range; the 10–15 ft **width** reference conflicts with the ≈6.7 × 5.9 m illustrative footprint and is **disclosed, not resolved** | `parameters.mountain` |
| 3–4 ft lower terminal | UPA — 0.90 m (2.95 ft) deck inside range | `parameters.terminal` |
| Electrical supply | UNC — not confirmed | `parameters.designInputs` |
| INR 9.0 / 9.5 / 10.0 lakh project budget; INR 15 lakh combined programme | UPR — budget envelope only | `parameters.budget` |
| Line speed 0.30 m/s, accel/decel 0.25 m/s², emergency decel 2.0 m/s², dwell 1.6 s | ILL — simulation constants for the animation, not equipment ratings | `parameters.sim` |

## 5. Interfaces and open questions for the qualified engineer

1. Which statutory authority and standard apply to a reversible goods ropeway at this site?
2. What are the actual ground conditions under both terminals and the artificial mountain?
3. What electrical supply is available, and who owns the connection?
4. Is the 200 kg target per carrier, per trip, or sustained? What is the required trips/day?
5. What is the required design life and inspection interval for the ropes?
6. Who performs the risk assessment that fixes the safety functions (E-stop category, guard
   interlocks, over-travel protection)?
7. What wind and seismic data apply to the site?

## 6. Traceability

- Undefined fields: `src/config/parameters.ts` → `undefinedEngineering` (13 fields, all `null`).
- Budget framework: `src/engineering/bom.ts` (asserted inside INR 9–10 lakh by
  `tests/phase2.test.ts`).
- Per-component validation checklists: `src/engineering/registry.ts` → rendered into
  `docs/ENGINEERING_COMPONENT_REPORT.md`.
