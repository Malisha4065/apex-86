import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUITS } from '../src/tracks/circuits.js';
import { createCar, stepCar } from '../src/car/physics.js';
import { resolveContact } from '../src/race/contact.js';
import { brands, STEP, tracks } from './helpers.mjs';

// How far apart the highest and lowest points of each lap should be, in metres.
const HILLS = { 'brands-hatch': [30, 40], monza: [8, 18], spa: [95, 110], spielberg: [58, 68], suzuka: [36, 45] };

test('every circuit has its real length and hills', () => {
  for (const [id, track] of Object.entries(tracks)) {
    assert.ok(Math.abs(track.length - CIRCUITS[id].length) < 15, `${id}: ${track.length} m`);
    const climb = Math.max(...track.y) - Math.min(...track.y);
    assert.ok(climb > HILLS[id][0] && climb < HILLS[id][1], `${id}: ${climb} m of hills`);
  }
});

test('corners are named in order, and really bend', () => {
  for (const [id, track] of Object.entries(tracks)) {
    let last = 0;
    for (const { name, from, to } of track.data.corners) {
      assert.ok(from >= last && to > from && to < track.length, `${id}: ${name} ${from}-${to}`);
      last = from;
      let bend = 0;
      for (let s = from; s < to; s += track.step) bend = Math.max(bend, Math.abs(track.curve[track.at(Math.round(s / track.step))]));
      assert.ok(bend > 0.002, `${id}: ${name} is straight`);
    }
  }
});

test('finds points beside the track, with left as positive', () => {
  for (const [id, track] of Object.entries(tracks)) {
    for (let i = 0; i < track.count; i += 37) {
      for (const offset of [-5, 0, 5]) {
        const spot = track.locate(track.x[i] + track.tz[i] * offset, track.z[i] - track.tx[i] * offset, {}, i);
        assert.ok(Math.abs(spot.offset - offset) < 0.4, `${id}: offset ${offset} at ${i} gave ${spot.offset}`);
      }
    }
  }
});

test('barriers leave room beside the road and never cross each other', () => {
  for (const [id, track] of Object.entries(tracks)) {
    for (let i = 0; i < track.count; i += 1) {
      assert.ok(track.leftSide.wall[i] > track.left[i] + 1.8, `${id}: left barrier at ${i}`);
      assert.ok(track.rightSide.wall[i] > track.right[i] + 1.8, `${id}: right barrier at ${i}`);
      for (const [side, dir] of [[track.leftSide, 1], [track.rightSide, -1]]) {
        const out = side.wall[i];
        const spot = track.locate(track.x[i] + track.tz[i] * dir * out, track.z[i] - track.tx[i] * dir * out, {}, i);
        assert.ok(Math.abs(Math.abs(spot.offset) - out) < 1.2, `${id}: barrier at ${i} is ${spot.offset} from the nearest road, not ${out}`);
      }
    }
  }
});

test('the ground has no steps the car could trip on', () => {
  for (const [id, track] of Object.entries(tracks)) {
    let worst = 0;
    for (let i = 0; i < track.count; i += 1) {
      const j = track.at(i + 1);
      for (const offset of [-9, -4, 0, 4, 9]) {
        if (offset * track.curve[i] > 0.6) continue; // too close to the middle of a hairpin
        const h = (k) => track.groundHeight(track.x[k] + track.tz[k] * offset, track.z[k] - track.tx[k] * offset, undefined, k);
        worst = Math.max(worst, Math.abs(h(i) - h(j)));
      }
    }
    assert.ok(worst < 0.7, `${id}: ${worst.toFixed(2)} m step`);
  }
});

test('Suzuka tells its bridge from the road below', () => {
  const track = tracks.suzuka;
  const { from, to, under } = track.data.bridge;
  const upper = track.at(Math.round((from + to) / 2 / track.step));
  const lower = track.at(Math.round(under / track.step));
  assert.ok(track.y[upper] - track.y[lower] > 5.5, `${track.y[upper] - track.y[lower]} m apart`);
  // The very same point, seen from each road, and from nowhere in particular.
  const [x, z] = [track.x[upper], track.z[upper]];
  assert.ok(Math.abs(track.locate(x, z, {}, upper).i - upper) < 3);
  assert.ok(Math.abs(track.locate(x, z, {}, lower).i - lower) < 6);
  assert.ok(Math.abs(track.locate(x, z).i - lower) < 6);
  assert.ok(track.groundHeight(x, z, undefined, upper) - track.groundHeight(x, z, undefined, lower) > 5.5);
  assert.ok(track.deckAbove(x, z) < Infinity && brands.deckAbove(brands.x[0], brands.z[0]) === Infinity);
  // A car on the bridge never bumps one passing below.
  const [over, below] = [createCar(track, (from + to) / 2), createCar(track, under)];
  assert.ok(Math.hypot(over.x - below.x, over.z - below.z) < 2);
  const before = [over.x, over.z, below.x, below.z];
  resolveContact([over, below]);
  assert.deepEqual([over.x, over.z, below.x, below.z], before);
  // The same two do touch once they are on the same road.
  below.y = over.y;
  resolveContact([over, below]);
  assert.notDeepEqual([over.x, over.z, below.x, below.z], before);
  // Drive across, and drive under.
  for (const middle of [(from + to) / 2, under]) {
    const car = createCar(track, middle - 70);
    car.speed = 40;
    for (let t = 0; t < 3.5; t += STEP) {
      stepCar(car, { steer: 0, throttle: 0.4, brake: 0, handbrake: false }, STEP);
      assert.ok(Math.abs(car.y - track.y[car.spot.i]) < 1.5, `fell to ${car.y} at ${car.spot.s}`);
      assert.ok(Math.abs(car.spot.s - middle) < 120, `jumped to ${car.spot.s}`);
    }
  }
});
