// Sounds painted sample by sample: engine loops, tyres, surfaces and crashes.
// Plain numbers in, plain numbers out, so the tests can check them. Loops join
// up without a click, because every filter goes round twice.
import { clamp, createRandom } from '../engine/maths.js';

export const RATE = 44100;
const TAU = Math.PI * 2;

function level(samples, loudness) {
  const n = samples.length;
  let mean = 0;
  for (const v of samples) mean += v / n;
  let power = 0;
  for (const v of samples) power += (v - mean) ** 2 / n;
  const gain = loudness / Math.sqrt(power || 1);
  // Soft limit, so nothing goes past full scale.
  return samples.map((v) => Math.tanh((v - mean) * gain));
}

// A ringing filter. `loops` carries the ring from the end back to the start.
function ring(input, hz, q, gain, out, loops = true) {
  const w = (TAU * hz) / RATE;
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const [b, a1, a2] = [alpha / a0, (-2 * Math.cos(w)) / a0, (1 - alpha) / a0];
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let pass = loops ? 0 : 1; pass < 2; pass += 1) {
    for (let i = 0; i < input.length; i += 1) {
      const y = b * (input[i] - x2) - a1 * y1 - a2 * y2;
      x2 = x1; x1 = input[i]; y2 = y1; y1 = y;
      if (pass) out[i] += y * gain;
    }
  }
}

const noise = (n, random) => Float32Array.from({ length: n }, () => random() * 2 - 1);

// One loop of a five-cylinder turbo engine at a steady speed: uneven bangs,
// ringing through an exhaust.
export function engineLoop(rpm, seed = 86) {
  const random = createRandom(seed + rpm);
  const cycle = (120 / rpm) * RATE; // two turns of the crank fire all five
  const cycles = Math.max(8, Math.round(RATE / cycle));
  const n = Math.round(cycle * cycles);
  const bangs = new Float32Array(n);
  const timing = [0, 0.018, -0.022, 0.026, -0.012];
  const force = [1, 0.82, 1.12, 0.78, 1.05];
  const fade = Math.min(0.0032 * RATE, cycle / 9);
  for (let c = 0; c < cycles; c += 1) {
    for (let k = 0; k < 5; k += 1) {
      const start = Math.round((c + (k + timing[k]) / 5) * cycle);
      const strength = force[k] * (0.88 + random() * 0.24);
      for (let j = 0; j < fade * 6; j += 1) {
        const shape = (1 - Math.exp(-j / 12)) * Math.exp(-j / fade);
        bangs[(((start + j) % n) + n) % n] += strength * shape * (1 + (random() * 2 - 1) * 0.55);
      }
    }
  }
  const out = bangs.map((v) => v * 0.3);
  for (const [hz, q, gain] of [[95, 1.1, 1.5], [230, 1.8, 1.3], [520, 2.4, 1.1], [1150, 2.6, 0.9], [2300, 1.8, 0.55], [3900, 1.4, 0.25]]) ring(bangs, hz, q, gain, out);
  // Overdriven, for the rasp.
  const hot = level(out, 0.5);
  return level(hot, 0.26);
}

// Rubber on tarmac: a wavering howl with breath in it.
export function squealLoop() {
  const random = createRandom(11);
  const n = RATE * 3;
  const out = new Float32Array(n);
  // Whole numbers of waves over the loop, so the ends meet.
  for (const [turns, size] of [[2760, 1], [3075, 0.7], [3480, 0.45], [5530, 0.3], [6960, 0.16]]) {
    const wobble = [3, 7, 19, 41].map((rate) => [rate, random() * TAU, (2.2 + random() * 2) / Math.sqrt(rate / 3)]);
    const swell = [[2, random() * TAU], [5, random() * TAU], [31, random() * TAU]];
    for (let i = 0; i < n; i += 1) {
      const t = (i / n) * TAU;
      let bend = 0;
      for (const [rate, start, deep] of wobble) bend += Math.sin(t * rate + start) * deep;
      let loud = 1;
      for (const [rate, start] of swell) loud *= 1 + 0.35 * Math.sin(t * rate + start);
      const wave = Math.sin(t * turns + bend);
      out[i] += size * loud * (wave + 0.3 * wave * Math.abs(wave));
    }
  }
  ring(noise(n, random), 1300, 1.6, 2.4, out);
  return level(out, 0.24);
}

