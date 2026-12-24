// The Kessler K3: a made-up two-door touring car in the boxy style of the
// late 80s. The body is built from cross-sections, with real wheel arches.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp } from '../engine/maths.js';
import { PALETTE } from '../world/palette.js';
import { paint } from '../world/textures.js';

export const AXLE = 1.28;
export const TRACK_WIDTH = 0.74;
export const WHEEL = 0.315;
const ARCH = 0.385;
const BACK = -2.13;
const FRONT = 2.13;
const LONG = FRONT - BACK;

// Along the car: [z, half width, underside, shoulder height, extra height in the middle]
const PLAN = [
  [-2.13, 0.755, 0.3, 0.88, 0.01], [-2.05, 0.79, 0.24, 0.915, 0.02], [-1.5, 0.815, 0.2, 0.925, 0.025], [-0.8, 0.82, 0.17, 0.915, 0.03],
  [0, 0.82, 0.17, 0.9, 0.03], [0.65, 0.82, 0.17, 0.885, 0.035], [1.4, 0.81, 0.17, 0.835, 0.045], [1.95, 0.79, 0.17, 0.775, 0.03], [2.13, 0.755, 0.2, 0.735, 0.015],
];
function plan(z) {
  let i = 0;
  while (i < PLAN.length - 2 && z > PLAN[i + 1][0]) i += 1;
  const a = PLAN[i];
  const b = PLAN[i + 1];
  const t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1);
  return a.map((v, c) => lerp(v, b[c], t));
}

// Where each part of the body sits in the paint picture.
const SHEET = { w: 1440, h: 928 };
const REGION = { left: [0, 0, 1024, 256], right: [0, 256, 1024, 256], top: [0, 512, 1024, 416], front: [1024, 0, 416, 256], back: [1024, 256, 416, 256] };
const TALL = 1.1; // metres of height in the side, front and back pictures
const WIDE = 1.78; // metres of width in the top, front and back pictures
function sheet(name, fx, fy) {
  const [x, y, w, h] = REGION[name];
  return [(x + clamp(fx, 0, 1) * w) / SHEET.w, 1 - (y + clamp(fy, 0, 1) * h) / SHEET.h];
}

