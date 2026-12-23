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

// A gate accumulator, not a log: the process exits non-zero if anything fails.
const gates = [];
const check = (name, ok, detail) => {
  const pass = Boolean(ok);
  gates.push({ name, ok: pass, detail: detail ?? null });
  console.log(`  ${pass ? 'PASS' : 'FAIL'} ${name}${detail == null ? '' : ` (${detail})`}`);
  return pass;
};
const finish = () => {
  const failed = gates.filter((g) => !g.ok);
  console.log(`\nQA GATE: ${gates.length - failed.length}/${gates.length} checks passed`);
  for (const f of failed) console.log(`  FAILED: ${f.name}`);
  return failed.length === 0 ? 0 : 1;
};

// `--self-test` proves the harness can fail, without needing a running server.
if (process.argv.includes('--self-test')) {
  check('self-test-injected-failure', false, 'deliberate failure');
  process.exit(finish());
}

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const URL = args[0] ?? 'http://localhost:5180/';
const OUT = args[1] ?? 'docs/screenshots';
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
      state: s.phase, direction: s.direction, position: s.s, positionB: s.sB,
      travel: v.sim.travelLength, speed: s.v, bullAngle: s.bullAngle,
      trips: s.tripCount, brake: s.brakeEngaged, estop: s.estopLatched,
      overspeedLatched: s.overspeedLatched, overspeedTripCount: s.overspeedTripCount,
      faultInjection: s.faultInjection,
      message: s.message, ropeTravel: s.ropeTravel, autoStage: s.autoStage,
      swing: s.swingAngle, swingB: s.swingAngleB, speedScale: s.speedScale,
      mode: v.mode, quality: v.quality,
      preset: v.currentPreset, calls: v.renderer.info.render.calls,
      tris: v.renderer.info.render.triangles,
      hudState: document.getElementById('ro-state')?.textContent ?? null,
      hudPosition: document.getElementById('ro-position-m')?.textContent ?? null,
      hudPositionB: document.getElementById('ro-position-b-m')?.textContent ?? null,
      hudOverspeed: document.getElementById('ro-overspeed')?.textContent ?? null,
      hudCartAStatus: document.getElementById('ro-cart-a-status')?.textContent ?? null,
      hudCartBStatus: document.getElementById('ro-cart-b-status')?.textContent ?? null,
      hudRpm: document.getElementById('ro-bull-rpm')?.textContent ?? null,
      bullAngleDeg: s.bullAngle * deg,
      trolleyWheelAngle: s.trolleyWheelAngle,
      trolleyWheelAngleB: s.trolleyWheelAngleB,
    };
  })()`);

const report = [];
const record = async (label) => {
  const p = await peek();
  report.push({ label, ...p });
  console.log(
    `${label.padEnd(26)} phase=${p.state} dir=${p.direction} sA=${p.position.toFixed(3)} sB=${p.positionB.toFixed(3)}/${p.travel.toFixed(2)} m  v=${p.speed.toFixed(2)} m/s  bullAngle=${p.bullAngle.toFixed(2)} rad  hudRpm=${p.hudRpm}  trips=${p.trips}  ovTrips=${p.overspeedTripCount}  brake=${p.brake} estop=${p.estop} ov=${p.overspeedLatched} auto=${p.autoStage}  mode=${p.mode}  hud="${p.hudState}"`,
  );
  return p;
};

const click = (selector) =>
  evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) throw new Error('missing ' + ${JSON.stringify(selector)}); el.click(); return true; })()`);

const ovControlsDisabled = (rows) => rows.every(([, disabled]) => disabled === true);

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

// Rope/flow texture must have moved, both stationary track ropes must not.
const flow0 = await evaluate(`(() => {
  const v = window.ropewayViewer;
  const haul = v.ropeway.group.getObjectByName('haul-rope');
  const track = v.ropeway.group.getObjectByName('track-rope');
  const trackB = v.ropeway.group.getObjectByName('track-rope-b');
  return {
    haulOffset: haul.material.map.offset.x,
    trackHasMap: Boolean(track.material.map),
    trackOffset: track.material.map ? track.material.map.offset.x : null,
    trackBPresent: Boolean(trackB),
    trackBHasMap: Boolean(trackB && trackB.material.map),
    trackBOffset: trackB && trackB.material.map ? trackB.material.map.offset.x : null,
    trackBSeparateGeometry: Boolean(trackB && trackB.geometry !== track.geometry),
    trolleyS: v.ropeway.trolley.position.toArray().map(n => Number(n.toFixed(3))),
    trolleyBS: v.ropeway.trolleyB.position.toArray().map(n => Number(n.toFixed(3))),
    wheelAngleA: v.sim.state.trolleyWheelAngle,
    wheelAngleB: v.sim.state.trolleyWheelAngleB,
    guideQuats: Object.fromEntries(v.ropeway.guideRigs.map(r => [r.id, r.wheel.quaternion.toArray().map(n => Number(n.toFixed(4)))])),
    supportQuats: Object.fromEntries(v.ropeway.guideRigs.map(r => [r.id, r.support.quaternion.toArray().map(n => Number(n.toFixed(4)))])),
    supportPositions: Object.fromEntries(v.ropeway.guideRigs.map(r => [r.id, r.support.position.toArray().map(n => Number(n.toFixed(4)))])),
  };
})()`);
await advance(4.5);
await waitFrames(2);
await record('uphill +4.5s sim');
const flow1 = await evaluate(`(() => {
  const v = window.ropewayViewer;
  const haul = v.ropeway.group.getObjectByName('haul-rope');
  const track = v.ropeway.group.getObjectByName('track-rope');
  const trackB = v.ropeway.group.getObjectByName('track-rope-b');
  const wheels = ['bull-wheel', 'return-wheel', ...v.ropeway.guideRigs.map(r => r.wheel.name)];
  const localY = (o) => {
    const { x, y, z, w } = o.quaternion;
    return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)].map(n => Number(n.toFixed(4)));
  };
  return {
    sim: { bullAngle: v.sim.state.bullAngle, returnAngle: v.sim.state.returnAngle, guideAngle: v.sim.state.guideAngle, motorAngle: v.sim.state.motorAngle, ropeTravel: v.sim.state.ropeTravel },
    wheelAxes: Object.fromEntries(wheels.map(n => [n, localY(v.ropeway.group.getObjectByName(n))])),
    guideAngles: Object.fromEntries(Object.entries(v.sim.state.guideAngles).map(([k, a]) => [k, Number(a.toFixed(4))])),
    guideQuats: Object.fromEntries(v.ropeway.guideRigs.map(r => [r.id, r.wheel.quaternion.toArray().map(n => Number(n.toFixed(4)))])),
    supportQuats: Object.fromEntries(v.ropeway.guideRigs.map(r => [r.id, r.support.quaternion.toArray().map(n => Number(n.toFixed(4)))])),
    supportPositions: Object.fromEntries(v.ropeway.guideRigs.map(r => [r.id, r.support.position.toArray().map(n => Number(n.toFixed(4)))])),
    trolleyS: v.ropeway.trolley.position.toArray().map(n => Number(n.toFixed(3))),
    trolleyBS: v.ropeway.trolleyB.position.toArray().map(n => Number(n.toFixed(3))),
    hangerRotZ: Number(v.ropeway.hanger.rotation.z.toFixed(4)),
    hangerBRotZ: Number(v.ropeway.hangerB.rotation.z.toFixed(4)),
    wheelAngleA: v.sim.state.trolleyWheelAngle,
    wheelAngleB: v.sim.state.trolleyWheelAngleB,
    haulOffset: haul.material.map.offset.x,
    trackHasMap: Boolean(track.material.map),
    trackOffset: track.material.map ? track.material.map.offset.x : null,
    trackBHasMap: Boolean(trackB && trackB.material.map),
    trackBOffset: trackB && trackB.material.map ? trackB.material.map.offset.x : null,
  };
})()`);
const flow = { before: flow0, running: flow1 };
console.log('rope flow', JSON.stringify(flow));
const dWheelA = flow1.wheelAngleA - flow0.wheelAngleA;
const dWheelB = flow1.wheelAngleB - flow0.wheelAngleB;
const oppositeWheelSpin = dWheelA * dWheelB < 0;
const guideIds = Object.keys(flow0.guideQuats);
const guideSpun = guideIds.every((id) => flow0.guideQuats[id].join(',') !== flow1.guideQuats[id].join(','));
const supportsStatic = guideIds.every(
  (id) =>
    flow0.supportQuats[id].join(',') === flow1.supportQuats[id].join(',') &&
    flow0.supportPositions[id].join(',') === flow1.supportPositions[id].join(','),
);
const downhillCounterSpin =
  flow1.guideAngles['D-A1'] * flow1.guideAngles['D-A2'] < 0 &&
  flow1.guideAngles['D-B1'] * flow1.guideAngles['D-B2'] < 0;
