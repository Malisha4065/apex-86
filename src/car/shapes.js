// Building blocks for car models: rounded boxes, tubes, lathes, skins stretched
// over cross-sections, and trim that follows the outline of the body.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const loose = (geometry) => (geometry.index ? geometry.toNonIndexed() : geometry);

export function box(w, h, d, x, y, z, { round = 0, tx = 0, ty = 0, tz = 0 } = {}) {
  const g = round ? new RoundedBoxGeometry(w, h, d, 2, round) : new THREE.BoxGeometry(w, h, d);
  return loose(g.rotateX(tx).rotateY(ty).rotateZ(tz).translate(x, y, z));
}
export function tube(points, radius, sides = 7, steps = points.length > 2 ? points.length * 5 : 1) {
  const at = points.map((p) => new THREE.Vector3(...p));
  const curve = at.length > 2 ? new THREE.CatmullRomCurve3(at, false, 'catmullrom', 0.2) : new THREE.LineCurve3(...at);
  return loose(new THREE.TubeGeometry(curve, steps, radius, sides));
}
export const ball = (r, x, y, z, w = 10, h = 7) => loose(new THREE.SphereGeometry(r, w, h).translate(x, y, z));
// A short pipe or a coin, pointing along the car.
export const barrel = (r, depth, x, y, z, { open = false, sides = 20, end = r } = {}) => loose(
  new THREE.CylinderGeometry(end, r, depth, sides, 1, open).rotateX(Math.PI / 2).translate(x, y, z));
export const ringAt = (r, thick, x, y, z, sides = 24) => loose(new THREE.TorusGeometry(r, thick, 6, sides).translate(x, y, z));

function flip(geometry) {
  for (const list of Object.values(geometry.attributes)) {
    const size = list.itemSize;
    for (let i = 0; i < list.count; i += 3) {
      for (let k = 0; k < size; k += 1) {
        const keep = list.getComponent(i + 1, k);
        list.setComponent(i + 1, k, list.getComponent(i + 2, k));
        list.setComponent(i + 2, k, keep);
      }
    }
  }
  return geometry;
}

// Makes a sheet of triangles face away from `middle(x, y, z)`. The sheet must
// be wound the same way throughout, so it is turned as a whole.
export function faceAway(geometry, middle) {
  const g = loose(geometry);
  const p = g.getAttribute('position');
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  let total = 0;
  for (let i = 0; i < p.count; i += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, i + k));
    const out = a.clone().add(b).add(c).divideScalar(3);
    out.sub(new THREE.Vector3(...middle(out.x, out.y, out.z)));
    total += b.sub(a).cross(c.sub(a)).dot(out);
  }
  return total < 0 ? flip(g) : g;
}

// Stretches a sheet over rows of points. `keep` can leave out panels.
export function skin(rows, uvFor, keep = () => true) {
  const position = [];
  const uv = [];
  for (let r = 1; r < rows.length; r += 1) {
    for (let c = 1; c < rows[r].length; c += 1) {
      if (!keep(r, c)) continue;
      const [a, b, d, e] = [rows[r - 1][c - 1], rows[r][c - 1], rows[r - 1][c], rows[r][c]];
      for (const p of [a, b, d, d, b, e]) { position.push(...p); uv.push(...uvFor(p)); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// Runs a cross-section along a path seen from above, like a bumper round a
// nose. The path goes from the left side to the right; `profile` is a closed
// loop of [how far out, height].
export function trim(path, profile) {
  const rows = path.map(([x, z], i) => {
    const a = path[Math.max(i - 1, 0)];
    const b = path[Math.min(i + 1, path.length - 1)];
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [nx, nz] = [(b[1] - a[1]) / size, -(b[0] - a[0]) / size];
    return [...profile, profile[0]].map(([out, y]) => [x + nx * out, y, z + nz * out]);
  });
  const middleY = profile.reduce((sum, p) => sum + p[1], 0) / profile.length;
  const middleOut = profile.reduce((sum, p) => sum + p[0], 0) / profile.length;
  const cap = (row) => {
    const centre = [0, 1, 2].map((k) => row.slice(0, -1).reduce((sum, p) => sum + p[k], 0) / (row.length - 1));
    return skin([row, row.map(() => centre)], () => [0, 0]);
  };
  const near = (x, z) => rows.reduce((best, row) => {
    const o = row[0];
    const t = profile[0][0] - middleOut;
    const centre = [o[0], middleY, o[2]];
    const d = Math.hypot(centre[0] - x, centre[2] - z);
    return d < best.d ? { d, centre, t } : best;
  }, { d: Infinity }).centre;
  const side = faceAway(skin(rows, () => [0, 0]), (x, y, z) => near(x, z));
  const ends = [[0, 1], [rows.length - 1, rows.length - 2]].map(([end, inner]) => faceAway(cap(rows[end]), () => rows[inner][0]));
  return mergeGeometries([side, ...ends]);
}

// Smooths the shading, but keeps edges sharper than `angle` crisp.
export const smooth = (geometry, angle = 0.65) => toCreasedNormals(geometry, angle);

// A flat outline with rounded corners.
export function roundedOutline(corners, radius, Kind = THREE.Shape) {
  const path = new Kind();
  const at = corners.map(([x, y]) => new THREE.Vector2(x, y));
  at.forEach((p, i) => {
    const before = at[(i + at.length - 1) % at.length];
    const after = at[(i + 1) % at.length];
    const from = before.clone().sub(p).setLength(radius).add(p);
    const to = after.clone().sub(p).setLength(radius).add(p);
    if (i) path.lineTo(from.x, from.y); else path.moveTo(from.x, from.y);
    path.quadraticCurveTo(p.x, p.y, to.x, to.y);
  });
  path.closePath();
  return path;
}

// Gives a part one flat colour, so many parts can share a material.
export function tint(colour, ...geometries) {
  return geometries.flat().map((geometry) => {
    const g = loose(geometry);
    const { r, g: green, b } = new THREE.Color(colour);
    const n = g.getAttribute('position').count;
    g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [r, green, b][i % 3]), 3));
    g.deleteAttribute('uv');
    return g;
  });
}
// Points a whole part at one spot, or a function's choice of spot, in the paint picture.
export function wrap(geometry, uvFor) {
  const g = loose(geometry);
  const p = g.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 1) uv.set(typeof uvFor === 'function' ? uvFor(p.getX(i), p.getY(i), p.getZ(i)) : uvFor, i * 2);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
export const merge = (list) => mergeGeometries(list.flat());
