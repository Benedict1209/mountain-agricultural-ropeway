# Phase 3A audit remediation ledger

> **Phase 3B update (20 December 2026).** This file is the historical record of the
> Phase 3A audit remediation on branch `phase-3a-dual-cart`. Phase 3B then refined
> the geometry and mechanics on top of it (`phase-3b-mechanical-refinement`, based on
> Phase 3A commit `fea640b`). Values quoted in the Phase 3A rows (0.45 m lane offset,
> 0.90 m lane separation, 0.26 m hanger, 12.007 m travel, 1.80 / 13.80 m stops,
> 89 tests, 30/30 QA gates, 36 screenshots) are **Phase 3A history**. The final
> Phase 3B geometry is: `lowerStopU = 2.80 m`, `upperStopU = 12.8541 m`,
> `travelLength = 10.057050 m`, `carrierVerticalTravel = 1.653566 m`,
> `hangerLength = 0.325 m`, `deckLength = 4.3 m` (lower deck, `uA = -1.3 … uD = 3.0`),
> `basketRigDrop = 0.087 m` (`0.052 + 0.035 m`), stop sag `0.0023 m` (lower) /
> `0.0128 m` (upper), basket floors `1.74 m` (lower) / `3.40 m` (upper), built lower
> basket floor `1.7438 m`, lane offset 0.55 m / lane separation 1.10 m, loop length
> 33.14785955810443 m. Current verification: 118/118 tests, 31/31 geometry checks,
> 36/36 browser QA gates, 7/7 production gates, 53 PNG files. See
> `PHASE_3B_FINAL_REPORT.md` for the full final record.

**Branch:** `phase-3a-dual-cart` (base `1b17369731d72cd9f95f622ac221e2acbb1a071a`, no commits made)
**Scope:** remediation of the accepted Phase 3A audit findings only. No spec/certification/BOM-price invention, no commits/push/merge/deploy in Phase 3A; Phase 3B work is recorded in `PHASE_3B_FINAL_REPORT.md`.
**Status legend:** `OPEN` → `FIXED` → `VERIFIED` (independent re-audit passed).

Every row maps one audit finding to (a) the code change, (b) the regression test or QA assertion that reproduces/locks it, and (c) the evidence captured during Stage F verification.

