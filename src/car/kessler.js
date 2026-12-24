// The Kessler K3: a made-up two-door touring car in the boxy style of the late
// 80s. Everything is grouped by material, in full detail for cars nearby and
// a simple version for cars far away.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../engine/maths.js';
import { CARS } from './cars.js';
import { TALL, WIDE, sheet } from './livery.js';
import { ball, barrel, box, faceAway, merge, ringAt, roundedOutline, skin, smooth, tint, trim, tube, wrap } from './shapes.js';

export const BADGES = { maker: 'KESSLER', model: 'K3 TURBO', badge: 'K3' };
const { axle: AXLE, wheel: WHEEL } = CARS['kessler-k3'].size;
const ARCH = 0.372;
const BACK = -2.13;
const FRONT = 2.13;
const LONG = FRONT - BACK;
const BLACK = '#17171f';
const RUBBER = '#23232d';

// Along the car: [z, half width, underside, shoulder height, extra height in the middle]
const PLAN = [
  [-2.13, 0.775, 0.3, 0.885, 0.01], [-2.05, 0.79, 0.24, 0.915, 0.02], [-1.5, 0.815, 0.2, 0.925, 0.025], [-0.8, 0.82, 0.17, 0.915, 0.03],
  [0, 0.82, 0.17, 0.9, 0.03], [0.65, 0.82, 0.17, 0.885, 0.035], [1.4, 0.81, 0.17, 0.835, 0.045], [1.95, 0.79, 0.17, 0.775, 0.03], [2.13, 0.775, 0.2, 0.745, 0.015],
];
function plan(z) {
  let i = 0;
  while (i < PLAN.length - 2 && z > PLAN[i + 1][0]) i += 1;
  const [a, b] = [PLAN[i], PLAN[i + 1]];
  const t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1);
  const [, half, low, shoulder, crown] = a.map((v, c) => lerp(v, b[c], t));
  // The nose and tail turn in, instead of ending in a sharp edge.
  const end = 1 - Math.sqrt(1 - (1 - clamp(Math.min(z - BACK, FRONT - z) / 0.1, 0, 1)) ** 2);
  return { half: half - 0.075 * end, low: low + 0.03 * end, shoulder: shoulder - 0.05 * end, crown };
}

// Boxy blisters over the wheels. They fade out just below the shoulder.
function flare(z, y) {
  const near = Math.min(Math.abs(z - AXLE), Math.abs(z + AXLE));
  const top = plan(z).shoulder - SHOULDER;
  return 0.058 * (1 - smoothstep(ARCH, ARCH + 0.16, near)) * (1 - smoothstep(top - 0.085, top, y));
}
const SHOULDER = 0.05; // how round the shoulder is

const ROOF_OPEN = { half: 0.655, front: 0.5, back: -1.36 }; // hole in the body, below the cabin

