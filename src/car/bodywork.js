// Turns a car's measurements into its bodywork: a skin stretched over
// cross-sections, a cabin with windows, and what you see inside. Each car has
// its own file, with its shape and the parts only it has. Everything is grouped
// by material, in full detail for cars nearby and a simple version for cars far
// away.
import * as THREE from 'three';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { clamp, lerp, smoothstep } from '../engine/maths.js';
import { BACK, LONG, TALL, WIDE, sheet } from './livery.js';
import { ball, barrel, box, faceAway, merge, ringAt, roundedOutline, skin, smooth, tint, tube, wrap } from './shapes.js';
import { createWheelParts, paintRim } from './wheels.js';

export const BLACK = '#17171f';
export const RUBBER = '#23232d';
export const plain = sheet('top', (-0.7 - BACK) / LONG, 0.06); // the car's own colour
export const own = (...list) => list.flat().map((g) => wrap(g, plain));

// How the side curves from the sill up to the shoulder: [share of the width, share of the height]
const SIDE = {
  fine: [[0.962, 0], [0.98, 0.06], [0.994, 0.18], [1, 0.32], [1, 0.46], [1, 0.58], [0.999, 0.68], [0.996, 0.77], [0.991, 0.85], [0.985, 0.93], [0.98, 1]],
  far: [[0.962, 0], [1, 0.3], [0.998, 0.7], [0.98, 1]],
};
// The same for cars with rounder sides.
export const ROUND_SIDE = {
  fine: [[0.955, 0], [0.978, 0.07], [0.992, 0.18], [1, 0.32], [1, 0.45], [0.997, 0.57], [0.99, 0.68], [0.981, 0.78], [0.971, 0.86], [0.961, 0.93], [0.95, 1]],
  far: [[0.955, 0], [1, 0.3], [0.985, 0.7], [0.95, 1]],
};
const inside = [0, 1, -0.45];

function shift(geometry, lean) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setZ(i, p.getZ(i) + lean(p.getY(i), p.getZ(i)));
  return geometry;
}