| ID | Sev | Finding (as accepted in the Phase 3A audit) | Fix | Regression test / QA assertion | Status |
|---|---|---|---|---|---|
| H1 | High | Speed "time scaling" is incoherent: the 0.5/1/2/4× presets only scale the target speed, not the integration, so a mid-run preset change re-bases the monitored speed and trips the overspeed protection falsely (4×→1× at v≈0.746), arrivals do not scale with the preset (0.5× 80.5 s, 1× 41.1 s, 2× 22.2 s, 4× 14.4 s instead of exact 1/k), and arrival time drifts with the integration step (14.30–14.53 s at 4×). | `SimulationController` now integrates in physical (monitored) time — `dtPhys = dt × speedScale` — so the monitored trajectory is preset-invariant; `speed` commands re-base `v` so the monitored speed is continuous across a preset change; accel/decel/envelope/emergency braking all act on the monitored speed. | `tests/regressions.test.ts` → `H1: …` (preset change mid-run, exact 1/k travel time, dt insensitivity) | FIXED / VERIFIED |
| H2 | High | Unsafe reset semantics: `resetDemo()` teleports a moving or braking machine back to the initial state, the safety `reset` is accepted while the machine is still moving (0.02 m/s cut-off, accepted at v≈0.012), E-stop is ignored while the overspeed latch is set, a latched `speed` command is stored unvalidated (scale 0/NaN poisons `monitoredSpeed` with NaN), and `reset`/`resetDemo` are public methods that bypass `dispatch`. | Explicit rest threshold `params.sim.restSpeed`; `reset` and `resetDemo` both refuse while the monitored speed `|v| / speedScale` exceeds `restSpeed` (guard lives inside the methods, not only in `dispatch`; see R1); `estop` is always honoured (it is the most conservative command) even while latched; every `speed` command is validated (finite, clamped to 0.5–4) whether latched or not; `reset`/`resetDemo` made private. | `tests/regressions.test.ts` → `H2: …`, `Low: internal reset helpers…`, R1 monitored-speed reset test | FIXED / VERIFIED |
| H3 | High | Scene/geometry defects: the haul-rope grip is drawn at a fixed 0.38 m drop so it floats ~0.12 m below the moving rope at mid-span (the track rope sags 0.12 m but the grip does not follow), the machine-guard transforms are placed in the wrong coordinate space (drive guard at scene x = −0.35 instead of on the drive at x ≈ −11.35), `sampleLoop` appends a duplicate closing point that is fed into a *closed* Catmull-Rom tube (zero-length segment / UV seam), and the haul-rope texture flow runs backwards and at 1/16 of rope speed (offset = ropeTravel/loopLength with repeat 16). | Grip + grip arm are posed every frame at the local haul-rope plane (`−trackLocal(u).w`, i.e. it follows the sag); drive/bull/return/guide guards repositioned with `engToScene` world coordinates; `sampleLoop` no longer emits a duplicate closing sample; haul-rope UV offset = `haulRopeFlowOffset(ropeTravel, haulTileLength)` (extracted to `src/scene/ropeFlow.ts` and imported by the scene), with `repeat = Math.max(2, Math.round(loopLength / markerPeriod))` (18 tiles, tile length `loopLength / repeat`). | `tests/regressions.test.ts` → `H3: …` (literal grip sag offsets, no duplicate closing sample, real `haulRopeFlowOffset` sign/speed) + browser QA assertions in `scripts/qa-cdp.mjs` | FIXED / VERIFIED |
| H4 | High | The QA harness is not a gate: `scripts/qa-cdp.mjs` ends in an unconditional `process.exit(0)`, probes are computed but never asserted, `overspeedOk` contains the tautology `ovBraking.speed >= 0`, the console/exception capture is printed but not gated, `isolateBack` is asserted as `false` although the requirement is the reverse toggle, and there is no proof that the harness can fail. | Harness rewritten around a single `check(name, ok, detail)` accumulator: every probe becomes a named gate, any console line / page exception / missing viewer fails the run, screenshots are only captured from verified states, the exit code is `0` only when every gate passed, and `--self-test` injects a deliberate failure to prove a non-zero exit. | `node scripts/qa-cdp.mjs --self-test` must exit non-zero; full run must exit 0 with all gates true. | FIXED / VERIFIED |
| H5 | High | Responsive/visibility: at ≤940 px the visual-mode segmented control is `display:none` and the whole speed-preset group lives inside the left panel that is hidden on mobile, so key controls are unreachable; both carts cannot be seen together at narrow widths; the HUD is not compact; absolute-positioned panels overlap / cause horizontal overflow; there are no mobile drawers. | Panels become mutually exclusive drawers on narrow viewports; at ≤940 px the live mode, speed, auto and quality controls are moved into an always-visible mobile bar, the orphan speed-section header is hidden, layout switched to flow/`dvh` with `overflow-x: hidden`, cart readouts sit at the top of the left panel and the compact double-cart status is retained at every breakpoint. | Browser QA `responsive-viewports` gate in `scripts/qa-cdp.mjs` at 390×844, 430×932, 834×1194, 1366×768, 1440×900, 1600×950, 1920×1080 — asserts zero horizontal overflow, mode/speed/auto/quality controls visible inside the viewport, both desktop cart readouts fully on screen, drawers inside the viewport and mutually exclusive. | FIXED / VERIFIED |
| H6 | High | Modal/keyboard accessibility: modals have no focus trap, no focus restore, no `inert` on the background and do not suppress shortcuts; `Space` is intercepted globally so buttons/links cannot be activated with it; toggle buttons lack `aria-pressed`; there is no live region for state changes; `--dim` text fails WCAG AA; no reduced-motion handling; stale principle controls after a mode change; E-stop has no body-level visual state; camera key mapping/docs disagree with the panel order. | Dialog behaviour (trap + restore + `inert` + shortcut suppression), `Space` only handled when focus is not on a button/link, `aria-pressed`/`aria-live`/accessible names, contrast token fix, `prefers-reduced-motion` CSS plus an instant JS camera cut, `aria-pressed` on every toggle including the principle tour, principle reset on mode change, `body.estop` visuals, single source of truth for the 1–0 preset order guarded against the panel DOM. | Browser QA a11y gates in `scripts/qa-cdp.mjs` + `tests/regressions.test.ts` (preset order single source of truth, panel DOM order) | FIXED / VERIFIED |
| M1 | Med | Dwell/auto handling: commands issued during the auto-demo dwell are ignored for the remainder of the dwell (1.6 s stall after a stop/downhill command), and the auto demo started at the upper terminal deadlocks with `commanded = +1` against the terminal stop while still reporting "Automatic demonstration running." | Every accepted drive/stop command clears `dwellRemaining` (commands refused while latched or at a travel stop leave the dwell untouched); `auto` derives its first direction from the occupied terminal; `autoNext` is terminal-aware; messages refreshed on every transition. | `tests/regressions.test.ts` → `M1:` (command during dwell acts at once; auto at upper starts descending) | FIXED / VERIFIED |
| M2 | Med | Fault-injection lifecycle: `arrive()` never clears `faultInjection`, so an injected runaway injected close to a terminal completes its run and parks with the fault still armed and no trip recorded. | Arrival while `faultInjection` is active latches the overspeed protection with an honest message — the simulated drive fault was still armed when the terminal was reached — rather than claiming a speed threshold was exceeded (trip counter incremented, fault cleared); `arrive()` always clears `faultInjection`. | `tests/regressions.test.ts` → `M2:` (runaway injected 0.12 m from the terminal must latch; message wording asserted) | FIXED / VERIFIED |
| M3 | Med | Cart–rope connection: grip/clamp geometry does not track the sagged track-rope plane (see H3) so the cart appears disconnected from the moving rope over the free span. | See H3 (dynamic grip pose). | Same as H3 + browser QA midpoint screenshot `18-dual-cart-midpoint.png`. | FIXED / VERIFIED |
| M4 | Med | Track/loop geometry preservation: `sampleLoop`'s duplicate closing sample distorts the closed tube (see H3). | See H3. | `tests/regressions.test.ts` → `H3:` duplicate-closing-sample check; `tests/geometry.test.ts` self-intersection rewritten (all pairs, reported minimum clearance). | FIXED / VERIFIED |
| M5 | Med | Label/callout layout: `layoutLabels()` early-returns unless mode is `technical`, so dimensions/principle labels are never de-cluttered; callouts can overlap each other, clip at the viewport edge and sit over the site signage. | Label layout runs in the three label-bearing modes (technical, dimensions, principle; realistic hides labels), with hard viewport clamping, greedy pairwise overlap suppression and a best-effort reserved screen rectangle for the site sign. | Screenshots in technical/dimensions/principle modes regenerated; no browser assertion measures label overlap or sign clearance (code review + visual check only). | FIXED / VERIFIED (code + screenshots; no overlap gate) |
| M6 | Med | Resource disposal leaks: `Viewer.dispose()` misses sky/rope materials, CSS2D labels, the shadow-map texture and the environment map; `TerrainBundle.dispose()` misses the site-sign texture/material; `ropeway.dispose()` misses cloned materials created per mesh. | Full traversal-based disposal helper (geometry + material + texture + label DOM), applied to `Viewer`, `RopewayAssembly` and `TerrainBundle`. | Browser QA `disposal-leaks` gate: after `viewer.dispose()` the renderer reports 0 live geometries/textures and 0 label DOM; `tests/regressions.test.ts` M6 disposal tests. | FIXED / VERIFIED |
| M7 | Med | Controls/UI: dual-cart status not compact at every viewport, Space activation broken on buttons, mode/speed buttons missing `aria-pressed`, no `aria-live` region, dead `body.estop .ctrl.estop` rule, stale principle controls after mode switch. | See H6. | Browser QA a11y gates. | FIXED / VERIFIED |
| M8 | Med | Keyboard/camera mapping: `PRESET_ORDER` in `components.ts` disagrees with the panel order and the documented keys 1–0, so digit shortcuts select a different view than the panel/README order implies. | Single exported preset-order list used by the panel, the digit handler and the tests; README/notes regenerated; panel DOM guarded by test. | `tests/regressions.test.ts` → preset-order consistency + panel DOM order parsed from `index.html`; browser QA digit-key check. | FIXED / VERIFIED |
| M9 | Med | Security: `window.ropewayViewer` is exposed unconditionally and the `?debug` overlay (renderer stats + fault injection) is active in the production build. | Debug surfaces gated behind `import.meta.env.DEV || ?debug` with an explicit opt-in; QA access preserved through a documented token (`?qa=1`); production build keeps no debug overlay. | Browser QA runs against the **production preview** build and asserts the overlay and debug controls are absent unless opted in, present when `?qa=1`. | FIXED / VERIFIED |
| M10 | Med | BOM/docs: the Phase 3A second lane, carts, grip and protection changes are not disclosed as uncosted hardware; some Phase 2 allowances are stated as final; terminology mixes "lane offset" with "lane separation". | BOM retains every Phase 2 allowance and total (₹9.00 / ₹9.50 / ₹10.00 L unchanged) and adds an explicit *uncosted Phase 3A hardware* disclosure section; wording standardised on **lane offset 0.45 m (lane separation 0.90 m)**; docs regenerated through `scripts/gen-docs.mjs`; certification wording now says test certificates are required at procurement and none are included. | `npm run docs` regenerates; `tests/phase2.test.ts` BOM totals unchanged; docs diff review. | FIXED / VERIFIED |
| L1 | Low | `sampleLoop` duplicate closing point (see H3/M4). | See H3. | See H3. | FIXED / VERIFIED |
| L2 | Low | Speed-scale input validation (0/NaN/Infinity reach the state). | See H2. | `tests/regressions.test.ts` → `H1: rejects invalid speed scales`. | FIXED / VERIFIED |
| L3 | Low | Rest threshold for safety reset is a magic 0.02 m/s and is not shared with the "at rest" checks. | `params.sim.restSpeed` used by `reset`, `resetDemo` and the dwell/arrival rest tests. | `tests/regressions.test.ts` H2 rest test + R1 preset-aware reset test. | FIXED / VERIFIED |
| L4 | Low | Public `reset()`/`resetDemo()` bypass the dispatch guards. | Made private with the guard inside the method. | `tests/regressions.test.ts` → `Low: internal reset helpers…`. | FIXED / VERIFIED |
| L5 | Low | dt robustness: arrival time and trip behaviour vary with the frame step (maxFrameDelta clamp interacts with the unscaled integration). | Physical-time integration (see H1) + clamp applied before scaling; non-finite dt ignored (R3). | `tests/regressions.test.ts` → `H1: arrival time … insensitive to the integration step`, R3 NaN dt test. | FIXED / VERIFIED |
| L6 | Low | QA screenshot `19-fault-overspeed-braking.png` was captured after the brakes had already settled, so it did not show active braking; `consoleLines` were never gated. | Harness freezes the sim clock at the first latched braking frame, paints the HUD, screenshots, then restores the clock (R2/Q10 follow-ups); console/exception capture is a hard gate. | Harness gates `overspeed-active-braking`, `overspeed-trip`, `console-clean`; screenshot 19 shows `Overspeed fault — braking`, 3.59 / 8.42 m, v = 0.38 m/s. | FIXED / VERIFIED |
| L7 | Low | Tautological/vacuous unit assertions (`tripCount >= 0`, `theta == atan2(2.45,14.6)` against its own definition, `.not.toBeCloseTo` after an exact equality, `speed >= 0`). | Replaced with independent expectations (documented 9.53° incline, 0.900 m lane separation, reported minimum self-intersection clearance); residual tautologies later removed too (R5: literal grip offsets, literal budget strings/list, real `haulRopeFlowOffset` helper, literal overspeed values). | `tests/geometry.test.ts`, `tests/phase2.test.ts`, `tests/regressions.test.ts`, `tests/dualCart.test.ts` literal assertions. | FIXED / VERIFIED |

