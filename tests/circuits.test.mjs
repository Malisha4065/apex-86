import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS } from '../src/car/cars.js';
import { createRace } from '../src/race/race.js';
import { STEP, tracks } from './helpers.mjs';

const still = { steer: 0, throttle: 0, brake: 0, handbrake: false };
const average = { skill: 0.92, bold: 0.5, nerve: 0.9, seed: 3 };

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
