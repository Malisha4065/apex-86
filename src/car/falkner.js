// The Falkner T9: a made-up rear-engined turbo from the early 80s. Round lamps
// on tall wings, a roof that runs down to the tail, and very wide hips.
import { BLACK, RUBBER, createBody, lamp, noseline, own, plain, slab, turned } from './bodywork.js';
import { CARS } from './cars.js';
import { WIDE, sheet } from './livery.js';
import { ball, barrel, box, ringAt, smooth, tint, trim, tube, wrap } from './shapes.js';

const BACK = -2.07;
const FRONT = 2.05;
const LAMP = [0.6, 0.655, 1.9]; // where the headlamps sit

function details(out, fine, plan) {
  const nose = FRONT;
  const tail = BACK;
  const steps = fine ? 9 : 3;
  const line = { half: 0.8, round: 0.34 };
  const wide = { half: 0.86, round: 0.24 };

  // Rounded bumpers in body colour, a rubber strip, and a deep chin.
  for (const front of [true, false]) {
    const path = (reach, by) => { const p = noseline(front ? FRONT : -BACK, reach, by, steps, front ? line : wide); return front ? p : turned(p); };
    out.paint.push(...own(smooth(trim(path(1.62, -0.03), slab(0.06, 0.335, 0.515, 0.03)), 1.2)));
    out.solid.push(...tint(RUBBER, smooth(trim(path(1.62, -0.03), slab(0.072, 0.405, 0.44, 0.01)), 0.9)));
    out.solid.push(...tint(BLACK, smooth(trim(path(1.66, -0.05), slab(front ? 0.075 : 0.05, front ? 0.15 : 0.2, 0.345)), 0.9)));
  }
  out.solid.push(...tint(BLACK,
    box(0.05, 0.07, 1.56, 0.845, 0.185, 0, { round: 0.015 }), box(0.05, 0.07, 1.56, -0.845, 0.185, 0, { round: 0.015 }),
    box(1.0, 0.24, 3.7, 0, 0.32, 0), box(1.0, 0.27, 0.9, 0, 0.5, 1.12), box(1.1, 0.4, 1.1, 0, 0.55, -1.3),
    // One big intake in the chin.
    box(0.86, 0.13, 0.03, 0, 0.262, nose + 0.052),
    // Slats over the engine, below the back window.
    ...[0, 1, 2, 3, 4].map((k) => box(0.84 - k * 0.02, 0.012, 0.034, 0, 0.93 - k * 0.0135, -1.655 - k * 0.05, { tx: 0.5 })),
  ));
  for (const side of [1, -1]) {
    // Headlamps in long round housings that run back into the wings.
    const [x, y, z] = [LAMP[0] * side, LAMP[1], LAMP[2]];
    out.paint.push(wrap(smooth(barrel(0.118, 0.42, x, y - 0.012, z - 0.2, { end: 0.112, sides: fine ? 28 : 10, open: true })), plain));
    lamp(out, fine, 0.096, x, y - 0.012, z + 0.004);
    lamp(out, fine, 0.045, 0.52 * side, 0.262, nose + 0.066, '#ffe98a', '#d99a1e');
    // Mirrors: small and round.
    const mirror = ball(0.075, 0, 0, 0, fine ? 16 : 6, fine ? 10 : 5).scale(1, 0.78, 0.8).translate(0.865 * side, 0.955, 0.36);
    out.paint.push(...own(mirror));
    out.solid.push(...tint(BLACK, box(0.1, 0.024, 0.04, 0.765 * side, 0.905, 0.37)));
    // Intakes in front of the back wheels.
    out.solid.push(...tint(BLACK, box(0.05, 0.17, 0.1, 0.846 * side, 0.6, -0.64, { ty: -0.1 * side })));
    // One red lamp right across the tail, amber at the corners.
    if (side > 0) out.tail.push(box(1.38, 0.095, 0.03, 0, 0.665, tail - 0.012));
    out.solid.push(...tint('#ff8a1e', box(0.075, 0.095, 0.03, 0.732 * side, 0.665, tail + 0.004, { ty: 0.5 * -side })));
    if (!fine) continue;
    out.chrome.push(ringAt(0.104, 0.012, x, y - 0.012, z + 0.012, 28), ball(0.066, 0, 0, 0, 14, 8).scale(1, 0.78, 0.12).translate(0.865 * side, 0.955, 0.303));
    out.solid.push(...tint(BLACK, box(0.012, 0.024, 0.13, 0.829 * side, 0.755, -0.36)));
    out.solid.push(...tint('#ff8a1e', box(0.13, 0.042, 0.02, 0.56 * side, 0.475, nose + 0.052)));
    // Bolts along the added arches.
    for (const [axle, r] of [[1.16, 0.4], [-1.16, 0.4]]) {
      for (let k = 0; k <= 6; k += 1) {
        const a = Math.PI * (0.14 + 0.12 * k);
        const [by, bz] = [0.315 + Math.sin(a) * r, axle + Math.cos(a) * r];
        out.chrome.push(ball(0.008, side * (plan(bz).half + (axle > 0 ? 0.036 : 0.03)), by, bz, 5, 3));
      }
    }
  }

  // A broad flat tail with a raised black rim, on a raised engine lid.
  const lip = (reach, by) => turned(noseline(2.03, reach, by, steps, { half: 0.7, round: 0.16 }));
  out.paint.push(...own(box(1.02, 0.1, 0.36, 0, 0.9, -1.84, { tx: 0.1, round: fine ? 0.03 : 0 }), box(1.36, 0.03, 0.34, 0, 0.965, -1.93, { round: fine ? 0.012 : 0 })));
  out.solid.push(...tint(RUBBER, smooth(trim(lip(1.72, -0.05), [[0, 0.945], [0.075, 0.955], [0.1, 1.03], [0.075, 1.04], [0.03, 0.985], [0, 0.985]]), 0.6)));
  out.paint.push(wrap(box(0.44, 0.112, 0.012, 0, 0.56, tail - 0.02), (x, y) => sheet('plate', 0.5 - x / 0.44, 0.5 - (y - 0.56) / 0.112)));
  if (!fine) return;

  // Bars across the lamp, and a grille in the tail over the engine.
  for (let k = -1; k <= 1; k += 1) out.solid.push(...tint('#3a0a10', box(1.38, 0.005, 0.006, 0, 0.665 + k * 0.025, tail - 0.029)));
  out.solid.push(...tint('#0c0c12', box(0.72, 0.008, 0.2, 0, 0.982, -1.92)));
  for (let k = 0; k < 7; k += 1) out.solid.push(...tint('#3a3a48', box(0.72, 0.012, 0.01, 0, 0.988, -1.836 - k * 0.028)));
  // Slats in the chin, badge and filler cap on the nose, straps on the bonnet.
  for (let k = 0; k < 4; k += 1) out.solid.push(...tint('#3a3a48', box(0.84, 0.008, 0.02, 0, 0.218 + k * 0.029, nose + 0.066)));
  const bonnet = (x, z) => { const { shoulder, crown, half } = plan(z); return shoulder + crown * (1 - (x / (half * 0.95 - 0.09)) ** 4); };
  const tip = (z) => Math.atan2(bonnet(0, z - 0.06) - bonnet(0, z + 0.06), 0.12);
  out.paint.push(wrap(box(0.13, 0.012, 0.08, 0, 0, 0), (x, y, z) => sheet('badge', x / 0.13 + 0.5, z / 0.08 + 0.5)).rotateX(tip(1.86)).translate(0, bonnet(0, 1.86) + 0.004, 1.86));
  out.chrome.push(barrel(0.055, 0.02, 0, 0, 0, { sides: 24 }).rotateX(-Math.PI / 2).translate(0.27, bonnet(0.27, 0.98) + 0.004, 0.98));
  for (const x of [0.36, -0.36]) out.solid.push(...tint('#ff3d8b', box(0.035, 0.008, 0.22, 0, 0, 0).rotateX(tip(1.78)).translate(x, bonnet(x, 1.78) + 0.007, 1.78)));
  out.solid.push(...tint('#ffcf3a', box(0.03, 0.08, 0.05, -0.36, 0.27, nose + 0.08, { round: 0.01 })));
  out.solid.push(...tint('#0e0e14', tube([[0.46, 0.875, 0.56], [0.04, 0.93, 0.46]], 0.007, 5), tube([[-0.06, 0.875, 0.56], [-0.46, 0.92, 0.45]], 0.007, 5)));
  // Two fat exhausts under the engine.
  for (const x of [-0.24, -0.08]) {
    out.chrome.push(barrel(0.055, 0.2, x, 0.25, tail - 0.04, { open: true, sides: 18 }));
    out.solid.push(...tint('#060609', barrel(0.051, 0.01, x, 0.25, tail - 0.05, { sides: 18 })));
  }
}