## Residual defects found by independent re-audit (all fixed and re-verified)

### Simulation re-audit residuals (Reviewer 1)

| ID | Severity | Residual | Fix | Locking test / evidence | Status |
| --- | --- | --- | --- | --- | --- |
| R1 | High (safety logic) | `reset()` / `resetDemo()` compared raw state speed `|v|` with `restSpeed`, so at 0.5× preset a monitored speed of 0.019 m/s (above the 0.01 m/s limit) was accepted as at rest. | Both guards compare monitored speed `|v| / speedScale` (scale guarded > 0). | `tests/regressions.test.ts` → `reset and demo reset use the monitored speed at every preset` (0.5× refused at monitored 0.019 m/s; 4× accepted at monitored 0.0075 m/s) | FIXED / VERIFIED |
| R2 | Medium (honesty) | `arrive()` message claimed the runaway reached the stop "above the monitored threshold" even when the speed may not have been above it. | Message now says the simulated drive fault was still armed when the terminal travel limit was reached. | `tests/regressions.test.ts` M2 asserts `still armed` and not `above the monitored threshold` | FIXED / VERIFIED |
| R3 | Medium (robustness) | `update(NaN)` poisoned `elapsed` and all derived state with NaN. | `update()` returns immediately for non-finite `rawDt` before clamping. | `tests/regressions.test.ts` → `ignores a non-finite frame delta` (NaN / ±Infinity no-op, state finite, next step resumes) | FIXED / VERIFIED |
| R4 | Low (docs) | `state.elapsed` accumulates unscaled wall time, undocumented. | Comment added in `src/types.ts`: wall-clock seconds since controller creation, not time-scaled. | `src/types.ts` | FIXED / VERIFIED |
| R5 | Medium (test integrity) | Remaining tautological tests: grip sag compared to its own formula, a locally re-implemented UV helper, budget strings compared to their own formatters, weak preset list check, getter vs own-definition checks. | Literal grip offsets (0.38 / 0.26 m, lane separation 0.90 m); real `haulRopeFlowOffset` extracted to `src/scene/ropeFlow.ts` and imported by scene and test; literal budget allowance/status checks (1.03–1.17 L, target 1.10 L, not-a-quotation status); exact 8-step preset list; documented 0.30 m/s nominal, 1.20 m/s state speed at 4× and 0.375 m/s threshold. | `tests/regressions.test.ts`, `tests/phase2.test.ts`, `tests/dualCart.test.ts` (89 tests total, all passing) | FIXED / VERIFIED |
| R6 | Low (docs) | Ledger claimed any drive/stop command clears dwell; commands refused at a terminal or while latched leave the dwell untouched. | Wording corrected in M1 row (accepted drive/stop commands only). | `docs/REMEDIATION_LEDGER.md` M1 row | FIXED / VERIFIED |

