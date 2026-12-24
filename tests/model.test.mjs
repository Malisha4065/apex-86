import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS } from '../src/car/cars.js';
import { BODIES } from '../src/car/model.js';
import { createHull } from '../src/car/hull.js';
import { outside } from './helpers.mjs';

for (const [id, { createParts }] of Object.entries(BODIES)) test(`${id}: the outline used in collisions covers the body`, () => {
  const hull = createHull(CARS[id].size.hull);
  assert.ok(outside(hull, 0, 0) < -0.8 && outside(hull, 2, 0) > 1, 'measured the right way round');
  let widest = -1;
  for (const [name, g] of Object.entries(createParts(true))) {
    if (!g || ['tyre', 'rim', 'disc', 'caliper'].includes(name)) continue; // these are placed at each wheel
    const p = g.getAttribute('position');
    // Mirrors and spoilers are higher up, and may poke out over a barrier.
    for (let i = 0; i < p.count; i += 1) if (p.getY(i) < 0.72) widest = Math.max(widest, outside(hull, p.getX(i), p.getZ(i)));
  }
  assert.ok(widest < 0.05, `sticks out ${(widest * 100).toFixed(0)} cm`);
  assert.ok(widest > -0.06, `${(-widest * 100).toFixed(0)} cm too big`);
});

test('every car has a body of its own', () => {
  for (const id of Object.keys(CARS)) assert.ok(BODIES[id], id);
  assert.equal(new Set(Object.values(BODIES)).size, Object.keys(CARS).length);
});

for (const [id, { cabin, createCabin }] of Object.entries(BODIES)) test(`${id}: the roof meets the panels below it all the way round`, () => {
  const { roof } = cabin;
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

for (const [id, { createParts }] of Object.entries(BODIES)) test(`${id}: every part is well formed, and the distant version is light`, () => {
  const count = (fine) => Object.entries(createParts(fine)).filter(([, g]) => g).reduce((sum, [name, g]) => {
    for (const key of ['position', 'normal']) assert.ok(g.getAttribute(key).array.every(Number.isFinite), `${name} has a broken ${key}`);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    assert.ok(max.x < 1.05 && min.x > -1.05 && max.z < 2.4 && min.z > -2.4 && max.y < 1.45, `${name} sticks out of the car`);
    return sum + (g.index ? g.index.count : g.getAttribute('position').count) / 3 * (['tyre', 'rim', 'disc', 'caliper'].includes(name) ? 4 : 1);
  }, 0);
  assert.ok(count(true) < 40000, `${count(true)} triangles`);
  assert.ok(count(false) < 6000);
});
