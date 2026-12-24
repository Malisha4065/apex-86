import { readFileSync } from 'node:fs';
import { createTrack } from '../src/tracks/track.js';

export const brands = createTrack(JSON.parse(readFileSync(new URL('../src/tracks/brands-hatch.json', import.meta.url), 'utf8')));
export const STEP = 1 / 120;