function createShell(fine) {
  const stations = new Set([...PLAN.map((p) => p[0]), ROOF_OPEN.front, ROOF_OPEN.back]);
  for (let z = BACK; z < FRONT; z += fine ? 0.14 : 0.5) stations.add(z);
  for (const d of fine ? [0.004, 0.015, 0.035, 0.065, 0.1] : [0.03, 0.1]) { stations.add(BACK + d); stations.add(FRONT - d); }
  const turns = fine ? 26 : 8;
  for (const wheel of [-AXLE, AXLE]) for (let a = 0; a <= turns; a += 1) stations.add(wheel - Math.cos((a / turns) * Math.PI) * ARCH);
  const zs = [...stations].sort((a, b) => a - b).filter((z, i, all) => !i || z - all[i - 1] > 0.002);
  const bend = fine ? 5 : 2;

  const strips = { left: [], right: [], top: [], under: [] };
  const arches = [[], []];
  for (const z of zs) {
    const { half, low: floor, shoulder, crown } = plan(z);
    let low = floor;
    [-AXLE, AXLE].forEach((wheel, n) => {
      const d = Math.abs(z - wheel);
      if (d <= ARCH + 1e-6) { low = Math.max(low, WHEEL + Math.sqrt(Math.max(ARCH * ARCH - d * d, 0))); arches[n].push([z, low]); }
    });
    const round = SHOULDER;
    const top = shoulder - round;
    const side = (fine ? [[0.962, 0], [0.98, 0.06], [0.994, 0.18], [1, 0.32], [1, 0.46], [1, 0.58], [0.999, 0.68], [0.996, 0.77], [0.991, 0.85], [0.985, 0.93], [0.98, 1]] : [[0.962, 0], [1, 0.3], [0.998, 0.7], [0.98, 1]])
      .map(([w, f]) => { const y = lerp(low, Math.max(top, low + 0.02), f); return [half * w + flare(z, y), y, z]; });
    const corner = half * 0.98 - round;
    for (let k = 1; k <= bend; k += 1) {
      const a = (k / bend) * (Math.PI / 4);
      side.push([corner + Math.cos(a) * round, top + Math.sin(a) * round, z]);
    }
    strips.left.push(side);
    strips.right.push(side.map(([x, y]) => [-x, y, z]));
    const lid = [];
    for (let k = 0; k <= bend; k += 1) {
      const a = Math.PI / 4 + (k / bend) * (Math.PI / 4);
      lid.push([corner + Math.cos(a) * round, top + Math.sin(a) * round, z]);
    }
    const hump = (x) => [x, shoulder + crown * (1 - (x / corner) ** 2), z];
    lid.push(hump(Math.min(ROOF_OPEN.half, corner * 0.97)), hump(0.34), hump(0));
    strips.top.push([...lid, ...lid.slice(0, -1).reverse().map(([x, y]) => [-x, y, z])]);
    strips.under.push([[side[0][0], low, z], [0, low, z], [-side[0][0], low, z]]);
  }
  const columns = strips.top[0].length - 1;
  const open = (r, c) => {
    const z = (zs[r] + zs[r - 1]) / 2;
    return c > bend + 1 && c < columns - bend && z < ROOF_OPEN.front && z > ROOF_OPEN.back;
  };
  const middle = (x, y, z) => [0, 0.5, z];
  const cap = (n, name) => {
    const z = zs[n];
    const outline = [...strips.left[n], ...strips.top[n].slice(1, -1), ...[...strips.right[n]].reverse()].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.ShapeGeometry(new THREE.Shape(outline));
    g.translate(0, 0, z);
    const facing = Math.sign(z);
    return wrap(faceAway(g, () => [0, 0.5, 0]), (x, y) => sheet(name, (x * facing) / WIDE + 0.5, (TALL - y) / TALL));
  };
  const body = smooth(merge([
    faceAway(skin(strips.left, ([, y, z]) => sheet('left', (FRONT - z) / LONG, (TALL - y) / TALL)), middle),
    faceAway(skin(strips.right, ([, y, z]) => sheet('right', (z - BACK) / LONG, (TALL - y) / TALL)), middle),
    faceAway(skin(strips.top, ([x, , z]) => sheet('top', (z - BACK) / LONG, x / WIDE + 0.5), (r, c) => !open(r, c)), middle),
    cap(zs.length - 1, 'front'), cap(0, 'back'),
  ]));
  const under = faceAway(skin(strips.under, () => [0, 0]), middle);
  // Wheel wells, and a rolled lip along the edge of each arch.
  const wells = [];
  for (const arch of arches) {
    for (const side of [1, -1]) {
      const edge = arch.map(([z, y]) => [side * (plan(z).half * 0.962 + flare(z, y)), y, z]);
      wells.push(faceAway(skin(edge.map(([x, y, z]) => [[x, y, z], [side * 0.5, y, z]]), () => [0, 0]), (x, y, z) => [x, y + 1, z]));
      if (fine) wells.push(tube(edge.map(([x, y, z]) => [x + side * 0.004, y, z]), 0.013, 6, 30));
    }
  }
  return { body, under: [under, ...wells] };
}

