/**
 * Mandatory carrier / ropeway visual verification views.
 *
 * Drives the built production preview over the Chrome DevTools Protocol with
 * headless Edge (SwiftShader WebGL), hides the UI chrome, parks the carriers at
 * defined positions and captures the mandatory reference, carrier, subsystem,
 * rope-alignment and overview screenshots.
 *
 *   node scripts/mandatory-qa.mjs [baseUrl] [outDir]
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
const BASE = (args[0] ?? 'http://127.0.0.1:5180/').replace(/\/$/, '');
const OUT = args[1] ?? 'docs/screenshots/mandatory';
const EDGE = process.env.EDGE_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9343;
const profile = join(tmpdir(), 'ropeway-mandatory-profile');
try { rmSync(profile, { recursive: true, force: true }); } catch {}
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const gates = [];
const check = (name, ok, detail) => {
  gates.push({ name, ok: Boolean(ok), detail: detail ?? null });
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${name}${detail == null ? '' : ` (${detail})`}`);
};

const edge = spawn(
  EDGE,
  [
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    '--headless=new',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--hide-scrollbars',
    '--window-size=1600,950',
    '--force-device-scale-factor=1',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

let page;
for (let i = 0; i < 80 && !page; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    page = list.find((t) => t.type === 'page');
  } catch {}
  if (!page) await sleep(250);
}
if (!page) throw new Error('Edge DevTools not reachable');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.addEventListener('open', res, { once: true });
  ws.addEventListener('error', rej, { once: true });
});
let seq = 0;
const pending = new Map();
const consoleLines = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const { resolve, reject } = pending.get(m.id);
    pending.delete(m.id);
    if (m.error) reject(new Error(JSON.stringify(m.error)));
    else resolve(m.result);
  } else if (m.method === 'Runtime.consoleAPICalled') {
    consoleLines.push(
      `[${m.params.type}] ` + m.params.args.map((a) => a.value ?? a.description ?? '').join(' '),
    );
  } else if (m.method === 'Runtime.exceptionThrown') {
    consoleLines.push(
      '[exception] ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text),
    );
  }
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'eval failed');
  return r.result.value;
};
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  const file = join(OUT, name);
  writeFileSync(file, Buffer.from(r.data, 'base64'));
  console.log('  shot', file);
};
const waitFrames = (n = 3) =>
  evaluate(`new Promise((resolve) => {
    const v = window.ropewayViewer;
    const start = v.renderer.info.render.frame;
    let guard = 0;
    const check = () => {
      if (v.renderer.info.render.frame - start >= ${n} || ++guard > 900) resolve(v.renderer.info.render.frame - start);
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  })`);

await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: `${BASE}/?qa=1` });

let ready = false;
for (let i = 0; i < 160; i++) {
  await sleep(300);
  ready = await evaluate('Boolean(window.ropewayViewer && window.ropewayViewer.renderer.info.render.frame > 3)');
  if (ready) break;
}
if (!ready) {
  console.log(consoleLines.join('\n'));
  throw new Error('Viewer did not become ready');
}
await sleep(800);

// Clean canvas capture: hide all application chrome, let the WebGL viewport
// occupy the full 1600 x 950 window.
await evaluate(`(() => {
  const st = document.createElement('style');
  st.id = 'qa-clean';
  st.textContent = '#topbar,#left-panel,#right-panel,#bottombar,#labels{display:none!important}' +
    '#app{display:block!important;height:100vh!important;overflow:hidden!important}' +
    '#stage{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important}' +
    '#stage canvas{width:100vw!important;height:100vh!important;display:block!important;max-width:none!important;max-height:none!important}';
  document.head.appendChild(st);
  window.dispatchEvent(new Event('resize'));
  window.__L = window.ropewayViewer.sim.state.sB;
})()`);
await sleep(500);
// The app's resize() shifts the projection to clear the side panels; panels
// are hidden for these clean captures, so remove that offset.
await evaluate(`(() => {
  const v = window.ropewayViewer;
  v.camera.clearViewOffset();
  v.camera.updateProjectionMatrix();
})()`);
await sleep(200);

const park = async (fraction) => {
  await evaluate(`(() => {
    const v = window.ropewayViewer;
    const s = v.sim.state;
    const L = window.__L;
    const sPos = L * ${fraction};
    s.s = sPos; s.sB = L - sPos;
    s.trolleyWheelAngle = -sPos / 0.12; s.trolleyWheelAngleB = -(L - sPos) / 0.12;
    s.v = 0; s.swingAngle = 0; s.swingAngleB = 0;
    s.estopLatched = false;
    v.ropeway.update(s);
    v.ropeway.group.updateMatrixWorld(true);
  })()`);
  await waitFrames(3);
};

/**
 * Place the camera relative to a carrier's track-rope centre in scene axes.
 * Scene axes: +X uphill, +Y up, +Z lateral toward the reference camera side.
 */