function paintLivery(number, look, scale) {
  const { base, dark, stripes, sponsor, ink, sill, style } = look;
  return paint(Math.round(SHEET.w * scale), Math.round(SHEET.h * scale), (ctx) => {
    ctx.scale(scale, scale);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, SHEET.w, SHEET.h);
    const px = 1024 / LONG;
    const py = 256 / TALL;
    const text = (words, x, y, size, colour, wide) => {
      ctx.fillStyle = colour;
      ctx.font = `italic 900 ${size}px "Arial Black", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(words, x, y, wide);
    };
    const roundel = (x, y, r) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
      ctx.lineWidth = r * 0.09;
      ctx.strokeStyle = dark;
      ctx.stroke();
      ctx.fillStyle = dark;
      ctx.font = `900 ${r * 1.12}px "Arial Black", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(number, x, y + r * 0.08, r * 1.6);
    };
    // Both sides. `X` turns metres from the middle (front positive) into pixels.
    for (const [name, facing] of [['left', -1], ['right', 1]]) {
      const [ox, oy, w, h] = REGION[name];
      const X = (z) => ox + (facing > 0 ? z - BACK : FRONT - z) * px;
      const Y = (y) => oy + (TALL - y) * py;
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, w, h);
      ctx.clip();
      if (style === 'sweep') {
        // Stripes sweep up toward the tail.
        stripes.forEach((colour, i) => {
          ctx.fillStyle = colour;
          const g = i * 0.23;
          ctx.beginPath();
          ctx.moveTo(X(0.35 - g), Y(0));
          ctx.lineTo(X(0.12 - g), Y(0));
          ctx.lineTo(X(-0.95 - g), Y(1.1));
          ctx.lineTo(X(-0.72 - g), Y(1.1));
          ctx.fill();
        });
      } else if (style === 'band') {
        // Straight bands along the whole side.
        [0.12, 0.05, 0.05, 0.03].reduce((y, tall, i) => {
          ctx.fillStyle = stripes[i];
          ctx.fillRect(ox, Y(y), w, tall * py);
          return y - tall - 0.015;
        }, 0.68);
      } else {
        // A solid tail with a slanted edge.
        stripes.slice(0, 3).forEach((colour, i) => {
          ctx.fillStyle = colour;
          const g = -0.28 - i * 0.16;
          ctx.beginPath();
          ctx.moveTo(X(g + 0.35), Y(0));
          ctx.lineTo(X(g - 0.35), Y(1.1));
          ctx.lineTo(X(BACK), Y(1.1));
          ctx.lineTo(X(BACK), Y(0));
          ctx.fill();
        });
      }
      ctx.fillStyle = dark;
      ctx.fillRect(ox, Y(0.29), w, h);
      text(sponsor, X(1.28), Y(0.755), 24, ink, 160);
      text('KORVEX', X(-0.05), Y(0.235), 22, sill, 200);
      roundel(X(0.28), Y(0.6), 46);
      // Panel gaps, door handle and rubbing strip.
      ctx.strokeStyle = 'rgba(20,20,34,.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(X(0.72), Y(0.9));
      ctx.lineTo(X(0.7), Y(0.3));
      ctx.moveTo(X(-0.55), Y(0.95));
      ctx.lineTo(X(-0.6), Y(0.5));
      ctx.lineTo(X(-0.72), Y(0.3));
      ctx.moveTo(X(1.86), Y(0.8));
      ctx.lineTo(X(1.86), Y(0.5));
      ctx.moveTo(X(FRONT), Y(0.5));
      ctx.lineTo(X(1.72), Y(0.5));
      ctx.moveTo(X(BACK), Y(0.52));
      ctx.lineTo(X(-1.7), Y(0.52));
      ctx.stroke();
      ctx.fillStyle = '#1b1b28';
      ctx.fillRect(Math.min(X(-0.4), X(-0.56)), Y(0.8), 0.16 * px, 8);
      ctx.fillStyle = 'rgba(20,20,34,.28)';
      ctx.fillRect(ox, Y(0.72), w, 2.5);
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.fillRect(ox, Y(0.735), w, 2);
      // Side lamp and rear lamp corners.
      ctx.fillStyle = '#ff9d2e';
      ctx.fillRect(Math.min(X(FRONT - 0.03), X(FRONT - 0.15)), Y(0.68), 0.12 * px, 0.1 * py);
      ctx.fillStyle = '#c3202a';
      ctx.fillRect(Math.min(X(BACK + 0.0), X(BACK + 0.12)), Y(0.8), 0.12 * px, 0.17 * py);
      ctx.restore();
    }
    // From above: the bonnet, roof and boot.
    {
      const [ox, oy, w, h] = REGION.top;
      const X = (z) => ox + (z - BACK) * px;
      const mid = oy + h / 2;
      const q = h / WIDE;
      stripes.map((colour, i) => [colour, -0.36 + i * 0.14]).forEach(([colour, at]) => {
        ctx.fillStyle = colour;
        ctx.fillRect(ox, mid + at * q, w, 0.13 * q);
      });
      ctx.fillStyle = base;
      ctx.fillRect(X(-0.95), mid - 0.42 * q, 0.6 * px, 0.7 * q);
      ctx.save();
      ctx.translate(X(1.42), mid);
      ctx.rotate(-Math.PI / 2);
      ctx.translate(-X(1.42), -mid);
      roundel(X(1.42), mid + 0.02 * q, 58);
      ctx.restore();
      ctx.strokeStyle = 'rgba(20,20,34,.7)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(X(0.72), mid - 0.7 * q, 1.32 * px, 1.4 * q);
      ctx.strokeRect(X(-2.09), mid - 0.68 * q, 0.55 * px, 1.36 * q);
      ctx.fillStyle = '#1d1d2a';
      for (const side of [-1, 1]) for (let i = 0; i < 4; i += 1) ctx.fillRect(X(0.86 + i * 0.05), mid + side * 0.48 * q - 0.13 * q, 5, 0.26 * q);
      ctx.fillStyle = 'rgba(20,20,34,.85)';
      ctx.fillRect(X(0.6), mid - 0.7 * q, 0.06 * px, 1.4 * q);
    }
    // The nose and the tail.
    const face = (name) => {
      const [ox, oy, w] = REGION[name];
      return { X: (x) => ox + (x / WIDE + 0.5) * w, Y: (y) => oy + (TALL - y) * py, q: w / WIDE, ox, oy, w };
    };
    {
      const { X, Y, q, ox, w } = face('front');
      ctx.fillStyle = '#15151f';
      ctx.fillRect(X(-0.7), Y(0.71), 1.4 * q, 0.19 * py);
      ctx.fillStyle = '#3b3b4c';
      for (let i = 0; i < 5; i += 1) ctx.fillRect(X(-0.24), Y(0.695 - i * 0.035), 0.48 * q, 3);
      ctx.strokeStyle = '#d9dbe4';
      ctx.lineWidth = 3;
      ctx.strokeRect(X(-0.24), Y(0.705), 0.48 * q, 0.18 * py);
      text('K3', X(0), Y(0.615), 22, '#ff3d8b');
      ctx.fillStyle = '#20202e';
      ctx.fillRect(ox, Y(0.5), w, 4);
      ctx.fillStyle = '#15151f';
      ctx.fillRect(X(-0.46), Y(0.4), 0.92 * q, 0.14 * py);
      ctx.fillStyle = dark;
      ctx.fillRect(ox, Y(0.25), w, 60);
    }
    {
      const { X, Y, q, ox, w } = face('back');
      ctx.fillStyle = '#15151f';
      ctx.fillRect(X(-0.72), Y(0.82), 1.44 * q, 0.2 * py);
      ctx.fillStyle = '#ffcf3a';
      ctx.fillRect(X(-0.22), Y(0.79), 0.44 * q, 0.12 * py);
      text('APEX 86', X(0), Y(0.728), 19, '#15151f', 94);
      ctx.fillStyle = '#20202e';
      ctx.fillRect(ox, Y(0.56), w, 4);
      text('KESSLER', X(-0.4), Y(0.49), 22, ink, 130);
      text('K3 TURBO', X(0.42), Y(0.49), 22, ink, 130);
      ctx.fillStyle = dark;
      ctx.fillRect(ox, Y(0.36), w, 80);
    }
  });
}

