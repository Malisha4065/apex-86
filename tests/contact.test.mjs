import test from 'node:test';
import assert from 'node:assert/strict';
import { createAutopilot } from '../src/car/autopilot.js';
import { CARS } from '../src/car/cars.js';
import { placeHull } from '../src/car/hull.js';
import { createCar, stepCar } from '../src/car/physics.js';
import { createCarVisual } from '../src/car/visual.js';
import { resolveContact } from '../src/race/contact.js';
import { createRace } from '../src/race/race.js';
import { brands, outside, STEP, tracks } from './helpers.mjs';

// How far the car's outline reaches into a barrier, in metres.
function buried(car) {
  const { track } = car;
  const p = placeHull(car, []);
  let most = -Infinity;
  for (let k = 0; k < p.length; k += 2) {
    const spot = track.locate(p[k], p[k + 1], {}, car.spot.i);
    if (spot) most = Math.max(most, Math.abs(spot.offset) - track.faceAt(spot));
  }
  return most;
}
// A car beside the road, turned `angle` away from facing the nearest barrier.
function facingBarrier(track, i, side, angle, make) {
  const face = (side > 0 ? track.leftSide : track.rightSide).face[i];
  const car = createCar(track, i * track.step, side * (face - 3.2), make);
  car.heading = car.travel = Math.atan2(track.tz[i] * side, -track.tx[i] * side) + angle;
  return car;
}

test('no part of a car goes through a barrier, whichever way it hits', () => {
  const makes = Object.values(CARS);
  let turn = 0;
  for (const [id, track] of Object.entries(tracks)) {
    for (let i = 20; i < track.count; i += 61) for (const side of [1, -1]) {
      const make = makes[turn % makes.length];
      turn += 1;
      for (const [angle, speed] of [[0, 25], [0.8, 40], [-1.4, 55], [Math.PI, -8], [2.4, -8]]) {
        const car = facingBarrier(track, i, side, angle, make);
        car.speed = speed;
        const input = { steer: angle ? 0.5 : 0, throttle: speed > 0 ? 1 : 0, brake: speed > 0 ? 0 : 1, handbrake: false };
        let hit = false;
        for (let n = 0; n < 120; n += 1) {
          stepCar(car, input, STEP);
          hit ||= car.hit > 0;
          if (n % 3) continue;
          const deep = buried(car);
          assert.ok(deep < 0.05, `${id}, ${make.name} at ${i}, side ${side}, turned ${angle}: ${deep.toFixed(2)} m into the barrier`);
        }
        if (angle === 0 || angle === Math.PI) assert.ok(hit, `${id} at ${i}, turned ${angle}, never reached the barrier`);
      }
    }
  }
});

test('a barrier never traps a car', () => {
  for (const side of [1, -1]) for (const i of [60, 200, 400, 640]) {
    // Nose in, just holding the throttle: it slides round and drives away.
    const car = facingBarrier(brands, i, side, 0.05);
    for (let t = 0; t < 2.5; t += STEP) stepCar(car, { steer: 0, throttle: 1, brake: 0, handbrake: false }, STEP);
    assert.ok(car.speed > 8, `nose in at ${i}: ${car.speed.toFixed(1)} m/s`);
    // Tail in: it simply drives off.
    const back = facingBarrier(brands, i, side, Math.PI);
    for (let t = 0; t < 2; t += STEP) stepCar(back, { steer: 0, throttle: 0, brake: 1, handbrake: false }, STEP);
    const { x, z } = back;
    for (let t = 0; t < 1.5; t += STEP) stepCar(back, { steer: 0, throttle: 1, brake: 0, handbrake: false }, STEP);
    assert.ok(Math.hypot(back.x - x, back.z - z) > 4, `tail in at ${i}`);
  }
});

test('the wall you hit follows the tyre stacks without a step', () => {
  for (const track of Object.values(tracks)) for (const { wall, face, trap } of [track.leftSide, track.rightSide]) {
    for (let i = 0; i < track.count; i += 1) {
      const next = track.at(i + 1);
      assert.ok(face[i] < wall[i], 'in front of the wall');
      if (trap[i]) assert.ok(wall[i] - face[i] > 0.55, 'in front of the tyres');
      assert.ok(Math.abs((wall[i] - face[i]) - (wall[next] - face[next])) < 0.2, `a step at ${i}`);
    }
  }
});

// How far a corner of either car is inside the other, in metres.
function sunk(a, b) {
  let most = -Infinity;
  for (const [one, two] of [[a, b], [b, a]]) {
    const p = placeHull(one, []);
    for (let k = 0; k < p.length; k += 2) {
      const [dx, dz] = [p[k] - two.x, p[k + 1] - two.z];
      const [sin, cos] = [Math.sin(two.heading), Math.cos(two.heading)];
      most = Math.max(most, -outside(two.hull, dx * cos - dz * sin, dx * sin + dz * cos));
    }
  }
  return most;
}

