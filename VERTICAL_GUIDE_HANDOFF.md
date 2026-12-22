# VERTICAL_GUIDE_HANDOFF.md

## Current Branch and Git Status

- Branch: `phase-3b-guide-wheel-vertical-correction`
- Base commit: `fb1a50f326ab5a0e9051bd85ed276012b2c43d4e`
- Modified files:
  - `src/config/derived.ts` (guide wheel `w` coordinates)
  - `src/scene/ropeway.ts` (guide wheel quaternion, spin)
  - `tests/geometry.test.ts` (3D tangency checks)
  - `tests/phase3b.test.ts` (orientation assertions)
- Untracked files: `.vercelignore`, `HANDOFF.md`, two private sketch JPEGs, `docs/screenshots/phase3b-final-qa-transcript.txt`, 7 vertical-correction screenshots
- No commits, pushes, merges, or deploys performed

## Completed Changes

1. Guide wheel meshes reoriented to vertical: axis changed from `ROPE_W` to `ROPE_V = (0,0,-1)` (horizontal axle).
2. Guide wheel centres moved from lateral offsets to normal (`w`) offsets: downhill `w = ±guideRadius`, uphill `w = ±guideRadius`, `v = lane` (no lateral offset).
3. Rope contact points for uphill rollers remain at `w = 0` (3D tangent).
4. Downhill guide wheel rope arcs remain in the original `u-v` plane (`w = 0`).
5. Support assemblies updated to use `guideWheelQuat`.
6. Tests updated: 118/118 pass, typecheck passes, build passes.

## Remaining Geometry Defects

1. **Downhill routing guides (4 wheels) are not geometrically coherent.** Their haul-rope arcs remain in the `u-v` plane (`w = 0`, axis `ROPE_W`), but the wheel meshes are vertical (axis `ROPE_V`). The rope does not lie in the vertical wheel plane and cannot wrap around it properly.
2. **Only uphill support rollers (4 wheels) have coherent vertical tangency.** Their 3D contact (centre at `w = ±r`, rope at `w = 0`) is valid.
3. **Tests do not validate downhill wheel-plane containment.** The existing tests check 2D tangency in the `u-v` plane, which is insufficient for vertical wheels.

## Mathematical Findings and Missing Constraints

### Tangent conditions (corrected)

For a horizontal wheel (circle in `u-v` plane, centre `C_h`, radius `r_h`, normal `n_h = (0,0,1)`) and a vertical wheel (circle in `u-w` plane, centre `C_v`, radius `r_v`, normal `n_v = (0,1,0)`), a common tangent must satisfy:

1. `D · (P_h − C_h) = 0` — perpendicular to horizontal radius
2. `D · (P_v − C_v) = 0` — perpendicular to vertical radius
3. `D · n_h = 0` — tangent lies in horizontal wheel plane
4. `D · n_v = 0` — tangent lies in vertical wheel plane

Conditions 3 and 4 were **not enforced** in the previous numerical search. They are independent constraints.

### Critical result: impossibility of non-degenerate tangent

Condition 3 requires `D_w = 0` (tangent in `u-v` plane).
Condition 4 requires `D_v = 0` (tangent in `u-w` plane).
Therefore `D = (D_u, 0, 0)` — the tangent must be along the `u`-axis.

A tangent along `u` contacts the horizontal wheel at `α = ±90°` (radius vertical, zero wrap).
A tangent along `u` contacts the vertical wheel at `β = ±90°` (radius along `w`, zero wrap).

**Conclusion: A non-degenerate common tangent between a horizontal wheel and a vertical wheel is mathematically impossible.** The only common tangents are degenerate (grazing contact at extreme points, zero wrap). The wheel planes are perpendicular; their intersection is the `u`-axis, which can only be tangent at extreme points.

### Previous numerical candidates were false positives

The earlier position search found "solutions" with `|sin β| < 0.95`, but these did not enforce conditions 3 and 4. When all four conditions are enforced, only degenerate solutions exist.

### Feasible configurations

- **Two vertical wheels** (both axis `ROPE_V`): tangent lies in `u-w` plane, non-degenerate tangents are possible.
- **Two horizontal wheels** (both axis `ROPE_W`): tangent lies in `u-v` plane, non-degenerate tangents are possible (this is the original 2D solution).
- **Mixed (horizontal + vertical)**: only degenerate tangents possible.

## Required Implementation Tasks

To make the guide wheels truly vertical with proper (non-degenerate) rope wrapping:

1. **Resolve the horizontal-to-vertical transition.** Options:
   a. Add transition wheels (horizontal wheels between bull/return and vertical guides) — changes BOM.
   b. Tilt guide wheels to an intermediate angle compatible with the rope path — violates "fully vertical".
   c. Accept degenerate contact (rope grazes wheel at extreme point) — not proper wrapping.
   d. Reorient bull/return wheels to be vertical — violates "preserve bull wheels".

2. **If transition wheels are approved:** Implement 3D tangent solver for horizontal-horizontal and vertical-vertical pairs, with transition wheels at the boundaries.

3. **If degenerate contact is accepted:** Document that guide wheels are visual/illustrative only and do not function as rope-wrapping sheaves. Update tests and documentation accordingly.

4. **Update tests:** Add 3D wheel-plane containment checks (tangent direction perpendicular to both wheel normals).

5. **Update support positions:** Recalculate guide wheel `u, v, w` and support assembly positions for the chosen solution.

## Relevant Source Files

- `src/config/derived.ts` — guide wheel definitions, loop geometry, `geometryChecks()`
- `src/config/parameters.ts` — guide wheel parameters, routing coordinates
- `src/simulation/loop.ts` — 2D planar loop solver (`orientedTangent`, `buildLoop`)
- `src/scene/ropeway.ts` — wheel builders, support assemblies, rope rendering, spin logic
- `src/scene/frame.ts` — rope frame basis (`ROPE_U`, `ROPE_V`, `ROPE_W`)
- `src/scene/mechanics.ts` — wheel and support assembly builders
- `tests/geometry.test.ts` — geometry validation tests
- `tests/phase3b.test.ts` — wheel orientation and support tests

## Existing Test Results and Limitations

- `npm run typecheck`: PASS
- `npm test`: 118/118 PASS (but tests validate 2D geometry, not 3D wheel-plane containment)
- `npm run build`: PASS
- Browser QA: 0 console errors
- Screenshots: 7 captured (visual orientation not independently verified from images)

**Limitation:** Tests pass because they validate the (incorrect) 2D geometry. They do not check that the rope lies in the vertical wheel plane.

## Exact Instructions for Resuming Development

1. Read this handoff document fully before making changes.
2. Decide on the transition strategy (transition wheels, tilted wheels, or degenerate contact) with stakeholder approval.
3. If implementing transition wheels: modify `src/simulation/loop.ts` to support mixed wheel orientations in 3D, update `src/config/derived.ts` with new positions, update `src/scene/ropeway.ts` rendering.
4. Add 3D wheel-plane containment tests (tangent direction perpendicular to both `ROPE_W` and `ROPE_V`).
5. Run typecheck, tests, build, and browser QA.
6. Capture corrected screenshots.
7. Do not commit, push, merge, or deploy without explicit approval.

## Backup Location

A timestamped backup of all uncommitted work is stored outside the repository. See backup verification below.