// Phase 3B 3D routing: bull and return wheels share the working-plane axle
// (about +w, local +Y), while every guide wheel has a vertical axle (ROPE_V,
// scene (0,0,-1), local +Y) so its wrap lies in its own vertical wheel plane.
const bullAxle = flow1.wheelAxes['bull-wheel'];
const returnAxle = flow1.wheelAxes['return-wheel'];
const guideAxles = flow1.wheelAxes['guide-D-A1-wheel'] !== undefined
  ? Object.entries(flow1.wheelAxes).filter(([n]) => n.startsWith('guide-')).map(([, a]) => a)
  : [];
const axesAligned =
  bullAxle.every((v, i) => Math.abs(v - returnAxle[i]) < 1e-3) &&
  Math.abs(bullAxle[1]) > 0.95 &&
  guideAxles.length === 10 &&
  guideAxles.every((a) => Math.abs(a[0]) < 1e-3 && Math.abs(a[1]) < 1e-3 && Math.abs(Math.abs(a[2]) - 1) < 1e-3);
const flowOk =
  flow0.trackHasMap === true &&
  flow0.trackBPresent === true &&
  flow0.trackBHasMap === true &&
  flow0.trackBSeparateGeometry === true &&
  flow1.trackHasMap === true &&
  flow1.trackBHasMap === true &&
  flow0.trackOffset === flow1.trackOffset &&
  flow0.trackBOffset === flow1.trackBOffset &&
  guideSpun &&
  supportsStatic &&
  downhillCounterSpin &&
  axesAligned &&
  Math.hypot(...flow0.trolleyS.map((v, i) => v - flow1.trolleyS[i])) > 0.05 &&
  Math.hypot(...flow0.trolleyBS.map((v, i) => v - flow1.trolleyBS[i])) > 0.05 &&
  oppositeWheelSpin &&
  flow0.haulOffset !== flow1.haulOffset;
console.log(
  '  track A/B stationary, haul flowing, all 10 guides spinning, supports static:',
  flowOk,
  ' wheel dA/dB:',
  dWheelA.toFixed(3),
  dWheelB.toFixed(3),
  ' opposite spin:',
  oppositeWheelSpin,
);
await shot('03-uphill-mid.png');

// Phase 3A/3B: drive to the travel midpoint and inspect both carts on their
// parallel lanes. At the midpoint both carts sit at the same station u, so the
// straight-line distance between them is the lane separation (1.10 m).
console.log('\n> Phase 3A/3B: counterbalanced dual-cart kinematics');
await evaluate(`(() => {
  const v = window.ropewayViewer;
  const half = v.sim.travelLength / 2;
  let guard = 0;
  while (v.sim.state.s < half && guard++ < 5000) v.sim.update(0.02);
  return v.sim.state.s;
})()`);
await waitFrames(2);
const midState = await record('travel midpoint');
const midCart = await evaluate(`(() => {
  const v = window.ropewayViewer;
  const a = v.ropeway.trolley.position;
  const b = v.ropeway.trolleyB.position;
  const d = { x: Number((b.x - a.x).toFixed(3)), y: Number((b.y - a.y).toFixed(3)), z: Number((b.z - a.z).toFixed(3)) };
  return {
    separation: Number(a.distanceTo(b).toFixed(3)),
    delta: d,
    wheelCountA: v.ropeway.trolleyWheels.length,
    wheelCountB: v.ropeway.trolleyWheelsB.length,
    wheelRadiiOk: v.ropeway.trolleyWheels.every(w => w.name.includes('trolley-wheel')),
    retainerA: Boolean(v.ropeway.trolley.getObjectByName('retainer-plate')),
    retainerB: Boolean(v.ropeway.trolleyB.getObjectByName('retainer-plate')),
  };
})()`);
const dualCartOk =
  Math.abs(midState.position + midState.positionB - midState.travel) < 1e-6 &&
  Math.abs(midState.position - midState.travel / 2) < 0.05 &&
  midCart.wheelCountA >= 2 &&
  midCart.wheelCountB >= 2 &&
  midCart.retainerA &&
  midCart.retainerB &&
  midCart.separation > 1.06 &&
  midCart.separation < 1.14 &&
  midState.hudCartAStatus.includes('Uphill') &&
  midState.hudCartBStatus.includes('Downhill') &&
  midState.hudPosition === `${midState.position.toFixed(2)} m` &&
  midState.hudPositionB === `${midState.positionB.toFixed(2)} m`;
console.log(
  '  dual cart at midpoint:', JSON.stringify({ mid: { s: midState.position, sB: midState.positionB, travel: midState.travel }, cart: midCart, hudA: midState.hudCartAStatus, hudB: midState.hudCartBStatus }),
  ' ok:', dualCartOk,
);
await shot('18-dual-cart-midpoint.png');

const movingPhase = (ph) => ph === 'MOVING_UP' || ph === 'MOVING_DOWN' || ph === 'ACCEL_UP' || ph === 'ACCEL_DOWN' || ph === 'DECEL_UP' || ph === 'DECEL_DOWN';

// Speed preset 4x then run to the upper terminal: expect exact stop.
console.log('\n> 4x speed, run to auto-stop');
await click('[data-speed="4"]');
await waitFrames(2);
await record('4x selected');
await advance(4);
await waitFrames(2);
const fourX = await record('4x +4s sim');
const fourXOk = fourX.overspeedLatched === false && fourX.overspeedTripCount === 0;
console.log('  4x time-scale does not trip overspeed supervision:', fourXOk, ' monitoredHud:', await evaluate(`document.getElementById('ro-monitored-speed').textContent`));
await advance(30);
await waitFrames(2);
const upper = await record('upper arrival');
await shot('04-upper-arrival.png');
const upperOk =
  Math.abs(upper.position - upper.travel) < 1e-4 &&
  Math.abs(upper.positionB) < 1e-4 &&
  upper.overspeedTripCount === 0 &&
  upper.speed === 0 &&
  upper.brake === true;
console.log('  stopped exactly at travel end (A upper, B lower):', upperOk, ' trips:', upper.trips, ' brake:', upper.brake, ' hud:', upper.hudState);

console.log('\n> Downhill');
await clickLabel('Downhill');
await advance(40);
await waitFrames(2);
const lower = await record('lower arrival');
await shot('05-lower-return.png');
const lowerOk =
  Math.abs(lower.position) < 1e-4 &&
  Math.abs(lower.positionB - lower.travel) < 1e-4 &&
  lower.overspeedTripCount === 0 &&
  lower.speed === 0 &&
  lower.brake === true;
console.log('  stopped exactly at lower end (A lower, B upper):', lowerOk, ' trips:', lower.trips, ' brake:', lower.brake, ' hud:', lower.hudState);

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
const disabledWhileLatched = await evaluate(`['btn-start','btn-up','btn-down','btn-stop','btn-auto','btn-fault-overspeed'].map(id => [id, document.getElementById(id).disabled])`);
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

