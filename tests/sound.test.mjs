import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS } from '../src/car/cars.js';
import { createJukebox } from '../src/audio/jukebox.js';
import { ENGINES } from '../src/audio/engines.js';
import { layerMix, rpmOf, tyreMix } from '../src/audio/mix.js';
import { blowOff, crash, engineLoop, kerbLoop, looseLoop, squealLoop, windLoop } from '../src/audio/synth.js';

const loops = { ...Object.fromEntries(Object.entries(ENGINES).flatMap(([name, engine]) => engine.layers.map((rpm) => [`${name} ${rpm}`, engineLoop(rpm, engine)]))), squeal: squealLoop(), gravel: looseLoop(420, 3), wind: windLoop() };

test('every sound is clean and at a sensible level', () => {
  const all = { ...loops, grass: looseLoop(60, 4), kerb: kerbLoop(), crash: crash(1, 1), bump: crash(4, 0.25), 'blow-off': blowOff() };
  for (const [name, samples] of Object.entries(all)) {
    let peak = 0;
    let power = 0;
    for (const v of samples) { assert.ok(Number.isFinite(v), name); peak = Math.max(peak, Math.abs(v)); power += v * v; }
    const loud = Math.sqrt(power / samples.length);
    assert.ok(peak <= 1, `${name} peaks at ${peak}`);
    assert.ok(loud > 0.05 && loud < 0.4, `${name} is ${loud.toFixed(2)} loud`);
  }
});

test('loops join up without a click', () => {
  for (const [name, samples] of Object.entries(loops)) {
    let biggest = 0;
    for (let i = 1; i < samples.length; i += 1) biggest = Math.max(biggest, Math.abs(samples[i] - samples[i - 1]));
    assert.ok(Math.abs(samples[0] - samples.at(-1)) <= biggest, name);
  }
});

test('every engine blends smoothly and rises with the revs', () => {
  for (const { revs: range, layers } of Object.values(ENGINES)) {
    let last = 0;
    for (let revs = 0.14; revs <= 1; revs += 0.01) {
      const rpm = rpmOf(revs, range);
      assert.ok(rpm >= last);
      last = rpm;
      const power = layerMix(rpm, layers).reduce((sum, v) => sum + v * v, 0);
      assert.ok(Math.abs(power - 1) < 1e-6, `${rpm} rpm: ${power}`);
    }
  }
});

test('the howl is brighter than the warble, and the growl is deeper', () => {
  // Compares the size of the wave's slope with the wave itself, at the same revs.
  const bright = (name) => { const { layers } = ENGINES[name]; return layers.reduce((sum, rpm) => { const loop = loops[`${name} ${rpm}`]; const slope = loop.reduce((n, v, i) => n + (i ? (v - loop[i - 1]) ** 2 : 0), 0); return sum + Math.sqrt(slope / loop.reduce((n, v) => n + v * v, 0)); }, 0) / layers.length; };
  assert.ok(bright('howl') > bright('warble') * 1.15, `${bright('howl')} ${bright('warble')}`);
  assert.ok(bright('straight') < bright('howl'), `${bright('straight')} ${bright('howl')}`);
  assert.ok(bright('growl') < bright('warble') * 0.8, `${bright('growl')} ${bright('warble')}`);
});

test('every car has an engine', () => {
  for (const [id, { engine }] of Object.entries(CARS)) assert.ok(ENGINES[engine], id);
});

test('tyres squeal in a slide on tarmac, and nowhere else', () => {
  const pedals = { steer: 0, throttle: 1, brake: 0, handbrake: false };
  const car = { speed: 30, slide: 0, surface: 'road', airborne: false };
  assert.equal(tyreMix(car, pedals).squeal, 0);
  assert.ok(tyreMix({ ...car, slide: 0.45 }, pedals).squeal > 0.9);
  assert.equal(tyreMix({ ...car, slide: 0.45, airborne: true }, pedals).squeal, 0);
  const off = tyreMix({ ...car, slide: 0.45, surface: 'gravel' }, pedals);
  assert.equal(off.squeal, 0);
  assert.equal(off.gravel, 1);
});

// Stands in for an audio element. Like a real one, it can't play again after a
// failure until it is told to load.
function fakePlayer(failures = 0) {
  return {
    paused: true, error: null, readyState: 0, currentTime: 0, loads: 0, plays: 0, left: failures, blocked: false,
    load() { this.loads += 1; this.error = null; },
    pause() { this.paused = true; },
    async play() {
      this.plays += 1;
      if (this.blocked) throw Object.assign(new Error(), { name: 'NotAllowedError' });
      this.paused = false;
      if (!this.error && this.left > 0) { this.left -= 1; this.error = { code: 4 }; this.onerror?.(); }
      if (this.error) throw Object.assign(new Error(), { name: 'NotSupportedError' });
      this.readyState = 4;
    },
  };
}
function fakeJukebox(players) {
  const timers = [];
  const box = createJukebox(players, () => {}, (run, wait) => timers.push({ run, wait }));
  const settle = () => new Promise((done) => { setImmediate(done); });
  // Runs the next timer and says how long it would have waited.
  const next = async () => { const { run, wait } = timers.shift(); run(); await settle(); return wait; };
  return { box, timers, settle, next };
}

test('music that fails to load is loaded again, with longer waits', async () => {
  const menu = fakePlayer(3);
  const { box, timers, settle, next } = fakeJukebox({ menu });
  box.play('menu');
  await settle();
  assert.equal(box.heard, false);
  assert.equal(timers.length, 1, 'one retry at a time');
  assert.deepEqual([await next(), await next(), await next()], [1000, 2000, 4000]);
  assert.equal(box.heard, true);
  assert.equal(menu.loads, 3);
  assert.equal(timers.length, 0);
});

test('music recovers when it fails partway through', async () => {
  const menu = fakePlayer();
  const { box, settle, next } = fakeJukebox({ menu });
  box.play('menu');
  await settle();
  menu.error = { code: 2 };
  menu.onerror();
  assert.equal(box.heard, false);
  await next();
  assert.equal(box.heard, true);
});

test('a retry leaves a new track alone, and waits while the page is hidden', async () => {
  const [menu, race] = [fakePlayer(1), fakePlayer()];
  const { box, timers, settle, next } = fakeJukebox({ menu, race });
  box.play('menu');
  await settle();
  box.play('race');
  await settle();
  while (timers.length) await next();
  assert.equal(box.playing, 'race');
  assert.equal(box.heard, true);
  assert.equal(menu.paused, true);

  race.error = { code: 2 };
  race.onerror();
  box.sleep(true);
  const plays = race.plays;
  while (timers.length) await next();
  assert.equal(race.plays, plays);
  box.sleep(false);
  await settle();
  assert.equal(box.heard, true);
});

test('music the browser blocks waits for the next key press', async () => {
  const menu = fakePlayer();
  menu.blocked = true;
  const { box, timers, settle } = fakeJukebox({ menu });
  box.play('menu');
  await settle();
  assert.equal(box.playing, null);
  assert.equal(timers.length, 0);
});