### Scene/UI/a11y re-audit residuals (Reviewer 2)

| ID | Severity | Residual | Fix | Locking check / evidence | Status |
| --- | --- | --- | --- | --- | --- |
| Q1 | Medium | `#btn-quality` hidden by CSS at ≤1120 px, unreachable by pointer at 390/430/834. | CSS `display:none` removed; at ≤940 px the live button is moved into the always-visible mobile bar with a compact style. | `responsive-viewports` gate requires `#btn-quality` visible inside the viewport at all seven sizes | FIXED / VERIFIED |
| Q2 | Medium | Desktop cart readouts below the panel fold; gate only tested `w > 0`. | Cart positions section moved to the top of the left panel; gate requires both `#ro-cart-a-status` / `#ro-cart-b-status` fully inside the viewport at desktop sizes. | `responsive-viewports` gate passes at 1366×768, 1440×900, 1600×950, 1920×1080 | FIXED / VERIFIED |
| Q3 | Low | Empty "Speed preset" section header visible at ≤940 px after controls moved to bar. | `#speed-section` gets class `stripped` (`display:none`) while narrow; restored on desktop. | Visual check of `20-mobile-390x844.png`, `20-mobile-430x932.png`, `21-tablet-834x1194.png` | FIXED / VERIFIED |
| Q4 | Low | `#btn-notes-2` footer button hidden at ≤940 px. | Redundant path exists via topbar `#btn-notes` (same dialog); documented limitation, no change. | Limitation | ACCEPTED / DOCUMENTED |
| Q5 | Low | `#btn-principle-run` is a toggle but lacked `aria-pressed`. | `aria-pressed` set to true/false on start, running, stop and exit (markup default false). | `src/main.ts` / `index.html`; toggled paths inspected | FIXED / VERIFIED (code) |
| Q6 | Low | `prefers-reduced-motion` was CSS-only; camera fly-to still animated in JS. | `Viewer.applyPreset` snaps the camera instantly when `prefers-reduced-motion: reduce` matches and clears any in-flight camera tween (`this.tween = null`); label de-clutter nudging still continues (documented limitation). | `src/scene/Viewer.ts` applyPreset | FIXED / VERIFIED (label nudging documented) |
| Q7 | Low | Panel preset DOM order hand-written, not guarded against `PANEL_PRESET_ORDER`. | Test parses `#view-grid` from `index.html` (via `?raw`) and compares to the documented 18-view order. | `tests/regressions.test.ts` → `the panel markup order in index.html matches the canonical order` | FIXED / VERIFIED |
| Q8 | Low | Label layout runs in 3 modes (claims said 4); sign avoidance is a scoring penalty, dropped if a sign corner is behind the camera. | Wording corrected to three label-bearing modes (realistic hides labels); sign reservation remains best-effort, documented limitation. | Code review + screenshots; no overlap gate | DOCUMENTED |
| Q9 | Low | `haul-grip` / `grip-arm` added to explode targets then re-posed every frame, so they never exploded. | Removed from explode targets (they are per-frame rope-posed parts); other parts still explode. | `src/scene/Viewer.ts` collectExplodeTargets + `15-exploded.png` | FIXED / VERIFIED |
| Q10 | Low | Screenshot 19 captured before HUD repaint showed "Stopped". | Harness freezes `sim.update` at the first latched braking frame, calls `viewer.onFrame` to paint the HUD, waits frames, screenshots, then restores the clock; gate asserts the braking record HUD contains "Overspeed". | `qa-cdp.mjs` overspeed gate; `19-fault-overspeed-braking.png` shows HUD `Overspeed fault — braking`, 3.59 / 8.42 m, v = 0.38 m/s | FIXED / VERIFIED |
| Q11 | Low | E-stop and drive controls are in the left drawer at ≤940 px (one extra tap). | Accepted as a documented mobile interaction limitation; mode/speed/auto/quality remain always visible and the drawer gate requires E-stop present and reachable. | `responsive-viewports` drawer probe | ACCEPTED / DOCUMENTED |
| Q12 | Low | Marker tiling repeat rounded (18 tiles, 1.809 m vs 1.8092 m; 0.5%). | Tile length computed from the actual rounded repeat (`loop.length / repeat`); flow direction/sign asserted with literal values on the real helper. | `tests/regressions.test.ts` UV block + `rope-flow-direction` gate | ACCEPTED / DOCUMENTED |