console.log('\n> Phase 3A: simulated overspeed protection');
// Run the fault-injection test at 1x so the unscaled threshold is reached in
// ~1.5 s of simulated acceleration.
await click('[data-speed="1"]');
await waitFrames(2);
const ovBefore = await record('before overspeed fault');
// The button injects an unscaled runaway above the 0.375 m/s threshold.
await clickLabel('Simulate overspeed');
// Step to the exact trip frame and stop there. Previously the run advanced
// 1.6 s past the trip, so the screenshot showed a settled machine and the
// assertion `speed >= 0` could never fail.
const tripStep = await evaluate(`(() => {
  const v = window.ropewayViewer;
  let steps = 0;
  while (!v.sim.state.overspeedLatched && steps++ < 600) v.sim.update(0.02);
  // Freeze the simulation clock so the frame survives at active braking speed
  // while the HUD is painted; the harness restores the clock right after the
  // screenshot (the real RAF loop would otherwise brake to rest first).
  window.__realSimUpdate = v.sim.update.bind(v.sim);
  v.sim.update = () => {};
  v.onFrame?.(v.sim.state);
  return { steps, latched: v.sim.state.overspeedLatched, v: v.sim.state.v };
})()`);
await waitFrames(2);
const ovBraking = await record('overspeed tripped / braking');
await shot('19-fault-overspeed-braking.png');
const ovDisabled = await evaluate(`['btn-start','btn-up','btn-down','btn-stop','btn-auto','btn-fault-overspeed'].map(id => [id, document.getElementById(id).disabled])`);
const ovHud = await evaluate(`(() => ({
  state: document.getElementById('ro-state').textContent,
  overspeed: document.getElementById('ro-overspeed').textContent,
  resetDisabled: document.getElementById('btn-reset').disabled,
  live: document.getElementById('live-text').textContent,
}))()`);
await evaluate(`(() => { const v = window.ropewayViewer; v.sim.update = window.__realSimUpdate; delete window.__realSimUpdate; return true; })()`);
await advance(3);
await waitFrames(2);
const ovSettled = await record('overspeed settled / latched');
// Commands pushed straight into the controller while the fault latch is set
// must not move the drive or clear the latch.
await evaluate(`(() => { const sim = window.ropewayViewer.sim; sim.dispatch({ kind: 'uphill' }); sim.dispatch({ kind: 'start' }); return true; })()`);
await advance(2);
await waitFrames(2);
const ovBlocked = await record('commands while fault latched');
await shot('20-fault-overspeed-latched.png');
const overspeedOk =
  ovBefore.overspeedLatched === false &&
  ovBefore.overspeedTripCount === 0 &&
  ovBraking.state === 'FAULT' &&
  ovBraking.overspeedLatched === true &&
  ovBraking.overspeedTripCount === 1 &&
  tripStep.latched === true &&
  ovBraking.speed > 0 &&
  ovBraking.brake === true &&
  ovBraking.hudState?.includes('Overspeed') === true &&
  ovControlsDisabled(ovDisabled) &&
  ovHud.state.includes('Overspeed') &&
  ovHud.overspeed.includes('TRIPPED') &&
  ovHud.resetDisabled === false &&
  ovHud.live === 'OVERSPEED' &&
  ovSettled.state === 'FAULT' &&
  ovSettled.speed === 0 &&
  ovSettled.brake === true &&
  ovSettled.overspeedLatched === true &&
  ovBlocked.state === 'FAULT' &&
  ovBlocked.position === ovSettled.position &&
  ovBlocked.speed === 0 &&
  ovBlocked.overspeedLatched === true &&
  ovBlocked.overspeedTripCount === 1;
console.log('  overspeed trip:', JSON.stringify({ tripped: { state: ovBraking.state, speed: ovBraking.speed, ovTrips: ovBraking.overspeedTripCount, hud: ovHud }, settled: { s: ovSettled.position, speed: ovSettled.speed, latched: ovSettled.overspeedLatched }, blockedPos: ovBlocked.position }), ' ok:', overspeedOk);

await clickLabel('Safety reset');
await waitFrames(2);
const ovReset = await record('after overspeed Safety reset');
const overspeedResetOk =
  ovReset.state === 'STOPPED' &&
  ovReset.overspeedLatched === false &&
  ovReset.overspeedTripCount === 1 &&
  ovReset.brake === true &&
  ovReset.hudOverspeed.includes('Armed') &&
  ovReset.hudOverspeed.includes('1 trip');
console.log('  overspeed latch cleared by Safety reset:', overspeedResetOk, ' hud:', JSON.stringify(ovReset.hudOverspeed));