// `rows` runs along the car: [z, half width, underside, shoulder height, extra
// height in the middle]. `lean(y, z)` tips the nose, and `soft` rounds the
// lines between the rows.
export function createBody(spec) {
  const { size, front, back, rows, arch, hole, cabin, lean, soft, round = 0.05, stops = [], side = SIDE, hump = { at: [0.34], power: 2 }, ends = [0.1, 0.075, 0.03, 0.05], bulges = [0.058, 0.058], fade = [0.16, 0.085] } = spec;
  const { axle, wheel: wheelSize } = size;

  function plan(z) {
    let i = 0;
    while (i < rows.length - 2 && z > rows[i + 1][0]) i += 1;
    const [a, b] = [rows[i], rows[i + 1]];
    const t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1);
    const slope = (n, c) => { const [p, q] = [rows[Math.max(n - 1, 0)], rows[Math.min(n + 1, rows.length - 1)]]; return ((q[c] - p[c]) / (q[0] - p[0])) * (b[0] - a[0]); };
    const [, half, low, shoulder, crown] = a.map((v, c) => (soft && c
      ? v * (1 + 2 * t) * (1 - t) ** 2 + slope(i, c) * t * (1 - t) ** 2 + b[c] * t * t * (3 - 2 * t) + slope(i + 1, c) * t * t * (t - 1) : lerp(v, b[c], t)));
    // The nose and tail turn in, instead of ending in a sharp edge.
    const end = 1 - Math.sqrt(1 - (1 - clamp(Math.min(z - back, front - z) / ends[0], 0, 1)) ** 2);
    return { half: half - ends[1] * end, low: low + ends[2] * end, shoulder: shoulder - ends[3] * end, crown, round };
  }

  // Blisters over the wheels. They fade out just below the shoulder.
  function flare(z, y) {
    const near = Math.min(Math.abs(z - axle), Math.abs(z + axle));
    const top = plan(z).shoulder - round;
    return bulges[z > 0 ? 0 : 1] * (1 - smoothstep(arch, arch + fade[0], near)) * (1 - smoothstep(top - fade[1], top, y));
  }

  function createShell(fine) {
    const stations = new Set([...rows.map((p) => p[0]), hole.front, hole.back]);
    for (let z = back; z < front; z += fine ? 0.14 : 0.5) stations.add(z);
    for (const d of fine ? [0.004, 0.015, 0.035, 0.065, 0.1] : [0.03, 0.1]) { stations.add(back + d); stations.add(front - d); }
    if (fine) for (const z of stops) stations.add(z);
    const turns = fine ? 26 : 8;
    for (const wheel of [-axle, axle]) for (let a = 0; a <= turns; a += 1) stations.add(wheel - Math.cos((a / turns) * Math.PI) * arch);
    const zs = [...stations].sort((a, b) => a - b).filter((z, i, all) => !i || z - all[i - 1] > 0.002);
    const bend = fine ? 5 : 2;

    const strips = { left: [], right: [], top: [], under: [] };
    const arches = [[], []];
    for (const z of zs) {
      const { half, low: floor, shoulder, crown, round } = plan(z);
      let low = floor;
      [-axle, axle].forEach((wheel, n) => {
        const d = Math.abs(z - wheel);
        if (d <= arch + 1e-6) { low = Math.max(low, wheelSize + Math.sqrt(Math.max(arch * arch - d * d, 0))); arches[n].push([z, low]); }
      });
      const top = shoulder - round;
      const wall = (fine ? side.fine : side.far)
        .map(([w, f]) => { const y = lerp(low, Math.max(top, low + 0.02), f); return [half * w + flare(z, y), y, z]; });
      const corner = half * side.fine.at(-1)[0] - round;
      for (let k = 1; k <= bend; k += 1) {
        const a = (k / bend) * (Math.PI / 4);
        wall.push([corner + Math.cos(a) * round, top + Math.sin(a) * round, z]);
      }
      strips.left.push(wall);
      strips.right.push(wall.map(([x, y]) => [-x, y, z]));
      const lid = [];
      for (let k = 0; k <= bend; k += 1) {
        const a = Math.PI / 4 + (k / bend) * (Math.PI / 4);
        lid.push([corner + Math.cos(a) * round, top + Math.sin(a) * round, z]);
      }
      const over = (x) => [x, shoulder + crown * (1 - (x / corner) ** hump.power), z];
      lid.push(over(Math.min(hole.half, corner * 0.97)), ...hump.at.map(over), over(0));
      strips.top.push([...lid, ...lid.slice(0, -1).reverse().map(([x, y]) => [-x, y, z])]);
      strips.under.push([[wall[0][0], low, z], [0, low, z], [-wall[0][0], low, z]]);
    }
    if (lean) for (const row of Object.values(strips).flat()) for (const point of row) point[2] += lean(point[1], point[2]);
    const columns = strips.top[0].length - 1;
    const open = (r, c) => {
      const z = (zs[r] + zs[r - 1]) / 2;
      return c > bend + 1 && c < columns - bend && z < hole.front && z > hole.back;
    };
    const middle = (x, y, z) => [0, 0.5, z];
    const cap = (n, name) => {
      const z = zs[n];
      const outline = [...strips.left[n], ...strips.top[n].slice(1, -1), ...[...strips.right[n]].reverse()].map(([x, y]) => new THREE.Vector2(x, y));
      const g = new THREE.ShapeGeometry(new THREE.Shape(outline));
      g.translate(0, 0, z);
      if (lean) shift(g, lean);
      const facing = Math.sign(z);
      return wrap(faceAway(g, () => [0, 0.5, 0]), (x, y) => sheet(name, (x * facing) / WIDE + 0.5, (TALL - y) / TALL));
    };
    const body = smooth(merge([
      faceAway(skin(strips.left, ([, y, z]) => sheet('left', (front - z) / LONG, (TALL - y) / TALL)), middle),
      faceAway(skin(strips.right, ([, y, z]) => sheet('right', (z - back) / LONG, (TALL - y) / TALL)), middle),
      faceAway(skin(strips.top, ([x, , z]) => sheet('top', (z - back) / LONG, x / WIDE + 0.5), (r, c) => !open(r, c)), middle),
      cap(zs.length - 1, 'front'), cap(0, 'back'),
    ]));
    const under = faceAway(skin(strips.under, () => [0, 0]), middle);
    // Wheel wells, and a rolled lip along the edge of each arch.
    const wells = [];
    for (const arch of arches) {
      for (const hand of [1, -1]) {
        const edge = arch.map(([z, y]) => [hand * (plan(z).half * side.fine[0][0] + flare(z, y)), y, z]);
        wells.push(faceAway(skin(edge.map(([x, y, z]) => [[x, y, z], [hand * 0.5, y, z]]), () => [0, 0]), (x, y, z) => [x, y + 1, z]));
        if (fine) wells.push(tube(edge.map(([x, y, z]) => [x + hand * 0.004, y, z]), 0.013, 6, 30));
      }
    }
    return { body, under: [under, ...wells] };
  }

  function createCabin(fine = true) {
    const { base: b, roof: r } = cabin;
    const low = { fl: [b.hw, b.y - 0.02, b.front], fr: [-b.hw, b.y - 0.02, b.front], bl: [b.hw, b.backY ?? b.y, b.back], br: [-b.hw, b.backY ?? b.y, b.back] };
    const high = { fl: [r.hw, r.y, r.front], fr: [-r.hw, r.y, r.front], bl: [r.hw, r.y, r.back], br: [-r.hw, r.y, r.back] };
    // Each face: two corners along the bottom, then two along the top.
    const faces = {
      front: [low.fr, low.fl, high.fl, high.fr], back: [low.br, low.bl, high.bl, high.br],
      left: [low.bl, low.fl, high.fl, high.bl], right: [low.br, low.fr, high.fr, high.br],
    };
    const holes = { ...cabin.windows };
    holes.right = holes.left;

    // Rounds the roofline off, between the roof and the tail.
    const bend = (point) => {
      if (!cabin.curve || point.z >= r.back) return point;
      const t = clamp((r.back - point.z) / (r.back - b.back), 0, 1);
      const foot = b.backY ?? b.y;
      const line = lerp(r.y, foot, t);
      point.y += cabin.curve * 4 * t * (1 - t) * clamp((point.y - foot) / Math.max(line - foot, 0.02), 0, 1.1);
      return point;
    };

    // A gently bulging face. Its edges stay straight, so neighbours still meet.
    function place(name) {
      const [a, c, d, e] = faces[name].map((p) => new THREE.Vector3(...p));
      const out = c.clone().sub(a).cross(e.clone().sub(a)).normalize();
      if (out.dot(a.clone().add(d).multiplyScalar(0.5).sub(new THREE.Vector3(...inside))) < 0) out.negate();
      const bulge = cabin.bulge?.[name] ?? 0.028;
      const at = (u, v, lift) => bend(a.clone().lerp(c, u).lerp(e.clone().lerp(d, u), v).addScaledVector(out, lift + bulge * 16 * u * (1 - u) * v * (1 - v)));
      const wide = (a.distanceTo(c) + e.distanceTo(d)) / 2;
      const tall = a.clone().add(c).distanceTo(e.clone().add(d)) / 2;
      return { at, out, wide, tall };
    }
    // Windows are drawn as shares of the face, [across, up]. On the sides of a
    // car with a curved roofline, or with `metres` set, they are [metres along
    // the car, share up].
    const slanted = (name) => (cabin.curve || cabin.metres) && (name === 'left' || name === 'right');
    const spots = (name, wide, tall) => (slanted(name)
      ? (x, y) => { const v = y / tall; const [from, to] = [lerp(0, r.back - b.back, v), lerp(b.front, r.front, v) - b.back]; return [(x - from) / (to - from), v]; }
      : (x, y) => [x / wide, y / tall]);
    // Draws a flat outline, then lays it on the face.
    function lay(name, shape, lift, uvFor = () => [0, 0]) {
      const { at, out, wide, tall } = place(name);
      let g = faceless(new THREE.ShapeGeometry(shape, fine ? 5 : 1));
      // A curved roofline needs more points to bend at.
      if (cabin.curve && name !== 'front') { g.deleteAttribute('normal'); g = new TessellateModifier(fine ? 0.17 : 0.4, fine ? 7 : 4).modify(g); }
      const p = g.getAttribute('position');
      const n = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
      const uv = new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
      for (let i = 0; i < p.count; i += 1) {
        const [u, v] = spots(name, wide, tall)(p.getX(i), p.getY(i));
        const here = at(u, v, lift);
        const normal = at(u + 0.01, v, lift).sub(here).cross(at(u, v + 0.01, lift).sub(here)).normalize();
        if (normal.dot(out) < 0) normal.negate();
        p.setXYZ(i, here.x, here.y, here.z);
        n.setXYZ(i, normal.x, normal.y, normal.z);
        uv.setXY(i, ...uvFor(u, v));
      }
      g.setAttribute('normal', n);
      g.setAttribute('uv', uv);
      return faceAway(g, () => inside);
    }
    const faceless = (g) => (g.index ? g.toNonIndexed() : g);
    const grow = (corners, by) => {
      const middle = [0, 1].map((k) => corners.reduce((sum, p) => sum + p[k], 0) / corners.length);
      return corners.map((p) => { const d = Math.hypot(p[0] - middle[0], p[1] - middle[1]); return p.map((v, k) => middle[k] + (v - middle[k]) * (1 + by / d)); });
    };

    const shell = [];
    const glass = [];
    const seals = [];
    const lining = [];
    for (const name of Object.keys(faces)) {
      const { wide, tall } = place(name);
      const windows = holes[name].map((corners) => corners.map(([u, v]) => [slanted(name) ? u - b.back : u * wide, v * tall]));
      const frame = (ring = 0) => {
        const e = ring ? 0.02 : 0; // the lining stops short of the corners
        const shape = new THREE.Shape((slanted(name)
          ? [[e * 2, e], [b.front - b.back - e * 2, e], [r.front - b.back - e, tall - e], [r.back - b.back + e, tall - e]]
          : [[e, e], [wide - e, e], [wide - e, tall - e], [e, tall - e]]).map(([x, y]) => new THREE.Vector2(x, y)));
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
      const dome = (1 - u * u) * (1 - v * v) * (cabin.dome ?? 0.05);
      const z = lerp(r.back, r.front, (v + 1) / 2);
      p.setXYZ(i, u * r.hw, r.y + dome, z);
      uv.setXY(i, ...sheet('top', (z - back) / LONG, (u * r.hw) / WIDE + 0.5));
    }
    roof.computeVertexNormals();
    shell.push(roof.toNonIndexed());
    if (fine) {
      lining.push(box(r.hw * 1.96, 0.012, r.front - r.back - 0.03, 0, r.y - 0.012, (r.front + r.back) / 2));
      // Rounded pillars and gutters where the faces meet, set in a little.
      const seat = ([x, y, z]) => [x - Math.sign(x) * 0.009, y > 1 ? y - 0.007 : y, z];
      const rails = [[low.fl, high.fl], [low.fr, high.fr], [low.bl, high.bl], [low.br, high.br], [high.fl, high.fr], [high.bl, high.br], [high.fl, high.bl], [high.fr, high.br]];
      for (const rail of rails) {
        const path = cabin.curve && rail[0][1] !== rail[1][1] ? Array.from({ length: 9 }, (_, n) => bend(new THREE.Vector3(...rail[0]).lerp(new THREE.Vector3(...rail[1]), n / 8)).toArray()) : rail;
        shell.push(wrap(tube(path.map(seat), 0.019, 10, path.length > 2 ? 14 : 1), plain));
      }
      for (const corner of Object.values(high)) shell.push(wrap(ball(0.019, ...seat(corner)), plain));
    }
    // The maker's name across the top of the windscreen.
    const { wide, tall } = place('front');
    const sun = roundedOutline([[0.068, 0.79], [0.932, 0.79], [0.927, 0.93], [0.073, 0.93]].map(([u, v]) => [u * wide, v * tall]), 0.012);
    shell.push(lay('front', sun, fine ? 0.001 : 0.008, (u, v) => sheet('strip', (u - 0.068) / 0.864, 1 - (v - 0.79) / 0.14)));
    return { roof, shell, glass, seals, lining };
  }

  function createParts(fine) {
    const { body, under } = createShell(fine);
    const { shell, seals, lining, glass } = createCabin(fine);
    const details = { paint: [], solid: [], chrome: [], glow: [], tail: [] };
    spec.details(details, fine, plan);
    if (lean) for (const g of Object.values(details).flat()) shift(g, lean);
    const within = fine ? createInterior(spec.interior) : { paint: [], solid: [] };
    return {
      paint: merge([body, shell, details.paint, within.paint]),
      solid: merge([tint(BLACK, under), tint('#121219', seals), tint('#1a1a24', lining), details.solid, within.solid]),
      chrome: details.chrome.length ? merge(details.chrome) : null,
      glow: merge(details.glow),
      tail: merge(details.tail),
      glass: merge(glass),
      ...createWheelParts(fine, wheelSize, spec.rims),
    };
  }

  const { badges, layout, aerial, pipes, flames = [-0.055, 0.055] } = spec;
  return { badges, layout, aerial, pipes, flames, cabin, createCabin, createParts, paintRim: (ctx, w) => paintRim(ctx, w, spec.rims) };
}

