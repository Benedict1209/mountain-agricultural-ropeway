# PHASE 3B FINAL REPORT — Mountain Agricultural Goods Ropeway

**Date:** 20 December 2026
**Branch:** `phase-3b-mechanical-refinement` (based on `fea640b` = Phase 3A = `main`)
**Workspace:** `C:\Hardware Project\mountain-ropeway`
**Delivery verdict:** **CONDITIONAL PASS** — see §9.

---

## 1. Summary

Phase 3B mechanical refinement is complete in the working tree. All existing verified checks
pass and no functional bug is open. This final delivery pass reviewed the remaining
screenshots, compared the downhill routing view with the stakeholder sketches, corrected the
outdated documentation and wrote this report. No application code was changed, so no full QA
run was repeated. Nothing was committed, pushed, merged or deployed.

---

## 2. Work completed in this final pass

| Task | Result |
|---|---|
| Screenshot review, montages `m2`–`m8` and full-size `36`, `37` | Done; labels read from the image text. No visual defect found. Details in §2.1. |
| Downhill routing vs stakeholder sketches | Done; comparison in §2.2. No defect found. |
| Correct five outdated docs | Done: `README.md`, `BUILD_REPORT.md`, `docs/REMEDIATION_LEDGER.md`, `docs/DUAL_CART_GEOMETRY_DERIVATION.md`, `docs/test-checklist.md`. |
| Update stale QA documentation | Done: `docs/screenshots/qa-log.txt` replaced by a notice; `docs/test-checklist.md` scope note and evidence table updated from current structured evidence. |
| Final report | This file. |
| Git status | Reported in §8. |

### 2.1 Screenshot review

All images were read as downscaled copies outside the project, with the filename labels visible
inside each montage. The earlier pass had already reviewed `m1` (`01`, `02`, `03`, `06`, `06b`),
`04`, `05`, `18`, `23`–`29`, `38`, `39`.

| Montage / image | Files covered (per label) | Observation |
|---|---|---|
| `m2` | `12-principle-step1`, `13-principle-step8`, `15-exploded`, `16-isolate` | Principle steps show the correct operating scenes and step text. Exploded view at 60 % and isolate (mountain hidden) render cleanly. No floating or clipped parts seen. |
| `m3` | `17-preset-terminations`, `17a-preset-cart-a`, `17b-preset-cart-b`, `19-fault-overspeed-braking` | Terminations view intact. Cart A/B presets show hanger, guide wheels and basket with produce. Overspeed-braking view shows the fault banner and braking state. |
| `m4` | `20-fault-overspeed-latched`, `09-auto-demo`, `10-notes`, `11-bom-browser` | Latched overspeed view consistent. Auto demo runs downhill with payload panel. Notes dialog and BOM browser render; BOM shows ₹9.00 / ₹9.50 / ₹10.00 lakh and the unpriced Phase 3B disclosure note. |
| `m5` | `30-preset-gearbox-shaft`, `31-preset-tensioning`, `32-preset-midpoint-clearance`, `33-preset-track-vs-haul-rope` | Bull wheel reads as a thick grooved rim, not a thin disk. Tensioning frame and weights shown. Midpoint view shows carts clear of each other. Track-vs-haul-rope close-up shows the hanger and basket below the ropes. |
| `m6` | `34-preset-exploded-view`, `35-preset-counterbalancing`, `14-dimensions`, `08-technical` | Presets activate the correct camera buttons. Dimensions and Technical overlays display labels and dimensions without obvious clipping. |
| `m7` | `07-preset-guide-wheels-`, `07-preset-bull-wheel`, `07-preset-lower-station`, `07-preset-upper-station` | Eight guide wheels on individual supports visible from the lower station. Bull wheel grooved with gearbox. Both terminal views render correctly. |
| `m8` | `07-preset-motor-gearbox`, `07-preset-trolley-hanger`, `07-preset-follow-carrier`, `07-preset-top-site-plan` | Trolley/hanger close-up shows hanger and basket. Follow-carrier and top/site-plan views render. No defected part seen. |
| `36-payload-counterbalancing-dashboard.png` | Full-size | Standby state, Cart A 150 kg, Cart B 200 kg, mass difference +50 kg, ±81.2 N / ±0.81 kJ, gravity-assisted descent warning, idealised-estimate disclaimer visible. Values are consistent with the stated formulas. |
| `37-estop-gravity-braking.png` | Full-size | E-STOP top badge, latched E-stop state, "E-stop latched" safety line, payload dashboard preserved. |

