import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, easeSteering, stepCar } from '../src/car/physics.js';
import { createAutopilot } from '../src/car/autopilot.js';
import { createLaps, formatTime } from '../src/game/laps.js';
import { brands, STEP } from './helpers.mjs';

const drive = (car, input, seconds, each = () => {}) => {
  for (let t = 0; t < seconds; t += STEP) { stepCar(car, { steer: 0, throttle: 0, brake: 0, handbrake: false, ...input }, STEP); each(car, t); }
  return car;
};

test('reaches 100 km/h in three to five seconds on the straight', () => {
  const car = createCar(brands, 3700);
  let time = null;
  drive(car, { throttle: 1 }, 7, (c, t) => { if (time === null && c.speed > 27.78) time = t; });
  assert.ok(time > 2.5 && time < 5, `${time}`);
});

test('braking stops the car, and holding the pedal then backs it up', () => {
  const car = createCar(brands, 3700);
  drive(car, { throttle: 1 }, 3);
  drive(car, { brake: 1 }, 2.2);
  assert.ok(car.speed <= 0.5);
  drive(car, { brake: 1 }, 2);
  assert.ok(car.speed < -2);
});

test('steers left for positive input', () => {
  const car = createCar(brands, 3700);
  drive(car, { throttle: 1 }, 2);
  const before = car.heading;
  drive(car, { throttle: 0.4, steer: 1 }, 0.4);
  assert.ok(car.heading > before);
});

test('drifts on the handbrake without ever spinning, and recovers when released', () => {
  const car = createCar(brands, 3650);
  drive(car, { throttle: 1 }, 3);
  drive(car, { throttle: 1, steer: -1, handbrake: true }, 0.35);
  let most = 0;
  drive(car, { throttle: 1, steer: -1 }, 0.5, (c) => { most = Math.max(most, Math.abs(c.slide)); });
  assert.ok(most > 0.3 && most < 0.8, `slide angle ${most}`);
  drive(car, { throttle: 0.5 }, 1);
  assert.ok(Math.abs(car.slide) < 0.06, `still sliding at ${car.slide}`);
});

test('barriers keep the car in, however it is driven', () => {
  let n = 7;
  const random = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  const car = createCar(brands, 100);
  for (let i = 0; i < 400; i += 1) {
    const input = { steer: random() * 2 - 1, throttle: random() > 0.2 ? 1 : 0, brake: random() > 0.9 ? 1 : 0, handbrake: random() > 0.8 };
    drive(car, input, 0.4, (c) => {
      assert.ok(Number.isFinite(c.x + c.y + c.z + c.speed + c.heading));
      assert.ok(Math.abs(c.spot.offset) <= brands.wallAt(c.spot) + 0.5, `outside at ${c.spot.s}`);
      assert.ok(c.speed < 80);
    });
  }
});

test('the autopilot laps cleanly, in a believable time', () => {
  const car = createCar(brands, brands.length - 40);
  const pilot = createAutopilot(brands);
  const laps = createLaps(brands.length, car.spot.s);
  let hits = 0;
  let off = 0;
  for (let t = 0; t < 260 && laps.finished < 2; t += STEP) {
    stepCar(car, pilot(car), STEP);
    if (car.hit > 1) hits += 1;
    if (car.surface === 'grass' || car.surface === 'gravel') off += STEP;
    laps.update(car.spot.s, STEP);
  }
  assert.equal(laps.finished, 2);
  assert.equal(hits, 0);
  assert.ok(off < 1, `${off.toFixed(1)} s off the road`);
  assert.ok(laps.last > 75 && laps.last < 115, formatTime(laps.last));
  console.log(`autopilot lap: ${formatTime(laps.last)}`);
});

test('turning round at the line does not count as a lap', () => {
  const laps = createLaps(1000, 990);
  for (const s of [995, 5, 20, 5, 995, 980, 995, 5, 15]) laps.update(s, 0.1);
  assert.equal(laps.finished, 0);
  assert.equal(laps.lap, 1);
});

test('times read like a lap board', () => {
  assert.equal(formatTime(null), '-:--.---');
  assert.equal(formatTime(83.4567), '1:23.457');
  assert.equal(formatTime(59.9996), '1:00.000');
});

test('a beginner using only the arrow keys can lap without hitting anything', () => {
  const car = createCar(brands, brands.length - 40);
  const laps = createLaps(brands.length, car.spot.s);
  const input = { steer: 0, throttle: 0, brake: 0, handbrake: false };
  let hits = 0;
  for (let n = 0; n < 200 / STEP && !laps.finished; n += 1) {
    // Late, on-or-off key presses: looks at the road only eight times a second.
    if (n % 15 === 0) {
      const k = brands.at(car.spot.i + Math.round((6 + car.speed * 0.45) / brands.step));
      const turn = Math.atan2(brands.x[k] - car.x, brands.z[k] - car.z) - car.travel;
      const e = turn - Math.PI * 2 * Math.round(turn / (Math.PI * 2));
      input.wanted = e > 0.05 ? 1 : e < -0.05 ? -1 : 0;
      let safe = 99;
      for (let q = 0; q < 20 + car.speed ** 2 / 22 / brands.step; q += 1) {
        safe = Math.min(safe, Math.sqrt(12 / Math.max(Math.abs(brands.curve[brands.at(car.spot.i + q)]), 1e-4) + 22 * q * brands.step));
      }
      input.throttle = car.speed < safe ? 1 : 0;
      input.brake = 1 - input.throttle;
    }
    input.steer = easeSteering(input.steer, input.wanted, car.speed, STEP);
    stepCar(car, input, STEP);
    if (car.hit > 1) hits += 1;
    laps.update(car.spot.s, STEP);
  }
  assert.equal(laps.finished, 1);
  assert.equal(hits, 0);
  console.log(`arrow-key lap: ${formatTime(laps.last)}`);
});