## Evidence index

- Type check, tests, build: see final commands table below and `docs/test-checklist.md`.
- Browser QA: `docs/screenshots/qa-gates.json` (Phase 3A: 30/30 gates true; **current Phase 3B build: 36/36 gates true**), `docs/screenshots/report.json` (current). The full stdout transcript `docs/screenshots/qa-log.txt` is a stale intermediate-run file; it now carries a notice and the structured JSON files are the current evidence.
- Production surface gate: `docs/screenshots/prod-gate.json` (7/7, current) and `docs/screenshots/prod-deployment-report.json` (Phase 3A deployment record).
- Responsive QA is the `responsive-viewports` gate inside `scripts/qa-cdp.mjs`; per-viewport detail is in `qa-gates.json` / `report.json` (no separate `responsive-report.json` exists).
- Screenshots regenerated only after all gates pass: Phase 3A = 36 PNGs; **current Phase 3B build = 53 PNG files** under `docs/screenshots/` (39 numbered + 10 `07-preset-*` + 4 responsive).
- Docs regenerated by `node scripts/gen-docs.mjs` (3 documents) after BOM wording fix.
- Independent re-audit: fresh reviewer subagents for simulation, scene/UI/a11y and docs/security/BOM; confirmed residuals R1–R6 and Q1–Q12 reconciled above. A final read-only independent verification audit confirmed all R/Q fixes and flagged four Low items (stale README screenshot count, stale checklist scope pointer, 0.902 vs 0.903 in the current midpoint evidence row, and in-flight tween not cleared on reduced-motion snap); all four were fixed, then typecheck/tests/build/QA gate/prod gate were re-run on the final tree.

