import test from 'node:test';
import assert from 'node:assert/strict';
import { brands } from './helpers.mjs';

test('Brands Hatch has its real length and hills', () => {
  assert.ok(Math.abs(brands.length - 3908) < 15, `${brands.length} m`);
  assert.ok(Math.max(...brands.y) - Math.min(...brands.y) > 30);
});

test('finds points beside the track, with left as positive', () => {
  for (let i = 0; i < brands.count; i += 37) {
    for (const offset of [-5, 0, 5]) {
      const spot = brands.locate(brands.x[i] + brands.tz[i] * offset, brands.z[i] - brands.tx[i] * offset);
      assert.ok(Math.abs(spot.offset - offset) < 0.3, `offset ${offset} at ${i} gave ${spot.offset}`);
    }
  }
});

test('barriers leave room beside the road and never cross each other', () => {
  for (let i = 0; i < brands.count; i += 1) {
    assert.ok(brands.leftSide.wall[i] > brands.left[i] + 2, `left barrier at ${i}`);
    assert.ok(brands.rightSide.wall[i] > brands.right[i] + 2, `right barrier at ${i}`);
    for (const [side, dir] of [[brands.leftSide, 1], [brands.rightSide, -1]]) {
      const out = side.wall[i];
      const spot = brands.locate(brands.x[i] + brands.tz[i] * dir * out, brands.z[i] - brands.tx[i] * dir * out);
      assert.ok(Math.abs(Math.abs(spot.offset) - out) < 1.2, `barrier at ${i} is ${spot.offset} from the nearest road, not ${out}`);
    }
  }
});

test('the ground has no steps the car could trip on', () => {
  let worst = 0;
  for (let i = 0; i < brands.count; i += 1) {
    const j = brands.at(i + 1);
    for (const offset of [-9, -4, 0, 4, 9]) {
      const h = (k) => brands.groundHeight(brands.x[k] + brands.tz[k] * offset, brands.z[k] - brands.tx[k] * offset);
      worst = Math.max(worst, Math.abs(h(i) - h(j)));
    }
  }
  assert.ok(worst < 0.7, `${worst.toFixed(2)} m step`);
});
