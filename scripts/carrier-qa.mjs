/**
 * Targeted browser QA for the redesigned four-wheel tandem carriers.
 * Drives the built production preview over the Chrome DevTools Protocol with
 * headless Edge (SwiftShader WebGL). Captures exactly four screenshots.
 *
 *   node scripts/carrier-qa.mjs [baseUrl] [outDir]
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
const BASE = (args[0] ?? 'http://127.0.0.1:5180/').replace(/\/$/, '');
const OUT = args[1] ?? 'docs/screenshots';
const EDGE = process.env.EDGE_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9341;
const profile = join(tmpdir(), 'ropeway-carrier-profile');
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
await sleep(1000);
await evaluate(`(() => { window.__L = window.ropewayViewer.sim.state.sB; })()`);

console.log('\n> Carrier architecture and controls');
const arch = await evaluate(`(() => {
  const v = window.ropewayViewer;
  const r = v.ropeway;
  const count = (root, name) => { let n = 0; root.traverse((o) => { if (o.name === name) n++; }); return n; };
  return {
    wheelsA: r.trolleyWheels.length,
    wheelsB: r.trolleyWheelsB.length,
    carriers: r.carriers ? r.carriers.length : 0,
    bogiesA: r.carriers ? r.carriers[0].bogies.length : 0,
    bogiesB: r.carriers ? r.carriers[1].bogies.length : 0,
    wheelMeshes: count(r.trolley, 'trolley-wheel') + count(r.trolleyB, 'trolley-wheel'),
    bogieFrames: count(r.trolley, 'tandem-bogie-frame') + count(r.trolleyB, 'tandem-bogie-frame'),
    clamps: count(r.trolley, 'haul-rope-attachment') + count(r.trolleyB, 'haul-rope-attachment'),
    travelLength: window.__L,
  };
})()`);
check('four-wheels-per-carrier', arch.wheelsA === 4 && arch.wheelsB === 4 && arch.wheelMeshes === 8, JSON.stringify(arch));
check('two-tandem-bogies-per-carrier', arch.carriers === 2 && arch.bogiesA === 2 && arch.bogiesB === 2 && arch.bogieFrames === 4);
check('two-haul-clamp-stations-per-carrier', arch.clamps === 4);

const tiles = await evaluate(`(() => ['cartA','cartB','trolley','cargo','bogie','haulGrip','suspension','bothCarriers']
  .map((id) => [id, Boolean(document.querySelector('[data-preset="' + id + '"]'))]))()`);
check('carrier-preset-tiles-present', tiles.every(([, ok]) => ok), JSON.stringify(tiles));

// Opposite-direction motion and wheel spin in the live viewer.
const motion = await evaluate(`(() => {
  const v = window.ropewayViewer;
  const s = v.sim.state;
  const L = window.__L;
  const s0 = s.s, sB0 = s.sB;
  v.sim.dispatch({ kind: 'uphill' });
  for (let i = 0; i < 250; i++) v.sim.update(0.02);
  v.ropeway.update(v.sim.state);
  const A = v.ropeway.carriers[0].wheels.map((w) => w.rotation.z);
  const B = v.ropeway.carriers[1].wheels.map((w) => w.rotation.z);
  return {
    L, s0, sB0, s1: s.s, sB1: s.sB,
    angleA: s.trolleyWheelAngle, angleB: s.trolleyWheelAngleB,
    A, B, v: s.v,
  };
})()`);
check('opposite-direction-motion', motion.s1 > motion.s0 + 0.2 && motion.sB1 < motion.sB0 - 0.2 && Math.abs(motion.s1 + motion.sB1 - motion.L) < 1e-6, `sA=${motion.s1.toFixed(3)} sB=${motion.sB1.toFixed(3)}`);
check('wheel-spin-forward-reverse', motion.angleA < 0 && motion.angleB > -motion.L / 0.12 && motion.A.every((a) => Math.abs(a - motion.angleA) < 1e-9) && motion.B.every((b) => Math.abs(b - motion.angleB) < 1e-9), `angleA=${motion.angleA.toFixed(2)} angleB=${motion.angleB.toFixed(2)}`);

const estop = await evaluate(`(() => {
  const v = window.ropewayViewer;
  const s = v.sim.state;
  v.sim.dispatch({ kind: 'estop' });
  for (let i = 0; i < 200; i++) v.sim.update(0.02);
  const latched = s.estopLatched;
  const vStopped = s.v;
  const sStopped = s.s;
  s.direction = s.direction;
  v.sim.dispatch({ kind: 'reset' });
  const cleared = !s.estopLatched;
  for (let i = 0; i < 50; i++) v.sim.update(0.02);
  return { latched, vStopped, cleared, moved: Math.abs(s.s - sStopped), phase: s.phase };
})()`);
check('estop-and-safety-reset', estop.latched && Math.abs(estop.vStopped) < 1e-3 && estop.cleared && estop.moved < 1e-6, JSON.stringify(estop));

// Park both carriers mid-span for the static close-ups.
const park = async (fraction) => {
  await evaluate(`(() => {
    const v = window.ropewayViewer;
    const s = v.sim.state;
    const L = window.__L;
    const sPos = L * ${fraction};
    s.s = sPos; s.sB = L - sPos;
    s.trolleyWheelAngle = -sPos / 0.12; s.trolleyWheelAngleB = -(L - sPos) / 0.12;
    s.v = 0; s.swingAngle = 0; s.swingAngleB = 0;
    v.ropeway.update(s);
  })()`);
};
const clickPreset = (id) => evaluate(`document.querySelector('[data-preset="${id}"]').click()`);

console.log('\n> Screenshots');
await park(0.42);
await clickPreset('cartA');
await waitFrames(6);
await sleep(300);
await shot('carrier-a-assembly.png');

await clickPreset('cartB');
await waitFrames(6);
await sleep(300);
await shot('carrier-b-assembly.png');

await park(0.5);
await clickPreset('trolley');
await waitFrames(6);
await sleep(300);
await shot('carrier-wheel-track-contact.png');

// Both carriers operating together: live uphill run under way.
await park(0.3);
await clickPreset('bothCarriers');
await waitFrames(5);
const operating = await evaluate(`(() => {
  const v = window.ropewayViewer;
  v.sim.dispatch({ kind: 'uphill' });
  for (let i = 0; i < 160; i++) v.sim.update(0.02);
  return { s: v.sim.state.s, sB: v.sim.state.sB, v: v.sim.state.v, phase: v.sim.state.phase };
})()`);
await waitFrames(3);
await sleep(300);
await shot('carrier-both-operating.png');
check('both-carriers-operating', operating.v > 0.05 && Math.abs(operating.s + operating.sB - motion.L) < 1e-6, JSON.stringify(operating));

check('no-console-errors', consoleLines.filter((l) => /\[error\]|\[exception\]|\[warning\]/.test(l)).length === 0, consoleLines.slice(0, 3).join(' | '));

writeFileSync(join(OUT, 'carrier-qa.json'), JSON.stringify({ base: BASE, gates, arch, motion, estop, operating, consoleLines }, null, 2));
const failed = gates.filter((g) => !g.ok);
console.log(`\nCARRIER QA: ${gates.length - failed.length}/${gates.length} checks passed`);
for (const f of failed) console.log('  FAILED: ' + f.name);
ws.close();
edge.kill();
process.exit(failed.length ? 1 : 0);