**Limit of this review:** the montages are scaled to 790 × 430 per frame, so fine detail below a
few pixels cannot be judged from them. Full-size inspection was done only for `36` and `37`
(montage files exceeded the image read size limit and were downscaled for viewing).

### 2.2 Downhill routing vs stakeholder sketches

- Both stakeholder sketch JPEGs were preserved untouched in the repository root. They show the
  same hand-drawn "Change:" sheet: big bull wheel; two support wheels per side uphill; two support
  wheels per side downhill; "transformer" supports; track rope on both sides; and a coarse lower
  diagram with a "bull wheel" oval and wheel circles linked by lines.
- The sketch is a **concept schematic**. It does not label an over/under rope order or dimensions.
- `28-preset-downhill-routing.png` shows the implemented lower-station arrangement: four downhill
  guide wheels D-A1, D-A2, D-B1, D-B2, each on its own support assembly, beside the lower bull
  wheel, with the track ropes running above the station.
- The solved geometry routes the haul rope **over A1, under A2, over B1, under B2** (per lane,
  near the lower bull wheel). This order is locked by `geometryChecks()` and the geometry tests
  (wrap senses −1/+1/+1/−1; wraps −35.7° / +28.1° / +23.2° / −29.6°).
- **Result:** the model matches the sketch's components and counts (one big bull wheel, two
  support wheels per side, individual "transformer" supports, track rope both sides). The
  over/under detail is an engineering choice from the solved loop, not a drawing taken directly
  from the sketch. No defect found.

---

## 3. Mechanical before/after (Phase 3A → Phase 3B)

| Item | Phase 3A | Phase 3B final |
|---|---|---|
| Bull / return wheel | single-piece grooved sheave, R 0.45 m | spoked grooved/flanged wheel, R 0.55 m |
| Lane offset / separation | 0.45 m / 0.90 m | 0.55 m / 1.10 m |
| Guide elements | 2 guide sheaves (A, B) | 4 downhill over/under routing guides + 4 uphill zero-wrap rollers |
| Loop circles / length | 4 / 32.566 m | 6 / 33.14785955810443 m |
| Support assemblies | shared brackets | 8 individual fixed support assemblies |
| Lower / upper stops | 1.80 / 13.804 m | 2.80 / 12.854138 m |
| Travel length | 12.007 m | 10.057050 m |
| Carrier vertical travel | not stated | 1.653566 m |
| Hanger length / lateral offset | 0.26 m / 0 | 0.325 m / 0.1 m |
| Lower deck | 3.6 × 2.4 m at 0.90 m | 4.3 × 2.4 m at 0.92 m (`uA = −1.3 … uD = 3.0`) |
| Upper deck | 2.8 × 2.4 m at 3.00 m | 3.2 × 2.4 m at 3.10 m |
| Basket-rig drop | not modelled | 0.087 m (`0.052 + 0.035 m`) |
| Basket floors | 1.65 / 3.64 m | 1.74 / 3.40 m (built lower floor 1.7438 m) |
| Camera presets | 18 | 31 (+13 Phase 3B presets) |
| New behaviour | — | payload/counterbalancing dashboard, reverse-direction control, gravity-assisted E-stop logic, cross-section model |

**Clearance fix (verified):** moving the lower stop 0.6 m clears the D-A1/A2 supports by at
least 0.124 m; extending the deck to `uD = 3.0` gives the limit-switch post 94 % support on flat
ground; the 0.325 m hanger lowers the basket 65 mm off the haul rope; the 0.1 m lateral hanger
offset clears the guide rims. Final clearance scan: worst rope gap **0.0266 m** (A rear-wall
slat), worst support gap **0.1242 m**, zero hits, equal along travel. Pre-fix defects were
−0.0585 m (shackle vs D-A2 rim) and 0.0000 m (rope vs hanger).

---

## 4. Component and content counts

| Item | Count |
|---|---|
| Engineering registry components | 57 across 7 categories (Phase 3A: 41) |
| Guide wheels / support assemblies modelled | 8 / 8 |
| Bull and return wheels | 2 (spoked, grooved, with retaining flanges) |
| BOM costed line items / totals | 57 counted rows; ₹9.00 / ₹9.50 / ₹10.00 lakh unchanged; Phase 3B hardware disclosed as unpriced |
| Camera presets | 31 |
| Screenshot PNG files | 53 (39 numbered, 10 `07-preset-*`, 4 responsive) |
| Tests | 118 in 7 files |
| Geometry checks | 31 |

---

## 5. Final geometry

