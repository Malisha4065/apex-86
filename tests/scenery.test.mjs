import test from 'node:test';
import assert from 'node:assert/strict';
import { treeShapes } from '../src/world/scenery.js';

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