// Turns every triangle to face away from the middle of the car.
function faceOut(geometry, height) {
  const flat = geometry.index ? geometry : geometry.setIndex([...Array(geometry.getAttribute('position').count).keys()]);
  const p = flat.getAttribute('position');
  const index = flat.getIndex();
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < index.count; i += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, index.getX(i + k)));
    const out = a.clone().add(b).add(c).divideScalar(3);
    out.set(out.x, out.y - height, Math.abs(out.z) > 1.9 ? out.z : 0);
    if (b.sub(a).cross(c.sub(a)).dot(out) < 0) {
      const keep = index.getX(i + 1);
      index.setX(i + 1, index.getX(i + 2));
      index.setX(i + 2, keep);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

function createShell() {
  const stations = new Set(PLAN.map((p) => p[0]));
  for (let z = BACK; z < FRONT; z += 0.2) stations.add(z);
  for (const wheel of [-AXLE, AXLE]) for (let a = 0; a <= 24; a += 1) stations.add(wheel - Math.cos((a / 24) * Math.PI) * ARCH);
  const zs = [...stations].sort((a, b) => a - b).filter((z, i, all) => !i || z - all[i - 1] > 0.002);

  const strips = { under: [], left: [], right: [], top: [] };
  for (const z of zs) {
    const [, half, underside, shoulder, crown] = plan(z);
    let low = underside;
    let flare = 0;
    for (const wheel of [-AXLE, AXLE]) {
      const d = Math.abs(z - wheel);
      if (d < ARCH) low = Math.max(low, WHEEL + Math.sqrt(ARCH * ARCH - d * d));
      flare = Math.max(flare, 1 - clamp((d - ARCH) / 0.16, 0, 1));
    }
    flare = flare * flare * (3 - 2 * flare) * 0.05;
    const top = shoulder - 0.035;
    const height = (f) => lerp(low, top, f);
    const side = [[0.985, 0], [1, 0.12], [1, 0.4], [0.995, 0.72], [0.98, 1]].map(([w, f], i) => [half * w + flare * [1, 1, 0.8, 0.35, 0][i], height(f)]);
    strips.left.push(side.map(([x, y]) => [x, y, z]));
    strips.right.push(side.map(([x, y]) => [-x, y, z]).reverse());
    const edge = side[4];
    const lid = [[edge[0], edge[1]], [half * 0.945, shoulder], [half * 0.6, shoulder + crown * 0.75], [0, shoulder + crown]];
    strips.top.push([...lid.map(([x, y]) => [x, y, z]).reverse(), ...lid.slice(0, 3).map(([x, y]) => [-x, y, z])].sort((a, b) => a[0] - b[0]));
    strips.under.push([[side[0][0], low, z], [0, low, z], [-side[0][0], low, z]]);
  }
  const skin = (rows, uv) => {
    const positions = [];
    const uvs = [];
    const index = [];
    rows.forEach((row, r) => row.forEach((p, c) => {
      positions.push(...p);
      uvs.push(...uv(p));
      if (r && c) {
        const w = row.length;
        const d = r * w + c;
        index.push(d - w - 1, d - 1, d - w, d - w, d - 1, d);
      }
    }));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(index);
    return faceOut(geometry, 0.55);
  };
  const flatEnd = (row, z, name) => {
    // Closes the nose or the tail with a fan of triangles.
    const outline = [...row.left, ...row.top.slice(1, -1).reverse(), ...row.right].map(([x, y]) => [x, y]);
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const geometry = new THREE.ShapeGeometry(shape);
    const p = geometry.getAttribute('position');
    const uv = geometry.getAttribute('uv');
    const facing = z > 0 ? 1 : -1;
    for (let i = 0; i < p.count; i += 1) {
      uv.setXY(i, ...sheet(name, (p.getX(i) * facing) / WIDE + 0.5, (TALL - p.getY(i)) / TALL));
      p.setZ(i, z);
    }
    if (facing < 0) {
      const index = geometry.getIndex();
      for (let i = 0; i < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 1)); index.setX(i + 1, a); }
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  const row = (n) => ({ left: strips.left[n], right: strips.right[n], top: strips.top[n] });
  const last = zs.length - 1;
  const body = mergeGeometries([
    skin(strips.left, ([, y, z]) => sheet('left', (FRONT - z) / LONG, (TALL - y) / TALL)),
    skin(strips.right, ([, y, z]) => sheet('right', (z - BACK) / LONG, (TALL - y) / TALL)),
    skin(strips.top, ([x, , z]) => sheet('top', (z - BACK) / LONG, x / WIDE + 0.5)),
    flatEnd(row(last), zs[last], 'front'), flatEnd(row(0), zs[0], 'back'),
  ]);
  return { body, under: skin(strips.under, () => [0, 0]) };
}

// Corners of the cabin: [x, y, z] at the base and at the roof line.
export const CABIN = { base: { hw: 0.735, y: 0.9, front: 0.66, back: -1.52 }, roof: { hw: 0.565, y: 1.335, front: -0.08, back: -1.0 } };
export function createCabin() {
  const { base: b, roof: r } = CABIN;
  const low = { fl: [b.hw, b.y - 0.02, b.front], fr: [-b.hw, b.y - 0.02, b.front], bl: [b.hw, b.y, b.back], br: [-b.hw, b.y, b.back] };
  const high = { fl: [r.hw, r.y, r.front], fr: [-r.hw, r.y, r.front], bl: [r.hw, r.y, r.back], br: [-r.hw, r.y, r.back] };
  // Each face: two corners along the bottom, then two along the top.
  const faces = {
    front: [low.fr, low.fl, high.fl, high.fr], back: [low.br, low.bl, high.bl, high.br],
    left: [low.bl, low.fl, high.fl, high.bl], right: [low.fr, low.br, high.br, high.fr],
  };
  const point = (face, u, v, lift) => {
    const [a, c, d, e] = face.map((p) => new THREE.Vector3(...p));
    const n = c.clone().sub(a).cross(e.clone().sub(a)).normalize();
    if (n.dot(a.clone().add(d).multiplyScalar(0.5).sub(new THREE.Vector3(0, 1, -0.45))) < 0) n.negate();
    return a.clone().lerp(c, u).lerp(e.clone().lerp(d, u), v).addScaledVector(n, lift).toArray();
  };
  const panel = (face, corners, lift, uvFor = () => [0, 0]) => {
    const p = corners.map(([u, v]) => point(face, u, v, lift));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]], 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => uvFor(p[i], corners[i])), 2));
    // Flip the panel if it was drawn from the inside.
    const [a, b, c] = p.map((v) => new THREE.Vector3(...v));
    const out = a.clone().add(c).multiplyScalar(0.5).sub(new THREE.Vector3(0, 1, -0.45));
    if (b.sub(a).cross(c.sub(a)).dot(out) < 0) {
      for (const name of ['position', 'uv']) {
        const list = geometry.getAttribute(name);
        for (let i = 0; i < 6; i += 3) {
          const one = Array.from({ length: list.itemSize }, (_, k) => list.getComponent(i + 1, k));
          const two = Array.from({ length: list.itemSize }, (_, k) => list.getComponent(i + 2, k));
          one.forEach((v, k) => list.setComponent(i + 2, k, v));
          two.forEach((v, k) => list.setComponent(i + 1, k, v));
        }
      }
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  const plain = () => sheet('top', (-0.7 - BACK) / LONG, 0.08);
  const full = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const shell = Object.values(faces).map((face) => panel(face, full, 0, plain));
  // The roof, slightly domed.
  const roof = new THREE.PlaneGeometry(1, 1, 6, 6).rotateX(-Math.PI / 2);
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

  const glass = [
    panel(faces.front, [[0.06, 0.07], [0.94, 0.07], [0.94, 0.93], [0.06, 0.93]], 0.006),
    panel(faces.back, [[0.08, 0.12], [0.92, 0.12], [0.91, 0.92], [0.09, 0.92]], 0.006),
    panel(faces.left, [[0.2, 0.1], [0.42, 0.1], [0.38, 0.9], [0.1, 0.9]], 0.006), panel(faces.left, [[0.455, 0.1], [0.9, 0.1], [0.94, 0.9], [0.44, 0.9]], 0.006),
    panel(faces.right, [[0.58, 0.1], [0.8, 0.1], [0.9, 0.9], [0.62, 0.9]], 0.006), panel(faces.right, [[0.1, 0.1], [0.545, 0.1], [0.56, 0.9], [0.06, 0.9]], 0.006),
  ];
  const strip = panel(faces.front, [[0.055, 0.76], [0.945, 0.76], [0.945, 0.95], [0.055, 0.95]], 0.012, (_, [u, v]) => [(u - 0.055) / 0.89, (v - 0.76) / 0.19]);
  return { roof, shell: mergeGeometries(shell), glass: mergeGeometries(glass), strip };
}

