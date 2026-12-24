import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUITS } from '../src/tracks/circuits.js';
import { tracks } from './helpers.mjs';

// How far apart the highest and lowest points of each lap should be, in metres.
const HILLS = { 'brands-hatch': [30, 40], monza: [8, 18], spa: [95, 110], spielberg: [58, 68] };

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