| Parameter | Value |
|---|---|
| `lowerStopU` | 2.8 m |
| `upperStopU` | 12.854138 m (`D − 1.95 m`) |
| `travelLength` | 10.057050 m (`10.05705010835011 m`) |
| `carrierVerticalTravel` | 1.653566 m |
| `hangerLength` / `hangerSideOffset` | 0.325 m / 0.1 m |
| `deckLength` (lower) | 4.3 m (`uA = −1.3 … uD = 3.0`), deck elevation 0.92 m |
| Upper deck | 3.10 m, 3.2 × 2.4 m |
| `basketRigDrop` | 0.087 m (`0.052 + 0.035 m`) |
| Stop sag | 0.0023 m lower / 0.0128 m upper |
| Basket floors vs decks | 1.74 m vs 0.92 m; 3.40 m vs 3.10 m (built lower floor 1.7438 m) |
| Lane offset / separation | 0.55 m / 1.10 m |
| Loop length | 33.14785955810443 m |
| Wraps | bull +194.1°, D-A1 −35.74°, D-A2 +28.12°, return +180°, D-B1 +23.15°, D-B2 −29.63°; total +360.0° |
| Uphill rollers | U-A1/U-A2/U-B1/U-B2 at `u = 13.3041 / 13.8241 m`, `v = ±0.69 m`, zero wrap |
| Inspector wording | `Individual Guide-Wheel Mechanical Support Assembly — stakeholder terminology: transformer.` |
| Track z at stop / track rope | 2.5359 m at lower stop; normal offset 0.38 m |

---

## 6. Verification results

These results were verified on the current build (`index-BYNZ63-h.js`) before this pass. I did
not change application code, so I did not repeat the test suite, build or browser QA. I did run
the existing read-only geometry probe to confirm the final numbers written in the docs.

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **PASS** — clean, 0 errors |
| `npx vitest run` | **PASS** — 118/118, 7 files (`phase3b.test.ts` 19/19) |
| Geometry probe (`.tmp/verify3b.ts`) | **PASS** — 31/31 `geometryChecks()`; re-run this pass, 31 checks, 0 failures; worst rope gap 0.0266 m, worst support gap 0.1242 m, zero hits at 3 travel states |
| `npm run build` | **PASS** — `dist/assets/index-BYNZ63-h.js` 891.38 kB / gzip 242.31 kB, CSS `index-DxqI1lyA.css` 25.60 kB, 2.18 s |
| Browser QA `scripts/qa-cdp.mjs` | **PASS** — 36/36 gates, 0 console lines, 7 responsive viewports (390/430/834/1366/1440/1600/1920) |
| `scripts/qa-cdp.mjs --self-test` | 0/1, exit 1 — expected deliberate failure, proves the gate can fail |
| Production gate `scripts/prod-gate-qa.mjs` | **PASS** — 7/7, exit 0 |
| Screenshot review | **PASS** — see §2.1 |
| Sketch comparison | **PASS** — see §2.2 |

Current structured evidence: `docs/screenshots/qa-gates.json` (36/36), `docs/screenshots/report.json`
(travel 10.05705010835011 m), `docs/screenshots/prod-gate.json` (7/7).

---

## 7. Documentation updated in this pass

| File | Changes |
|---|---|
| `README.md` | Phase 3B intro; lower/upper terminals; rope lanes ±0.55 m; 6-circle loop, wraps, 33.148 m; travel 10.057050 m and stops 2.80 / 12.854138 m; quick-facts table; payload disclosure; new §13 Phase 3B final status. |
| `BUILD_REPORT.md` | Phase 3B update block at top; parameter table, §6.1 geometry, §6.2 table and travel clamp updated with final values while keeping the Phase 1 record labelled as history. |
| `docs/REMEDIATION_LEDGER.md` | Phase 3B update block at top with final geometry and current counts; Phase 3A rows kept as history; evidence index updated (36/36 gates, 53 PNGs, QA transcript notice). |
| `docs/DUAL_CART_GEOMETRY_DERIVATION.md` | Phase 3B numbers corrected: travel 10.057050 m, lower stop 2.80 m, hanger 0.325 m, basket-rig drop 0.087 m, deck 4.3 m, stop sag, basket floors 1.74 / 3.40 m, built floor 1.7438 m. |
| `docs/test-checklist.md` | Scope note now points to Phase 3B; evidence table updated; Phase 3B final verification section added with commands, geometry, screenshot review, sketch comparison and limitations. |
| `docs/screenshots/qa-log.txt` | Replaced stale intermediate-run transcript (travel 10.66 m) with a notice pointing to current `qa-gates.json`, `report.json` and `prod-gate.json`. |
| `PHASE_3B_FINAL_REPORT.md` | This report. |