// Corners of the cabin: half width, height, and where it starts and ends.
export const CABIN = { base: { hw: 0.735, y: 0.9, front: 0.66, back: -1.52 }, roof: { hw: 0.565, y: 1.335, front: -0.08, back: -1.0 } };
const INSIDE = [0, 1, -0.45];
export function createCabin(fine = true) {
  const { base: b, roof: r } = CABIN;
  const low = { fl: [b.hw, b.y - 0.02, b.front], fr: [-b.hw, b.y - 0.02, b.front], bl: [b.hw, b.y, b.back], br: [-b.hw, b.y, b.back] };
  const high = { fl: [r.hw, r.y, r.front], fr: [-r.hw, r.y, r.front], bl: [r.hw, r.y, r.back], br: [-r.hw, r.y, r.back] };
  // Each face: two corners along the bottom, then two along the top.
  const faces = {
    front: [low.fr, low.fl, high.fl, high.fr], back: [low.br, low.bl, high.bl, high.br],
    left: [low.bl, low.fl, high.fl, high.bl], right: [low.br, low.fr, high.fr, high.br],
  };
  const holes = {
    front: [[[0.055, 0.07], [0.945, 0.07], [0.935, 0.94], [0.065, 0.94]]],
    back: [[[0.075, 0.13], [0.925, 0.13], [0.91, 0.92], [0.09, 0.92]]],
    left: [[[0.2, 0.1], [0.425, 0.1], [0.385, 0.9], [0.115, 0.9]], [[0.46, 0.1], [0.915, 0.1], [0.945, 0.9], [0.43, 0.9]]],
  };
  holes.right = holes.left;

  // A gently bulging face. Its edges stay straight, so neighbours still meet.
  function place(name) {
    const [a, c, d, e] = faces[name].map((p) => new THREE.Vector3(...p));
    const out = c.clone().sub(a).cross(e.clone().sub(a)).normalize();
    if (out.dot(a.clone().add(d).multiplyScalar(0.5).sub(new THREE.Vector3(...INSIDE))) < 0) out.negate();
    const at = (u, v, lift) => a.clone().lerp(c, u).lerp(e.clone().lerp(d, u), v).addScaledVector(out, lift + 0.028 * 16 * u * (1 - u) * v * (1 - v));
    const wide = (a.distanceTo(c) + e.distanceTo(d)) / 2;
    const tall = a.clone().add(c).distanceTo(e.clone().add(d)) / 2;
    return { at, out, wide, tall };
  }
  // Draws a flat outline, then lays it on the face.
  function lay(name, shape, lift, uvFor = () => [0, 0]) {
    const { at, out, wide, tall } = place(name);
    const g = faceless(new THREE.ShapeGeometry(shape, fine ? 5 : 1));
    const p = g.getAttribute('position');
    const n = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
    const uv = new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
    for (let i = 0; i < p.count; i += 1) {
      const [u, v] = [p.getX(i) / wide, p.getY(i) / tall];
      const here = at(u, v, lift);
      const normal = at(u + 0.01, v, lift).sub(here).cross(at(u, v + 0.01, lift).sub(here)).normalize();
      if (normal.dot(out) < 0) normal.negate();
      p.setXYZ(i, here.x, here.y, here.z);
      n.setXYZ(i, normal.x, normal.y, normal.z);
      uv.setXY(i, ...uvFor(u, v));
    }
    g.setAttribute('normal', n);
    g.setAttribute('uv', uv);
    return faceAway(g, () => INSIDE);
  }
  const faceless = (g) => (g.index ? g.toNonIndexed() : g);
  const grow = (corners, by) => {
    const middle = [0, 1].map((k) => corners.reduce((sum, p) => sum + p[k], 0) / corners.length);
    return corners.map((p) => { const d = Math.hypot(p[0] - middle[0], p[1] - middle[1]); return p.map((v, k) => middle[k] + (v - middle[k]) * (1 + by / d)); });
  };

  const plain = sheet('top', (-0.7 - BACK) / LONG, 0.06);
  const shell = [];
  const glass = [];
  const seals = [];
  const lining = [];
  for (const name of Object.keys(faces)) {
    const { wide, tall } = place(name);
    const windows = holes[name].map((corners) => corners.map(([u, v]) => [u * wide, v * tall]));
    const frame = (ring = 0) => {
      const e = ring ? 0.02 : 0; // the lining stops short of the corners
      const shape = new THREE.Shape([[e, e], [wide - e, e], [wide - e, tall - e], [e, tall - e]].map(([x, y]) => new THREE.Vector2(x, y)));
      shape.holes = windows.map((w) => roundedOutline(ring ? grow(w, ring) : w, 0.035, THREE.Path));
      return shape;
    };
    shell.push(lay(name, frame(), 0, () => plain));
    if (fine) {
      // The dark inside of the pillars, seen through the windows opposite.
      const back = lay(name, frame(0.01), -0.014);
      const p = back.getAttribute('position');
      const n = back.getAttribute('normal');
      for (let i = 0; i < n.count; i += 1) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
      for (let i = 0; i < p.count; i += 3) for (const list of [p, n]) for (let k = 0; k < 3; k += 1) { const keep = list.getComponent(i + 1, k); list.setComponent(i + 1, k, list.getComponent(i + 2, k)); list.setComponent(i + 2, k, keep); }
      lining.push(back);
    }
    for (const w of windows) {
      glass.push(lay(name, roundedOutline(w, 0.035), fine ? -0.003 : 0.004));
      if (!fine) continue;
      const ring = roundedOutline(grow(w, 0.014), 0.042);
      ring.holes = [roundedOutline(grow(w, -0.012), 0.03, THREE.Path)];
      seals.push(lay(name, ring, 0.004));
    }
  }
  // The roof, slightly domed.
  const cells = fine ? 10 : 4;
  const roof = new THREE.PlaneGeometry(1, 1, cells, cells).rotateX(-Math.PI / 2);
  const p = roof.getAttribute('position');
  const uv = roof.getAttribute('uv');
  for (let i = 0; i < p.count; i += 1) {
    const u = p.getX(i) * 2;
    const v = p.getZ(i) * 2;
    // Level at all four edges, so it meets the panels below without a gap.
    const dome = (1 - u * u) * (1 - v * v) * 0.05;
    const z = lerp(r.back, r.front, (v + 1) / 2);
    p.setXYZ(i, u * r.hw, r.y + dome, z);
    uv.setXY(i, ...sheet('top', (z - BACK) / LONG, (u * r.hw) / WIDE + 0.5));
  }
  roof.computeVertexNormals();
  shell.push(roof.toNonIndexed());
  if (fine) {
    lining.push(box(r.hw * 1.96, 0.012, r.front - r.back - 0.03, 0, r.y - 0.012, (r.front + r.back) / 2));
    // Rounded pillars and gutters where the faces meet, set in a little.
    const seat = ([x, y, z]) => [x - Math.sign(x) * 0.009, y > 1 ? y - 0.007 : y, z];
    const rails = [[low.fl, high.fl], [low.fr, high.fr], [low.bl, high.bl], [low.br, high.br], [high.fl, high.fr], [high.bl, high.br], [high.fl, high.bl], [high.fr, high.br]];
    for (const rail of rails) shell.push(wrap(tube(rail.map(seat), 0.019, 10), plain));
    for (const corner of Object.values(high)) shell.push(wrap(ball(0.019, ...seat(corner)), plain));
  }
  // The maker's name across the top of the windscreen.
  const { wide, tall } = place('front');
  const sun = roundedOutline([[0.068, 0.79], [0.932, 0.79], [0.927, 0.93], [0.073, 0.93]].map(([u, v]) => [u * wide, v * tall]), 0.012);
  shell.push(lay('front', sun, fine ? 0.001 : 0.008, (u, v) => sheet('strip', (u - 0.068) / 0.864, 1 - (v - 0.79) / 0.14)));
  return { roof, shell, glass, seals, lining };
}