const setCam = async (rigIndex, eye, target, fov = 46) => {
  await evaluate(`(() => {
    const v = window.ropewayViewer;
    const rig = v.ropeway.carriers[${rigIndex}];
    const e = rig.group.matrixWorld.elements;
    const ox = e[12], oy = e[13], oz = e[14];
    v.followMode = null;
    v.tween = null;
    v.camera.fov = ${fov};
    v.camera.updateProjectionMatrix();
    v.camera.position.set(ox + ${eye[0]}, oy + ${eye[1]}, oz + ${eye[2]});
    v.controls.target.set(ox + ${target[0]}, oy + ${target[1]}, oz + ${target[2]});
    v.controls.update();
    v.renderer.render(v.scene, v.camera);
  })()`);
  await waitFrames(4);
  await sleep(160);
};
const preset = async (id) => {
  await evaluate(`(() => { window.ropewayViewer.setPreset(${JSON.stringify(id)}); })()`);
  await sleep(1250);
  await waitFrames(4);
};
const view = async (name, rigIndex, fraction, eye, target, fov = 46) => {
  await park(fraction);
  await setCam(rigIndex, eye, target, fov);
  await shot(name);
};

/** Camera relative to the mean world position of a set of named guide wheels. */
const setCamGuides = async (ids, eye, target, fov = 40) => {
  await evaluate(`(() => {
    const v = window.ropewayViewer;
    v.followMode = null;
    v.tween = null;
    const ids = ${JSON.stringify(ids)};
    let cx = 0, cy = 0, cz = 0;
    for (const id of ids) {
      const p = v.ropeway.guideRigById[id].wheel.getWorldPosition(v.camera.position.clone());
      cx += p.x / ids.length; cy += p.y / ids.length; cz += p.z / ids.length;
    }
    v.camera.fov = ${fov};
    v.camera.updateProjectionMatrix();
    v.camera.position.set(cx + ${eye[0]}, cy + ${eye[1]}, cz + ${eye[2]});
    v.controls.target.set(cx + ${target[0]}, cy + ${target[1]}, cz + ${target[2]});
    v.controls.update();
    v.renderer.render(v.scene, v.camera);
  })()`);
  await waitFrames(4);
  await sleep(160);
};
const setCamUpperGuides = (eye, target, fov = 40) =>
  setCamGuides(['U-A1', 'U-A2', 'U-B1', 'U-B2'], eye, target, fov);

/** Camera relative to a named ropeway object (bull wheel, return wheel). */
const setCamObject = async (key, eye, target, fov = 40) => {
  await evaluate(`(() => {
    const v = window.ropewayViewer;
    v.followMode = null;
    v.tween = null;
    const p = v.ropeway[${JSON.stringify(key)}].getWorldPosition(v.camera.position.clone());
    v.camera.fov = ${fov};
    v.camera.updateProjectionMatrix();
    v.camera.position.set(p.x + ${eye[0]}, p.y + ${eye[1]}, p.z + ${eye[2]});
    v.controls.target.set(p.x + ${target[0]}, p.y + ${target[1]}, p.z + ${target[2]});
    v.controls.update();
    v.renderer.render(v.scene, v.camera);
  })()`);
  await waitFrames(4);
  await sleep(160);
};

/**
 * Temporary runtime-only diagnostic colours (not saved to source): moving
 * hauling rope orange, stationary track ropes black. Trolley wheels and clamps
 * stay red, guide wheels stay silver, so rope/structure separation reads
 * clearly. Restored by disableDiagnostic().
 */
const enableDiagnostic = async () => {
  await evaluate(`(() => {
    const v = window.ropewayViewer;
    const swap = (mesh, color, rough) => {
      const orig = mesh.material;
      const m = orig.clone();
      if (m.color) m.color.setHex(color);
      if (m.map) { m.map = null; m.needsUpdate = true; }
      if ('roughness' in m) m.roughness = rough;
      mesh.material = m;
      return orig;
    };
    window.__diagOrig = [
      [v.ropeway.haulRope, swap(v.ropeway.haulRope, 0xff7a00, 0.55)],
      [v.ropeway.trackRope, swap(v.ropeway.trackRope, 0x0d0d0d, 0.85)],
      [v.ropeway.trackRopeB, swap(v.ropeway.trackRopeB, 0x0d0d0d, 0.85)],
    ];
    v.renderer.render(v.scene, v.camera);
  })()`);
  await waitFrames(2);
};
const disableDiagnostic = async () => {
  await evaluate(`(() => {
    const v = window.ropewayViewer;
    if (window.__diagOrig) {
      for (const [mesh, orig] of window.__diagOrig) mesh.material = orig;
      window.__diagOrig = null;
      v.renderer.render(v.scene, v.camera);
    }
  })()`);
  await waitFrames(2);
};
const isolateLane = async (lane) => {
  await evaluate(`(() => {
    const v = window.ropewayViewer;
    const a = ${lane === 'A'};
    v.ropeway.carriers[1].group.visible = a;
    v.ropeway.carriers[0].group.visible = !a;
    v.ropeway.trackRopeB.visible = a;
    v.ropeway.trackRope.visible = !a;
  })()`);
};
const showBothLanes = async () => {
  await evaluate(`(() => {
    const v = window.ropewayViewer;
    v.ropeway.carriers[1].group.visible = true;
    v.ropeway.carriers[0].group.visible = true;
    v.ropeway.trackRopeB.visible = true;
    v.ropeway.trackRope.visible = true;
  })()`);
};

