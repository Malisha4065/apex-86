// Builds src/tracks/<id>.json from open data. See tools/README.md.
//   node tools/build-track.mjs <id> <folder with the downloaded files>
// Game coordinates: x is east, y is up, z is south, all in metres.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openGrid, openHeights } from './heights.mjs';

const [id, folder, output] = process.argv.slice(2);
if (!folder) throw new Error('Give the circuit and the folder that holds the downloaded files.');
const recipe = JSON.parse(readFileSync(new URL(`recipes/${id}.json`, import.meta.url), 'utf8'));
const TERRAIN = recipe.terrain;
const has = (prefix) => readdirSync(folder).some((name) => name.startsWith(prefix) && name.endsWith('.png'));
const round = (v, digits = 1) => Number(v.toFixed(digits));
const table = (name) => readFileSync(join(folder, name), 'utf8').trim().split('\n').slice(1).map((row) => row.split(',').map(Number));

// --- the circuit's centre line, from the racetrack database (x east, y north)
const line = table('track.csv').map(([x, y, right, left]) => ({ x, y, right, left }));
const n = line.length;
let along = 0;
line.forEach((p, i) => { const q = line[(i + 1) % n]; p.s = along; along += Math.hypot(q.x - p.x, q.y - p.y); });
const length = along;
// Begin the lap at the real start line.
const shiftBy = recipe.startsAt ? line.findIndex((p) => p.s >= recipe.startsAt) : 0;
line.push(...line.splice(0, shiftBy));
const zero = line[0].s;
for (const p of line) p.s = (p.s - zero + length) % length;
const onLap = (s) => Math.round((s - zero + length) % length);
const apart = (a, b) => { const d = Math.abs(a - b) % length; return Math.min(d, length - d); };

// --- line it up with the map
const osm = JSON.parse(readFileSync(join(folder, 'osm.json'), 'utf8')).elements;
const perLat = 111250;
const perLon = 111320 * Math.cos((recipe.lat * Math.PI) / 180);
const flat = ({ lat, lon }) => ({ x: (lon - recipe.lon) * perLon, y: (lat - recipe.lat) * perLat });
const raceways = osm.filter((e) => recipe.osmWays.includes(e.id));
const segments = raceways.flatMap((way) => way.geometry.slice(1).map((p, i) => [flat(way.geometry[i]), flat(p)]));

function closest(p) {
  let best = { d: Infinity };
  for (const [a, b] of segments) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    const q = { x: a.x + dx * t, y: a.y + dy * t };
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < best.d) best = { d, q };
  }
  return best;
}

let angle = ((recipe.angle ?? 0) * Math.PI) / 180;
let shift = { x: 0, y: 0 };
const place = (p) => ({
  x: p.x * Math.cos(angle) - p.y * Math.sin(angle) + shift.x,
  y: p.x * Math.sin(angle) + p.y * Math.cos(angle) + shift.y,
});
const unplace = (p) => {
  const x = p.x - shift.x;
  const y = p.y - shift.y;
  return { x: x * Math.cos(angle) + y * Math.sin(angle), y: -x * Math.sin(angle) + y * Math.cos(angle) };
};
let error = 0;
for (let pass = 0; pass < 200; pass += 1) {
  const pairs = line.map((p) => { const from = place(p); return { from, ...closest(from) }; }).filter((m) => m.d < 60);
  const mean = (get) => pairs.reduce((sum, m) => sum + get(m), 0) / pairs.length;
  const a = { x: mean((m) => m.from.x), y: mean((m) => m.from.y) };
  const b = { x: mean((m) => m.q.x), y: mean((m) => m.q.y) };
  let sin = 0;
  let cos = 0;
  for (const { from, q } of pairs) {
    sin += (from.x - a.x) * (q.y - b.y) - (from.y - a.y) * (q.x - b.x);
    cos += (from.x - a.x) * (q.x - b.x) + (from.y - a.y) * (q.y - b.y);
  }
  const turn = Math.atan2(sin, cos);
  const sx = shift.x - a.x;
  const sy = shift.y - a.y;
  shift = { x: sx * Math.cos(turn) - sy * Math.sin(turn) + b.x, y: sx * Math.sin(turn) + sy * Math.cos(turn) + b.y };
  angle += turn;
  error = mean((m) => m.d);
}
console.log(`aligned: ${error.toFixed(2)} m average error, turned ${((angle * 180) / Math.PI).toFixed(2)} degrees`);

const toMap = (x, y) => { const p = place({ x, y }); return [recipe.lat + p.y / perLat, recipe.lon + p.x / perLon]; };
const toGame = (point) => { const p = unplace(flat(point)); return [round(p.x), round(-p.y)]; };