---

## Verification evidence (final run)

Statuses above now mean *remediated and independently re-checked*, not merely edited. Each finding maps to an executable check, not to prose.

| Finding | Status | Executable evidence |
| --- | --- | --- |
| H1 time scaling | VERIFIED | `tests/regressions.test.ts` H1 (mid-run preset change, 1/k travel time, dt insensitivity); browser gate `speed-preset-no-false-trip` |
| H2 reset semantics | VERIFIED | `tests/regressions.test.ts` H2 + R1 preset-aware reset test; browser gates `estop-latch`, `estop-safety-reset`, `overspeed-safety-reset`, `reset-demo-refused-while-moving`, `reset-demo` |
| H3 scene/geometry | VERIFIED | `tests/regressions.test.ts` H3 (literal grip sag, no duplicate closing sample, real `haulRopeFlowOffset` sign/speed); browser screenshots `18-dual-cart-midpoint.png`, `19-fault-overspeed-braking.png` |
| H4 QA harness is a gate | VERIFIED | `node scripts/qa-cdp.mjs --self-test` exits 1; full run exits 0 with `QA GATE: 30/30`; `docs/screenshots/qa-gates.json` |
| H5 responsive reachability | VERIFIED | browser gate `responsive-viewports` at all seven viewports (no overflow, quality+mode+speed+auto visible, desktop cart readouts on screen, exclusive drawers); screenshots `20-mobile-*.png`, `21-tablet-*.png`, `22-desktop-1366x768.png` |
| H6 modal/keyboard/a11y | VERIFIED | browser gates `dialog-a11y`, `space-activation`, `keyboard-shortcuts`; `aria-pressed`/`aria-live` in `index.html`; contrast token `--dim` raised to 5.2:1; JS camera cut under reduced motion |
| M1 dwell / auto | VERIFIED | `tests/regressions.test.ts` M1 (command during dwell acts at once; auto at upper starts downhill); browser gate `auto-demo` |
| M2 fault lifecycle | VERIFIED | `tests/regressions.test.ts` M2 (runaway injected near the terminal still latches; message says fault was still armed, not above threshold); browser gate `overspeed-trip` |
| M3 cart-rope connection | VERIFIED | same as H3 grip-sag assertion plus the midpoint screenshot |
| M4 loop geometry | VERIFIED | `tests/geometry.test.ts` all-pairs clearance; H3 duplicate-sample regression |
| M5 label/callout layout | VERIFIED (code + screenshots; no overlap gate) | `Viewer.layoutLabels` runs in technical/dimensions/principle modes (realistic hides labels) with hard viewport clamping, greedy overlap suppression and best-effort sign rectangle; technical/dimensions/principle screenshots regenerated; label overlap/sign clearance is not asserted by browser QA |
| M6 disposal leaks | VERIFIED | browser gate `disposal-leaks`: 431 geometries / 17 textures / 21 labels -> 0 / 0 / 0, canvas removed |
| M7 controls/UI | VERIFIED | browser gates `dialog-a11y`, `space-activation`, `responsive-viewports`; `body.estop` rule now reachable |
| M8 keyboard/camera order | VERIFIED | `tests/regressions.test.ts` preset-order consistency (single `PANEL_PRESET_ORDER`) + panel DOM order parsed from `index.html`; browser gate `keyboard-shortcuts` |
| M9 production debug surface | VERIFIED | `scripts/prod-gate-qa.mjs`: 7/7 (no handle, no fault button, no overlay without opt-in; both present with `?qa=1` / `?debug`) |
| M10 BOM/docs | VERIFIED | `node scripts/gen-docs.mjs` regenerated three documents; section 6 of `docs/BILL_OF_MATERIALS.md` lists uncosted Phase 3A hardware; totals 9.00 / 9.50 / 10.00 L unchanged (phase2 tests) |
| L1–L7 | VERIFIED | Subsumed by the rows above; L6 = `overspeed-active-braking` gate (sim clock frozen at latched braking frame, HUD painted `Overspeed fault — braking`, screenshot 19 with v = 0.38 m/s); L7 = rewritten independent assertions in `tests/geometry.test.ts`, `tests/phase2.test.ts`, `tests/regressions.test.ts`, `tests/dualCart.test.ts` |
| Residuals R1–R6 | VERIFIED | See simulation residual table above; `tests/regressions.test.ts`, `tests/phase2.test.ts`, `tests/dualCart.test.ts` |
| Residuals Q1–Q12 | VERIFIED / DOCUMENTED | See scene/UI residual table above; `responsive-viewports` gate, `qa-cdp.mjs` overspeed freeze, DOM order test, `19-fault-overspeed-braking.png` |

