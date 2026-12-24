import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, easeSteering, stepCar } from '../src/car/physics.js';
import { CARS } from '../src/car/cars.js';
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

for (const [id, make] of Object.entries(CARS)) test(`${id}: a beginner using only the arrow keys can lap without hitting anything`, () => {
  const car = createCar(brands, brands.length - 40, 0, make);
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
  console.log(`arrow-key lap, ${id}: ${formatTime(laps.last)}`);
});

// A flat, endless plain, so that only the car matters.
const plain = { ...brands, surface: () => 'road', wallAt: () => 999, groundHeight: () => 0, locate: (x, z, out = {}) => Object.assign(out, { i: 0, t: 0, s: 0, tx: 0, tz: 1, offset: 0 }) };
const at = (id, speed) => Object.assign(createCar(plain, 0, 0, CARS[id]), { speed, gear: 3 });
const [K3, S23, T9, RZ6, V8] = ['kessler-k3', 'brenner-s23', 'falkner-t9', 'hayasei-rz6', 'veltrano-v8'];

test('the S23 turns best but runs out of speed, and the T9 leaps out of corners', () => {
  const top = (id) => drive(at(id, 50), { throttle: 1 }, 30).speed * 3.6;
  const turned = (id) => { const car = at(id, 30); const { travel } = car; return drive(car, { steer: 1, throttle: 0.6 }, 0.4).travel - travel; };
  const leap = (id) => drive(at(id, 20), { throttle: 1 }, 2).speed;
  assert.ok(top(S23) < top(K3) - 10 && top(S23) < top(T9) - 10, `${top(S23)} ${top(K3)} ${top(T9)}`);
  assert.ok(turned(S23) > turned(K3) * 1.08 && turned(K3) > turned(T9) * 1.04, `${turned(S23)} ${turned(K3)} ${turned(T9)}`);
  assert.ok(leap(T9) > leap(K3) + 1 && leap(T9) > leap(S23) + 1, `${leap(S23)} ${leap(K3)} ${leap(T9)}`);
});

test('lifting off in a corner swings the tail of the T9 only, and power catches it', () => {
  for (const id of Object.keys(CARS)) {
    const car = drive(at(id, 35), { steer: 1, throttle: 0.7 }, 0.8);
    let most = 0;
    // However long you stay off the power, it never spins.
    drive(car, { steer: 1 }, 1.5, (c) => { most = Math.max(most, Math.abs(c.slide)); });
    if (id === T9) assert.ok(most > 0.2 && most < 0.45, `slide angle ${most}`); else assert.ok(most < 0.1, `${id} slides by ${most}`);
    drive(car, { steer: 0.2, throttle: 1 }, 0.7);
    assert.ok(Math.abs(car.slide) < 0.06, `${id} is still sliding at ${car.slide}`);
  }
});

test('the K3 keeps the most grip on kerbs and grass', () => {
  for (const id of [S23, T9, RZ6, V8]) assert.ok(CARS[id].handling.rough < CARS[K3].handling.rough, id);
});

test('the RZ6 launches best of the others, and the V8 is fastest but slow to stop', () => {
  const launch = (id) => drive(at(id, 0), { throttle: 1 }, 1.5).speed;
  const top = (id) => drive(at(id, 50), { throttle: 1 }, 30).speed * 3.6;
  const stop = (id) => { let time = 0; drive(at(id, 50), { brake: 1 }, 4, (c, t) => { if (c.speed > 1) time = t; }); return time; };
  for (const id of [K3, S23, T9, V8]) assert.ok(launch(RZ6) > launch(id) + 0.5, `${launch(RZ6)} against ${id} ${launch(id)}`);
  for (const id of [K3, S23, T9, RZ6]) {
    assert.ok(top(V8) > top(id) + 8, `${top(V8)} against ${id} ${top(id)}`);
    assert.ok(stop(V8) > stop(id) * 1.15, `${stop(V8)} against ${id} ${stop(id)}`);
  }
});

test('the RZ6 and V8 are heavy in slow corners, and at home in fast ones', () => {
  // How hard each car corners at full lock and a steady speed.
  const corner = (id, speed) => { let side = 0; drive(at(id, speed), { steer: 1, throttle: 0.5 }, 0.5, (c) => { c.speed = speed; side = c.sideForce; }); return side; };
  for (const id of [RZ6, V8]) {
    for (const other of [K3, S23]) assert.ok(corner(id, 18) < corner(other, 18) * 0.97, `${id} ${corner(id, 18)}, ${other} ${corner(other, 18)}`);
    assert.ok(corner(id, 50) > corner(K3, 50), `${id} ${corner(id, 50)}, K3 ${corner(K3, 50)}`);
  }
});
