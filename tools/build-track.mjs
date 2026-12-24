// Builds src/tracks/brands-hatch.json from open data. See tools/README.md.
//   node tools/build-track.mjs <folder with the downloaded files>
// Game coordinates: x is east, y is up, z is south, all in metres.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openHeights } from './heights.mjs';

const folder = process.argv[2];
if (!folder) throw new Error('Give the folder that holds the downloaded files.');
const GUESS = { lat: 51.35967, lon: 0.26055 };
const CORNERS = [
  ['Paddock Hill Bend', 'Paddock Hill'], ['Druids', 'Druids Bend'], ['Graham Hill Bend', 'Graham Hill Bend'],
  ['Surtees', 'Surtees'], ['Hawthorn Bend', 'Hawthorns Bend'], ['Westfield Bend', 'Westfield Bend'],
  ['Dingle Dell', 'Dingle Dell Corner'], ['Sheene Curve', 'Sheene Curve'], ['Stirlings Bend', 'Stirlings Bend'],
  ['Clark Curve', 'Clark Curve'],
];
const TERRAIN = { x0: -720, z0: -520, step: 10, cols: 176, rows: 196 };
const round = (v, digits = 1) => Number(v.toFixed(digits));

// --- the circuit's centre line, from the racetrack database (x east, y north)
const line = readFileSync(join(folder, 'BrandsHatch.csv'), 'utf8').trim().split('\n').slice(1)
  .map((row) => row.split(',').map(Number)).map(([x, y, right, left]) => ({ x, y, right, left }));

// --- line it up with the map
const osm = JSON.parse(readFileSync(join(folder, 'osm.json'), 'utf8')).elements;
const perLat = 111250;
const perLon = 111320 * Math.cos((GUESS.lat * Math.PI) / 180);
const flat = ({ lat, lon }) => ({ x: (lon - GUESS.lon) * perLon, y: (lat - GUESS.lat) * perLat });
const raceways = osm.filter((e) => e.tags?.highway === 'raceway' && e.tags.source === 'Bing');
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

let angle = 0;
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
  const n = pairs.length;
  const mean = (get) => pairs.reduce((sum, m) => sum + get(m), 0) / n;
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

const toMap = (x, y) => { const p = place({ x, y }); return [GUESS.lat + p.y / perLat, GUESS.lon + p.x / perLon]; };
const toGame = (point) => { const p = unplace(flat(point)); return [round(p.x), round(-p.y)]; };

// --- heights
const tile = openHeights(folder, 15);
const base = tile(...toMap(line[0].x, line[0].y));
const height = (x, y) => tile(...toMap(x, y)) - base;
const raw = line.map((p) => height(p.x, p.y));
const n = line.length;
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
const ideal = readFileSync(join(folder, 'raceline.csv'), 'utf8').trim().split('\n').slice(1).map((row) => row.split(',').map(Number));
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
    const along = ((ax - p.x) * dy - (ay - p.y) * dx) / cross;
    const t = ((ax - p.x) * side.y - (ay - p.y) * side.x) / cross;
    if (t >= 0 && t <= 1 && Math.abs(along) < Math.abs(best)) best = along;
  });
  if (Math.abs(best) > 9) throw new Error(`no racing line at point ${i}`);
  return best;
});
const points = line.map((p, i) => [round(p.x, 2), round(smooth[i], 2), round(-p.y, 2), round(p.right, 2), round(p.left, 2), round(offsets[i], 2)]);

const terrain = { ...TERRAIN, heights: [] };
for (let row = 0; row < TERRAIN.rows; row += 1) {
  for (let col = 0; col < TERRAIN.cols; col += 1) {
    terrain.heights.push(Math.round(height(TERRAIN.x0 + col * TERRAIN.step, -(TERRAIN.z0 + row * TERRAIN.step)) * 10));
  }
}

// --- names, woods and buildings
let along = 0;
const distance = line.map((p, i) => { const d = along; const q = line[(i + 1) % n]; along += Math.hypot(q.x - p.x, q.y - p.y); return d; });
const corners = CORNERS.map(([name, osmName]) => {
  const geometry = raceways.filter((way) => way.tags.name === osmName).flatMap((way) => way.geometry);
  const near = geometry.map((g) => {
    const [x, z] = toGame(g);
    let best = 0;
    line.forEach((p, i) => { if (Math.hypot(p.x - x, p.y + z) < Math.hypot(line[best].x - x, line[best].y + z)) best = i; });
    return distance[best];
  });
  return { name, from: Math.round(Math.min(...near)), to: Math.round(Math.max(...near)) };
});
const inside = ([x, z]) => x > TERRAIN.x0 + 20 && x < TERRAIN.x0 + (TERRAIN.cols - 3) * TERRAIN.step
  && z > TERRAIN.z0 + 20 && z < TERRAIN.z0 + (TERRAIN.rows - 3) * TERRAIN.step;
const rings = (e) => (e.type === 'relation' ? e.members.filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry) : [e.geometry]);
const isWood = (e) => e.tags?.natural === 'wood' || e.tags?.landuse === 'forest';
const woods = osm.filter(isWood).flatMap(rings).map((ring) => ring.map(toGame)).filter((ring) => ring.length > 3 && ring.some(inside));
const buildings = osm.filter((e) => e.type === 'way' && e.tags?.building && e.tags.building !== 'no')
  .map((e) => ({ kind: e.tags.building, levels: Number(e.tags['building:levels']) || 0, shape: e.geometry.slice(0, -1).map(toGame) }))
  .filter((b) => b.shape.every(inside));
const trees = osm.filter((e) => e.type === 'node' && e.tags?.natural === 'tree').map(toGame).filter(inside);

const out = {
  id: 'brands-hatch', name: 'Brands Hatch', country: 'United Kingdom', length: Math.round(along),
  points, corners, terrain, woods, buildings, trees,
};
writeFileSync(new URL('../src/tracks/brands-hatch.json', import.meta.url), `${JSON.stringify(out)}\n`);
console.log(`${out.length} m, ${Math.min(...smooth).toFixed(1)} to ${Math.max(...smooth).toFixed(1)} m high`);
console.log(`${woods.length} woods, ${buildings.length} buildings, ${trees.length} trees`);
console.log(corners.map((c) => `${c.name} ${c.from}-${c.to}`).join(', '));
