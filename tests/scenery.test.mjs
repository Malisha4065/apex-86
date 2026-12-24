import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LOOKS } from '../src/world/looks.js';
import { createTrees, treeShapes } from '../src/world/scenery.js';
import { tracks } from './helpers.mjs';

// What a tree covers seen from the side, turned a few ways: its area and size.
function outline(geometry, turn) {
  const p = geometry.getAttribute('position');
  const cell = 0.1;
  const filled = new Set();
  const box = { left: Infinity, right: -Infinity, low: Infinity, high: -Infinity };
  for (let k = 0; k < p.count; k += 3) {
    const [a, b, c] = [0, 1, 2].map((n) => [p.getX(k + n) * Math.cos(turn) + p.getZ(k + n) * Math.sin(turn), p.getY(k + n)]);
    for (const [x, y] of [a, b, c]) Object.assign(box, { left: Math.min(box.left, x), right: Math.max(box.right, x), low: Math.min(box.low, y), high: Math.max(box.high, y) });
    const side = (u, v, x, y) => (v[0] - u[0]) * (y - u[1]) - (v[1] - u[1]) * (x - u[0]);
    for (let x = Math.floor(Math.min(a[0], b[0], c[0]) / cell); x * cell <= Math.max(a[0], b[0], c[0]); x += 1) {
      for (let y = Math.floor(Math.min(a[1], b[1], c[1]) / cell); y * cell <= Math.max(a[1], b[1], c[1]); y += 1) {
        const s = [side(a, b, x * cell, y * cell), side(b, c, x * cell, y * cell), side(c, a, x * cell, y * cell)];
        if (s.every((v) => v >= 0) || s.every((v) => v <= 0)) filled.add(`${x} ${y}`);
      }
    }
  }
  return { ...box, area: filled.size * cell * cell };
}

test('a distant tree has the same outline as the detailed one, with far fewer triangles', () => {
  const { near, far } = treeShapes();
  for (const kind of Object.keys(near)) {
    const triangles = (g) => g.getAttribute('position').count / 3;
    assert.ok(triangles(far[kind]) <= 26, `${kind}: ${triangles(far[kind])} triangles`);
    let ratio = 0;
    for (let turn = 0; turn < 3; turn += 0.5) {
      const [a, b] = [outline(near[kind], turn), outline(far[kind], turn)];
      assert.ok(Math.abs(a.low - b.low) < 0.05 && Math.abs(a.high - b.high) < 0.05, `${kind}: from ${b.low.toFixed(1)} to ${b.high.toFixed(1)} m, not ${a.low.toFixed(1)} to ${a.high.toFixed(1)}`);
      assert.ok(Math.abs((a.right - a.left) - (b.right - b.left)) < 0.9, `${kind}: ${(b.right - b.left).toFixed(1)} m wide, not ${(a.right - a.left).toFixed(1)}`);
      ratio += b.area / a.area / 6;
    }
    assert.ok(ratio > 0.9 && ratio < 1.1, `${kind}: covers ${(ratio * 100).toFixed(0)}% of the detailed tree`);
  }
});

test('every tree in the picture is drawn once, in a handful of batches', () => {
  for (const id of ['monza', 'spa']) {
    const track = tracks[id];
    const look = LOOKS[id];
    const boundsOf = (shape) => ({ x0: Math.min(...shape.map((p) => p[0])), x1: Math.max(...shape.map((p) => p[0])), z0: Math.min(...shape.map((p) => p[1])), z1: Math.max(...shape.map((p) => p[1])) });
    const trees = createTrees(track, track.data.woods.map((shape) => ({ shape, box: boundsOf(shape) })), () => false, look);
    assert.ok(trees.children.length <= 6, `${trees.children.length} batches`);
    assert.equal(trees.userData.blocks.reduce((sum, b) => sum + b.count, 0), trees.userData.count);
    const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.25, 2600);
    let most = 0;
    for (let n = 0; n < 40; n += 1) {
      const i = Math.floor((n * track.count) / 40);
      const way = n % 4 ? 1 : -1; // looking back now and then
      camera.position.set(track.x[i], track.y[i] + 2, track.z[i]);
      camera.lookAt(track.x[i] + track.tx[i] * way, track.y[i] + 2, track.z[i] + track.tz[i] * way);
      trees.userData.update(camera);
      const drawn = new Map();
      for (const batch of trees.children) if (batch.visible) for (let k = 0; k < batch.count; k += 1) {
        const at = [...batch.instanceMatrix.array.subarray(k * 16, k * 16 + 16), ...batch.instanceColor.array.subarray(k * 3, k * 3 + 3)].join();
        drawn.set(at, (drawn.get(at) ?? 0) + 1);
      }
      assert.ok([...drawn.values()].every((times) => times === 1), `${id}: a tree is drawn twice`);
      most = Math.max(most, drawn.size);
      const spot = new THREE.Vector3();
      for (const { count, places, colours } of trees.userData.blocks) for (let k = 0; k < count; k += 1) {
        spot.set(places[k * 16 + 12], places[k * 16 + 13] + 4, places[k * 16 + 14]);
        if (spot.distanceTo(camera.position) > look.haze.to - 1) continue;
        const seen = spot.project(camera);
        if (Math.abs(seen.x) > 1 || Math.abs(seen.y) > 1 || seen.z > 1) continue;
        assert.ok(drawn.has([...places.subarray(k * 16, k * 16 + 16), ...colours.subarray(k * 3, k * 3 + 3)].join()), `${id}: a tree is missing at ${i}`);
      }
    }
    assert.ok(most > 100 && most < trees.userData.count * 0.7, `${id}: ${most} of ${trees.userData.count} trees at once`);
  }
});
