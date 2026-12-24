import { readFileSync } from 'node:fs';
import { CIRCUITS } from '../src/tracks/circuits.js';
import { createTrack } from '../src/tracks/track.js';

const read = (id) => createTrack(JSON.parse(readFileSync(new URL(`../src/tracks/${id}.json`, import.meta.url), 'utf8')));
export const tracks = Object.fromEntries(Object.keys(CIRCUITS).map((id) => [id, read(id)]));
export const brands = tracks['brands-hatch'];
export const STEP = 1 / 120;