console.log('\n> Carrier close-up views');
// 02 / 03 — matched side elevations of the two mechanically identical carriers.
await view('02-cart-a-side.png', 0, 0.42, [0.0, -0.04, 2.15], [0.0, -0.40, 0.0]);
await view('03-cart-b-side.png', 1, 0.42, [0.0, -0.04, -2.15], [0.0, -0.40, 0.0]);
// 04 / 05 — front (downhill) and rear (uphill) elevations.
await view('04-front-elevation.png', 0, 0.42, [-2.3, 0.04, 0.22], [0.0, -0.40, 0.0], 42);
await view('05-rear-elevation.png', 0, 0.42, [2.3, 0.04, 0.22], [0.0, -0.40, 0.0], 42);
// 06 — trolley wheels, flanges, axles, bogie plates and track-rope seating.
await view('06-trolley-wheel-closeup.png', 0, 0.42, [0.06, 0.30, 0.86], [-0.20, 0.10, 0.05], 42);
// 07 — red hauling-rope clamp, jaw gap, arm and strap connection.
await view('07-haul-rope-clamp-closeup.png', 0, 0.42, [0.14, 0.05, 0.84], [-0.315, -0.30, 0.0], 42);
// 08 — articulated triangular suspension, toothed equaliser and apex/hanger.
await view('08-triangular-suspension-closeup.png', 0, 0.42, [0.34, 0.06, 1.04], [0.0, -0.46, 0.0], 42);
// 09 / 10 — deep red sheet-metal bucket exterior and open interior.
await view('09-cargo-bucket-closeup.png', 0, 0.42, [0.48, 0.04, 0.92], [0.0, -0.79, 0.0], 42);
await view('10-bucket-interior.png', 0, 0.42, [0.38, 0.24, 0.82], [0.0, -0.82, 0.0], 44);
// 11 — fixed track rope / trolley above versus lowered hauling rope below.
await view('11-track-haul-rope-separation.png', 0, 0.42, [0.18, 0.16, 1.18], [-0.08, -0.17, 0.0], 44);
// 12 — both carriers side by side at mid-span.
await park(0.5);
await preset('bothCarriers');
await shot('12-both-carriers-midpoint.png');
// 13 / 14 — lower bull-wheel and upper return-wheel rope seating.
await park(0.42);
await preset('bull');
await shot('13-lower-bull-wheel-alignment.png');
await setCamObject('bull', [-1.2, 1.45, -2.15], [0.0, 0.02, -0.18], 38);
await shot('13a-lower-bull-wheel-closeup.png');
await preset('return');
await shot('14-upper-return-wheel-alignment.png');
await setCamObject('returnWheel', [-1.55, 1.35, -1.95], [0.0, 0.0, 0.0], 38);
await shot('14a-upper-return-wheel-closeup.png');
// Extra master-correction routing views: upper guide wheels supporting the
// haul rope from below with the fixed track ropes above, plus the downhill
// OVER/UNDER two-wheel routing chain.
await park(0.42);
await preset('upper');
await shot('16-upper-station.png');
await setCamObject('returnWheel', [0.7, 1.05, 4.0], [-0.75, -0.55, 0.0], 44);
await shot('16a-upper-station-side.png');
await setCamObject('returnWheel', [-4.4, 0.45, 0.85], [-0.75, -0.35, 0.0], 44);
await shot('16b-upper-station-front.png');
await park(0.42);
await setCamGuides(['U-A1', 'U-A2'], [0.0, 0.22, 2.1], [0.0, 0.10, 0.0], 42);
await shot('17a-uphill-guides-lane-a.png');
await setCamGuides(['U-B1', 'U-B2'], [0.0, 0.22, -2.1], [0.0, 0.10, 0.0], 42);
await shot('17b-uphill-guides-lane-b.png');
await setCamGuides(
  ['U-A1', 'U-A2', 'U-B1', 'U-B2'],
  [0.72, 0.66, 1.85],
  [0.05, 0.05, 0.0],
  40,
);
await shot('17c-uphill-guides-oblique.png');
// Close-up of the hauling rope seated in the top groove (orange diagnostic).
await setCamGuides(['U-A1'], [-0.15, 0.55, 0.86], [0.0, 0.09, 0.0], 34);
await shot('17d-uphill-guide-top-contact-normal.png');
await enableDiagnostic();
await shot('17e-uphill-guide-groove-contact-orange.png');
await setCamGuides(
  ['U-A1', 'U-A2', 'U-B1', 'U-B2'],
  [0.72, 0.95, 1.78],
  [0.05, 0.08, 0.0],
  40,
);
await shot('17f-uphill-guides-both-lanes-orange.png');
await disableDiagnostic();
await setCamGuides(
  ['U-B1', 'U-B2'],
  [0.25, 0.55, -0.92],
  [0.0, 0.09, 0.0],
  34,
);
await shot('17g-uphill-guides-lane-b-closeup.png');
await park(0.42);
await preset('downhillRouting');
await shot('18-downhill-routing-over-under.png');
await setCamGuides(['D-A1', 'D-A2'], [0.25, 0.62, 2.9], [-0.48, 0.0, 0.0], 42);
await shot('18a-downhill-over-under-normal.png');
await enableDiagnostic();
await shot('18b-downhill-over-under-orange.png');
await disableDiagnostic();
await park(0.42);
await preset('uphillRouting');
await shot('19-uphill-routing.png');
// 15 — complete ropeway overview.
await preset('overview');
await shot('15-complete-ropeway-overview.png');

