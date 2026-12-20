import { spawn } from 'node:child_process';
import { rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

/**
 * Production-surface gate: proves the deployed build exposes no debug handle,
 * no fault-injection control and no overlay unless the visitor opts in with
 * ?qa=1 or ?debug. Point it at the production preview.
 *
 *   node scripts/prod-gate-qa.mjs [baseUrl] [outDir]
 */
const args = process.argv.slice(2);
const BASE = (args[0] ?? 'http://127.0.0.1:5180/').replace(/\/$/, '');
const OUT = args[1] ?? 'docs/screenshots';
const EDGE = process.env.EDGE_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9339;
const profile = join(tmpdir(), 'ropeway-prodgate-profile');
try { rmSync(profile, { recursive: true, force: true }); } catch {}
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const gates = [];
const check = (name, ok, detail) => {
  gates.push({ name, ok: Boolean(ok), detail: detail ?? null });
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${name}${detail == null ? '' : ` (${detail})`}`);
};

const edge = spawn(EDGE, [
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, '--headless=new',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars',
  '--window-size=1280,900', '--no-first-run', '--no-default-browser-check', 'about:blank',
], { stdio: 'ignore' });

let page;
for (let i = 0; i < 60 && !page; i++) {
  try { const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json(); page = list.find((t) => t.type === 'page'); } catch {}
  if (!page) await sleep(250);
}
if (!page) throw new Error('Edge DevTools not reachable');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
let seq = 0; const pending = new Map();
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const { resolve, reject } = pending.get(m.id); pending.delete(m.id); if (m.error) reject(new Error(JSON.stringify(m.error))); else resolve(m.result); }
});
const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'eval failed');
  return r.result.value;
};

await send('Runtime.enable');
await send('Page.enable');

const probe = async (url) => {
  await send('Page.navigate', { url });
  let ready = false;
  for (let i = 0; i < 160; i++) {
    await sleep(250);
    ready = await evaluate("Boolean(document.querySelector('#viewport canvas'))");
    if (ready) break;
  }
  await sleep(800);
  return evaluate(`(() => {
    const fault = document.getElementById('btn-fault-overspeed');
    const overlay = [...document.body.children].find((el) => el.tagName === 'PRE');
    return {
      ready: Boolean(document.querySelector('#viewport canvas')),
      handle: typeof window.ropewayViewer === 'undefined' ? 'absent' : typeof window.ropewayViewer,
      faultHidden: fault ? fault.hidden : null,
      faultVisible: fault ? fault.getClientRects().length > 0 : false,
      docsDebugButton: /debug/i.test(fault ? fault.textContent : ''),
      overlay: Boolean(overlay),
      overlayText: overlay ? overlay.textContent.slice(0, 40) : null,
    };
  })()`);
};

console.log('\n> Production build, no opt-in');
const plain = await probe(BASE + '/');
check('prod-no-debug-handle', plain.ready && plain.handle === 'absent', 'handle=' + plain.handle);
check('prod-no-fault-button', plain.faultHidden === true && plain.faultVisible === false);
check('prod-no-debug-overlay', plain.overlay === false);

console.log('\n> Production build, ?qa=1');
const qa = await probe(BASE + '/?qa=1');
check('qa-handle-exposed', qa.handle === 'object');
check('qa-fault-button-visible', qa.faultVisible === true);

console.log('\n> Production build, ?debug');
const dbg = await probe(BASE + '/?debug');
check('debug-overlay-opt-in', dbg.overlay === true, dbg.overlayText);
check('debug-fault-button-visible', dbg.faultVisible === true);

writeFileSync(join(OUT, 'prod-gate.json'), JSON.stringify({ base: BASE, gates, plain, qa, dbg }, null, 2));
const failed = gates.filter((g) => !g.ok);
console.log(`\nPROD GATE: ${gates.length - failed.length}/${gates.length} checks passed`);
for (const f of failed) console.log('  FAILED: ' + f.name);
ws.close(); edge.kill();
process.exit(failed.length ? 1 : 0);
