import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS } from '../src/car/cars.js';
import { createRace } from '../src/race/race.js';
import { LIVERIES } from '../src/race/liveries.js';
import { FIELD, YOU } from '../src/race/race.js';
import { brands, STEP, tracks } from './helpers.mjs';

const still = { steer: 0, throttle: 0, brake: 0, handbrake: false };
const average = { skill: 0.92, bold: 0.5, nerve: 0.9, seed: 3 };

test('every driver has a livery', () => {
  for (const { number } of [...FIELD, YOU]) assert.ok(LIVERIES[number], number);
});

test('nobody moves until the lights go out', () => {
  const race = createRace(brands, { seed: 2 });
  const before = race.entries.map((e) => [e.car.x, e.car.z]);
  let most = 0;
  while (race.state === 'lights') { race.update({ ...still, throttle: 1 }, STEP); most = Math.max(most, race.lights); }
  assert.equal(most, 5);
  race.entries.forEach((e, n) => assert.ok(Math.hypot(e.car.x - before[n][0], e.car.z - before[n][1]) < 0.1));
});

test('a whole race is clean, close and has overtaking', () => {
  const race = createRace(brands, { laps: 2, seed: 4 });
  let walls = 0;
  let off = 0;
  while (race.clock < 300 && race.entries.some((e) => e.time === null)) {
    race.update(still, STEP, average);
    for (const e of race.entries) {
      assert.ok(Number.isFinite(e.car.x + e.car.speed));
      if (e.time !== null) continue;
      if (e.car.hit > 3) walls += 1;
      if (e.car.surface === 'grass' || e.car.surface === 'gravel') off += STEP;
    }
  }
  const times = race.order.map((e) => e.time);
  assert.ok(times.every((t) => t !== null), 'everyone finishes');
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
  assert.deepEqual(race.order.map((e) => e.place), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.ok(walls <= 2, `${walls} barrier hits`);
  assert.ok(off < 20, `${off.toFixed(1)} s off the road`);
  assert.ok(race.passes >= 5, `${race.passes} passes`);
  assert.ok(times.at(-1) - times[0] < 30, `${(times.at(-1) - times[0]).toFixed(1)} s apart`);
});

test('opponents race cleanly on every circuit', () => {
  for (const [id, track] of Object.entries(tracks)) {
    const race = createRace(track, { laps: 1, seed: 7 });
    let walls = 0;
    let off = 0;
    while (race.clock < 260 && race.entries.some((e) => e.time === null)) {
      race.update(still, STEP, average);
      for (const e of race.entries) {
        if (e.time !== null) continue;
        assert.ok(e.stuck < 2.9, `${id}: ${e.who.name} is stuck at ${e.car.spot.s}`);
        if (e.car.hit > 3) walls += 1;
        if (e.car.surface === 'grass' || e.car.surface === 'gravel') off += STEP;
      }
    }
    assert.ok(race.entries.every((e) => e.time !== null), `${id}: everyone finishes`);
    assert.ok(walls <= 2, `${id}: ${walls} barrier hits`);
    assert.ok(off < 20, `${id}: ${off.toFixed(1)} s off the road`);
  }
});

test('harder levels are quicker', () => {
  const winner = (level) => {
    const race = createRace(brands, { laps: 1, seed: 6, level });
    while (race.clock < 200 && race.order[0].time === null) race.update(still, STEP, average);
    return race.order[0].time;
  };
  const [easy, normal, hard] = ['easy', 'normal', 'hard'].map(winner);
  assert.ok(easy > normal + 1 && normal > hard + 1, `${easy} ${normal} ${hard}`);
});

test('no car is much quicker than another, however hard you push', () => {
  for (const skill of [0.86, 0.94, 1]) {
    const times = Object.keys(CARS).map((car) => {
      const race = createRace(brands, { laps: 1, seed: 1, field: [], rolling: true, car });
      while (race.clock < 200 && race.player.time === null) race.update(still, STEP, { skill, bold: 0.5, nerve: 1, seed: 3 });
      return race.player.laps.last;
    });
    assert.ok(Math.max(...times) - Math.min(...times) < 1.2, `at ${skill}: ${times.map((t) => t.toFixed(2))}`);
  }
});

test('every car has a chance on every circuit', () => {
  for (const [id, track] of Object.entries(tracks)) {
    const times = Object.keys(CARS).map((car) => {
      const race = createRace(track, { laps: 1, seed: 1, field: [], rolling: true, car });
      while (race.clock < 260 && race.player.time === null) race.update(still, STEP, { skill: 0.94, bold: 0.5, nerve: 1, seed: 3 });
      return race.player.laps.last;
    });
    assert.ok(Math.max(...times) / Math.min(...times) < 1.02, `${id}: ${times.map((t) => t.toFixed(1))}`);
  }
});

test('the field steers round a car parked on the road', () => {
  const race = createRace(brands, { laps: 3, seed: 8 });
  while (race.clock < 130) race.update(still, STEP); // you never leave the grid
  const { car } = race.player;
  assert.ok(Math.abs(car.spot.s - (brands.length - 80.6)) < 25, `pushed to ${car.spot.s}`);
  race.entries.filter((e) => !e.player).forEach((e) => assert.ok(e.laps.finished >= 1, `${e.who.name} is stuck`));
});

test('results show the best lap of this race, not an older record', () => {
  const race = createRace(brands, { laps: 1, seed: 5, best: 60, field: [] });
  while (race.clock < 200 && race.player.time === null) race.update(still, STEP, average);
  assert.equal(race.player.laps.best, 60);
  assert.equal(race.player.laps.quickest, race.player.laps.last);
});
