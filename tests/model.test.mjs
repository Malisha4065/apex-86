import test from 'node:test';
import assert from 'node:assert/strict';
import { CABIN, createCabin } from '../src/car/model.js';

test('the roof meets the panels below it all the way round', () => {
  const { roof } = CABIN;
  const p = createCabin().roof.getAttribute('position');
  let edges = 0;
  let highest = 0;
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    highest = Math.max(highest, y - roof.y);
    const edge = Math.abs(Math.abs(x) - roof.hw) < 1e-4 || Math.abs(z - roof.front) < 1e-4 || Math.abs(z - roof.back) < 1e-4;
    if (!edge) continue;
    edges += 1;
    assert.ok(Math.abs(y - roof.y) < 1e-4, `gap of ${((y - roof.y) * 1000).toFixed(0)} mm at ${x.toFixed(2)}, ${z.toFixed(2)}`);
  }
  assert.ok(edges > 20);
  assert.ok(highest > 0.02, 'the roof is still domed');
});