const box = (w, h, d, x, y, z, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateX(turn).translate(x, y, z).toNonIndexed();
const disc = (r, x, y, z, back = false) => new THREE.CircleGeometry(r, 20).rotateY(back ? Math.PI : 0).translate(x, y, z).toNonIndexed();
const pipe = (r, d, x, y, z) => new THREE.CylinderGeometry(r, r, d, 14, 1, true).rotateX(Math.PI / 2).translate(x, y, z).toNonIndexed();

const rimTexture = () => paint(256, 256, (ctx, w) => {
  const c = w / 2;
  ctx.fillStyle = '#14141c';
  ctx.fillRect(0, 0, w, w);
  ctx.strokeStyle = '#d9a83c';
  ctx.lineWidth = 6.5;
  // Crossed spokes, as on the wheels of the time.
  for (let i = 0; i < 16; i += 1) {
    for (const lean of [-0.24, 0.24]) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 26, c + Math.sin(a) * 26);
      ctx.lineTo(c + Math.cos(a + lean) * 106, c + Math.sin(a + lean) * 106);
      ctx.stroke();
    }
  }
  ctx.lineWidth = 17;
  ctx.strokeStyle = '#e8e9f0';
  ctx.beginPath();
  ctx.arc(c, c, 113, 0, 7);
  ctx.stroke();
  ctx.fillStyle = '#e2b34a';
  ctx.beginPath();
  ctx.arc(c, c, 30, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#ff3d8b';
  ctx.beginPath();
  ctx.arc(c, c, 14, 0, 7);
  ctx.fill();
});

