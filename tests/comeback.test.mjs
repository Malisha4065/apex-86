import test from 'node:test';
import assert from 'node:assert/strict';
import { createAutopilot } from '../src/car/autopilot.js';
import { CARS } from '../src/car/cars.js';
import { placeCar } from '../src/car/physics.js';
import { createRace } from '../src/race/race.js';
import { brands, STEP, tracks } from './helpers.mjs';

const still = { steer: 0, throttle: 0, brake: 0, handbrake: false };
const alone = (track, car) => createRace(track, { laps: 5, seed: 1, field: [], rolling: true, car });

test('you can only go back after hitting the sand, and not once you are on the road again', () => {
  const race = alone(brands);
  const { player } = race;
  race.update(still, STEP);
  assert.equal(race.comeBack(), false, 'on the road');
  const i = brands.leftSide.trap.findIndex((t, n) => t && brands.surface({ i: n, t: 0, offset: brands.leftSide.wall[n] - 2 }) === 'gravel');
  placeCar(player.car, i * brands.step, brands.left[i] + 2);
  race.update(still, STEP);
  assert.equal(player.car.surface, 'grass');
  assert.equal(player.canReturn, false, 'only on the grass');
  placeCar(player.car, i * brands.step, brands.leftSide.wall[i] - 2);
  race.update(still, STEP);
  assert.equal(player.canReturn, true, 'in the sand');
  // It still counts on the grass between the sand and the road.
  placeCar(player.car, i * brands.step, brands.left[i] + 2);
  race.update(still, STEP);
  assert.equal(player.canReturn, true);
  placeCar(player.car, i * brands.step, 0);
  race.update(still, STEP);
  assert.equal(player.canReturn, false, 'back on the road');
  assert.equal(race.comeBack(), false);
});

test('a car that is stuck or facing the wrong way can go back too, but not one that is waiting', () => {
  const after = (seconds, input, place) => {
    const race = alone(brands);
    race.update(still, STEP);
    place(race.player.car);
    for (let t = 0; t < seconds; t += STEP) race.update(input, STEP);
    return race.player.canReturn;
  };
  assert.equal(after(3, still, (car) => placeCar(car, 300, 0)), false, 'parked on the road');
  assert.equal(after(1, still, (car) => placeCar(car, 300, brands.left[150] + 2)), false, 'only just stopped');
  assert.equal(after(3, still, (car) => placeCar(car, 300, brands.left[150] + 2)), true, 'stopped on the grass');
  assert.equal(after(3, still, (car) => { placeCar(car, 300, 0); car.heading += Math.PI; car.travel += Math.PI; }), true, 'the wrong way round');
});

test('skipping the brakes and coming back from the sand always costs time, but only a few seconds', () => {
  const after = 600; // metres in which to compare the two
  let trips = 0;
  let make = 0;
  for (const [id, track] of Object.entries(tracks)) {
    // Every car takes a turn.
    const car = Object.keys(CARS)[make % 5];
    make += 1;
    const auto = createAutopilot(track);
    const clean = alone(track, car);
    const clock = [];
    const speed = [];
    while (clean.player.laps.distance < track.length * 2) {
      clean.update(auto(clean.player.car), STEP);
      while (clock.length <= clean.player.laps.distance) { clock.push(clean.clock); speed.push(clean.player.car.speed); }
    }
    for (let from = Math.ceil(track.length) + 20; from < track.length * 2 - after - 20; from += 110) {
      const race = alone(track, car);
      const { player } = race;
      const s = from - track.length;
      placeCar(player.car, s, 0);
      Object.assign(player.car, { speed: speed[from], gear: 4 });
      race.update(auto(player.car), STEP);
      const start = player.laps.distance;
      let time = STEP;
      let back = false;
      while (player.laps.distance < start + after && time < 40) {
        const input = auto(player.car);
        race.update(back ? input : { ...input, throttle: 1, brake: 0 }, STEP);
        time += STEP;
        if (!back && player.canReturn) {
          const { home } = player;
          assert.ok(race.comeBack());
          back = true;
          race.update(still, STEP);
          assert.ok(player.laps.distance < home, `${id}: came back further ahead`);
          assert.ok(['road', 'kerb'].includes(player.car.surface) && player.car.speed > 5, `${id}: rolling on the road`);
        }
        if (!back && time > 6) break;
      }
      if (!back) continue;
      trips += 1;
      const cost = time - (clock[from + after] - clock[from]);
      assert.ok(cost > 0.3, `${id} at ${s.toFixed(0)}: gained ${(-cost).toFixed(1)} s`);
      assert.ok(cost < 6, `${id} at ${s.toFixed(0)}: lost ${cost.toFixed(1)} s`);
    }
  }
  assert.ok(trips > 60, `${trips} trips`);
});

test('nobody comes back on top of another car, or right in front of one', () => {
  for (const [id, track] of Object.entries(tracks)) for (let seed = 1; seed <= 8; seed += 1) {
    const race = createRace(track, { laps: 1, seed });
    const { player } = race;
    const auto = createAutopilot(track);
    while (race.clock < 5 + seed * 3) race.update(auto(player.car), STEP);
    // Dropped in the sand in the middle of the field.
    const other = race.order[4].player ? race.order[3] : race.order[4];
    Object.assign(player, { sand: true, home: other.laps.distance + 60 });
    const i = other.car.spot.i;
    placeCar(player.car, i * track.step, track.leftSide.wall[i] - 2.6);
    player.canReturn = true;
    assert.ok(race.comeBack());
    let hardest = 0;
    for (let t = 0; t < 2; t += STEP) {
      race.update(still, STEP, { skill: 0.9, bold: 0.3, nerve: 1, seed: 1 }); // a driver who looks out for others
      hardest = Math.max(hardest, player.car.bump);
      if (t === 0) for (const e of race.entries) if (e !== player) assert.ok(Math.hypot(e.car.x - player.car.x, e.car.z - player.car.z) > 2.2, `${id}: on top of ${e.who.name}`);
    }
    assert.ok(hardest < 12, `${id}, ${seed}: hit at ${hardest.toFixed(1)} m/s`);
  }
});
