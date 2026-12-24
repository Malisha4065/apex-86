// Plays the game in a separate Chrome with key presses, and reports errors,
// the frame rate and how the race went. Start `npm run dev` first.
//   npm run playtest -- [seconds] [folder for screenshots] [circuit]
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const seconds = Number(process.argv[2]) || 25;
const shots = process.argv[3];
const circuit = process.argv[4] ?? 'brands-hatch';
const url = process.env.URL_TO_TEST ?? 'http://localhost:8686/';
const profile = mkdtempSync(join(tmpdir(), 'apex-playtest-'));
const chrome = spawn(process.env.CHROME ?? 'google-chrome', [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--window-size=1920,993',
  '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
const closed = new Promise((done) => { chrome.on('exit', done); });

const address = await new Promise((done, fail) => {
  let text = '';
  chrome.stderr.on('data', (d) => { text += d; const m = text.match(/ws:\/\/[^\s]+/); if (m) done(m[0]); });
  setTimeout(() => fail(new Error('Chrome did not start')), 15000);
});
const socket = new WebSocket(address);
await new Promise((done) => { socket.onopen = done; });
let id = 0;
const waiting = new Map();
const errors = [];
let session;
socket.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
};
const send = (method, params = {}) => new Promise((done) => { id += 1; waiting.set(id, done); socket.send(JSON.stringify({ id, method, params, sessionId: session })); });
const run = async (code) => {
  const { result, error } = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true });
  if (error || result.exceptionDetails) throw new Error(error?.message ?? result.exceptionDetails.exception?.description);
  return result.result.value;
};
const shoot = async (name) => { if (shots) writeFileSync(join(shots, `${name}.png`), Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64')); };

let ok = false;
try {
  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
  session = (await send('Target.attachToTarget', { targetId, flatten: true })).result.sessionId;
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 993, deviceScaleFactor: 1, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('apex-86.choice', '{"circuit":"${circuit}"}'); } catch {}` });
  await send('Page.navigate', { url });
  await run('for (let i = 0; i < 100 && !window.apex; i += 1) await new Promise((r) => setTimeout(r, 100)); if (!window.apex) throw new Error("The game did not start");');
  await run('await new Promise((r) => setTimeout(r, 2500));');
  await shoot(`${circuit}-title`);
  const report = await run(`
    const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, cancelable: true }));
    key('keydown', 'Enter');
    const { car, track: T } = apex;
    const held = new Set();
    const hold = (code, on) => { if (on === held.has(code)) return; key(on ? 'keydown' : 'keyup', code); on ? held.add(code) : held.delete(code); };
    const gaps = []; let off = 0, hits = 0, top = 0, last = performance.now(); const begin = last;
    await new Promise((done) => {
      const tick = (now) => {
        gaps.push(now - last); last = now;
        const k = T.at(car.spot.i + Math.round((6 + car.speed * 0.45) / T.step));
        let turn = Math.atan2(T.x[k] - car.x, T.z[k] - car.z) - car.travel;
        turn -= Math.PI * 2 * Math.round(turn / (Math.PI * 2));
        hold('ArrowLeft', turn > 0.035); hold('ArrowRight', turn < -0.035);
        let safe = 99;
        for (let q = 0; q < 20 + (car.speed ** 2) / 22 / T.step; q += 1) safe = Math.min(safe, Math.sqrt(14 / Math.max(Math.abs(T.curve[T.at(car.spot.i + q)]), 1e-4) + 26 * q * T.step));
        hold('ArrowUp', car.speed <= safe); hold('ArrowDown', car.speed > safe);
        if (car.surface === 'grass' || car.surface === 'gravel') off += 1;
        if (car.hit > 1) hits += 1;
        top = Math.max(top, car.speed);
        if (now - begin < ${seconds * 1000}) requestAnimationFrame(tick); else done();
      };
      requestAnimationFrame(tick);
    });
    held.forEach((code) => key('keyup', code));
    gaps.splice(0, 2);
    const sorted = [...gaps].sort((a, b) => a - b);
    const gl = apex.renderer.getContext();
    return {
      graphics: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
      size: [apex.renderer.domElement.width, apex.renderer.domElement.height].join(' x '), resolution: apex.resolution.scale,
      fps: Math.round(1000 * gaps.length / gaps.reduce((a, b) => a + b)), slowest1in20: Math.round(sorted[Math.floor(sorted.length * 0.95)]) + ' ms',
      metres: Math.round(car.spot.s), topSpeed: Math.round(top * 3.6), hits, offRoadFrames: off, place: apex.race.player.place, raceTime: Math.round(apex.race.clock), contacts: apex.race.contacts, sound: JSON.stringify(apex.sound.state), laps: apex.laps.finished, best: apex.laps.best,
    };`);
  await shoot(`${circuit}-driving`);
  if (!JSON.parse(report.sound).heard) errors.push('No music is playing');
  console.log(report);
  console.log(errors.length ? `Problems:\n${[...new Set(errors)].join('\n')}` : 'No errors or warnings.');
  ok = !errors.length;
} finally {
  session = undefined;
  send('Browser.close');
  await Promise.race([closed, new Promise((done) => { setTimeout(done, 5000); })]);
  chrome.kill('SIGKILL');
  rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
process.exit(ok ? 0 : 1);
