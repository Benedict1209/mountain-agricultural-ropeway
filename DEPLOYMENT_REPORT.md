# DEPLOYMENT REPORT — Mountain Agricultural Goods Ropeway (Phase 2)

*Record of the source-control delivery, the public deployment and the offline
presentation backup, with the exact verification evidence for each.*

---

## 1. Summary

| Item | Result |
| --- | --- |
| **Public website** | **https://mountain-agricultural-ropeway.vercel.app** |
| Source repository | https://github.com/Benedict1209/mountain-agricultural-ropeway — **PRIVATE** |
| Offline backup ZIP | `C:\Hardware Project\mountain-ropeway-presentation.zip` (17.5 MB, outside the website) |
| Deployed build | Phase 2 production bundle (`index.html` 19,365 B, `index-BV1F3-l4.js` 790,766 B, `index-Ds0AMMUk.css` 20,140 B) |
| Viewer authentication on public site | **None** (by design) |
| Vercel scope | personal account `benedict1209` (hobby plan) — explicitly confirmed before deployment |

---

## 2. GitHub — private source repository

### 2.1 Identity and configuration (all repository-local)

| Setting | Value | Scope |
| --- | --- | --- |
| `user.name` | `Benedict Naldo` | `--local` only |
| `user.email` | `218752278+Benedict1209@users.noreply.github.com` (GitHub noreply for user id 218752278) | `--local` only |
| `credential.helper` | empty-string reset **then** `!f()` helper that emits `username=Benedict1209` + `gh auth token` | `--local` only |
| Global config | **untouched** — still `alden-nonchlt` / `manager`; no global value was written or removed | `--global` / `--system` read-only |

The empty-string helper entry is required: it resets the inherited system helper
chain (`Git Credential Manager`) at repository scope, so a push can never
silently authenticate as another account. `GIT_ASKPASS` (VS Code) is inherited
but unreachable while the local helper returns a credential.

### 2.2 Verification performed before the first push

- `gh api user` → `Benedict1209`, id `218752278`.
- `git ls-remote origin` **before** the fix failed with *Repository not found*
  while `GIT_TRACE` showed `git-credential-manager get` running — evidence that
  the inherited helper was selected. Fixed with the local reset chain; the trace
  then showed only the local `!f()` helper.
- `git ls-remote origin` **after** the fix → exit 0 against the private repo.

### 2.3 Content audit before commit

- 73 files staged for the Phase 2 commit; secret scan over staged content:
  **0 hits** for `gho_` / `ghp_` / `github_pat_` / `AKIA…` / private-key blocks /
  `sk-…`, and **0** matches for the other account's identity or literal passwords.
- `.gitignore` excludes `node_modules/`, `dist/`, `.tmp/`, `.vercel/`, `.env*`
  (Vercel's generated `.env.local` OIDC token verified as ignored via
  `git check-ignore`).
- `MASTER_PROJECT_PLAN.md` was not modified.

### 2.4 Commits pushed to `main`

| Commit | Content |
| --- | --- |
| `71af11b` | Phase 2: engineering registry, inspector, directory, BOM and working-principle mode (73 files) |
| `97c8347` | `vercel.json` (`npm run build` → `dist`) and `.gitignore` tidy |

Verified after push: `git ls-remote origin` returns both `HEAD` and
`refs/heads/main` at `71af11b…` / `97c8347…`, and
`gh repo view` reports `"visibility":"PRIVATE"`, `"branch":"main"`.

**No force-push, no global Git change, no secret committed.**

---

## 3. Vercel — public website

### 3.1 Account and scope (verified, then explicitly confirmed)

- `vercel whoami` → **`benedict1209`**
- `vercel teams ls` → only scope: `benedict1209` ("benedict1209's projects", hobby)
- `vercel project ls` → existing unrelated projects (`maison-lumiere-restaurant`,
  `benedict-portfolio`); no ropeway project existed.
- Scope confirmation obtained from the operator **before** any deploy:
  *"Yes — deploy to personal scope"* → personal account `benedict1209`.

### 3.2 Project creation and build

- `vercel link --yes --project mountain-agricultural-ropeway --scope benedict1209`
  → created `benedict1209/mountain-agricultural-ropeway`
  (`projectId prj_cix75ei4iKHpLv4PurHSjOp3QtfY`).