export const falkner = createBody({
  size: CARS['falkner-t9'].size,
  front: FRONT,
  back: BACK,
  rows: [
    [-2.07, 0.82, 0.36, 0.755, 0.02], [-1.9, 0.852, 0.28, 0.815, 0.03], [-1.55, 0.872, 0.2, 0.865, 0.03], [-1.16, 0.88, 0.18, 0.885, 0.025], [-0.66, 0.85, 0.17, 0.872, 0.02],
    [0, 0.835, 0.17, 0.862, 0.015], [0.5, 0.835, 0.17, 0.857, 0.01], [0.8, 0.835, 0.17, 0.85, -0.015], [1.16, 0.835, 0.175, 0.828, -0.065], [1.5, 0.822, 0.185, 0.785, -0.09], [1.82, 0.79, 0.2, 0.7, -0.07], [2.05, 0.745, 0.24, 0.605, -0.01],
  ],
  soft: true,
  arch: 0.37,
  round: 0.09,
  ends: [0.2, 0.13, 0.05, 0.07],
  bulges: [0.05, 0.042],
  fade: [0.2, 0.1],
  // Rounder sides than the boxy cars.
  side: {
    fine: [[0.955, 0], [0.978, 0.07], [0.992, 0.18], [1, 0.32], [1, 0.45], [0.997, 0.57], [0.99, 0.68], [0.981, 0.78], [0.971, 0.86], [0.961, 0.93], [0.95, 1]],
    far: [[0.955, 0], [1, 0.3], [0.985, 0.7], [0.95, 1]],
  },
  hump: { at: [0.54, 0.42, 0.24], power: 4 }, // a flat bonnet, lower than the wings
  hole: { half: 0.6, front: 0.42, back: -1.42 },
  cabin: {
    base: { hw: 0.69, y: 0.872, backY: 0.872, front: 0.6, back: -1.66 },
    roof: { hw: 0.525, y: 1.262, front: 0.04, back: -0.52 },
    curve: 0.075, dome: 0.045,
    bulge: { front: 0.04, back: 0.045, left: 0.03, right: 0.03 },
    windows: {
      front: [[[0.055, 0.07], [0.945, 0.07], [0.935, 0.94], [0.065, 0.94]]],
      back: [[[0.1, 0.24], [0.9, 0.24], [0.9, 0.93], [0.1, 0.93]]],
      left: [[[-1.17, 0.12], [-0.46, 0.1], [-0.49, 0.9], [-0.6, 0.88]], [[-0.4, 0.1], [0.42, 0.1], [0.03, 0.9], [-0.43, 0.9]]],
    },
  },
  details,
  interior: { seats: '#2c2c38', overalls: '#f0ece4', belts: '#d3202b', move: { scale: [0.93, 0.97, 0.97], by: [0, -0.03, 0.05] } },
  rims: { style: 'fan', main: '#b9bdcb', edge: '#e2b34a', nut: '#ff3d8b' },
  badges: { maker: 'FALKNER', model: 'T9 TURBO', badge: 'T9' },
  aerial: [-0.28, 1.29, -0.42],
  pipes: [-0.16, 0.25, -2.21],
  flames: [-0.08, 0.08],
  layout: {
    front: FRONT, back: BACK, wheels: [-1.16, 1.16], crease: 0.7, cowl: 0.54,
    gaps: [[[0.6, 0.88], [0.56, 0.5], [0.56, 0.3]], [[-0.46, 0.9], [-0.5, 0.55], [-0.58, 0.3]], [[FRONT, 0.52], [1.6, 0.52]], [[BACK, 0.52], [-1.6, 0.52]]],
    handles: [], handleY: 0.755, lampY: 0,
    sponsor: [1.16, 0.742], number: [0.06, 0.56, 46], bonnetNumber: 1.28, roofNumber: -0.24,
    bonnet: [0.66, 1.2, 1.0], boot: [-2.02, 0.4, 1.12], tailText: [0.455, 0.567, 106],
  },
});