console.log('\n> Component inspector (engineering registry)');
await clickLabel('Drive bull wheel');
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
// Clear the inspector selection so later screenshots show true materials
// rather than the amber selection highlight.
await evaluate(`(() => { document.getElementById('info-clear').click(); return true; })()`);
await waitFrames(2);
const highlightCleared = await evaluate(`window.ropewayViewer.highlightedComponent === null && document.querySelectorAll('#component-list button.active').length === 0`);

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
  deltaRows: document.querySelectorAll('.bom-delta-table tbody tr').length,
  unpriced: document.querySelectorAll('.bom-unpriced li').length,
  deltaNote: document.querySelector('.bom-delta-note')?.textContent ?? '',
  deltaStatus: document.querySelector('.bom-delta .bom-status')?.textContent ?? '',
}))()`);
const bomOk =
  bom.open && bom.cats === 10 &&
  bom.summary.includes('₹9.00 L') && bom.summary.includes('₹9.50 L') && bom.summary.includes('₹10.00 L') &&
  bom.status >= 10 &&
  bom.deltaRows === 8 && bom.unpriced >= 6 &&
  bom.deltaNote.includes('9.00 / 9.50 / 10.00') && bom.deltaNote.toLowerCase().includes('pending') &&
  bom.deltaStatus.toLowerCase().includes('pending');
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
const isolateState = () => evaluate(`(() => { const b = document.getElementById('btn-isolate'); return { isolated: window.ropewayViewer.isolated, label: b.textContent.trim(), pressed: b.getAttribute('aria-pressed') }; })()`);
const isolate = await isolateState();
await shot('16-isolate.png');
await clickLabel('Isolate: mountain hidden');
await waitFrames(2);
const isolateBack = await isolateState();
const assemblyOk =
  dims.mode === 'dimensions' &&
  dims.dimVisible === true &&
  explode.t === 0.6 &&
  explodeRestored === 0 &&
  isolate.isolated === true &&
  isolate.label === 'Isolate: mountain hidden' &&
  isolate.pressed === 'true' &&
  isolateBack.isolated === false &&
  isolateBack.label === 'Isolate (hide mountain)' &&
  isolateBack.pressed === 'false';
console.log('  assembly tools:', JSON.stringify({ dims, explode, explodeRestored, isolate, isolateBack }), ' ok:', assemblyOk);

console.log('\n> Phase 2: extra presets + home / reset demo');
const extraPresets = [];
for (const name of ['Isometric', 'Front elevation', 'Side elevation', 'Return wheel', 'Cargo close-up', 'Terminations', 'Cart A', 'Cart B']) {
  await clickLabel(name);
  await waitFrames(2);
  if (name === 'Terminations') await shot('17-preset-terminations.png');
  if (name === 'Cart A') await shot('17a-preset-cart-a.png');
  if (name === 'Cart B') await shot('17b-preset-cart-b.png');
  extraPresets.push(await evaluate(`window.ropewayViewer.currentPreset`));
}
const extraPresetsOk = extraPresets.join(',') === 'isometric,front,side,return,cargo,terminations,cartA,cartB';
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
// A moving machine must NOT be teleported: the reset is refused with a reason.
await clickLabel('Reset demo');
await waitFrames(2);
const refusedDemoReset = await evaluate(`({ s: window.ropewayViewer.sim.state.s, v: window.ropewayViewer.sim.state.v, message: window.ropewayViewer.sim.state.message })`);
const demoResetRefusedOk =
  Math.abs(refusedDemoReset.s) > 0.5 &&
  Math.abs(refusedDemoReset.v) > 0.01 &&
  /refused/i.test(refusedDemoReset.message);
// Stop, wait for rest, then the reset is accepted and restores the initial state.
await evaluate(`(() => {
  const v = window.ropewayViewer;
  v.sim.dispatch({ kind: 'stop' });
  let steps = 0;
  while (Math.abs(v.sim.state.v) > 0.01 && steps++ < 4000) v.sim.update(0.02);
  return { steps, v: v.sim.state.v };
})()`);
await clickLabel('Reset demo');
await waitFrames(2);
const afterDemoReset = await record('after Reset demo');
const demoResetOk =
  demoResetRefusedOk &&
  afterDemoReset.position === 0 &&
  afterDemoReset.state === 'IDLE' &&
  afterDemoReset.speedScale === 1 &&
  afterDemoReset.trips === 0 &&
  beforeDemoReset.speedScale === 4;
console.log('  reset demo:', demoResetOk, JSON.stringify({ before: { s: beforeDemoReset.position, scale: beforeDemoReset.speedScale }, after: { s: afterDemoReset.position, state: afterDemoReset.state, scale: afterDemoReset.speedScale } }));


console.log('\n> Phase 3B: payload & counterbalancing dashboard + reversal + E-stop');
// Reset demo above restored the initial state: idle at the lower stop with the
// default nominal payload (Cart A ascending 150 kg, Cart B descending 200 kg).
const readPayload = () => evaluate(`(() => {
  const t = (id) => document.getElementById(id)?.textContent ?? null;
  const s = window.ropewayViewer.sim.state;
  return {
    aKg: t('cb-a-kg'), bKg: t('cb-b-kg'), descending: t('cb-descending'), ascending: t('cb-ascending'),
    diff: t('cb-diff'), condition: t('cb-condition'), force: t('cb-force'), energy: t('cb-energy'),
    brake: t('cb-brake'), speed: t('cb-speed'), drive: t('cb-drive'), safety: t('cb-safety'),
    disclaimer: t('cb-disclaimer'),
    payloadA: s.payloadA, payloadB: s.payloadB, scenario: s.payloadScenario,
    activeScenario: document.querySelector('#payload-scenarios [data-scenario].active')?.dataset.scenario ?? null,
  };
})()`);
const payloadInitial = await readPayload();
const payloadInitialOk =
  payloadInitial.aKg === '150 kg' && payloadInitial.bKg === '200 kg' &&
  payloadInitial.descending.includes('Cart B') && payloadInitial.descending.includes('200 kg') &&
  payloadInitial.ascending.includes('Cart A') && payloadInitial.ascending.includes('150 kg') &&
  payloadInitial.diff.includes('+50') &&
  payloadInitial.condition.toLowerCase().includes('gravity-assisted') &&
  payloadInitial.force.includes('+') && payloadInitial.force.includes('N') &&
  payloadInitial.energy.includes('+') && payloadInitial.energy.includes('kJ') &&
  payloadInitial.brake.startsWith('Yes') &&
  payloadInitial.safety.includes('Normal') &&
  payloadInitial.disclaimer.toLowerCase().includes('idealized') &&
  payloadInitial.disclaimer.toLowerCase().includes('not a measured electricity saving') &&
  payloadInitial.activeScenario === 'nominal';
// Scroll the dashboard into view for its screenshot.
await evaluate(`document.getElementById('payload-section').scrollIntoView({ block: 'center' })`);
await waitFrames(2);
await shot('36-payload-counterbalancing-dashboard.png');

// Equal payload scenario: gravity terms cancel.
await click('[data-scenario="equal"]');
await waitFrames(3);
const payloadEqual = await readPayload();
const payloadEqualOk =
  payloadEqual.payloadA === 200 && payloadEqual.payloadB === 200 &&
  payloadEqual.diff.includes('0 kg') &&
  payloadEqual.condition.toLowerCase().includes('balanced') &&
  payloadEqual.force.includes('0.0 N') && payloadEqual.energy.includes('0.00 kJ') &&
  payloadEqual.brake.toLowerCase().includes('hold') &&
  payloadEqual.activeScenario === 'equal';
// Heavier ascending scenario (ascending cart A gets 200, descending cart B 150).
await click('[data-scenario="heavierAscending"]');
await waitFrames(3);
const payloadHeavier = await readPayload();
const payloadHeavierOk =
  payloadHeavier.payloadA === 200 && payloadHeavier.payloadB === 150 &&
  payloadHeavier.descending.includes('Cart B') && payloadHeavier.descending.includes('150 kg') &&
  payloadHeavier.ascending.includes('Cart A') && payloadHeavier.ascending.includes('200 kg') &&
  /[−-]50/.test(payloadHeavier.diff) &&
  payloadHeavier.condition.toLowerCase().includes('motor assistance') &&
  /^[−-]/.test(payloadHeavier.force) && /^[−-]/.test(payloadHeavier.energy) &&
  payloadHeavier.brake.toLowerCase().includes('hold') &&
  payloadHeavier.activeScenario === 'heavierAscending';
// Manual sliders/number inputs + clamping to 0..200.
const manual = await evaluate(`(() => {
  const set = (id, v, ev) => { const el = document.getElementById(id); el.value = String(v); el.dispatchEvent(new Event(ev, { bubbles: true })); };
  set('payload-a-range', 0, 'input');
  set('payload-b-num', 260, 'input');
  const s = window.ropewayViewer.sim.state;
  return { a: s.payloadA, b: s.payloadB, scenario: s.payloadScenario };
})()`);
await waitFrames(3);
const payloadManual = await readPayload();
const payloadManualOk =
  manual.a === 0 && manual.b === 200 && manual.scenario === 'custom' &&
  payloadManual.aKg === '0 kg' && payloadManual.bKg === '200 kg' &&
  payloadManual.activeScenario === null;
// Reset payloads button restores 200 descending / 150 ascending.
await click('#btn-payload-reset');
await waitFrames(3);
const payloadReset = await readPayload();
const payloadResetOk =
  payloadReset.payloadA === 150 && payloadReset.payloadB === 200 &&
  payloadReset.scenario === 'nominal' && payloadReset.activeScenario === 'nominal' &&
  payloadReset.condition.toLowerCase().includes('gravity-assisted');

// Drive uphill with the nominal payload (heavier descending B): gravity-
// assisted condition, braking required, dashboard live speed/drive/safety.
await click('[data-scenario="nominal"]');
await clickLabel('Uphill');
await advance(4);
await waitFrames(3);
const payloadRunning = await readPayload();
const payloadRunningOk =
  payloadRunning.speed !== '0.00 m/s' &&
  payloadRunning.drive === 'Drive active' &&
  payloadRunning.safety.includes('running') &&
  payloadRunning.condition.toLowerCase().includes('gravity-assisted') &&
  payloadRunning.brake.startsWith('Yes');

// Controlled direction reversal through zero velocity.
const beforeReverse = await record('before Reverse direction');
await click('#btn-reverse');
await advance(6);
await waitFrames(3);
const afterReverse = await record('after Reverse direction');
const reversalOk =
  beforeReverse.direction === 'up' && afterReverse.direction === 'down' &&
  afterReverse.speed < 0 && afterReverse.position < beforeReverse.position &&
  afterReverse.positionB > beforeReverse.positionB;

// E-stop with gravity-assisted payload: emergency braking latches, commands
// are ignored, payload edits are still accepted, reset only at rest.
await click('#btn-estop');
await advance(0.08);
await waitFrames(2);
await shot('37-estop-gravity-braking.png');
await advance(2.5);
await waitFrames(3);
const gravityEstop = await evaluate(`(() => {
  const v = window.ropewayViewer;
  const s = v.sim.state;
  const t = (id) => document.getElementById(id)?.textContent ?? null;
  const disabled = ['btn-start','btn-up','btn-down','btn-stop','btn-auto','btn-fault-overspeed','btn-reverse'].map(id => [id, document.getElementById(id).disabled]);
  v.sim.dispatch({ kind: 'uphill' });
  v.sim.dispatch({ kind: 'reverse' });
  return { estop: s.estopLatched, state: s.phase, speed: s.v, brake: s.brakeEngaged, s: s.s, safety: t('cb-safety'), disabled };
})()`);
await advance(1.5);
await waitFrames(3);
const gravityEstopLatched = await evaluate(`(() => {
  const s = window.ropewayViewer.sim.state;
  const t = (id) => document.getElementById(id)?.textContent ?? null;
  return { estop: s.estopLatched, state: s.phase, speed: s.v, s: s.s, safety: t('cb-safety') };
})()`);
// Payload edits are allowed while latched but must not move the line.
await click('[data-scenario="equal"]');
await waitFrames(3);
const gravityEstopRest = await evaluate(`(() => {
  const s = window.ropewayViewer.sim.state;
  const t = (id) => document.getElementById(id)?.textContent ?? null;
  return { estop: s.estopLatched, state: s.phase, speed: s.v, s: s.s, safety: t('cb-safety'), condition: t('cb-condition'), scenario: s.payloadScenario, a: s.payloadA, b: s.payloadB };
})()`);
await advance(2);
await waitFrames(2);
const gravityEstopFrozen = await evaluate(`(() => { const s = window.ropewayViewer.sim.state; return { estop: s.estopLatched, speed: s.v, s: s.s }; })()`);
await clickLabel('Safety reset');
await waitFrames(3);
const gravityReset = await evaluate(`(() => {
  const s = window.ropewayViewer.sim.state;
  return { estop: s.estopLatched, state: s.phase, brake: s.brakeEngaged, speed: s.v, s: s.s, safety: document.getElementById('cb-safety')?.textContent ?? null };
})()`);
const gravityEstopOk =
  gravityEstop.estop === true && gravityEstop.state === 'ESTOP' &&
  gravityEstop.speed === 0 && gravityEstop.brake === true &&
  gravityEstop.safety === 'E-stop latched' &&
  gravityEstop.disabled.every(([, d]) => d === true) &&
  gravityEstopLatched.estop === true && gravityEstopLatched.speed === 0 &&
  gravityEstopLatched.safety === 'E-stop latched' &&
  gravityEstopRest.estop === true && gravityEstopRest.speed === 0 &&
  gravityEstopRest.safety === 'E-stop latched' &&
  gravityEstopRest.scenario === 'equal' && gravityEstopRest.a === 200 && gravityEstopRest.b === 200 &&
  gravityEstopRest.condition.toLowerCase().includes('balanced') &&
  gravityEstopFrozen.estop === true && gravityEstopFrozen.speed === 0 &&
  Math.abs(gravityEstopFrozen.s - gravityEstopRest.s) < 1e-9 &&
  gravityReset.estop === false && gravityReset.state === 'STOPPED' &&
  gravityReset.brake === true && gravityReset.speed === 0 &&
  Math.abs(gravityReset.s - gravityEstopRest.s) < 1e-9 &&
  gravityReset.safety.includes('Normal');
console.log('  payload dashboard:', JSON.stringify({
  initial: { a: payloadInitial.aKg, b: payloadInitial.bKg, condition: payloadInitial.condition },
  equal: { diff: payloadEqual.diff, condition: payloadEqual.condition, brake: payloadEqual.brake },
  heavier: { diff: payloadHeavier.diff, condition: payloadHeavier.condition },
  manual, reset: { a: payloadReset.payloadA, b: payloadReset.payloadB },
  running: { speed: payloadRunning.speed, drive: payloadRunning.drive, safety: payloadRunning.safety },
}), ' ok:', payloadInitialOk && payloadEqualOk && payloadHeavierOk && payloadManualOk && payloadResetOk && payloadRunningOk);
console.log('  reverse:', JSON.stringify({ before: { dir: beforeReverse.direction, s: beforeReverse.position }, after: { dir: afterReverse.direction, v: afterReverse.speed, s: afterReverse.position } }), ' ok:', reversalOk);
console.log('  gravity-assisted E-stop:', JSON.stringify({ estop: gravityEstop.estop, frozen: gravityEstopFrozen, reset: gravityReset }), ' ok:', gravityEstopOk);
// Restore the default nominal payload at rest for the remaining checks.
await click('#btn-payload-reset');
await waitFrames(2);

console.log('\n> Phase 3B: mechanical assembly probes');
const mech = await evaluate(`(() => {
  const v = window.ropewayViewer;
  const g = v.ropeway.group;
  const count = (re) => { let n = 0; g.traverse((o) => { if (re.test(o.name)) n++; }); return n; };
  const rigs = v.ropeway.guideRigs.map((r) => ({
    id: r.id, role: r.def.role, route: r.def.route, lane: r.def.lane, sense: r.def.sense,
    wheelName: r.wheel.name, supportName: r.support.name, staticName: r.staticGroup.name,
    label: r.support.userData.label,
    wheelInStatic: Boolean(r.staticGroup.getObjectByName(r.wheel.name)),
  }));
  const supports = rigs.map((r) => {
    const s = g.getObjectByName(r.supportName);
    return {
      id: r.id,
      yoke: Boolean(s && s.getObjectByName('support-' + r.id + '-yoke-beam')),
      lowerBearing: Boolean(s && s.getObjectByName('support-' + r.id + '-bearing-lower')),
      upperBearing: Boolean(s && s.getObjectByName('support-' + r.id + '-bearing-upper')),
      basePlates: s ? ['support-' + r.id + '-column-base-plate', 'support-' + r.id + '-post-a-base-plate', 'support-' + r.id + '-post-b-base-plate'].filter(n => s.getObjectByName(n)).length : 0,
    };
  });
  return {
    rigs, supports,
    rigCount: rigs.length,
    downhill: rigs.filter((r) => r.role === 'downhill-routing').length,
    uphill: rigs.filter((r) => r.role === 'uphill-straight').length,
    labelExact: rigs.every((r) => r.label === 'Individual Guide-Wheel Mechanical Support Assembly — stakeholder terminology: transformer.'),
    oldGuidesGone: !g.getObjectByName('guide-sheave-a') && !g.getObjectByName('guide-sheave-b'),
    bullSection: Boolean(g.getObjectByName('bull-section-model')),
    bullSectionRope: Boolean(g.getObjectByName('bull-section-rope')),
    bullRim: Boolean(g.getObjectByName('bull-rim')),
    bullFlangeNear: Boolean(g.getObjectByName('bull-flange-near')),
    bullFlangeFar: Boolean(g.getObjectByName('bull-flange-far')),
    bullHub: Boolean(g.getObjectByName('bull-hub')),
    bullShaft: Boolean(g.getObjectByName('bull-shaft')),
    returnRim: Boolean(g.getObjectByName('return-rim')),
    returnFlangeNear: Boolean(g.getObjectByName('return-flange-near')),
    returnFlangeFar: Boolean(g.getObjectByName('return-flange-far')),
    bullSpokes: count(/^bull-spoke$/),
    returnSpokes: count(/^return-spoke$/),
    guideSpokes: count(/^guide-[DUB]-[AB][123]-spoke$/),
    guideRims: count(/^guide-[DUB]-[AB][123]-rim$/),
    bullSectionRopeName: g.getObjectByName('bull-section-rope')?.name ?? null,
  };
})()`);
const mechOk =
  mech.rigCount === 10 && mech.downhill === 6 && mech.uphill === 4 &&
  mech.rigs.map((r) => r.id).sort().join(',') === 'D-A1,D-A2,D-A3,D-B1,D-B2,D-B3,U-A1,U-A2,U-B1,U-B2' &&
  mech.rigs.filter((r) => r.role === 'downhill-routing').every((r) =>
    r.route === (r.id.endsWith('1') ? 'dip-entry' : r.id.endsWith('2') ? 'dip-bottom' : 'dip-exit')) &&
  mech.rigs.filter((r) => r.role === 'uphill-straight').every((r) => r.route === 'straight') &&
  mech.rigs.every((r) => !r.wheelInStatic) &&
  mech.labelExact && mech.oldGuidesGone &&
  mech.supports.every((s) => s.yoke && s.lowerBearing && s.upperBearing && s.basePlates >= 2) &&
  mech.bullSection && mech.bullSectionRope && mech.bullRim && mech.bullFlangeNear && mech.bullFlangeFar && mech.bullHub && mech.bullShaft &&
  mech.returnRim && mech.returnFlangeNear && mech.returnFlangeFar &&
  mech.bullSpokes === 8 && mech.returnSpokes === 8 && mech.guideSpokes === 50 && mech.guideRims === 10;
console.log('  mechanical assembly:', JSON.stringify({
  rigCount: mech.rigCount, downhill: mech.downhill, uphill: mech.uphill,
  spokes: { bull: mech.bullSpokes, return: mech.returnSpokes, guides: mech.guideSpokes },
  labelExact: mech.labelExact, supportsOk: mech.supports.every((s) => s.yoke && s.lowerBearing && s.upperBearing && s.basePlates >= 2),
  bullSection: mech.bullSection, oldGuidesGone: mech.oldGuidesGone,
}), ' ok:', mechOk);

// Guide angular velocity from rope travel / pitch radius + per-side sense.
const kinematics = await evaluate(`(() => {
  const v = window.ropewayViewer;
  v.sim.dispatch({ kind: 'uphill' });
  return { before: v.sim.state.ropeTravel, supportQuats: v.ropeway.guideRigs.map(r => r.support.quaternion.toArray()), supportPos: v.ropeway.guideRigs.map(r => r.support.position.toArray()) };
})()`);
await advance(3);
await waitFrames(3);
const kinAfter = await evaluate(`(() => {
  const v = window.ropewayViewer;
  const s = v.sim.state;
  const R = v.ropeway.guideRigs[0].def.radius;
  return {
    ropeTravel: s.ropeTravel, bullAngle: s.bullAngle, returnAngle: s.returnAngle,
    guideAngles: s.guideAngles, guideR: R,
    bullR: v.ropeway.guideRigs[0].def.radius === R ? 0.55 : null,
    supportQuats: v.ropeway.guideRigs.map(r => r.support.quaternion.toArray()),
    supportPos: v.ropeway.guideRigs.map(r => r.support.position.toArray()),
  };
})()`);
const kinOk = await evaluate(`(() => {
  const v = window.ropewayViewer;
  const s = v.sim.state;
  const R = v.ropeway.guideRigs[0].def.radius;
  const ang = s.guideAngles;
  const ids = Object.keys(ang);
  const ratioOk = ids.every((id) => {
    const def = v.ropeway.guideRigs.find(r => r.id === id).def;
    return Math.abs(ang[id] - def.sense * s.ropeTravel / def.radius) < 1e-6;
  });
  const senses = {
    entryA: ang['D-A1'] > 0, bottomA: ang['D-A2'] < 0, exitA: ang['D-A3'] > 0,
    entryB: ang['D-B1'] < 0, bottomB: ang['D-B2'] > 0, exitB: ang['D-B3'] < 0,
    uphillAllNeg: ['U-A1','U-A2','U-B1','U-B2'].every(id => ang[id] < 0),
  };
  const bullOk = Math.abs(s.bullAngle - s.ropeTravel / 0.55) < 1e-6 && s.bullAngle !== 0;
  const retOk = Math.abs(s.returnAngle - s.ropeTravel / 0.55) < 1e-6 && s.returnAngle !== 0;
  return { ratioOk, senses, bullOk, retOk, ang: Object.fromEntries(Object.entries(ang).map(([k, a]) => [k, Number(a.toFixed(3))])) };
})()`);
const supportsStillStatic = kinematics.supportQuats.every((q, i) => q.join(',') === kinAfter.supportQuats[i].join(',')) &&
  kinematics.supportPos.every((p, i) => p.join(',') === kinAfter.supportPos[i].join(','));
const kinAllOk = kinOk.ratioOk && Object.values(kinOk.senses).every(Boolean) && kinOk.bullOk && kinOk.retOk && supportsStillStatic;
console.log('  guide/bull angular velocity:', JSON.stringify({ ratioOk: kinOk.ratioOk, senses: kinOk.senses, bullOk: kinOk.bullOk, retOk: kinOk.retOk, supportsStillStatic, ang: kinOk.ang }), ' ok:', kinAllOk);
await clickLabel('Stop');
await advance(2);
await waitFrames(2);
await clickLabel('Reset demo');
await waitFrames(2);

console.log('\n> Phase 3B: dedicated camera presets + screenshots');
const phase3bPresets = [
  ['Bull cross-section', 'bullSection', '23-preset-bull-cross-section.png'],
  ['Bull spokes / hub', 'bullHub', '24-preset-bull-spokes-hub.png'],
  ['Uphill guides', 'uphillGuides', '25-preset-uphill-guides.png'],
  ['Downhill guides', 'downhillGuides', '26-preset-downhill-guides.png'],
  ['Support assembly', 'supportAssembly', '27-preset-support-assembly.png'],
  ['Downhill routing', 'downhillRouting', '28-preset-downhill-routing.png'],
  ['Uphill routing', 'uphillRouting', '29-preset-uphill-routing.png'],
  ['Gearbox & shaft', 'gearbox', '30-preset-gearbox-shaft.png'],
  ['Tensioning', 'tensioning', '31-preset-tensioning.png'],
  ['Midpoint clearance', 'midpoint', '32-preset-midpoint-clearance.png'],
  ['Track vs haul rope', 'ropeSeparation', '33-preset-track-vs-haul-rope.png'],
  ['Exploded view', 'exploded', '34-preset-exploded-view.png'],
  ['Counterbalancing', 'counterbalance', '35-preset-counterbalancing.png'],
];
const phase3bPresetResults = [];
for (const [label, id, file] of phase3bPresets) {
  await clickLabel(label);
  await waitFrames(3);
  const current = await evaluate(`window.ropewayViewer.currentPreset`);
  await shot(file);
  phase3bPresetResults.push({ id, current, ok: current === id });
}
// Lower / upper bull-wheel close-ups + downhill routing screenshots.
await clickLabel('Bull wheel');
await waitFrames(3);
await shot('38-lower-bull-wheel-closeup.png');
await clickLabel('Return wheel');
await waitFrames(3);
await shot('39-upper-bull-wheel-closeup.png');
const lowerBullPreset = await evaluate(`window.ropewayViewer.currentPreset`);
const phase3bPresetsOk = phase3bPresetResults.every((r) => r.ok) && lowerBullPreset === 'return';
console.log('  Phase 3B presets:', phase3bPresetResults.map((r) => `${r.id}:${r.ok ? 'ok' : r.current}`).join(' '), ' ok:', phase3bPresetsOk);
await clickLabel('Overview');
await waitFrames(3);

console.log('\n> Presets + modes');
for (const name of ['Mountain', 'Lower station', 'Upper station', 'Motor / gearbox', 'Bull wheel', 'Guide wheels (8)', 'Trolley wheels & track', 'Follow carrier', 'Top / site plan', 'Overview']) {
  await clickLabel(name);
  await waitFrames(3);
  await record(`preset: ${name}`);
  if (['Mountain', 'Lower station', 'Upper station', 'Motor / gearbox', 'Bull wheel', 'Guide wheels (8)', 'Trolley wheels & track', 'Follow carrier', 'Top / site plan'].includes(name)) {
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
// Dialog accessibility: inert background, focus moved in, Tab trap, Escape
// restore. These run while the Notes dialog is still open from the step above.
const dialogA11y = await evaluate(`(() => {
  const modal = document.getElementById('modal');
  const app = document.getElementById('app');
  const card = modal.querySelector('.modal-card');
  const active = document.activeElement;
  const focusables = [...card.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')]
    .filter((n) => n.getClientRects().length > 0);
  return {
    open: !modal.hidden,
    role: card.getAttribute('role'),
    ariaModal: card.getAttribute('aria-modal'),
    inert: app.inert === true,
    focusInside: card.contains(active),
    focusables: focusables.length,
  };
})()`);
// Tab from the last focusable must wrap back to the first (trap), not escape.
await evaluate(`(() => {
  const card = document.querySelector('#modal .modal-card');
  const list = [...card.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')]
    .filter((n) => n.getClientRects().length > 0);
  list[list.length - 1].focus();
  return true;
})()`);
await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 });
await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 });
const tabTrap = await evaluate(`(() => {
  const card = document.querySelector('#modal .modal-card');
  const list = [...card.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')]
    .filter((n) => n.getClientRects().length > 0);
  return { focusInside: card.contains(document.activeElement), wrappedToFirst: document.activeElement === list[0] };
})()`);
await pressKey('Escape', 'Escape', 27);
await sleep(200);
const dialogClosed = await evaluate(`(() => {
  const modal = document.getElementById('modal');
  const active = document.activeElement;
  return {
    closed: modal.hidden,
    inertCleared: document.getElementById('app').inert === false,
    focusRestored: active?.id === 'btn-notes' || active?.id === 'btn-notes-2',
  };
})()`);
const dialogOk =
  dialogA11y.open &&
  dialogA11y.role === 'dialog' &&
  dialogA11y.ariaModal === 'true' &&
  dialogA11y.inert &&
  dialogA11y.focusInside &&
  dialogA11y.focusables >= 2 &&
  tabTrap.focusInside &&
  tabTrap.wrappedToFirst &&
  dialogClosed.closed &&
  dialogClosed.inertCleared &&
  dialogClosed.focusRestored;
console.log('\n> Dialog accessibility:', JSON.stringify({ dialogA11y, tabTrap, dialogClosed }), ' ok:', dialogOk);

// Space must be left to the focused control: the shortcut handler must not
// claim or cancel it, while the page itself still takes it as the stop key.
const spaceGuard = await evaluate(`(() => {
  const make = () => new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true });
  const btn = document.getElementById('btn-auto');
  btn.focus();
  const onButton = make();
  btn.dispatchEvent(onButton);
  const onBody = make();
  document.body.dispatchEvent(onBody);
  return { buttonNotPrevented: onButton.defaultPrevented === false, bodyPrevented: onBody.defaultPrevented === true };
})()`);
const spaceOk = spaceGuard.buttonNotPrevented && spaceGuard.bodyPrevented;
console.log('  Space guard:', JSON.stringify(spaceGuard), ' ok:', spaceOk);

// ------------------------------------------------------- responsive gate
// Every viewport in the brief is exercised on the same live page: no
// horizontal overflow, the always-reachable controls present, both carts
// readable, and the drawer panels reachable and inside the viewport.
const VIEWPORTS = [
  [390, 844, '20-mobile-390x844.png'],
  [430, 932, '20-mobile-430x932.png'],
  [834, 1194, '21-tablet-834x1194.png'],
  [1366, 768, '22-desktop-1366x768.png'],
  [1440, 900, null],
  [1600, 950, null],
  [1920, 1080, null],
];

const visibleExpr = (selector) => `(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return false;
  const r = el.getBoundingClientRect();
  const s = getComputedStyle(el);
  return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' &&
    r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
})()`;

const responsive = [];
// CSS transitions advance per rendered frame, and SwiftShader frames are slow
// and irregular, so wait for the computed state instead of a fixed sleep.
const waitForStyle = async (expr, tries = 20) => {
  for (let i = 0; i < tries; i++) {
    if (await evaluate(expr)) return true;
    await waitFrames(1);
  }
  return false;
};
for (const [width, height, shotName] of VIEWPORTS) {
  await send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile: width < 700,
  });
  await sleep(350);
  await waitFrames(2);
  await evaluate(`(() => { window.ropewayViewer.sim.dispatch({ kind: 'stop' }); return true; })()`);
  await sleep(120);
  // Start every viewport from a known drawer/scroll state.
  await evaluate(`(() => {
    document.body.classList.remove('drawer-left', 'drawer-right');
    document.getElementById('btn-drawer-left').setAttribute('aria-expanded', 'false');
    document.getElementById('btn-drawer-right').setAttribute('aria-expanded', 'false');
    document.getElementById('left-panel').scrollTop = 0;
    document.getElementById('right-panel').scrollTop = 0;
    return true;
  })()`);
  await waitForStyle(`getComputedStyle(document.getElementById('left-panel')).visibility === 'hidden' && getComputedStyle(document.getElementById('right-panel')).visibility === 'hidden'`);

  const layout = await evaluate(`(() => {
    const doc = document.documentElement;
    const nar = matchMedia('(max-width: 940px)').matches;
    const rect = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
    return {
      narrow: nar,
      innerW: innerWidth,
      innerH: innerHeight,
      scrollW: Math.max(doc.scrollWidth, document.body.scrollWidth),
      bodyOverflowX: getComputedStyle(document.body).overflowX,
      modeButtons: ['#mode-realistic', '#mode-technical', '#mode-principle', '#mode-dimensions'].map((s) => Boolean(document.querySelector(s))),
      speedButtons: document.querySelectorAll('[data-speed]').length,
      drawerButtons: [Boolean(document.querySelector('#btn-drawer-left')), Boolean(document.querySelector('#btn-drawer-right'))],
      leftPanel: rect('#left-panel'),
      rightPanel: rect('#right-panel'),
      mobileCartText: document.getElementById('ro-mobile-cart')?.textContent ?? '',
      cartA: rect('#ro-cart-a-status'),
      cartB: rect('#ro-cart-b-status'),
    };
  })()`);

  const alwaysVisible = [];
  for (const sel of ['#mode-realistic', '#mode-technical', '#mode-principle', '#mode-dimensions', '[data-speed="0.5"]', '[data-speed="1"]', '[data-speed="2"]', '[data-speed="4"]', '#btn-auto', '#btn-quality']) {
    alwaysVisible.push([sel, await evaluate(visibleExpr(sel))]);
  }
  const missing = alwaysVisible.filter(([, ok]) => !ok).map(([sel]) => sel);

  let drawerOk = true;
  let drawerState = null;
  if (layout.narrow) {
    await evaluate(`document.getElementById('btn-drawer-left').click()`);
    await waitForStyle(`getComputedStyle(document.getElementById('left-panel')).visibility === 'visible'`);
    const left = await evaluate(`(() => {
      const p = document.getElementById('left-panel');
      const r = p.getBoundingClientRect();
      const s = getComputedStyle(p);
      return {
        visible: s.visibility === 'visible' && r.width > 0,
        inside: r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1,
        controls: [...p.querySelectorAll('button')].filter((b) => b.getClientRects().length > 0).length,
        estop: Boolean(p.querySelector('#btn-estop')?.getClientRects().length),
        speed: p.querySelectorAll('[data-speed]').length,
        expanded: document.getElementById('btn-drawer-left').getAttribute('aria-expanded'),
      };
    })()`);
    if (shotName) await shot(shotName);
    await evaluate(`document.getElementById('btn-drawer-right').click()`);
    await waitForStyle(`getComputedStyle(document.getElementById('right-panel')).visibility === 'visible' && getComputedStyle(document.getElementById('left-panel')).visibility === 'hidden'`);
    const right = await evaluate(`(() => {
      const p = document.getElementById('right-panel');
      const r = p.getBoundingClientRect();
      const s = getComputedStyle(p);
      return {
        visible: s.visibility === 'visible' && r.width > 0,
        inside: r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1,
        presets: p.querySelectorAll('.view').length,
        leftClosed: getComputedStyle(document.getElementById('left-panel')).visibility !== 'visible',
        scrollW: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      };
    })()`);
    drawerOk =
      left.visible && left.inside && left.controls > 2 && left.estop && left.expanded === 'true' &&
      right.visible && right.inside && right.presets >= 31 && right.leftClosed && right.scrollW <= layout.innerW;
    drawerState = { left, right };
    await evaluate(`(() => { document.body.classList.remove('drawer-left', 'drawer-right'); document.getElementById('btn-drawer-left').setAttribute('aria-expanded', 'false'); document.getElementById('btn-drawer-right').setAttribute('aria-expanded', 'false'); return true; })()`);
    await waitForStyle(`getComputedStyle(document.getElementById('left-panel')).visibility === 'hidden' && getComputedStyle(document.getElementById('right-panel')).visibility === 'hidden'`);
  } else {
    drawerOk = Boolean(layout.leftPanel && layout.rightPanel) &&
      layout.leftPanel.w > 0 && layout.leftPanel.r <= layout.innerW + 1 &&
      layout.rightPanel.w > 0 && layout.rightPanel.r <= layout.innerW + 1;
    if (shotName) await shot(shotName);
  }

  const cartsOk = layout.narrow
    ? /A\s+-?\d/.test(layout.mobileCartText) && /B\s+-?\d/.test(layout.mobileCartText) &&
      await evaluate(visibleExpr('#ro-mobile-cart'))
    : Boolean(
        layout.cartA && layout.cartA.w > 0 && layout.cartA.t >= 0 && layout.cartA.b <= layout.innerH &&
        layout.cartB && layout.cartB.w > 0 && layout.cartB.t >= 0 && layout.cartB.b <= layout.innerH,
      );

  const noOverflow = layout.scrollW <= layout.innerW + 1 && layout.bodyOverflowX === 'hidden';

  const ok = noOverflow && missing.length === 0 && drawerOk && cartsOk &&
    layout.modeButtons.every(Boolean) && layout.speedButtons === 4 &&
    layout.drawerButtons.every(Boolean);
  responsive.push({ width, height, narrow: layout.narrow, ok, noOverflow, missing, drawerOk, cartsOk, drawerState, scrollW: layout.scrollW, innerW: layout.innerW });
  console.log(`  viewport ${width}x${height}: ${ok ? 'PASS' : 'FAIL'} overflow=${layout.scrollW}/${layout.innerW} missing=${JSON.stringify(missing)} drawer=${drawerOk} carts=${cartsOk}`);
}

await send('Emulation.clearDeviceMetricsOverride');
await sleep(300);
const responsiveOk = responsive.every((r) => r.ok);
check('dialog-a11y', dialogOk, `focusables=${dialogA11y.focusables} trap=${tabTrap.wrappedToFirst} restore=${dialogClosed.focusRestored}`);
check('space-activation', spaceOk);
check('responsive-viewports', responsiveOk, responsive.map((r) => `${r.width}x${r.height}:${r.ok ? 'ok' : 'fail'}`).join(' '));

// ------------------------------------------------------------- disposal
// The last probe of the run: disposing the viewer must leave no live
// geometry, texture or label DOM behind. Nothing renders after this point.
const disposal = await evaluate(`(() => {
  const v = window.ropewayViewer;
  const before = {
    geo: v.renderer.info.memory.geometries,
    tex: v.renderer.info.memory.textures,
    labels: document.getElementById('labels').childElementCount,
  };
  v.dispose();
  return {
    before,
    after: {
      geo: v.renderer.info.memory.geometries,
      tex: v.renderer.info.memory.textures,
      labels: document.getElementById('labels').childElementCount,
      canvases: document.querySelectorAll('canvas').length,
    },
  };
})()`);
console.log('\n> Disposal:', JSON.stringify(disposal));
check(
  'disposal-leaks',
  disposal.after.geo === 0 && disposal.after.tex === 0 && disposal.after.labels === 0 && disposal.after.canvases === 0,
  JSON.stringify(disposal),
);

// ---------------------------------------------------------------- verdicts

// Every probe computed above is promoted to a named gate here. The list is
// explicit so a forgotten probe cannot silently pass.
const consoleErrors = consoleLines.filter((l) => /^\[(error|exception|assert)\]/.test(l));
check('viewer-rendered', idle.calls > 0 && idle.tris > 1000, `calls=${idle.calls} tris=${idle.tris}`);
check('invalid-command-guard', invalidOk);
check('rope-flow-direction', flowOk);
check('dual-cart-midpoint', dualCartOk, `separation=${midCart.separation} m`);
check('speed-preset-no-false-trip', fourXOk);
check('upper-terminal-stop', upperOk, `trips=${upper.trips}`);
check('lower-terminal-stop', lowerOk, `trips=${lower.trips}`);
check('estop-latch', latchHolds);
check('estop-safety-reset', afterReset.state === 'STOPPED' && afterReset.estop === false && afterReset.brake === true && afterReset.hudState === 'Stopped');
check('overspeed-trip', overspeedOk);
check('overspeed-active-braking', tripStep.latched === true && ovBraking.speed > 0, `v=${ovBraking.speed}`);
check('overspeed-safety-reset', overspeedResetOk);
check('inspector-card', inspectorOk && highlightCleared);
check('directory-search', directoryOk);
check('bom-modal', bomOk);
check('principle-tour', principleOk);
check('assembly-tools', assemblyOk);
check('extra-presets', extraPresetsOk);
check('phase3b-payload-dashboard', payloadInitialOk && payloadEqualOk && payloadHeavierOk && payloadManualOk && payloadResetOk && payloadRunningOk);
check('phase3b-reverse-direction', reversalOk);
check('phase3b-gravity-estop', gravityEstopOk);
check('phase3b-mechanical-assembly', mechOk);
check('phase3b-guide-kinematics', kinAllOk);
check('phase3b-presets', phase3bPresetsOk);
check('return-home', homeOk);
check('reset-demo-refused-while-moving', demoResetRefusedOk);
check('reset-demo', demoResetOk);
check('keyboard-shortcuts', keyboardOk);
check('orbit-input', orbitTest.dragMoved && orbitTest.zoomChangedDistance && orbitTest.panMovedTarget);
check('auto-demo', auto1.autoStage !== 'none' && auto2.autoStage !== 'none' && autoOff.autoStage === 'none', `${auto1.autoStage} -> ${auto2.autoStage}`);
check('notes-modal', modalOpen);
check('console-clean', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

writeFileSync(
  join(OUT, 'report.json'),
  JSON.stringify(
    {
      report,
      flow,
      flowOk,
      dualCart: { midState, midCart, dualCartOk },
      phase3a: {
        fourXOk,
        upperOk,
        lowerOk,
        overspeedOk,
        overspeedResetOk,
        ovBefore,
        ovBraking,
        ovSettled,
        ovBlocked,
        ovReset,
        ovHud,
      },
      latchHolds,
      inspector,
      inspectorOk,
      highlightCleared,
      invalidOk,
      keyboard: { keyModeOn, keyModeOff, keyPreset, keyboardOk },
      orbitTest,
      modalOpen,
      dialogA11y,
      tabTrap,
      dialogClosed,
      spaceGuard,
      responsive,
      disposal,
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
      phase3b: {
        payloadInitial, payloadInitialOk,
        payloadEqual, payloadEqualOk,
        payloadHeavier, payloadHeavierOk,
        manual, payloadManual, payloadManualOk,
        payloadReset, payloadResetOk,
        payloadRunning, payloadRunningOk,
        reversal: { beforeReverse, afterReverse, reversalOk },
        gravityEstop: { gravityEstop, gravityEstopLatched, gravityEstopRest, gravityEstopFrozen, gravityReset, gravityEstopOk },
        mech, mechOk,
        kinOk, kinAllOk, supportsStillStatic,
        phase3bPresetResults, phase3bPresetsOk,
      },
      consoleLines,
      gates,
    },
    null,
    2,
  ),
);
console.log('\nconsole lines:', consoleLines.length);
if (consoleLines.length) console.log(consoleLines.slice(0, 30).join('\n'));

writeFileSync(join(OUT, 'qa-gates.json'), JSON.stringify(gates, null, 2));
ws.close();
edge.kill();
process.exit(finish());