// --- heights
const grid = join(folder, 'dem.json');
const tile = existsSync(grid) ? openGrid(grid) : openHeights(folder, 15);
const base = tile(...toMap(line[0].x, line[0].y));
const height = (x, y) => tile(...toMap(x, y)) - base;
const raw = line.map((p) => height(p.x, p.y));
const { bridge } = recipe;
if (bridge) {
  // The upper road runs straight across from one end of the bridge to the other,
  // high enough to clear the lower one, which may dip a little to fit under it.
  const upper = onLap(bridge.over);
  const lower = onLap(bridge.under);
  const near = (s, reach) => line.flatMap((p, i) => (apart(p.s, s) <= reach ? [i] : []));
  const ground = Math.min(...near(lower, 15).map((i) => raw[i]));
  const deck = near(upper, bridge.length / 2 + 5);
  const [first, last] = [deck[0], deck.at(-1)].map((i) => raw[i]);
  const want = Math.max((first + last) / 2, ground + bridge.clearance + 1.2);
  const hump = (s, at, reach) => { const d = apart(s, at) / reach; return d < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * d) : 0; };
  deck.forEach((i, k) => { raw[i] = first + ((last - first) * k) / (deck.length - 1); });
  const lift = want - (first + last) / 2;
  line.forEach((p, i) => { raw[i] += lift * hump(p.s, upper, 130); });
  console.log(`bridge: lower road at ${ground.toFixed(1)} m, upper at ${want.toFixed(1)} m (raised ${lift.toFixed(1)} m)`);
}
// Where the height map shows a tunnel or path under the road, go straight over.
for (const [from, to] of recipe.level ?? []) {
  const [a, b] = [from, to].map((s) => line.findIndex((p) => p.s >= onLap(s)));
  for (let i = a; i <= b; i += 1) raw[i] = raw[a] + ((raw[b] - raw[a]) * (i - a)) / (b - a);
}
// Smooth over about 25 m each way: the road is smoother than the height map.
const smooth = raw.map((_, i) => {
  let sum = 0;
  let weight = 0;
  for (let k = -8; k <= 8; k += 1) {
    const w = Math.exp(-(k * k) / 18);
    sum += w * raw[(i + k + n) % n];
    weight += w;
  }
  return sum / weight;
});
// --- the racing line, as a sideways offset from the centre (left is positive)
const ideal = table('raceline.csv');
const offsets = line.map((p, i) => {
  const a = line[(i - 1 + n) % n];
  const b = line[(i + 1) % n];
  const size = Math.hypot(b.x - a.x, b.y - a.y);
  const side = { x: -(b.y - a.y) / size, y: (b.x - a.x) / size };
  let best = Infinity;
  ideal.forEach(([ax, ay], k) => {
    const [bx, by] = ideal[(k + 1) % ideal.length];
    const dx = bx - ax;
    const dy = by - ay;
    const cross = side.x * dy - side.y * dx;
    if (Math.abs(cross) < 1e-6) return;
    const out = ((ax - p.x) * dy - (ay - p.y) * dx) / cross;
    const t = ((ax - p.x) * side.y - (ay - p.y) * side.x) / cross;
    if (t >= 0 && t <= 1 && Math.abs(out) < Math.abs(best)) best = out;
  });
  if (Math.abs(best) > 12) throw new Error(`no racing line at point ${i}`);
  return best;
});
const points = line.map((p, i) => [round(p.x, 2), round(smooth[i], 2), round(-p.y, 2), round(p.right, 2), round(p.left, 2), round(offsets[i], 2)]);

const terrain = { ...TERRAIN, heights: [] };
for (let row = 0; row < TERRAIN.rows; row += 1) {
  for (let col = 0; col < TERRAIN.cols; col += 1) {
    terrain.heights.push(Math.round(height(TERRAIN.x0 + col * TERRAIN.step, -(TERRAIN.z0 + row * TERRAIN.step)) * 10));
  }
}

// --- the hills on the skyline: how high they stand, every 5 degrees, in three
// rings from near to far. Angles start at south and turn towards the east.
function skyline() {
  const wide = openHeights(folder, 11, 'wide');
  const far = has('far_') ? openHeights(folder, 9, 'far') : null;
  const middle = { x: line.reduce((s, p) => s + p.x, 0) / n, y: line.reduce((s, p) => s + p.y, 0) / n };
  const eye = smooth.reduce((a, b) => a + b, 0) / n + 4;
  return [[1600, 4000, wide], [4000, 11000, wide], [11000, far ? 70000 : 24000, far ?? wide]].map(([from, to, source]) => Array.from({ length: 72 }, (_, k) => {
    let best = -0.02;
    for (let turn = -2; turn <= 2; turn += 1) {
      const a = ((k * 5 + turn) * Math.PI) / 180;
      for (let d = from; d < to; d *= 1.02) {
        const h = source(...toMap(middle.x + Math.sin(a) * d, middle.y - Math.cos(a) * d)) - base - eye - (d * d) / 14.7e6;
        best = Math.max(best, h / d);
      }
    }
    return Math.round(best * 1000);
  }));
}

