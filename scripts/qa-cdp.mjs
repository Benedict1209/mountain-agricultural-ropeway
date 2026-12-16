/**
 * Browser smoke test driven through the Chrome DevTools Protocol against a
 * running dev/preview server using headless Edge (SwiftShader WebGL).
 *
 *   node scripts/qa-cdp.mjs [url] [outDir]      (outDir defaults to docs/screenshots)
 *
 * It clicks the real HUD buttons, reads back the simulation state and the
 * viewer's scene objects, and saves screenshots. No Playwright needed.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const URL = process.argv[2] ?? 'http://localhost:5180/';
const OUT = process.argv[3] ?? 'docs/screenshots';
const EDGE =
  process.env.EDGE_PATH ??
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9333;
const profile = join(tmpdir(), 'ropeway-qa-profile');
try { rmSync(profile, { recursive: true, force: true }); } catch {}
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

async function getTarget() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch {}
    await sleep(250);
  }
  throw new Error('Edge DevTools not reachable');
}

const target = await getTarget();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.addEventListener('open', res, { once: true });
  ws.addEventListener('error', rej, { once: true });
});

let seq = 0;
const pending = new Map();
const consoleLines = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  } else if (msg.method === 'Runtime.consoleAPICalled') {
    consoleLines.push(
      `[${msg.params.type}] ` + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '),
    );
  } else if (msg.method === 'Runtime.exceptionThrown') {
    consoleLines.push('[exception] ' + (msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text));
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
  writeFileSync(join(OUT, name), Buffer.from(r.data, 'base64'));
  console.log('  shot', join(OUT, name));
};

// Wait for real rendered frames (SwiftShader can take ~0.5-1 s per frame, so
// wall-clock sleeps are not a reliable way to wait for a HUD repaint).
const waitFrames = (n = 2) =>
  evaluate(`new Promise((resolve) => {
    const v = window.ropewayViewer;
    const start = v.renderer.info.render.frame;
    let guard = 0;
    const check = () => {
      if (v.renderer.info.render.frame - start >= ${n} || ++guard > 600) resolve(v.renderer.info.render.frame - start);
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  })`);

await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: URL });

// Wait for the viewer to boot and the first frames to render.
let ready = false;
for (let i = 0; i < 120; i++) {
  await sleep(250);
  ready = await evaluate('Boolean(window.ropewayViewer && window.ropewayViewer.renderer.info.render.frame > 3)');
  if (ready) break;
}
if (!ready) {
  console.log(consoleLines.join('\n'));
  throw new Error('Viewer did not become ready');
}
await sleep(1200);

const peek = () =>
  evaluate(`(() => {
    const v = window.ropewayViewer;
    const s = v.sim.state;
    const deg = 180 / Math.PI;
    return {
      state: s.phase, direction: s.direction, position: s.s,
      travel: v.sim.travelLength, speed: s.v, bullAngle: s.bullAngle,
      trips: s.tripCount, brake: s.brakeEngaged, estop: s.estopLatched,
      message: s.message, ropeTravel: s.ropeTravel, autoStage: s.autoStage,
      swing: s.swingAngle, speedScale: s.speedScale,
      mode: v.mode, quality: v.quality,
      preset: v.currentPreset, calls: v.renderer.info.render.calls,
      tris: v.renderer.info.render.triangles,
      hudState: document.getElementById('ro-state')?.textContent ?? null,
      hudPosition: document.getElementById('ro-position-m')?.textContent ?? null,
      hudRpm: document.getElementById('ro-bull-rpm')?.textContent ?? null,
      bullAngleDeg: s.bullAngle * deg,
      trolleyWheelAngle: s.trolleyWheelAngle,
    };
  })()`);

const report = [];
const record = async (label) => {
  const p = await peek();
  report.push({ label, ...p });
  console.log(
    `${label.padEnd(26)} phase=${p.state} dir=${p.direction} s=${p.position.toFixed(3)}/${p.travel.toFixed(2)} m  v=${p.speed.toFixed(2)} m/s  bullAngle=${p.bullAngle.toFixed(2)} rad  hudRpm=${p.hudRpm}  trips=${p.trips}  brake=${p.brake} estop=${p.estop} auto=${p.autoStage}  mode=${p.mode}  hud="${p.hudState}"`,
  );
  return p;
};

const click = (selector) =>
  evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) throw new Error('missing ' + ${JSON.stringify(selector)}); el.click(); return true; })()`);

// Identify controls by visible label.
const clickLabel = (label) =>
  evaluate(`(() => {
    const want = ${JSON.stringify(label.toLowerCase())};
    const btns = [...document.querySelectorAll('button')];
    const b =
      btns.find(x => x.textContent.trim().toLowerCase() === want && !x.disabled) ||
      btns.find(x => x.textContent.trim().toLowerCase().startsWith(want) && !x.disabled);
    if (!b) throw new Error('button not found: ' + want + ' have: ' + btns.map(x => JSON.stringify(x.textContent.trim()) + (x.disabled ? '(disabled)' : '')).join(', '));
    b.click(); return b.textContent.trim();
  })()`);

const idle = await record('initial');
await shot('01-overview-idle.png');

// Commands that make no sense (downhill while parked at the lower stop) must
// leave the state untouched and explain themselves in the HUD message.
console.log('\n> Invalid command guard');
await evaluate(`window.ropewayViewer.sim.dispatch({ kind: 'downhill' })`);
await waitFrames(2);
const invalid = await record('downhill at lower stop (ignored)');
const invalidHudMessage = await evaluate(`document.getElementById('ro-message').textContent`);
const invalidOk =
  invalid.state === 'IDLE' &&
  invalid.position === 0 &&
  invalid.speed === 0 &&
  invalid.trips === 0 &&
  invalid.brake === true &&
  String(invalid.message).includes('already at the lower terminal') &&
  invalidHudMessage === invalid.message;
console.log('  invalid command ignored:', invalidOk, ' message:', JSON.stringify(invalidHudMessage));

// Software WebGL runs at a few frames per second, so the deterministic
// simulation step is advanced directly for travel tests after the real
// animation loop has been shown to move the drive on its own.
const advance = (seconds) =>
  evaluate(`(() => { const v = window.ropewayViewer; const n = Math.ceil(${seconds} / 0.02); for (let i = 0; i < n; i++) v.sim.update(0.02); return v.sim.state.s; })()`);

console.log('\n> Start');
await clickLabel('Start');
await sleep(2200);
await waitFrames(2);
await record('after Start (real loop)');
await shot('02-uphill-running.png');

// Rope/flow texture must have moved, track rope must not.
const flow0 = await evaluate(`(() => {
  const v = window.ropewayViewer;
  const haul = v.ropeway.group.getObjectByName('haul-rope');
  const track = v.ropeway.group.getObjectByName('track-rope');
  return { haulOffset: haul.material.map.offset.x, trackHasMap: Boolean(track.material.map), trackOffset: track.material.map ? track.material.map.offset.x : null };
})()`);
await advance(4.5);
await waitFrames(2);
await record('uphill +4.5s sim');
const flow1 = await evaluate(`(() => {
  const v = window.ropewayViewer;
  const haul = v.ropeway.group.getObjectByName('haul-rope');
  const track = v.ropeway.group.getObjectByName('track-rope');
  const wheels = ['bull-wheel', 'return-wheel', 'guide-sheave-a', 'guide-sheave-b'];
  const localY = (o) => {
    const { x, y, z, w } = o.quaternion;
    return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)].map(n => Number(n.toFixed(4)));
  };
  return {
    sim: { bullAngle: v.sim.state.bullAngle, returnAngle: v.sim.state.returnAngle, guideAngle: v.sim.state.guideAngle, motorAngle: v.sim.state.motorAngle },
    wheelAxes: Object.fromEntries(wheels.map(n => [n, localY(v.ropeway.group.getObjectByName(n))])),
    trolleyS: v.ropeway.trolley.position.toArray().map(n => Number(n.toFixed(3))),
    hangerRotZ: Number(v.ropeway.hanger.rotation.z.toFixed(4)),
    haulOffset: haul.material.map.offset.x,
  };
})()`);
const flow = { before: flow0, running: flow1 };
console.log('rope flow', JSON.stringify(flow));
await shot('03-uphill-mid.png');

const movingPhase = (ph) => ph === 'MOVING_UP' || ph === 'MOVING_DOWN' || ph === 'ACCEL_UP' || ph === 'ACCEL_DOWN' || ph === 'DECEL_UP' || ph === 'DECEL_DOWN';

// Speed preset 4x then run to the upper terminal: expect exact stop.
console.log('\n> 4x speed, run to auto-stop');
await click('[data-speed="4"]');
await waitFrames(2);
await record('4x selected');
await advance(4);
await waitFrames(2);
await record('4x +4s sim');
await advance(30);
await waitFrames(2);
const upper = await record('upper arrival');
await shot('04-upper-arrival.png');
console.log('  stopped exactly at travel end:', Math.abs(upper.position - upper.travel) < 1e-4, ' trips:', upper.trips, ' brake:', upper.brake, ' hud:', upper.hudState);

console.log('\n> Downhill');
await clickLabel('Downhill');
await advance(40);
await waitFrames(2);
const lower = await record('lower arrival');
await shot('05-lower-return.png');
console.log('  stopped exactly at lower end:', Math.abs(lower.position) < 1e-4, ' trips:', lower.trips, ' brake:', lower.brake, ' hud:', lower.hudState);

console.log('\n> E-stop latching');
await clickLabel('Uphill');
await advance(2.5);
await waitFrames(2);
const beforeEstop = await record('uphill again');
await clickLabel('Emergency stop');
await advance(1.6);
await waitFrames(2);
const estop = await record('after E-stop settled');
// The HUD must disable the drive buttons while latched, and even commands
// pushed straight into the controller (bypassing the HUD) must be ignored.
const disabledWhileLatched = await evaluate(`['btn-start','btn-up','btn-down','btn-stop','btn-auto'].map(id => [id, document.getElementById(id).disabled])`);
await evaluate(`(() => { const sim = window.ropewayViewer.sim; sim.dispatch({ kind: 'uphill' }); sim.dispatch({ kind: 'start' }); return true; })()`);
await advance(3);
await waitFrames(2);
const latched = await record('Uphill+Start while latched');
await shot('06-estop.png');
const latchHolds =
  disabledWhileLatched.every(([, d]) => d === true) &&
  estop.state === 'ESTOP' &&
  estop.speed === 0 &&
  estop.brake === true &&
  estop.estop === true &&
  estop.position < beforeEstop.position + 0.6 &&
  latched.state === 'ESTOP' &&
  latched.position === estop.position &&
  latched.speed === 0 &&
  latched.trips === estop.trips &&
  latched.estop === true &&
  latched.hudState === 'Emergency stop';
console.log('  e-stop latching holds:', latchHolds, ' settled at s=', estop.position.toFixed(3), ' estop HUD:', estop.hudState);

console.log('\n> Reset');
await clickLabel('Safety reset');
await waitFrames(2);
const afterReset = await record('after Safety reset');
console.log('  reset cleared latch:', afterReset.state === 'STOPPED' && afterReset.estop === false && afterReset.brake === true && afterReset.hudState === 'Stopped');

console.log('\n> Component inspector (engineering registry)');
await clickLabel('Drive bull wheel (traction sheave)');
await waitFrames(3);
const inspector = await evaluate(`(() => {
  const g = (id) => document.getElementById(id);
  const spec = [...document.querySelectorAll('#info-spec > div')].map(d => d.querySelector('dt')?.textContent ?? '');
  return {
    name: g('info-name').textContent,
    category: g('info-category').textContent,
    purpose: g('info-purpose').textContent,
    note: g('info-note').textContent,
    status: g('info-status').textContent,
    klass: g('info-class').textContent,
    specRows: spec,
    focusHidden: g('info-focus').hidden,
    activeListButtons: document.querySelectorAll('#component-list button.active').length,
    preset: window.ropewayViewer.currentPreset,
    highlighted: window.ropewayViewer.highlightedComponent,
  };
})()`);
const inspectorOk =
  inspector.name.startsWith('Drive bull wheel') &&
  inspector.category.includes('BOM: mechanical') &&
  inspector.purpose.includes('friction') &&
  inspector.note.length > 20 &&
  inspector.status === 'Modelled in 3D' &&
  inspector.klass.includes('ILL') &&
  inspector.specRows.includes('How it works') &&
  inspector.specRows.includes('Budget allowance') &&
  inspector.specRows.includes('Validation still required') &&
  inspector.focusHidden === false &&
  inspector.activeListButtons === 1 &&
  inspector.preset === 'bull' &&
  inspector.highlighted === 'bull-wheel';
console.log('  inspector card:', JSON.stringify({ name: inspector.name, category: inspector.category, status: inspector.status, rows: inspector.specRows.length, preset: inspector.preset, highlighted: inspector.highlighted }), ' ok:', inspectorOk);
await shot('06b-inspector-bull-wheel.png');

console.log('\n> Phase 2: searchable directory');
const setSearch = (value) =>
  evaluate(`(() => { const el = document.getElementById('dir-search'); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('input')); return document.querySelectorAll('#component-list button').length; })()`);
const searchEmergency = await setSearch('emergency');
const emergencyNames = await evaluate(`[...document.querySelectorAll('#component-list button .name')].map(n => n.textContent)`);
const searchCopper = await setSearch('copper');
const setSearchRes = { searchEmergency, emergencyNames, searchCopper };await setSearch('limit switch');
const fuzzyCount = await evaluate(`document.querySelectorAll('#component-list button').length`);
await setSearch('');
const categoryFilter = await evaluate(`(() => { const sel = document.getElementById('dir-category'); sel.value = 'Electrical & safety'; sel.dispatchEvent(new Event('change')); const n = document.querySelectorAll('#component-list button').length; const all = [...document.querySelectorAll('#component-list button .cat')].map(c => c.textContent); sel.value = ''; sel.dispatchEvent(new Event('change')); return { n, all, restored: document.querySelectorAll('#component-list button').length }; })()`);
const directoryOk =
  searchEmergency >= 1 && emergencyNames.some((n) => n.toLowerCase().includes('emergency')) &&
  searchCopper >= 1 &&
  fuzzyCount >= 1 &&
  categoryFilter.n >= 3 &&
  categoryFilter.all.every((c) => c === 'electrical' || c === 'safety') &&
  categoryFilter.restored > 30;
console.log('  directory search/filter:', JSON.stringify(setSearchRes), ' fuzzy:', fuzzyCount, ' category:', JSON.stringify(categoryFilter), ' ok:', directoryOk);

console.log('\n> Phase 2: BOM browser');
await clickLabel('BOM');
await sleep(400);
const bom = await evaluate(`(() => ({
  open: !document.getElementById('bom-modal').hidden,
  cats: document.querySelectorAll('.bom-cat').length,
  summary: document.getElementById('bom-summary').textContent.replace(/\\s+/g, ' ').trim(),
  status: document.querySelectorAll('.bom-status').length,
}))()`);
const bomOk = bom.open && bom.cats === 10 && bom.summary.includes('₹9.00 L') && bom.summary.includes('₹9.50 L') && bom.summary.includes('₹10.00 L') && bom.status >= 10;
console.log('  BOM modal:', JSON.stringify(bom), ' ok:', bomOk);
await shot('11-bom-browser.png');
await evaluate(`document.querySelector('#bom-modal [data-close]').click()`);
await sleep(200);

console.log('\n> Phase 2: Working principle tour');
await clickLabel('Next');
await waitFrames(3);
const principle1 = await evaluate(`(() => ({
  count: document.getElementById('principle-count').textContent,
  title: document.getElementById('principle-title').textContent,
  caption: document.getElementById('principle-caption').textContent,
  mode: window.ropewayViewer.mode,
  preset: window.ropewayViewer.currentPreset,
  highlighted: window.ropewayViewer.highlightedComponent,
  activeDot: [...document.querySelectorAll('#principle-dots button')].findIndex(b => b.classList.contains('active')),
}))()`);
await shot('12-principle-step1.png');
// Walk to the last step with repeated Next clicks.
for (let i = 0; i < 7; i++) await clickLabel('Next');
await waitFrames(3);
const principle8 = await evaluate(`(() => ({
  count: document.getElementById('principle-count').textContent,
  title: document.getElementById('principle-title').textContent,
  nextDisabled: document.getElementById('principle-next').disabled,
  activeDot: [...document.querySelectorAll('#principle-dots button')].findIndex(b => b.classList.contains('active')),
}))()`);
await shot('13-principle-step8.png');
await clickLabel('Exit');
await waitFrames(2);
const principleExit = await evaluate(`(() => ({ mode: window.ropewayViewer.mode, count: document.getElementById('principle-count').textContent }))()`);
const principleOk =
  principle1.count === 'Step 1 of 8' &&
  principle1.title.includes('Motor') &&
  principle1.mode === 'principle' &&
  principle1.preset === 'motor' &&
  principle1.activeDot === 0 &&
  principle8.count === 'Step 8 of 8' &&
  principle8.nextDisabled === true &&
  principle8.activeDot === 7 &&
  principleExit.mode === 'realistic';
console.log('  principle tour:', JSON.stringify({ principle1: { count: principle1.count, title: principle1.title, preset: principle1.preset }, principle8, principleExit }), ' ok:', principleOk);

console.log('\n> Phase 2: dimensions mode + exploded view + isolate');
await clickLabel('Dimensions');
await waitFrames(3);
const dims = await evaluate(`({ mode: window.ropewayViewer.mode, dimVisible: window.ropewayViewer.dimensionGroup.visible })`);
await shot('14-dimensions.png');
await clickLabel('Realistic');
const explode = await evaluate(`(() => { const el = document.getElementById('explode-range'); el.value = '60'; el.dispatchEvent(new Event('input')); return { pct: document.getElementById('explode-value').textContent, t: window.ropewayViewer.explode }; })()`);
await waitFrames(3);
await shot('15-exploded.png');
await evaluate(`(() => { const el = document.getElementById('explode-range'); el.value = '0'; el.dispatchEvent(new Event('input')); return true; })()`);
const explodeRestored = await evaluate(`window.ropewayViewer.explode`);
await clickLabel('Isolate (hide mountain)');
await waitFrames(2);
const isolate = await evaluate(`({ isolated: window.ropewayViewer.isolated, label: document.getElementById('btn-isolate').textContent.trim() })`);
await shot('16-isolate.png');
await clickLabel('Isolate: mountain hidden');
const isolateBack = await evaluate(`window.ropewayViewer.isolated`);
const assemblyOk = dims.mode === 'dimensions' && dims.dimVisible === true && explode.t === 0.6 && explodeRestored === 0 && isolate.isolated === true && isolateBack === false;
console.log('  assembly tools:', JSON.stringify({ dims, explode, explodeRestored, isolate, isolateBack }), ' ok:', assemblyOk);

console.log('\n> Phase 2: extra presets + home / reset demo');
const extraPresets = [];
for (const name of ['Isometric', 'Front elevation', 'Side elevation', 'Return wheel', 'Cargo close-up', 'Terminations']) {
  await clickLabel(name);
  await waitFrames(2);
  extraPresets.push(await evaluate(`window.ropewayViewer.currentPreset`));
}
await shot('17-preset-terminations.png');
const extraPresetsOk = extraPresets.join(',') === 'isometric,front,side,return,cargo,terminations';
console.log('  extra presets:', extraPresets.join(','), ' ok:', extraPresetsOk);

// Return to home travels the carrier down from wherever it is.
await evaluate(`(() => { const v = window.ropewayViewer; if (v.sim.state.s < 1) { v.sim.dispatch({ kind: 'start' }); v.sim.dispatch({ kind: 'uphill' }); } return v.sim.state.s; })()`);
await advance(8);
const beforeHome = await record('before Return to home');
await clickLabel('Return to home');
await advance(45);
await waitFrames(2);
const afterHome = await record('after Return to home');
const homeOk = afterHome.position < 1e-4 && afterHome.brake === true;
console.log('  return to home:', homeOk, ' s:', beforeHome.position.toFixed(2), '->', afterHome.position.toFixed(3));

// Reset demo restores the complete initial state.
await evaluate(`(() => { const v = window.ropewayViewer; v.sim.dispatch({ kind: 'speed', scale: 4 }); v.sim.dispatch({ kind: 'start' }); v.sim.dispatch({ kind: 'uphill' }); return true; })()`);
await advance(6);
const beforeDemoReset = await record('before Reset demo');
await clickLabel('Reset demo');
await waitFrames(2);
const afterDemoReset = await record('after Reset demo');
const demoResetOk =
  afterDemoReset.position === 0 &&
  afterDemoReset.state === 'IDLE' &&
  afterDemoReset.speedScale === 1 &&
  afterDemoReset.trips === 0 &&
  beforeDemoReset.speedScale === 4;
console.log('  reset demo:', demoResetOk, JSON.stringify({ before: { s: beforeDemoReset.position, scale: beforeDemoReset.speedScale }, after: { s: afterDemoReset.position, state: afterDemoReset.state, scale: afterDemoReset.speedScale } }));


console.log('\n> Presets + modes');
for (const name of ['Mountain', 'Lower station', 'Upper station', 'Motor / gearbox', 'Bull wheel', 'Guide sheaves', 'Trolley / hanger', 'Follow carrier', 'Top / site plan', 'Overview']) {
  await clickLabel(name);
  await waitFrames(3);
  await record(`preset: ${name}`);
  if (['Mountain', 'Lower station', 'Upper station', 'Motor / gearbox', 'Bull wheel', 'Guide sheaves', 'Trolley / hanger', 'Follow carrier', 'Top / site plan'].includes(name)) {
    await shot(`07-preset-${name.replace(/[^a-z]+/gi, '-').toLowerCase()}.png`);
  }
}

// Keyboard shortcuts go through the same command path as the HUD buttons.
console.log('\n> Keyboard shortcuts');
const pressKey = async (k, code, vk) => {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
};
await pressKey('t', 'KeyT', 84);
await waitFrames(2);
const keyModeOn = await evaluate('window.ropewayViewer.mode');
await pressKey('t', 'KeyT', 84);
await waitFrames(2);
const keyModeOff = await evaluate('window.ropewayViewer.mode');
await pressKey('3', 'Digit3', 51);
await waitFrames(3);
const keyPreset = await evaluate(`(() => ({ preset: window.ropewayViewer.currentPreset, active: document.querySelector('#view-grid [data-preset].active')?.dataset.preset ?? null }))()`);
const keyboardOk = keyModeOn === 'technical' && keyModeOff === 'realistic' && keyPreset.preset === 'lower' && keyPreset.active === 'lower';
console.log('  T toggled mode:', keyModeOn, '->', keyModeOff, '| key 3 preset:', JSON.stringify(keyPreset), ' ok:', keyboardOk);
await clickLabel('Overview');
await waitFrames(3);

// Real pointer interaction through the DevTools input pipeline: drag to orbit
// and wheel to zoom on the canvas, away from the HUD panels.
console.log('\n> Orbit / zoom input');
const cam = () =>
  evaluate(`(() => { const c = window.ropewayViewer.camera; const t = window.ropewayViewer.controls.target; return { pos: c.position.toArray().map(n => Number(n.toFixed(3))), target: t.toArray().map(n => Number(n.toFixed(3))), dist: Number(c.position.distanceTo(t).toFixed(3)), preset: window.ropewayViewer.currentPreset }; })()`);
const cam0 = await cam();
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 800, y: 480, button: 'left', buttons: 1, clickCount: 1 });
for (let i = 1; i <= 8; i++) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 800 + i * 14, y: 480 - i * 5, button: 'left', buttons: 1 });
}
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 912, y: 440, button: 'left', buttons: 0, clickCount: 1 });
await waitFrames(4);
const camAfterDrag = await cam();
await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 800, y: 480, deltaX: 0, deltaY: -360 });
await waitFrames(4);
const camAfterZoom = await cam();
// Right-button drag pans the camera and its orbit target together.
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 800, y: 480, button: 'right', buttons: 2, clickCount: 1 });
for (let i = 1; i <= 6; i++) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 800 - i * 12, y: 480 + i * 4, button: 'right', buttons: 2 });
}
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 728, y: 504, button: 'right', buttons: 0, clickCount: 1 });
await waitFrames(4);
const camAfterPan = await cam();
const orbitTest = {
  before: cam0,
  afterDrag: camAfterDrag,
  afterZoom: camAfterZoom,
  afterPan: camAfterPan,
  dragMoved: Math.hypot(...cam0.pos.map((v, i) => v - camAfterDrag.pos[i])) > 0.1,
  zoomChangedDistance: Math.abs(camAfterZoom.dist - camAfterDrag.dist) > 0.05,
  panMovedTarget: Math.hypot(...camAfterZoom.target.map((v, i) => v - camAfterPan.target[i])) > 0.05,
};
console.log('  orbit drag moved camera:', orbitTest.dragMoved, ' zoom changed distance:', orbitTest.zoomChangedDistance, ' pan moved target:', orbitTest.panMovedTarget);
console.log('  cam before:', JSON.stringify(cam0), '\n  after drag:', JSON.stringify(camAfterDrag), '\n  after zoom:', JSON.stringify(camAfterZoom), '\n  after pan: ', JSON.stringify(camAfterPan));
await shot('07-preset-orbit-drag.png');
// Restore a deterministic view for the remaining checks.
await clickLabel('Overview');
await waitFrames(3);

console.log('\n> Technical mode');
await clickLabel('Technical');
await waitFrames(3);
await record('technical');
await shot('08-technical.png');
await clickLabel('Realistic');
await waitFrames(2);

console.log('\n> Auto demo');
await clickLabel('Auto demonstration');
await advance(8);
await waitFrames(2);
const auto1 = await record('auto demo +8s sim');
await advance(45);
await waitFrames(2);
const auto2 = await record('auto demo +53s sim');
await shot('09-auto-demo.png');
await clickLabel('Auto demonstration');
await waitFrames(2);
const autoOff = await record('auto demo switched off');
console.log('  auto demo progressed:', auto1.autoStage, '->', auto2.autoStage, ' trips:', auto1.trips, '->', auto2.trips, ' off:', autoOff.autoStage);

console.log('\n> Notes modal');
await clickLabel('Notes');
await sleep(500);
const modalOpen = await evaluate(`!document.getElementById('modal').hidden`);
console.log('  modal open:', modalOpen);
await shot('10-notes.png');
await evaluate(`document.querySelector('[data-close]').click()`);

writeFileSync(
  join(OUT, 'report.json'),
  JSON.stringify(
    {
      report,
      flow,
      latchHolds,
      inspector,
      inspectorOk,
      invalidOk,
      keyboard: { keyModeOn, keyModeOff, keyPreset, keyboardOk },
      orbitTest,
      modalOpen,
      phase2: {
        directoryOk,
        search: setSearchRes,
        fuzzyCount,
        categoryFilter,
        bom,
        bomOk,
        principleOk,
        principle1,
        principle8,
        principleExit,
        assemblyOk,
        dims,
        explode,
        explodeRestored,
        isolate,
        isolateBack,
        extraPresets,
        extraPresetsOk,
        homeOk,
        demoResetOk,
      },
      consoleLines,
    },
    null,
    2,
  ),
);
console.log('\nconsole lines:', consoleLines.length);
if (consoleLines.length) console.log(consoleLines.slice(0, 30).join('\n'));

ws.close();
edge.kill();
process.exit(0);