// Follows the outline of the nose from the left wheel to the right one.
function noseline(reach, out, steps) {
  const [x, z] = [0.8 + out, FRONT + 0.045 + out];
  const path = [[x, reach], [x, (reach + z - 0.2) / 2]];
  for (let k = 0; k <= steps; k += 1) {
    const a = (k / steps) * (Math.PI / 2);
    path.push([x - 0.2 + Math.cos(a) * 0.2, z - 0.2 + Math.sin(a) * 0.2]);
  }
  path.push([0.3, z + 0.012], [0, z + 0.014]);
  return [...path, ...path.slice(0, -1).reverse().map(([px, pz]) => [-px, pz])];
}
const turned = (path) => path.map(([x, z]) => [-x, -z]);
const slab = (deep, bottom, top, r = 0.018) => [[0, bottom], [deep - r, bottom], [deep, bottom + r], [deep, top - r], [deep - r, top], [0, top]];

function createDetails(fine) {
  const nose = FRONT;
  const tail = BACK;
  const plain = sheet('top', (-0.7 - BACK) / LONG, 0.06);
  const own = (...list) => list.flat().map((g) => wrap(g, plain));
  const out = { paint: [], solid: [], chrome: [], glow: [], tail: [] };
  const steps = fine ? 7 : 2;

  // Bumpers in body colour with a rubber strip, over a black lip.
  for (const front of [true, false]) {
    const path = front ? noseline(1.7, -0.03, steps) : turned(noseline(1.7, -0.03, steps));
    const low = front ? noseline(1.84, -0.05, steps) : path;
    out.paint.push(...own(smooth(trim(path, slab(0.062, 0.335, 0.5)), 0.9)));
    out.solid.push(...tint(RUBBER, smooth(trim(path, slab(0.076, 0.405, 0.448, 0.01)), 0.9)));
    out.solid.push(...tint(BLACK, smooth(trim(low, front ? slab(0.075, 0.15, 0.195, 0.012) : slab(0.052, 0.2, 0.345)), 0.9)));
  }
  out.solid.push(...tint(BLACK,
    box(1.2, 0.13, 0.1, 0, 0.26, nose - 0.01), box(0.05, 0.07, 1.78, 0.825, 0.185, 0, { round: 0.015 }), box(0.05, 0.07, 1.78, -0.825, 0.185, 0, { round: 0.015 }),
    box(1.36, 0.165, 0.03, 0, 0.588, nose + 0.004), box(1.37, 0.17, 0.03, 0, 0.722, tail - 0.004),
    box(0.026, 0.2, 0.15, 0.5, 0.975, -1.97, { tx: 0.14 }), box(0.026, 0.2, 0.15, -0.5, 0.975, -1.97, { tx: 0.14 }),
    // Fills the middle of the car, so you can't see through the wheel arches.
    box(1.0, 0.24, 3.9, 0, 0.32, 0), box(1.0, 0.4, 1.0, 0, 0.55, 1.25), box(1.0, 0.36, 1.14, 0, 0.53, -1.46),
  ));
  // Four round headlamps, brighter in the middle, and two yellow driving lamps.
  const lamp = (r, x, y, z, core, rim) => {
    const g = new THREE.CircleGeometry(r, fine ? 24 : 10).translate(x, y, z).toNonIndexed();
    const n = g.getAttribute('position').count;
    const [a, b] = [new THREE.Color(core), new THREE.Color(rim)];
    const colour = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) { const middle = Math.hypot(g.getAttribute('position').getX(i) - x, g.getAttribute('position').getY(i) - y) < r * 0.5; colour.set((middle ? a : b).toArray(), i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    g.deleteAttribute('uv');
    out.glow.push(g);
    if (!fine) return;
    out.solid.push(...tint('#0d0d13', barrel(r + 0.012, 0.05, x, y, z - 0.005, { open: true, sides: 24 })));
    out.chrome.push(ringAt(r + 0.008, 0.008, x, y, z + 0.018));
  };
  for (const side of [1, -1]) {
    lamp(0.072, 0.572 * side, 0.588, nose + 0.034, '#fffdf2', '#dbe4fb');
    lamp(0.06, 0.402 * side, 0.588, nose + 0.034, '#fffdf2', '#dbe4fb');
    lamp(0.052, 0.36 * side, 0.268, nose + 0.05, '#ffe98a', '#d99a1e');
    // Tail lamps: red at the edge, then amber and white.
    out.tail.push(box(0.2, 0.115, 0.03, 0.572 * side, 0.722, tail - 0.026, fine ? { round: 0.008 } : {}));
    out.solid.push(...tint('#ff8a1e', box(0.085, 0.115, 0.03, 0.42 * side, 0.722, tail - 0.026, fine ? { round: 0.008 } : {})));
    out.solid.push(...tint('#e9e4dc', box(0.055, 0.115, 0.03, 0.342 * side, 0.722, tail - 0.026, fine ? { round: 0.008 } : {})));
    // Mirrors.
    out.paint.push(...own(box(0.17, 0.115, 0.1, 0.88 * side, 0.985, 0.47, { round: fine ? 0.03 : 0 })));
    out.solid.push(...tint(BLACK, box(0.1, 0.03, 0.05, 0.77 * side, 0.935, 0.48)));
    if (!fine) continue;
    out.chrome.push(box(0.14, 0.085, 0.006, 0.88 * side, 0.985, 0.418));
    for (let k = -2; k <= 2; k += 1) out.solid.push(...tint('#3a0a10', box(0.35, 0.004, 0.006, 0.5 * side, 0.722 + k * 0.021, tail - 0.043)));
    out.solid.push(...tint('#ff8a1e', box(0.02, 0.05, 0.12, 0.822 * side, 0.6, 1.93, { round: 0.008 })));
    out.solid.push(...tint(BLACK, box(0.012, 0.028, 0.16, 0.822 * side, 0.784, -0.48, { round: 0.005 }), box(0.2, 0.16, 0.012, 0.74 * side, 0.2, -1.74)));
  }
  // Rear wing, with a small lip.
  const stripe = sheet('top', (1.0 - BACK) / LONG, (-0.36 + 0.14 * 1 + 0.06) / WIDE + 0.5);
  out.paint.push(...own(box(1.5, 0.026, 0.28, 0, 1.075, -1.98, { tx: 0.14, round: fine ? 0.012 : 0 })));
  for (const side of [1, -1]) out.paint.push(wrap(box(0.022, 0.15, 0.33, 0.758 * side, 1.055, -1.98, { round: fine ? 0.01 : 0 }), stripe));
  // Number plate.
  out.paint.push(wrap(box(0.44, 0.112, 0.012, 0, 0.722, tail - 0.026), (x, y) => sheet('plate', 0.5 - x / 0.44, 0.5 - (y - 0.722) / 0.112)));
  if (!fine) return out;

  // Grille slats in a bright frame, with the badge in the middle.
  for (let k = 0; k < 6; k += 1) out.solid.push(...tint('#4a4a5c', box(0.58, 0.008, 0.02, 0, 0.525 + k * 0.025, nose + 0.024)));
  out.chrome.push(box(0.62, 0.008, 0.016, 0, 0.664, nose + 0.026), box(0.62, 0.008, 0.016, 0, 0.511, nose + 0.026), box(0.008, 0.16, 0.016, 0.31, 0.588, nose + 0.026), box(0.008, 0.16, 0.016, -0.31, 0.588, nose + 0.026));
  out.paint.push(wrap(box(0.13, 0.08, 0.012, 0, 0.588, nose + 0.038), (x, y) => sheet('badge', x / 0.13 + 0.5, 0.5 - (y - 0.588) / 0.08)));
  // Air intakes in the bumper, bonnet vents and pins, wipers and tow hooks.
  for (let k = 0; k < 3; k += 1) out.solid.push(...tint('#3a3a48', box(0.44, 0.008, 0.02, 0, 0.235 + k * 0.032, nose + 0.045)));
  const bonnet = (z) => plan(z).shoulder + plan(z).crown * 0.62;
  for (const side of [1, -1]) {
    for (let k = 0; k < 5; k += 1) out.solid.push(...tint(BLACK, box(0.24, 0.012, 0.03, 0.47 * side, bonnet(0.84 + k * 0.062) + 0.004, 0.84 + k * 0.062, { tx: -0.35 })));
    out.chrome.push(barrel(0.016, 0.012, 0.52 * side, 0, 0).rotateX(Math.PI / 2).translate(0, bonnet(1.9) + 0.004, 1.9));
    out.solid.push(...tint('#ff3d8b', box(0.028, 0.07, 0.05, 0.6 * side, 0.27, nose + 0.075, { round: 0.01 })));
  }
  out.solid.push(...tint('#0e0e14', tube([[0.5, 0.925, 0.655], [0.05, 0.99, 0.565]], 0.007, 5), tube([[-0.08, 0.925, 0.655], [-0.5, 0.985, 0.55]], 0.007, 5)));
  // Twin exhausts and the filler cap.
  for (const x of [-0.53, -0.42]) {
    out.chrome.push(barrel(0.04, 0.17, x, 0.245, tail - 0.045, { open: true, sides: 16 }));
    out.solid.push(...tint('#060609', barrel(0.036, 0.01, x, 0.245, tail - 0.06, { sides: 16 })));
  }
  out.chrome.push(barrel(0.042, 0.012, 0, 0, 0).rotateY(Math.PI / 2).translate(-0.803, 0.8, -1.87));
  return out;
}

// What you see through the windows.
function createInterior() {
  const paint = [];
  const seat = (x, colour) => tint(colour,
    box(0.46, 0.13, 0.48, x, 0.56, -0.22, { round: 0.04 }), box(0.47, 0.56, 0.12, x, 0.85, -0.52, { round: 0.045, tx: -0.2 }), box(0.25, 0.16, 0.09, x, 1.16, -0.6, { round: 0.035, tx: -0.2 }));
  const bar = (...points) => tube(points, 0.019, 6);
  const driver = 0.35;
  const solid = [
    ...tint('#101018', box(1.36, 0.03, 1.9, 0, 0.47, -0.42)), ...tint('#1c1c26', box(1.34, 0.15, 0.26, 0, 0.845, 0.4, { round: 0.04 }), box(0.34, 0.08, 0.16, driver, 0.95, 0.4, { round: 0.03 })),
    ...tint('#15151d', box(1.34, 0.38, 0.03, 0, 0.7, 0.52), box(1.34, 0.4, 0.03, 0, 0.7, -1.36)),
    ...seat(driver, '#b3242f'), ...seat(-driver, '#b3242f'),
    ...tint('#d9d6de',
      bar([0.61, 0.5, -0.68], [0.6, 1.0, -0.68], [0.51, 1.28, -0.68], [0, 1.31, -0.68], [-0.51, 1.28, -0.68], [-0.6, 1.0, -0.68], [-0.61, 0.5, -0.68]),
      bar([0.5, 1.28, -0.68], [0.5, 0.93, -1.3]), bar([-0.5, 1.28, -0.68], [-0.5, 0.93, -1.3]), bar([0.58, 0.55, -0.68], [-0.5, 1.27, -0.68]),
      bar([0.51, 1.285, -0.68], [0.51, 1.285, -0.12]), bar([-0.51, 1.285, -0.68], [-0.51, 1.285, -0.12])),
    // The driver: overalls, gloves, belts and a visor.
    ...tint('#24357f', box(0.38, 0.42, 0.22, driver, 0.86, -0.38, { round: 0.08, tx: -0.16 }), tube([[driver + 0.17, 1.0, -0.36], [driver + 0.23, 0.85, -0.14], [driver + 0.12, 0.95, 0.12]], 0.05, 7), tube([[driver - 0.17, 1.0, -0.36], [driver - 0.23, 0.85, -0.14], [driver - 0.12, 0.95, 0.12]], 0.05, 7)),
    ...tint('#ffcf3a', box(0.045, 0.36, 0.02, driver + 0.09, 0.88, -0.258, { tx: -0.16 }), box(0.045, 0.36, 0.02, driver - 0.09, 0.88, -0.258, { tx: -0.16 })),
    ...tint('#f0ece4', ball(0.045, driver + 0.12, 0.96, 0.13), ball(0.045, driver - 0.12, 0.96, 0.13)),
    ...tint('#0c0c14', new THREE.TorusGeometry(0.155, 0.016, 6, 22).rotateX(0.35).translate(driver, 0.95, 0.17),
      new THREE.SphereGeometry(0.139, 14, 8, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.36, Math.PI * 0.24).translate(driver, 1.145, -0.34)),
  ];
  const helmet = new THREE.SphereGeometry(0.134, 18, 14).translate(driver, 1.145, -0.34);
  paint.push(wrap(helmet, (x, y) => sheet('helmet', 0.5, (1.279 - y) / 0.268)));
  return { paint, solid };
}

export function createWheelParts(fine) {
  const w = 0.118;
  const sides = fine ? 32 : 12;
  // From the inside edge of the tyre, over the tread, to the outside edge.
  const profile = fine
    ? [[0.212, -w * 0.9], [0.24, -w], [0.285, -w], [0.307, -w * 0.86], [WHEEL, -w * 0.62], [WHEEL, w * 0.62], [0.307, w * 0.86], [0.285, w], [0.24, w], [0.212, w * 0.9]]
    : [[0.212, -w], [0.29, -w], [WHEEL, -w * 0.7], [WHEEL, w * 0.7], [0.29, w], [0.212, w]];
  const lathe = (points, n = sides) => new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), n).rotateZ(-Math.PI / 2);
  const tyre = lathe(profile);
  // Uses the height across the tyre, so the lettering sits on the sidewall.
  const uv = tyre.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) { const [r, x] = profile[i % profile.length]; uv.setY(i, x < w * 0.88 ? 0.1 : 1 - (r - 0.2) / 0.12 * 0.5); }
  if (!fine) return { tyre, rim: new THREE.CircleGeometry(0.214, 14).rotateY(Math.PI / 2).translate(w * 0.8, 0, 0) };
  const gold = '#dda52f';
  const spoke = [];
  for (let i = 0; i < 12; i += 1) {
    for (const lean of [-0.2, 0.2]) {
      // Crossed spokes, as on the wheels of the time.
      const a = (i / 12) * Math.PI * 2;
      const from = [0.076, Math.cos(a) * 0.042, Math.sin(a) * 0.042];
      const to = [0.088, Math.cos(a + lean) * 0.194, Math.sin(a + lean) * 0.194];
      spoke.push(tube([from, to], 0.0075, 4));
    }
  }
  const rim = smooth(merge([
    ...tint('#e6e7ee', lathe([[0.19, 0.06], [0.196, 0.088], [0.207, 0.104], [0.216, 0.108], [0.214, 0.094]])),
    ...tint('#8d8f9c', faceAway(lathe([[0.2, -0.1], [0.19, -0.06], [0.19, 0.06]]), (x, y, z) => [x, y * 2, z * 2])),
    ...tint(gold, ...spoke, barrel(0.05, 0.03, 0, 0, 0).rotateY(Math.PI / 2).translate(0.07, 0, 0)),
    ...tint('#ff3d8b', barrel(0.026, 0.05, 0, 0, 0, { sides: 6 }).rotateY(Math.PI / 2).translate(0.082, 0, 0)),
  ]), 0.8);
  const disc = merge([barrel(0.152, 0.022, 0, 0, 0, { sides: 28 }).rotateY(Math.PI / 2).translate(0.015, 0, 0)]);
  const caliper = merge(tint('#e0222c', box(0.07, 0.15, 0.075, 0.01, 0.02, -0.125, { round: 0.02 })));
  return { tyre, rim, disc, caliper };
}

export function createParts(fine) {
  const { body, under } = createShell(fine);
  const cabin = createCabin(fine);
  const details = createDetails(fine);
  const inside = fine ? createInterior() : { paint: [], solid: [] };
  return {
    paint: merge([body, cabin.shell, details.paint, inside.paint]),
    solid: merge([tint(BLACK, under), tint('#121219', cabin.seals), tint('#1a1a24', cabin.lining), details.solid, inside.solid]),
    chrome: details.chrome.length ? merge(details.chrome) : null,
    glow: merge(details.glow),
    tail: merge(details.tail),
    glass: merge(cabin.glass),
    ...createWheelParts(fine),
  };
}
// Where the parts that move on their own are attached.
export const AERIAL = [-0.3, 1.365, -0.86];
export const PIPES = [-0.475, 0.245, -2.27];
export const createAerial = () => tube([[0, 0, 0], [0, 0.12, -0.03], [0, 0.42, -0.13]], 0.0055, 5, 8);