// Matching-camera reconstruction for the side-by-side reference comparison.
// The reference is a near-side view: full red wheel circles above twin bogie
// boxes, lowered haul clamps at left/right, triangular suspension and bucket.
await view('00-reconstruction-matchcamera.png', 0, 0.36, [0.02, 0.08, 2.02], [0.0, -0.39, 0.0], 40);

// Diagnostic colour check (runtime material override only, not saved):
// moving hauling rope orange, stationary track ropes black, original red
// trolley wheels and clamps. Lane-A upper guide side view and carrier view.
await park(0.42);
await enableDiagnostic();
await setCamGuides(['U-A1', 'U-A2'], [0.0, 0.22, 2.1], [0.0, 0.10, 0.0], 42);
await shot('20-diagnostic-haul-rope-orange-lane-a.png');
await park(0.36);
await setCam(0, [0.02, 0.08, 2.02], [0.0, -0.39, 0.0], 40);
await shot('21-diagnostic-haul-rope-orange-carrier.png');
await disableDiagnostic();

// Lane isolation views: hide the opposite carrier and its fixed track rope.
await isolateLane('A');
await view('22-isolate-lane-a.png', 0, 0.42, [0.16, 0.0, 2.2], [0.0, -0.15, 0.0], 42);
await isolateLane('B');
await view('23-isolate-lane-b.png', 1, 0.42, [0.16, 0.0, -2.2], [0.0, -0.15, 0.0], 42);
await showBothLanes();
await park(0.42);

// Runtime renderer statistics (SwiftShader; geometry/scene counts only).
const stats = await evaluate(`(() => {
  const v = window.ropewayViewer;
  const info = v.renderer.info;
  return {
    calls: info.render.calls,
    triangles: info.render.triangles,
    lines: info.render.lines,
    points: info.render.points,
    geometries: info.memory.geometries,
    textures: info.memory.textures,
    programs: info.programs ? info.programs.length : null,
    pixelRatio: v.renderer.getPixelRatio(),
    canvas: [v.renderer.domElement.width, v.renderer.domElement.height],
    carriers: v.ropeway.carriers.length,
  };
})()`);
console.log('\n> Renderer stats', JSON.stringify(stats));
check('no-console-errors', consoleLines.filter((l) => /\[error\]|\[exception\]/.test(l)).length === 0, consoleLines.slice(0, 3).join(' | '));
check('two-shared-carriers', stats.carriers === 2);
check('geometry-texture-counts', stats.geometries > 100 && stats.textures > 10, `geometries=${stats.geometries}, textures=${stats.textures}`);

writeFileSync(join(OUT, 'mandatory-qa.json'), JSON.stringify({ base: BASE, gates, stats, consoleLines }, null, 2));
const failed = gates.filter((g) => !g.ok);
console.log(`\nMANDATORY QA: ${gates.length - failed.length}/${gates.length} checks passed`);
for (const f of failed) console.log('  FAILED: ' + f.name);
ws.close();
edge.kill();
process.exit(failed.length ? 1 : 0);
