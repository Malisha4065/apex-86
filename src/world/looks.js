// How each circuit looks: its time of day, colours, plants and landmarks.
// Anything a circuit leaves out is the same as at Brands Hatch.
import { PALETTE } from './palette.js';

const evening = {
  // The sky, from the top down. `cloud` is how much, then its colour.
  sky: { top: PALETTE.skyTop, mid: PALETTE.skyMid, low: PALETTE.horizon, sun: PALETTE.sun, cloud: 0.72, cloudColour: '#f9c6c4' },
  // Where the sun is, as seen from the car (east, up, south).
  sun: { from: [-0.72, 0.42, 0.42], colour: PALETTE.light, power: 3.4 },
  shade: { sky: PALETTE.shade, ground: PALETTE.bounce, power: 2.3 },
  haze: { colour: '#f0b8a0', from: 260, to: 1500 },
  exposure: 1.06,
  land: { grass: PALETTE.grass, dark: PALETTE.grassDark, meadow: PALETTE.meadow, wood: PALETTE.woodFloor, gravel: PALETTE.gravel },
  leaf: PALETTE.leaf, // the last one is the odd turning tree
  pine: PALETTE.pine,
  trees: { pine: 0.24, birch: 0.35, turning: 0.05, size: 1, gap: 7 }, // shares of each kind, and metres between them
  kerb: [PALETTE.kerbA, PALETTE.kerbB],
  roof: '#a5605a',
  stand: '#3a4fae',
  shirts: ['#ff3d8b', '#ffcf3a', '#18c7c0', '#fff4de', '#d8342c', '#3f6fd8', '#ff8a2a', '#f4f4f4', '#2b2b46'],
  ridges: null, // colours of the hills on the skyline, near to far
  stands: [], // extra grandstands, as [metres round the lap, side, length]
  arches: [], // giant tyres over the road, as [metres round the lap, sponsor]
  overpasses: [], // old bridges over the road, as [metres round the lap, angle]
  wheel: null, // a big wheel, as [x, z, radius]
};

const looks = {
  'brands-hatch': { stands: [[3780, 1, 46], [3835, 1, 46], [20, 1, 50]] },
  // A golden September afternoon in the royal park.
  monza: {
    sky: { top: '#2a66c4', mid: '#8cc0ec', low: '#ffe6b4', sun: '#fff3cf', cloud: 0.5, cloudColour: '#fff6e6' },
    sun: { from: [-0.5, 0.62, 0.55], colour: '#ffe9bd', power: 3.7 },
    shade: { sky: '#a9c0e8', ground: '#84804e', power: 2.1 },
    haze: { colour: '#f1dcb6', from: 320, to: 1900 },
    exposure: 1,
    land: { grass: '#7faa3f', dark: '#69973a', meadow: '#a9b254', wood: '#5b7034', gravel: '#dcc7a0' },
    leaf: ['#3f7d33', '#5d9238', '#4b8a3c', '#7da03c', '#d09a35'],
    trees: { pine: 0.04, birch: 0.2, turning: 0.14, size: 1.3, gap: 10 },
    kerb: ['#d8342c', '#f6f1e6', '#2f9a55'],
    roof: '#c46a4a',
    stand: '#d8342c',
    shirts: ['#e0261f', '#d8342c', '#f2433a', '#b81f1f', '#ffcf3a', '#e0261f', '#f4f4f4', '#e8342c', '#2b2b46'],
    ridges: ['#8aa0b8', '#a5b8d0', '#b9c8dc'],
    snow: true,
    arches: [[330, 'GRIDLOCK'], [1620, 'KORVEX'], [4300, 'TURBOZADE']],
    overpasses: [[3294, 25]],
  },
  // Early morning in the Ardennes: cold light, pines and mist in the valleys.
  spa: {
    sky: { top: '#3d5a94', mid: '#93a6cf', low: '#f4cfc0', sun: '#ffe2c4', cloud: 0.95, cloudColour: '#dfe0ee' },
    sun: { from: [0.68, 0.4, -0.3], colour: '#ffd9b8', power: 2.9 },
    shade: { sky: '#aab6dc', ground: '#5f7058', power: 2.5 },
    haze: { colour: '#c9c6d8', from: 40, to: 850 },
    exposure: 1.04,
    land: { grass: '#5b9a4c', dark: '#4a8644', meadow: '#7ba655', wood: '#3e5738', gravel: '#c9b59a' },
    leaf: ['#47803f', '#5f9145', '#3c7544', '#78984a', '#b98a42'],
    pine: ['#23563f', '#2f6448'],
    trees: { pine: 0.72, birch: 0.4, turning: 0.06, size: 1.3, gap: 9 },
    roof: '#5d6078',
    stand: '#f0a91e',
    ridges: ['#5f7f86', '#8397ab', '#a9b3ca'],
    arches: [[150, 'NEONOL'], [1720, 'KORVEX'], [5560, 'PIXELTONE']],
  },
  // Noon in the Alps: clear air, bright meadows and snow on the peaks.
  spielberg: {
    sky: { top: '#1650b4', mid: '#5aa6ea', low: '#d9effb', sun: '#ffffff', cloud: 0.6, cloudColour: '#ffffff' },
    sun: { from: [0.35, 0.86, 0.45], colour: '#fff4dc', power: 3.7 },
    shade: { sky: '#a6c8f2', ground: '#6f8f48', power: 2.1 },
    haze: { colour: '#c8e2f4', from: 500, to: 3200 },
    exposure: 0.96,
    land: { grass: '#5fa244', dark: '#4e9040', meadow: '#8fb455', wood: '#44703a', gravel: '#d8cfc0' },
    leaf: ['#4a9436', '#66a53c', '#3c8540', '#84b044', '#c9b23a'],
    pine: ['#1f6240', '#2d744a'],
    trees: { pine: 0.66, birch: 0.3, turning: 0.02, size: 1.15, gap: 8 },
    roof: '#9c4a38',
    stand: '#1c2466',
    ridges: ['#4a7d5c', '#5d8a92', '#86a9cb'],
    arches: [[190, 'TURBOZADE'], [900, 'KORVEX'], [1800, 'GRIDLOCK']],
    snow: true,
  },
  // Sunset by the sea, with the big wheel lit up.
  suzuka: {
    sky: { top: '#2a1f6e', mid: '#e0457e', low: '#ffa04a', sun: '#ffd08a', cloud: 0.8, cloudColour: '#ff8f8a' },
    sun: { from: [-0.86, 0.27, 0.2], colour: '#ffb27a', power: 3.4 },
    shade: { sky: '#a58ad8', ground: '#6b6248', power: 2.35 },
    haze: { colour: '#f08a78', from: 240, to: 1500 },
    exposure: 1.08,
    land: { grass: '#6d9c42', dark: '#588739', meadow: '#94a64e', wood: '#4a6236', gravel: '#d6b48c' },
    leaf: ['#4c8240', '#68933e', '#3f7644', '#7f9b48', '#ff9fc0'],
    trees: { pine: 0.3, birch: 0.35, turning: 0.16, size: 1.05, gap: 7 },
    kerb: ['#d8342c', '#f6f1e6'],
    roof: '#4a5aa0',
    stand: '#d6336c',
    ridges: ['#6a4a86', '#9a5a92', '#cf7590'],
    arches: [[150, 'KORVEX'], [1300, 'NEONOL'], [4250, 'PIXELTONE']],
    wheel: [21, -113, 32],
  },
};
export const LOOKS = Object.fromEntries(Object.entries(looks).map(([id, look]) => [id, { ...evening, ...look }]));