// Stones hitting the floor over a low rumble. Grass is the same, but softer.
export function looseLoop(stones, seed) {
  const random = createRandom(seed);
  const n = RATE * 2;
  const hits = new Float32Array(n);
  for (let k = 0; k < stones * 2; k += 1) {
    const at = Math.floor(random() * n);
    const strength = random() ** 3;
    for (let j = 0; j < 160; j += 1) hits[(at + j) % n] += (random() * 2 - 1) * strength * Math.exp(-j / 30) * 5;
  }
  const hiss = noise(n, random);
  const out = new Float32Array(n);
  ring(hiss, 110, 0.8, 5, out);
  ring(hiss, 420, 0.7, 1.4, out);
  for (const [hz, gain] of [[1500, 1], [3200, 0.8], [600, 0.8]]) ring(hits, hz, 1.2, gain, out);
  return level(out, 0.22);
}

export function windLoop() {
  const random = createRandom(5);
  const out = new Float32Array(RATE * 3);
  const air = noise(out.length, random);
  ring(air, 260, 0.5, 1, out);
  ring(air, 900, 0.6, 0.5, out);
  return level(out, 0.2);
}

// One second of kerb at 10 m/s: twelve ridges.
export function kerbLoop() {
  const random = createRandom(23);
  const hits = new Float32Array(RATE);
  for (let k = 0; k < 12; k += 1) {
    for (let j = 0; j < 900; j += 1) hits[(Math.round((k * RATE) / 12) + j) % RATE] += Math.exp(-j / 160) * (1 + (random() * 2 - 1) * 0.7);
  }
  const out = new Float32Array(RATE);
  for (const [hz, gain] of [[70, 2], [190, 1.4], [520, 0.5]]) ring(hits, hz, 1.6, gain, out);
  return level(out, 0.28);
}

// A crash: a deep thud, bent metal ringing, and bits falling off.
export function crash(seed, hard = 1) {
  const random = createRandom(seed);
  const n = Math.round(RATE * (0.35 + hard * 0.75));
  const blow = Float32Array.from({ length: n }, (_, i) => (random() * 2 - 1) * Math.exp(-i / (RATE * (0.012 + 0.03 * hard))));
  const out = blow.map((v) => v * 0.22);
  ring(blow, 75, 1.2, 9, out, false);
  ring(blow, 170, 1.5, 5, out, false);
  for (let k = 0; k < 7; k += 1) ring(blow, 420 * (1 + k * 0.62 + random() * 0.4), 14 + random() * 22, (2.6 * hard) / (1 + k * 0.4), out, false);
  const bits = new Float32Array(n);
  for (let k = 0; k < 26 * hard; k += 1) {
    const at = Math.floor((0.05 + random() * 0.6) * n);
    for (let j = 0; j < 300 && at + j < n; j += 1) bits[at + j] += (random() * 2 - 1) * Math.exp(-j / 40) * (1 - at / n) * 1.6;
  }
  ring(bits, 2600, 2, 0.8 * hard, out, false);
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  return out.map((v, i) => Math.tanh((v / peak) * 1.8) * Math.min(1, (n - i) / 2000));
}

// Turbo dumping its pressure when you lift off.
export function blowOff() {
  const random = createRandom(31);
  const n = Math.round(RATE * 0.42);
  const air = noise(n, random);
  const out = new Float32Array(n);
  ring(air, 2600, 1.1, 1, out, false);
  ring(air, 5200, 1.4, 0.7, out, false);
  return level(out.map((v, i) => {
    const t = i / RATE;
    return v * Math.min(1, t / 0.008) * Math.exp(-t / 0.11) * (0.75 + 0.25 * Math.sin(TAU * 34 * t)) * Math.min(1, (n - i) / 1500);
  }), 0.16);
}

export const clampRate = (v) => clamp(v, 0.2, 4);