// The car's shapes, merged by material and shared by every car on the grid.
let shared = null;
function carParts() {
  if (shared) return shared;
  const { body, under } = createShell();
  const cabin = createCabin();
  const dark = [
    // Underside, front lip, side skirts, rear diffuser, mirrors, wing stays and aerial.
    box(1.62, 0.035, 0.34, 0, 0.165, 2.06), box(0.05, 0.05, 1.7, 0.83, 0.19, 0), box(0.05, 0.05, 1.7, -0.83, 0.19, 0), box(1.3, 0.12, 0.1, 0, 0.27, -2.12),
    box(0.17, 0.11, 0.08, 0.86, 0.98, 0.5), box(0.17, 0.11, 0.08, -0.86, 0.98, 0.5),
    box(0.03, 0.16, 0.16, 0.5, 0.98, -1.95, -0.2), box(0.03, 0.16, 0.16, -0.5, 0.98, -1.95, -0.2), box(0.012, 0.3, 0.012, -0.3, 1.5, -0.85, -0.35),
    // Fills the middle of the car, so you can't see through the wheel arches.
    box(1.12, 0.5, 3.9, 0, 0.45, 0), under.toNonIndexed(),
  ];
  const paintUv = sheet('top', (-0.7 - BACK) / LONG, 0.08);
  const painted = (geometry) => { const uv = geometry.getAttribute('uv'); for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ...paintUv); return geometry; };
  const wing = [painted(box(1.5, 0.028, 0.27, 0, 1.065, -1.98, 0.14)), painted(box(0.028, 0.12, 0.3, 0.755, 1.05, -1.98)), painted(box(0.028, 0.12, 0.3, -0.755, 1.05, -1.98))];
  const nose = FRONT + 0.012;
  const tail = BACK - 0.012;
  const w = 0.115;
  const profile = [[0.205, -w], [0.29, -w], [WHEEL, -w * 0.72], [WHEEL, w * 0.72], [0.29, w], [0.205, w], [0.2, w * 0.75]].map(([r, y]) => new THREE.Vector2(r, y));
  shared = {
    paint: mergeGeometries([body.toNonIndexed(), cabin.shell, ...wing]),
    black: mergeGeometries(dark),
    glass: cabin.glass,
    strip: cabin.strip,
    lamp: mergeGeometries([disc(0.078, 0.61, 0.615, nose), disc(0.078, -0.61, 0.615, nose), disc(0.066, 0.41, 0.615, nose), disc(0.066, -0.41, 0.615, nose), disc(0.05, 0.56, 0.35, nose), disc(0.05, -0.56, 0.35, nose)]),
    metal: mergeGeometries([0.61, -0.61, 0.41, -0.41].map((x) => pipe(Math.abs(x) > 0.5 ? 0.083 : 0.071, 0.03, x, 0.615, nose))
      .concat([pipe(0.035, 0.12, -0.52, 0.27, tail - 0.03), pipe(0.035, 0.12, -0.43, 0.27, tail - 0.03)])),
    tail: mergeGeometries([box(0.38, 0.13, 0.02, 0.52, 0.725, tail), box(0.38, 0.13, 0.02, -0.52, 0.725, tail)]),
    tyre: new THREE.LatheGeometry(profile, 26).rotateZ(-Math.PI / 2),
    rim: mergeGeometries([new THREE.CircleGeometry(0.21, 28).rotateY(Math.PI / 2).translate(w * 0.72, 0, 0), new THREE.CircleGeometry(0.21, 28).rotateY(-Math.PI / 2).translate(-w * 0.72, 0, 0)]),
  };
  return shared;
}