- Framework auto-detected as Vite; `vercel.json` pins the build to the same
  command verified locally: `buildCommand: npm run build`, `outputDirectory: dist`
  (so Vercel's build runs `tsc --noEmit` **and** `vite build`).
- Note: Vercel's optional GitHub-repo connection for auto-deploys was attempted
  and failed (its GitHub App has no access to the private repository). This does
  **not** affect the deployment — the production release was made with the CLI
  (`vercel deploy --prod`). Connecting it later would require granting the Vercel
  GitHub App read access to the private repo; not done here.

### 3.3 Production deployment

```
vercel deploy --prod --yes --scope benedict1209
```

| Field | Value |
| --- | --- |
| Status | **READY** (uploading → queued → building → aliasing) |
| Production URL | **https://mountain-agricultural-ropeway.vercel.app** |
| Deployment URL | https://mountain-agricultural-ropeway-p1bcd12ob-benedict1209.vercel.app |
| Inspector | https://vercel.com/benedict1209/mountain-agricultural-ropeway/BGUfjKynVt4GuRSEvFvDsNjtxQmS |
| Deployment id | `dpl_BGUfjKynVt4GuRSEvFvDsNjtxQmS` |
| Target / environment | production / production |

### 3.4 Public, unauthenticated verification

Anonymous HTTPS fetch (no cookies, no Vercel session) from this machine:

| Check | Result |
| --- | --- |
| `GET https://mountain-agricultural-ropeway.vercel.app` | **HTTP 200**, 19,365 B body |
| Phase 2 marker (`bom-modal`) present | yes |
| Served assets | `./assets/index-BV1F3-l4.js`, `./assets/index-Ds0AMMUk.css` — the exact Phase 2 hashes of the local build |
| Stale Phase 1 hashes | absent (the preserved Phase 1 dist was **not** deployed) |

Full browser QA against the live URL in a fresh headless Edge session
(`node scripts/qa-cdp.mjs https://mountain-agricultural-ropeway.vercel.app …`):

- **Exit code 0, 0 console lines** (no errors, warnings or exceptions).
- All Phase 1 probes pass (motion, rope flow vs stationary track rope, exact
  terminal stops, E-stop latch, presets, keyboard, orbit/zoom/pan, technical
  mode, auto demo, notes modal).
- All Phase 2 probes pass: rich inspector (16 rows, highlight `bull-wheel`),
  directory search (`emergency`→2, `copper`→2, `limit switch`→4, category
  filter, restore 40), BOM browser (10 categories, ₹9.00 / 9.50 / 10.00 lakh,
  framework verdict `INR 9–10 L ✓`), principle tour step 1 → step 8 → exit,
  dimensions mode, exploded 60 % → exact restore, isolate, six new presets,
  Return to home (7.67 → 0.000 m), Reset demo (IDLE, trips 0, speed 1×).
- 27 screenshots captured; full evidence archived at
  `docs/screenshots/prod-deployment-report.json`.

---

## 4. Offline presentation backup (outside the public website)

**Path:** `C:\Hardware Project\mountain-ropeway-presentation.zip` — 17.5 MB,
stored next to the project, **not** inside `dist/`, therefore never published to
Vercel and never pushed to GitHub.

**Contents (36 files):**

| Item | Purpose |
| --- | --- |
| `dist/` | the production build (byte-identical to the deployed files) |
| `start-presentation.bat` | double-click launcher (Windows, no install) |
| `serve.ps1` | dependency-free local server — Windows PowerShell only, binds `localhost`, serves `dist`, blocks path traversal, `ROPEWAY_PORT` override |
| `README.txt` | run instructions, why `file://` cannot be used (ES modules), what to show, fallbacks, public URL, honest-status note |
| `docs/presentation-script.md` | live cue sheet |
| `docs/screenshots/` | 27 PNGs + `report.json` as a fallback if the 3D scene cannot run |

**No Node, no Python, no internet required** — only Windows PowerShell
(standard on Windows 10/11). The Node/`start-demo.bat` route is documented as an
alternative for machines that already have the repository.

### 4.1 Test evidence for the offline package

| Test | Result |
| --- | --- |
| Packaged server started (`serve.ps1 -Port 4188`) | serving confirmed |
| `GET /` | 200, 19,365 B, Phase 2 marker present |
| `GET /assets/index-BV1F3-l4.js` | 200, 790,766 B |
| `GET /assets/index-Ds0AMMUk.css` | 200, 20,140 B |
| Path-traversal attempts (`/../windows/…`, `/docs/../.env.local`) | **404** (blocked) |
| Full QA harness run against the packaged server | **exit 0, 0 console lines**, every Phase 1 + Phase 2 probe true, 27 screenshots |
| ZIP extracted to a clean folder | 36 files; `dist/index.html` SHA-256 **identical** to the repository build; launcher, server, cue sheet and 27 screenshots present |
| Server stopped after test | confirmed (port closed) |

---

## 5. Verification summary (all green)

| Gate | Command / method | Result |
| --- | --- | --- |
| Typecheck | `npm run typecheck` | 0 errors |
| Unit tests | `npm run test` | **50 / 50** in 4 files (28 Phase 1 + 22 Phase 2) |
| Production build | `npm run build` | success (Phase 2 bundle) |
| Local browser QA | `scripts/qa-cdp.mjs` on `vite preview` | 0 console lines, all probes true, 27 screenshots |
| Public browser QA | same harness on the live URL | 0 console lines, all probes true |
| Offline package QA | same harness on the packaged server | 0 console lines, all probes true |
| Public anonymity | anonymous HTTPS GET | 200 with the Phase 2 build |
| Repository | `gh repo view` | PRIVATE, `main`, 2 commits pushed |
| Secrets | staged-content scan | 0 hits |

---

## 6. Honest non-claims (unchanged by deployment)

- No motor power, torque, rope dimension/tension, payload rating, gearbox ratio,
  foundation load, wind load, slope FoS, rope certification, vendor price or
  approval has been invented anywhere — code, UI or docs.
- **200 kg remains a provisional goods-payload target only.**
- The mountain **width** discrepancy (brief: 10–15 ft vs the ≈ 6.7 × 5.9 m
  illustrative footprint) remains disclosed and unresolved.
- Budget figures are planning allowances inside INR 9–10 lakh (target
  ₹9.50 L), not quotations.
- Browser QA ran on software WebGL (headless Edge); no real-GPU FPS is claimed.
- The public site has **no viewer authentication**; the **GitHub source stays
  private** — only the built files are public.