Generated docs (`docs/BILL_OF_MATERIALS.md`, `docs/ENGINEERING_COMPONENT_REPORT.md`,
`docs/MATERIAL_SELECTION_REPORT.md`) were already current. Their generator inputs did not
change in this pass, so `scripts/gen-docs.mjs` was not re-run. No project source, test, config
or screenshot was changed in this pass. Stakeholder sketches were preserved.

---

## 8. Git working-tree status (uncommitted)

Branch `phase-3b-mechanical-refinement`, HEAD `fea640b`. After this pass: **93 working-tree
entries** — 67 modified tracked files, 1 deleted tracked file, 25 untracked items (including
this report, `HANDOFF.md`, the two stakeholder sketch JPEGs and new Phase 3B files).

- **Modified tracked (67):** `README.md`, `BUILD_REPORT.md`, `docs/REMEDIATION_LEDGER.md`,
  `docs/DUAL_CART_GEOMETRY_DERIVATION.md`, `docs/test-checklist.md`,
  `docs/BILL_OF_MATERIALS.md`, `docs/ENGINEERING_COMPONENT_REPORT.md`,
  `docs/MATERIAL_SELECTION_REPORT.md`, `docs/screenshots/qa-log.txt`, `docs/screenshots/qa-gates.json`,
  `docs/screenshots/report.json`, `docs/screenshots/prod-gate.json`, the previously tracked
  screenshots (including regenerated `01`–`22`, `06b`, `07-preset-*`), `index.html`,
  `scripts/doc-entry.ts`, `scripts/gen-docs.mjs`, `scripts/qa-cdp.mjs`,
  `src/config/{derived,parameters}.ts`, `src/engineering/{bom,registry}.ts`, `src/main.ts`,
  `src/scene/{Viewer,materials,ropeway}.ts`, `src/simulation/SimulationController.ts`,
  `src/styles.css`, `src/types.ts`, `src/ui/components.ts`, and
  `tests/{geometry,phase2,regressions,simulation}.test.ts`.
- **Deleted tracked (1):** `docs/screenshots/07-preset-guide-sheaves.png` (replaced by
  `07-preset-guide-wheels-.png`).
- **Untracked (25):** `PHASE_3B_FINAL_REPORT.md`, `HANDOFF.md`,
  `WhatsApp Image 2026-12-18 at 9.28.09 AM.jpeg`, `WhatsApp Image 2026-12-18 at 9.28.10 AM.jpeg`
  (stakeholder sketches — preserve, do not stage), `src/scene/mechanics.ts`,
  `src/simulation/payload.ts`, `tests/phase3b.test.ts`, and screenshots
  `07-preset-guide-wheels-.png`, `23`–`39` (17 files). `.tmp/`, `dist/`, `.env.local`, `.vercel/`
  and `node_modules/` stay ignored and must never be staged.

Tracked diff summary: 68 files changed, 5,867 insertions(+), 1,560 deletions(-).

No commit, push, merge or deploy was done.

---

## 9. Limitations and release readiness

**Not claimed:** physical engineering certification, validated load capacity, or fitness for
construction. This is an illustrative kinematic prototype: goods only, not for passengers, not
for real hardware until professional design and validation.

Other limitations:

- Payload figures (0–200 kg, default 200/150) are provisional targets and idealised point-mass
  estimates; they ignore friction, inertia, wind and drive losses and are not a motor-sizing basis.
- Phase 3B hardware is unpriced; BOM totals remain ₹9.00 / ₹9.50 / ₹10.00 lakh planning envelopes.
- Browser QA ran on headless SwiftShader software WebGL; no real-GPU FPS was measured. Label
  overlap suppression is heuristic. Mobile controls at ≤940 px are one drawer tap away; footer
  Notes is hidden at narrow widths.
- Test-only `vitest`/`tinypool` advisories remain; the fix needs a major upgrade, which was not done.
- The final QA stdout transcript (`qa-log.txt`) was not saved; it is replaced by a notice, and
  the structured JSON evidence is current. The montage review is limited by downscaling.

**Release readiness:** ready for stakeholder review, demo and documentation handover.
**CONDITIONAL PASS** conditions:

1. Commit/merge/deploy waits for explicit approval.
2. A saved QA transcript should be captured in the next authorized run (no code change needed).
3. The open advisories and engineering disclosures stay visible in any release notes.
