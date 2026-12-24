import { readFileSync } from 'node:fs';
import { CIRCUITS } from '../src/tracks/circuits.js';
import { createTrack } from '../src/tracks/track.js';

const read = (id) => createTrack(JSON.parse(readFileSync(new URL(`../src/tracks/${id}.json`, import.meta.url), 'utf8')));
export const tracks = Object.fromEntries(Object.keys(CIRCUITS).map((id) => [id, read(id)]));
export const brands = tracks['brands-hatch'];
export const STEP = 1 / 120;

// How far a point is outside a car's outline, in metres, or less than 0 inside.
export function outside(hull, x, z) {
  // Its corners, in order round the car.
  const round = [...hull].sort((a, b) => Math.atan2(a[0], a[1]) - Math.atan2(b[0], b[1]));
  return Math.max(...round.map(([x0, z0], i) => {
    const [x1, z1] = round[(i + 1) % round.length];
    return ((x - x0) * (z0 - z1) + (z - z0) * (x1 - x0)) / Math.hypot(x1 - x0, z1 - z0);
  }));
}
