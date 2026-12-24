import test from 'node:test';
import assert from 'node:assert/strict';
import { LAYERS, layerMix, rpmOf, tyreMix } from '../src/audio/mix.js';
import { blowOff, crash, engineLoop, kerbLoop, looseLoop, squealLoop, windLoop } from '../src/audio/synth.js';

const loops = { ...Object.fromEntries(LAYERS.map((rpm) => [`engine ${rpm}`, engineLoop(rpm)])), squeal: squealLoop(), gravel: looseLoop(420, 3), wind: windLoop() };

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

test('the engine blends smoothly and rises with the revs', () => {
  let last = 0;
  for (let revs = 0.14; revs <= 1; revs += 0.01) {
    const rpm = rpmOf(revs);
    assert.ok(rpm >= last);
    last = rpm;
    const power = layerMix(rpm).reduce((sum, v) => sum + v * v, 0);
    assert.ok(Math.abs(power - 1) < 1e-6, `${rpm} rpm: ${power}`);
  }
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