### Final verification commands (after all residual fixes)

| Command | Result |
| --- | --- |
| `npx tsc --noEmit -p tsconfig.json` | exit 0, no diagnostics |
| `npx vitest run` | 6 files, **89 / 89 tests passed** |
| `npm run build` | success: `index.html` 26.67 kB, `index-BcYuLLfx.js` 809.72 kB (gzip 219.97), `index-DA7p_NEE.css` 23.25 kB (gzip 5.78) |
| `node scripts/qa-cdp.mjs "http://127.0.0.1:5180/?qa=1" docs/screenshots` | exit 0, **QA GATE: 30/30 checks passed**, 0 console lines, 36 PNGs |
| `node scripts/qa-cdp.mjs --self-test` | exit 1, 0/1 (deliberate injected failure) |
| `node scripts/prod-gate-qa.mjs "http://127.0.0.1:5180" docs/screenshots` | exit 0, **PROD GATE: 7/7 checks passed** |
| `npm audit --json` | 1 moderate + 2 critical advisories, all in the test-only toolchain (`vitest`, `tinypool`, `@vitest/mocker`); runtime `three` clean; `--force` not used |

### Honest limitations of this evidence

- Browser checks ran on headless Edge with SwiftShader software WebGL; they prove behaviour and
  layout at the seven listed viewport sizes, not frame rate on real hardware.