function carMaterials(environment) {
  const glossy = (options) => new THREE.MeshStandardMaterial({ envMap: environment, ...options });
  return {
    paint: (map) => glossy({ map, roughness: 0.32, metalness: 0.05, envMapIntensity: 0.75 }),
    glass: glossy({ color: '#1a1c30', roughness: 0.06, metalness: 0.6, envMapIntensity: 1.3 }),
    black: glossy({ color: '#17171f', roughness: 0.7, envMapIntensity: 0.4, side: THREE.DoubleSide }),
    metal: glossy({ color: '#c9cbd6', roughness: 0.25, metalness: 0.9 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#fff7df', emissive: '#ffe9b0', emissiveIntensity: 1.1, roughness: 0.2 }),
    rubber: new THREE.MeshLambertMaterial({ color: '#1b1a21' }),
    rim: glossy({ map: rimTexture(), roughness: 0.35, metalness: 0.35 }),
    strip: glossy({ roughness: 0.4, map: paint(512, 80, (ctx, w, h) => {
      ctx.fillStyle = PALETTE.neon.navy;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffcf3a';
      ctx.font = 'italic 900 58px "Arial Black", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('KESSLER', w / 2, h / 2 + 3);
    }) }),
  };
}

// The moving frame of a car: a body that leans, and four wheels.
function createRig() {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const chassis = new THREE.Group();
  root.add(chassis);
  const wheels = [[TRACK_WIDTH, AXLE], [-TRACK_WIDTH, AXLE], [TRACK_WIDTH, -AXLE], [-TRACK_WIDTH, -AXLE]].map(([x, z], i) => {
    const hub = new THREE.Group();
    hub.position.set(x, WHEEL, z);
    hub.rotation.order = 'YXZ';
    const wheel = new THREE.Group();
    hub.add(wheel);
    root.add(hub);
    return { hub, wheel, front: i < 2, side: Math.sign(x) };
  });
  return { root, chassis, wheels };
}

export function createCarModel(environment, { number, livery }) {
  const parts = carParts();
  const materials = { ...carMaterials(environment), tail: new THREE.MeshStandardMaterial({ color: '#a3121d', emissive: '#ff1a24', emissiveIntensity: 0.35, roughness: 0.3 }) };
  const rig = createRig();
  const add = (geometry, material, shadow) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    rig.chassis.add(mesh);
  };
  add(parts.paint, materials.paint(paintLivery(number, livery, 1.6)), true);
  add(parts.black, materials.black, true);
  for (const name of ['glass', 'strip', 'lamp', 'metal', 'tail']) add(parts[name], materials[name], false);
  for (const { wheel } of rig.wheels) {
    const tyre = new THREE.Mesh(parts.tyre, materials.rubber);
    tyre.castShadow = true;
    wheel.add(tyre, new THREE.Mesh(parts.rim, materials.rim));
  }
  return { ...rig, setBrakes(glow) { materials.tail.emissiveIntensity = 0.35 + glow * 2.85; } };
}

// All the opponents. Apart from the paint, every part is drawn for the whole
// field in one go, which keeps a full grid cheap.
export function createFleet(environment, drivers) {
  const parts = carParts();
  const materials = carMaterials(environment);
  const group = new THREE.Group();
  const shadeMap = paint(64, 128, (ctx, w, h) => {
    ctx.filter = 'blur(7px)';
    ctx.fillStyle = '#fff';
    ctx.fillRect(13, 13, w - 26, h - 26);
  });
  const many = (geometry, material, each = 1) => {
    const mesh = new THREE.InstancedMesh(geometry, material, drivers.length * each);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const bodyParts = ['black', 'glass', 'strip', 'lamp', 'metal'].map((name) => many(parts[name], materials[name]));
  const tails = many(parts.tail, new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  const tyres = many(parts.tyre, materials.rubber, 4);
  const rims = many(parts.rim, materials.rim, 4);
  const shade = many(new THREE.PlaneGeometry(2.5, 5.2).rotateX(-Math.PI / 2).translate(0.25, 0.03, -0.1),
    new THREE.MeshBasicMaterial({ color: '#17122e', alphaMap: shadeMap, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }));
  const dim = new THREE.Color('#8f1019');
  const bright = new THREE.Color('#ff3a35');
  const tone = new THREE.Color();

  const models = drivers.map(({ number, livery }, n) => {
    const rig = createRig();
    rig.chassis.add(new THREE.Mesh(parts.paint, materials.paint(paintLivery(number, livery, 0.8))));
    group.add(rig.root);
    tails.setColorAt(n, dim);
    return { ...rig, setBrakes(glow) { tails.setColorAt(n, tone.copy(dim).lerp(bright, glow)); tails.instanceColor.needsUpdate = true; } };
  });
  return {
    group,
    models,
    // Copies each car's position into the shared parts. Call once per frame.
    sync() {
      models.forEach(({ root, chassis, wheels }, n) => {
        root.updateMatrixWorld(true);
        for (const mesh of [...bodyParts, tails]) mesh.setMatrixAt(n, chassis.matrixWorld);
        shade.setMatrixAt(n, root.matrixWorld);
        wheels.forEach(({ wheel }, k) => { tyres.setMatrixAt(n * 4 + k, wheel.matrixWorld); rims.setMatrixAt(n * 4 + k, wheel.matrixWorld); });
      });
      for (const mesh of [...bodyParts, tails, tyres, rims, shade]) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
