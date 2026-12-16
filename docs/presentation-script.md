# Presentation cue sheet — 3–5 minute live demonstration

**Mountain Agricultural Goods Ropeway — interactive 3D prototype**
Target length: **4 min 15 s** (leaves ~45 s buffer inside a 5-minute slot).

> **Opening line (say it early):** “This is an illustrative kinematic prototype of a goods-only agricultural ropeway — not a certified design and not for real hardware or passengers.”

---

## Before the session (2 minutes, no audience)

1. Plug in the laptop, set Windows power mode to **Best performance**, close heavy apps.
2. Double-click **`start-demo.bat`** in `C:\Hardware Project\mountain-ropeway` (or run `npm run preview -- --host 127.0.0.1 --port 4173` and open <http://127.0.0.1:4173/>).
3. Confirm the page shows **Overview**, **Realistic** mode, **1×** speed, state **Idle**, carrier at the lower terminal. If the view was left elsewhere, press **Reset view**.
4. Press **Fullscreen** once (or <kbd>F</kbd>) so the browser chrome is hidden; press it again to leave.
5. Optional: append `?quality=low` to the URL if the projector laptop is slow.
6. Keep `docs/screenshots/` open in a second window as the offline fallback (see the end of this sheet).

Keyboard map for quick reference: <kbd>1</kbd>–<kbd>0</kbd> camera presets in panel order · <kbd>U</kbd> uphill · <kbd>D</kbd> downhill · <kbd>Space</kbd> stop · <kbd>E</kbd> emergency stop · <kbd>R</kbd> reset · <kbd>A</kbd> auto demonstration · <kbd>T</kbd> technical mode · <kbd>Q</kbd> quality · <kbd>F</kbd> fullscreen.

---

## Cue sheet

| Time | On screen (click / key) | Say | Point at |
|---|---|---|---|
| **0:00–0:25** | **Overview** (idle). | “This is an interactive working prototype of a single-span, reversible bicable ropeway that carries agricultural produce up an artificial hill. It is an illustrative kinematic model — goods only, not certified, and it never connects to real hardware.” | Whole installation; footer disclaimer line. |
| **0:25–0:55** | Click **Mountain**, then **Top / site plan**, then **Overview**. | “The brief requires an artificial mountain, not a steel tower. The hill has rock, grass, terraces with crops, a maintenance path and a cut bench for the upper terminal. The brief gives a site radius of about 100 ft as the boundary; the ropeway itself is a 14.6 m span inside it. The hill is roughly 11 to 12.6 ft at the ridges, inside the stated 10–15 ft range. One honest caveat: the brief also mentioned a 10–15 ft width; the natural-looking footprint is about 6.7 by 5.9 m, so that width reference is unresolved and is disclosed in the app and report.” | Terraces, path, bench, both stations, hill footprint. |
| **0:55–1:35** | **Motor / gearbox** → **Bull wheel** → **Guide sheaves**. | “Drive is at the lower terminal: motor, coupling, gearbox and vertical shaft turn the grooved bull wheel. The brake disc and caliper sit on the drive line. The trolley rides a **fixed track rope** — the dark, stationary one — while the **moving haul rope** is the continuous loop driven by the bull wheel. Two requested guide sheaves deflect the return leg: a straight carrier lane can’t physically wrap an intermediate sheave, so the reference layout was corrected. Here they carry 6.9° and 8.7° of real computed wrap; the bull wheel takes 165.5°.” | Motor → coupling → gearbox → shaft → bull wheel; brake disc; the two sheaves and rope wrap. |
| **1:35–2:00** | **Trolley / hanger** → **Upper station**. | “The trolley has two grooved rollers on the track rope and a grip clamped to the haul rope below. The hanger counter-rotates so the basket always hangs vertically, and carries crates and sacks of produce. At the top, the return wheel turns the haul rope back; the track rope is held by end saddles, and the unloading deck sits on the cut bench.” | Trolley wheels, grip, vertical hanger, basket; return wheel and deck. |
| **2:00–2:40** | **Overview** → click **Start**. While moving, click **Follow carrier**, then **4×**. Let it arrive at the upper terminal. Then click **Downhill** and let it return. | “Start arms the drive and runs uphill; every wheel, the motor shaft, the rope markings and the trolley all come from one shared simulation state. Notice the track rope never moves while the haul-rope markers travel. At 4× time-scaling it runs four times faster without changing the mechanics, and it stops exactly at the upper terminal with the brake applied. Downhill reverses the same way and stops exactly at the lower terminal.” | HUD: State, Direction, Terminal, Brake, position, progress, line speed, rpm, Trips. Rope markers, trolley in Follow view. |
| **2:40–3:05** | Press <kbd>T</kbd> (or click **Technical**), wait a beat, then press <kbd>T</kbd> again. | “Technical mode separates the two ropes by colour, shows the power path from motor to bull wheel and the load path from grip to anchors, adds dimension and clearance checks, and draws direction arrows that flip with the real travel direction — never on the fixed track rope.” | Labels/leader lines, arrows, power path, dimension lines. |
| **3:05–3:35** | Click **Auto demonstration** (<kbd>A</kbd>). After it is running, click **Emergency stop** (<kbd>E</kbd>) mid-travel. Pause a beat. Click **Reset / acknowledge** (<kbd>R</kbd>). | “Auto runs a full up–dwell–down–dwell cycle. Emergency stop works even during auto: it brakes to zero, latches the red state and disables the drive buttons — commands are ignored until Reset. Reset acknowledges the latch and leaves the system stopped with the brake on.” | Red E-stop button latched, State = Emergency stop, disabled buttons, then Reset → Stopped. |
| **3:35–4:05** | Click **Bull wheel** in the Components list (or click a part in 3D) to show the inspector card. Drag to orbit, wheel-zoom, right-drag to pan. Then press <kbd>T</kbd> off / click **Realistic**. | “Parts are inspectable: click any component for its purpose, classification and caveats. Orbit, zoom and pan are free. Realistic mode returns the natural presentation view. Values marked ILL, UPA or UNC are illustrative or unconfirmed; anything needing engineering — payload, motor power, rope tensions, brake torque — is deliberately left undefined.” | Inspector card text; smooth orbit. |
| **4:05–4:20** | Back to **Overview**. | “Budget-wise, this ropeway is allocated ₹9–10 lakh, targeting ₹9.5 lakh, inside the combined ₹15 lakh programme. Those are planning shares, not quotations. The next real step is engineering validation, not construction. Thank you.” | Footer / **Assumptions & budget** in Notes. |

---

## Short version (90 seconds, if time is cut)

1. **Overview** — what it is + safety boundary (15 s).
2. **Motor / gearbox → Bull wheel → Guide sheaves** — drive path, two ropes, corrected guide sheaves (25 s).
3. **Start** at **4×** → auto-stop at top → **Downhill** back (25 s).
4. **Technical** mode → **Auto demonstration** → **Emergency stop** → **Reset** (25 s).

---

## Likely questions — short answers

- **Why is the load not simulated?** Payload, tensions and motor power are engineering inputs we do not have; the registry leaves them `null` instead of inventing them.
- **Why do the guide sheaves sit on the return leg?** A straight carrier lane tangent to two equal wheels cannot wrap an intermediate wheel. Putting them on the unloaded return leg keeps the trolley lane straight and gives the sheaves real wrap.
- **Does the mountain match 10–15 ft width?** No — the footprint (~6.7 × 5.9 m) is larger than that unconfirmed reference so the hill reads as terrain. Height (~11 ft) is inside the stated 10–15 ft range. The discrepancy is flagged in the Notes dialog.
- **Is the lower drive decided?** No. It is a provisional illustrative selection; the registry marks it ILL.
- **Can this run without internet?** Yes. Everything is bundled or generated procedurally; only `npm ci` on a brand-new machine needs internet once.
- **Will it run on the RTX 4050 laptop?** It is built for it (capped pixel ratio, single 2048 px shadow map, no post-processing), with a Quality toggle and `?quality=low` fallback. A real-GPU frame rate has not been measured here.
- **Can it control real motors?** No. There is no device, network or hardware interface of any kind.

---

## If something goes wrong

| Symptom | Action |
|---|---|
| Page does not open from `start-demo.bat` | Check the minimised “Ropeway demo server” window; port 4173 may be busy. Run `set ROPEWAY_PORT=4180` then `start-demo.bat` again. |
| “WebGL is unavailable…” overlay | Hardware acceleration is off or the browser is restricted. Try Edge/Chrome/Opera GX, or enable hardware acceleration. |
| Frame rate is low | Click **Quality** (or press <kbd>Q</kbd>) for Performance mode, or reload with `?quality=low`. |
| Scene is visually wrong / black | Close fullscreen, press **Reset view**, then refresh the page. |
| App fails completely | Present from **`docs/screenshots/`** (`01-overview-idle.png` … `10-notes.png`): overview, upline, arrival, return, E-stop, every camera preset, Technical mode, auto demo and Notes dialog. Walk the cue sheet using those images. |

No screen recording was produced (no recorder/ffmpeg in the build environment); the screenshot set above is the offline fallback.

---

## Phase 2 addendum � engineering layer cues (add ~90 seconds)

**Cue P2-1 � Modes (10 s).** "Top bar now has four views: Realistic, Technical, Principle and
Dimensions. Press `T` for Technical � colour-coded ropes, labels and legend."

**Cue P2-2 � Component directory + inspector (20 s).** Click `Drive bull wheel (traction sheave)`
in the directory � or click the wheel in 3D. "Every part comes from one engineering registry:
material, grade status, how it works, why this choice, pros and cons, alternatives, budget
allowance and what still needs validation. Search anything � try *emergency* or *copper*."

**Cue P2-3 � BOM (15 s).** Click `BOM`. "Ten categories, low ?9.00 L, target ?9.50 L, high
?10.00 L � inside the 9�10 lakh framework. Allowances, not quotations; each line carries its
own status note."

**Cue P2-4 � Working principle (25 s).** Click `Run principle tour` (or `Principle` then
`Next`). Eight steps: motor ? gearbox ? bull wheel ? haul rope ? trolley ? cargo ? terminal
arrival ? reverse. Each step pins the camera and highlights the parts it names.

**Cue P2-5 � Safety controls (10 s).** `Emergency stop` latches and blocks everything;
`Safety reset` clears it without moving the carrier; `Return to home` drives back to the lower
terminal; `Reset demo` restores the whole initial state. All unit-tested.

**Cue P2-6 � Teaching aids (10 s).** Exploded-view slider, `Isolate` to hide the mountain,
`Dimensions` mode with measured heights straight from the geometry.

**If asked "is this build verified?"** � "Typecheck clean, 50 unit tests green, fresh
production build, and a real-browser QA run with zero console errors and 27 screenshots."