// --- names, woods and buildings
const [x0, x1, z0, z1] = [TERRAIN.x0 + 20, TERRAIN.x0 + (TERRAIN.cols - 3) * TERRAIN.step, TERRAIN.z0 + 20, TERRAIN.z0 + (TERRAIN.rows - 3) * TERRAIN.step];
const inside = ([x, z]) => x > x0 && x < x1 && z > z0 && z < z1;
// Joins the pieces of a border into whole loops.
function joined(pieces) {
  const loops = [];
  const left = pieces.map((p) => [...p]);
  const same = (a, b) => a.lat === b.lat && a.lon === b.lon;
  while (left.length) {
    const loop = left.pop();
    for (let found = true; found && !same(loop[0], loop.at(-1));) {
      const k = left.findIndex((p) => same(p[0], loop.at(-1)) || same(p.at(-1), loop.at(-1)));
      found = k >= 0;
      if (found) { const [p] = left.splice(k, 1); loop.push(...(same(p[0], loop.at(-1)) ? p : p.reverse()).slice(1)); }
    }
    loops.push(loop);
  }
  return loops;
}
const rings = (e, role) => (e.type === 'relation' ? joined(e.members.filter((m) => m.role === role && m.geometry).map((m) => m.geometry)) : role === 'outer' ? [e.geometry] : []);
// Cuts a shape off at the edge of the land, and drops points it can do without.
function trim(shape) {
  let out = shape;
  for (const [axis, edge, sign] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) {
    const next = [];
    out.forEach((p, i) => {
      const q = out[(i + 1) % out.length];
      const [a, b] = [(p[axis] - edge) * sign, (q[axis] - edge) * sign];
      if (a >= 0) next.push(p);
      if (a >= 0 !== b >= 0) { const t = a / (a - b); next.push([round(p[0] + (q[0] - p[0]) * t), round(p[1] + (q[1] - p[1]) * t)]); }
    });
    out = next;
  }
  let last = null;
  return out.filter((p) => { if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 4) return false; last = p; return true; });
}
const isWood = (e) => e.tags?.natural === 'wood' || e.tags?.landuse === 'forest';
const shapes = (role) => osm.filter(isWood).flatMap((e) => rings(e, role)).map((ring) => ring.map(toGame)).filter((ring) => ring.length > 3).map(trim).filter((ring) => ring.length > 3);
const woods = shapes('outer');
const clearings = shapes('inner');
const stands = recipe.stands ?? [];
const buildings = osm.filter((e) => (e.tags?.building && e.tags.building !== 'no') || stands.includes(e.id))
  .flatMap((e) => rings(e, 'outer').map((ring) => ({ kind: stands.includes(e.id) ? 'grandstand' : e.tags.building, levels: Number(e.tags['building:levels']) || 0, shape: ring.slice(0, -1).map(toGame) })))
  .filter((b) => b.shape.length > 2 && b.shape.every(inside));
const trees = osm.filter((e) => e.type === 'node' && e.tags?.natural === 'tree').map(toGame).filter(inside);
const corners = recipe.corners.map(({ name, from, to }) => ({ name, from: onLap(from), to: onLap(to) }));

const out = {
  id, name: recipe.name, country: recipe.country, length: Math.round(length),
  points, corners, terrain, woods, buildings, trees,
};
if (clearings.length) out.clearings = clearings;
if (bridge) out.bridge = { from: onLap(bridge.over - bridge.length / 2), to: onLap(bridge.over + bridge.length / 2), under: onLap(bridge.under) };
if (has('wide_')) out.skyline = skyline();
writeFileSync(output ?? new URL(`../src/tracks/${id}.json`, import.meta.url), `${JSON.stringify(out)}\n`);
console.log(`${out.length} m, ${Math.min(...smooth).toFixed(1)} to ${Math.max(...smooth).toFixed(1)} m high`);
console.log(`${woods.length} woods, ${buildings.length} buildings, ${trees.length} trees`);
console.log(corners.map((c) => `${c.name} ${c.from}-${c.to}`).join(', '));