test('cars never sink into each other', () => {
  const makes = Object.values(CARS);
  for (let n = 0; n < 200; n += 1) {
    const angle = n * 2.4;
    const a = createCar(brands, 300, 0, makes[n % 5]);
    const b = createCar(brands, 300, 0, makes[(n + 2) % 5]);
    b.heading = b.travel = a.heading + n * 0.37;
    b.x += Math.sin(angle) * 6;
    b.z += Math.cos(angle) * 6;
    // Pushed together from every direction, a little at a time.
    let touched = false;
    for (let k = 0; k < 80; k += 1) {
      const [dx, dz] = [a.x - b.x, a.z - b.z];
      const d = Math.hypot(dx, dz);
      b.x += (dx / d) * 0.08;
      b.z += (dz / d) * 0.08;
      resolveContact([a, b]);
      touched ||= a.bump > 0;
      assert.ok(sunk(a, b) < 0.03, `${n}: ${sunk(a, b).toFixed(2)} m into each other`);
    }
    assert.ok(touched, `${n} never touched`);
  }
});

test('a light rub steers nobody off line, and a real hit costs speed', () => {
  // Side by side, the left one drifting to the right at two metres a second.
  const [right, left] = [createCar(brands, 300, 0), createCar(brands, 300, 1.6)];
  right.speed = left.speed = 40;
  left.travel -= 2 / 40;
  const { travel } = right;
  resolveContact([right, left]);
  assert.ok(right.bump > 1, 'they touched');
  assert.ok(Math.hypot(right.x - left.x, right.z - left.z) > 1.7, 'and were parted');
  assert.equal(right.travel, travel);
  // A rub that goes on is only felt once.
  right.bump = left.bump = 0;
  left.x = right.x + brands.tz[right.spot.i] * 1.7;
  left.z = right.z - brands.tx[right.spot.i] * 1.7;
  assert.ok(resolveContact([right, left]) > 0 && right.bump < 0.1);
  // Into the back of a slower car.
  const [front, back] = [createCar(brands, 300, 0), createCar(brands, 296, 0)];
  front.speed = 20;
  back.speed = 35;
  resolveContact([front, back]);
  assert.ok(back.speed < 30 && front.speed > 25, `${back.speed} ${front.speed}`);
});

// Just enough of a car model to see how the body leans, in degrees.
function createLean() {
  const part = () => ({ position: { set() {} }, rotation: { set(x, y, z) { this.z = z; } } });
  const model = { size: { axle: 1.3, half: 0.8, wheel: 0.31 }, root: part(), chassis: part(), aerial: part(), wheels: [], setFlame() {}, setBrakes() {}, setHeat() {} };
  const visual = createCarVisual(model);
  return (car, input) => { visual.update(car, input, STEP); return Math.abs(model.chassis.rotation.z) * 180 / Math.PI; };
}

test('a long push is one knock, and a new hit is still felt', () => {
  const [right, left] = [createCar(brands, 300, 0), createCar(brands, 300, 1.7)];
  let knocks = 0;
  for (let t = 0; t < 1; t += STEP) {
    // The left car keeps leaning on the right one, a little harder than a rub.
    right.speed = left.speed = 40;
    right.bump = left.bump = 0;
    right.rub -= STEP;
    left.rub -= STEP;
    right.travel = right.heading;
    left.travel = right.heading - 3.3 / 40;
    left.x = right.x + brands.tz[right.spot.i] * 1.65;
    left.z = right.z - brands.tx[right.spot.i] * 1.65;
    resolveContact([right, left]);
    if (right.bump > 0.8) knocks += 1;
  }
  assert.equal(knocks, 1);
  left.travel = right.heading - 8 / 40;
  left.x = right.x + brands.tz[right.spot.i] * 1.65;
  left.z = right.z - brands.tx[right.spot.i] * 1.65;
  resolveContact([right, left]);
  assert.ok(right.bump > 5, `${right.bump}`);
});

test('a hard hit rocks the body, but no race ever tips a car over', () => {
  // One hard hit from the side.
  const car = createCar(brands, 300, 0);
  const lean = createLean();
  const still = { steer: 0, throttle: 0, brake: 0, handbrake: false };
  let most = lean(car, still);
  Object.assign(car, { bump: 8, bumpSide: 1 });
  for (let t = 0; t < 1; t += STEP) { most = Math.max(most, lean(car, still)); car.bump = 0; }
  assert.ok(most > 3, `only ${most.toFixed(1)} degrees`);
  // A driver who hardly brakes, in the thick of the field.
  let knocks = 0;
  for (const [id, track] of Object.entries(tracks)) for (const seed of [1, 2]) {
    const race = createRace(track, { laps: 2, seed });
    const auto = createAutopilot(track, { pace: 1.1 });
    const leans = race.entries.map(createLean);
    while (race.clock < 20) {
      const input = auto(race.player.car);
      race.update({ ...input, throttle: 1, brake: input.brake * 0.3 }, STEP);
      race.entries.forEach((e, n) => {
        if (e.car.bump > 0.8) knocks += 1;
        const degrees = leans[n](e.car, e.input);
        assert.ok(degrees < 15, `${id}: ${e.who.name} leans ${degrees.toFixed(0)} degrees`);
      });
    }
  }
  assert.ok(knocks > 50, `${knocks} knocks`);
});