export const createAerial = () => tube([[0, 0, 0], [0, 0.12, -0.03], [0, 0.42, -0.13]], 0.0055, 5, 8);

// A round lamp, brighter in the middle, in a black tube with a bright ring.
export function lamp(out, fine, r, x, y, z, core = '#fffdf2', rim = '#dbe4fb') {
  const g = new THREE.CircleGeometry(r, fine ? 24 : 10).translate(x, y, z).toNonIndexed();
  const p = g.getAttribute('position');
  const [a, b] = [new THREE.Color(core), new THREE.Color(rim)];
  const colour = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) colour.set((Math.hypot(p.getX(i) - x, p.getY(i) - y) < r * 0.5 ? a : b).toArray(), i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  g.deleteAttribute('uv');
  out.glow.push(g);
  if (!fine) return;
  out.solid.push(...tint('#0d0d13', barrel(r + 0.012, 0.05, x, y, z - 0.005, { open: true, sides: 24 })));
  out.chrome.push(ringAt(r + 0.008, 0.008, x, y, z + 0.018));
}

// Follows the outline of the nose from the left wheel to the right one.
export function noseline(front, reach, out, steps, { half = 0.8, round = 0.2 } = {}) {
  const [x, z] = [half + out, front + 0.045 + out];
  const path = [[x, reach], [x, (reach + z - round) / 2]];
  for (let k = 0; k <= steps; k += 1) {
    const a = (k / steps) * (Math.PI / 2);
    path.push([x - round + Math.cos(a) * round, z - round + Math.sin(a) * round]);
  }
  path.push([0.3, z + 0.012], [0, z + 0.014]);
  return [...path, ...path.slice(0, -1).reverse().map(([px, pz]) => [-px, pz])];
}
export const turned = (path) => path.map(([x, z]) => [-x, -z]);
export const slab = (deep, bottom, top, r = 0.018) => [[0, bottom], [deep - r, bottom], [deep, bottom + r], [deep, top - r], [deep - r, top], [0, top]];