- Label layout (M5): overlap suppression is greedy and sign avoidance is a scoring penalty (and is
  skipped if a sign corner is behind the camera); no browser gate asserts label overlap or sign
  clearance, so that part rests on code review and regenerated screenshots.
- Reduced motion: CSS transitions/animations are disabled and JS camera fly-to snaps, but label
  de-clutter nudging still runs each frame.
- Mobile (≤940 px): E-stop and drive controls are one drawer tap away rather than in the always-visible
  bar; the footer Notes link is hidden but the topbar Notes button opens the same dialog.
- Haul-rope marker tiling rounds the repeat to 18 tiles (tile 1.809 m vs exact 1.8092 m, 0.5%);
  flow direction is verified with literal expectations on the real helper, and the browser gate
  asserts the texture offset changes while running.
- Dependency advisories remain in the test toolchain only (see `npm audit`); no forced upgrade
  was applied.
- The temp backup directory used before remediation was removed by the environment's temp cleanup.
  Git state (`phase-3a-dual-cart`, HEAD `1b173697...`) is unchanged, the full remediation is in the
  working tree, and a fresh tracked-diff patch was written to
  `%TEMP%\ropeway-work\current-tracked.patch` with untracked files copied alongside it.

### Final independent verification audit (read-only)

Verdict on the residual-fix tree: **CONDITIONAL PASS** with four Low items, all resolved:

1. `README.md` verification section said 32 screenshots — corrected to 36 and the 30/30 gate result added.
2. `docs/test-checklist.md` top scope note pointed at the earlier §7 run (66 tests / 32 screenshots) — now points at the final remediation section (89 tests / 6 files / 36 screenshots / 30/30 / 7/7).
3. Current midpoint evidence row said 0.902 m — corrected to the measured 0.903 m (the historical §7 row is retained as history).
4. `Viewer.applyPreset` reduced-motion snap now clears `this.tween = null` so a tween already in flight cannot briefly override the snap.

The final tree was then re-verified: `npx tsc --noEmit -p tsconfig.json` exit 0; `npx vitest run` 6 files, 89/89 passed; `npm run build` emits `index-BcYuLLfx.js` (809.72 kB, gzip 219.97); QA gate 30/30; prod gate 7/7; `--self-test` exit 1; 36 PNGs regenerated after the gates passed.