// What you see through the windows.
function createInterior({ seats = '#b3242f', overalls = '#24357f', belts = '#ffcf3a', move } = {}) {
  const paint = [];
  const seat = (x, colour) => tint(colour,
    box(0.46, 0.13, 0.48, x, 0.56, -0.22, { round: 0.04 }), box(0.47, 0.56, 0.12, x, 0.85, -0.52, { round: 0.045, tx: -0.2 }), box(0.25, 0.16, 0.09, x, 1.16, -0.6, { round: 0.035, tx: -0.2 }));
  const bar = (...points) => tube(points, 0.019, 6);
  const driver = 0.35;
  const solid = [
    ...tint('#101018', box(1.36, 0.03, 1.9, 0, 0.47, -0.42)), ...tint('#1c1c26', box(1.34, 0.15, 0.26, 0, 0.845, 0.4, { round: 0.04 }), box(0.34, 0.08, 0.16, driver, 0.95, 0.4, { round: 0.03 })),
    ...tint('#15151d', box(1.34, 0.38, 0.03, 0, 0.7, 0.52), box(1.34, 0.4, 0.03, 0, 0.7, -1.36)),
    ...seat(driver, seats), ...seat(-driver, seats),
    ...tint('#d9d6de',
      bar([0.61, 0.5, -0.68], [0.6, 1.0, -0.68], [0.51, 1.28, -0.68], [0, 1.31, -0.68], [-0.51, 1.28, -0.68], [-0.6, 1.0, -0.68], [-0.61, 0.5, -0.68]),
      bar([0.5, 1.28, -0.68], [0.5, 0.93, -1.3]), bar([-0.5, 1.28, -0.68], [-0.5, 0.93, -1.3]), bar([0.58, 0.55, -0.68], [-0.5, 1.27, -0.68]),
      bar([0.51, 1.285, -0.68], [0.51, 1.285, -0.12]), bar([-0.51, 1.285, -0.68], [-0.51, 1.285, -0.12])),
    // The driver: overalls, gloves, belts and a visor.
    ...tint(overalls, box(0.38, 0.42, 0.22, driver, 0.86, -0.38, { round: 0.08, tx: -0.16 }), tube([[driver + 0.17, 1.0, -0.36], [driver + 0.23, 0.85, -0.14], [driver + 0.12, 0.95, 0.12]], 0.05, 7), tube([[driver - 0.17, 1.0, -0.36], [driver - 0.23, 0.85, -0.14], [driver - 0.12, 0.95, 0.12]], 0.05, 7)),
    ...tint(belts, box(0.045, 0.36, 0.02, driver + 0.09, 0.88, -0.258, { tx: -0.16 }), box(0.045, 0.36, 0.02, driver - 0.09, 0.88, -0.258, { tx: -0.16 })),
    ...tint('#f0ece4', ball(0.045, driver + 0.12, 0.96, 0.13), ball(0.045, driver - 0.12, 0.96, 0.13)),
    ...tint('#0c0c14', new THREE.TorusGeometry(0.155, 0.016, 6, 22).rotateX(0.35).translate(driver, 0.95, 0.17),
      new THREE.SphereGeometry(0.139, 14, 8, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.36, Math.PI * 0.24).translate(driver, 1.145, -0.34)),
  ];
  const helmet = new THREE.SphereGeometry(0.134, 18, 14).translate(driver, 1.145, -0.34);
  paint.push(wrap(helmet, (x, y) => sheet('helmet', 0.5, (1.279 - y) / 0.268)));
  // Lower or narrower cars move everything to fit.
  if (move) for (const g of [...paint, ...solid]) g.scale(...move.scale).translate(...move.by);
  return { paint, solid };
}
