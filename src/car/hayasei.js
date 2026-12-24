// The Hayasei RZ6: a made-up coupe from the early 90s. Long, smooth and low,
// with three round lamps on each side of the tail and a tall hooped wing.
import { BLACK, ROUND_SIDE, createBody, lamp, noseline, own, slab, turned } from './bodywork.js';
import { CARS } from './cars.js';
import { sheet } from './livery.js';
import { ball, barrel, box, ringAt, smooth, tint, trim, tube, wrap } from './shapes.js';

const BACK = -2.1;
const FRONT = 2.08;

function details(out, fine, plan) {
  const nose = FRONT;
  const tail = BACK;
  const steps = fine ? 10 : 3;
  const line = { half: 0.8, round: 0.42 };
  const wide = { half: 0.83, round: 0.28 };

  // Smooth bumpers that belong to the body, with black skirts below.
  for (const front of [true, false]) {
    const path = (reach, by) => { const p = noseline(front ? FRONT : -BACK, reach, by, steps, front ? line : wide); return front ? p : turned(p); };
    out.paint.push(...own(smooth(trim(path(1.7, -0.04), front ? [[0, 0.24], [0.05, 0.25], [0.066, 0.33], [0.06, 0.45], [0.03, 0.53], [0, 0.55]] : [[0, 0.33], [0.045, 0.335], [0.062, 0.4], [0.056, 0.5], [0.025, 0.55], [0, 0.555]]), 1.3)));
    out.solid.push(...tint(BLACK, smooth(trim(path(1.7, -0.05), slab(front ? 0.09 : 0.05, front ? 0.165 : 0.2, front ? 0.25 : 0.34)), 0.9)));
  }
  out.solid.push(...tint(BLACK,
    box(0.06, 0.09, 1.8, 0.83, 0.195, 0, { round: 0.02 }), box(0.06, 0.09, 1.8, -0.83, 0.195, 0, { round: 0.02 }),
    box(1.0, 0.24, 3.8, 0, 0.32, 0), box(1.0, 0.3, 1.0, 0, 0.5, 1.22), box(1.1, 0.4, 1.1, 0, 0.55, -1.42),
    // A wide mouth, and a dark panel for the tail lamps.
    box(0.78, 0.13, 0.03, 0, 0.37, nose + 0.09), box(1.36, 0.14, 0.03, 0, 0.738, tail - 0.006),
  ));
  for (const side of [1, -1]) {
    // Slim lamp units, laid back into the wings.
    const unit = ball(0.2, 0, 0, 0, fine ? 20 : 8, fine ? 12 : 5).scale(1, 0.34, 0.5).rotateY(0.4 * side).translate(0.545 * side, 0.598, nose - 0.07);
    out.solid.push(...tint('#14141e', unit));
    lamp(out, fine, 0.044, 0.468 * side, 0.598, nose + 0.062);
    lamp(out, fine, 0.044, 0.588 * side, 0.598, nose + 0.03);
    lamp(out, fine, 0.04, 0.55 * side, 0.36, nose + 0.05, '#ffe98a', '#d99a1e');
    // Three round lamps, smaller toward the middle.
    for (const [x, r] of [[0.59, 0.06], [0.45, 0.053], [0.328, 0.046]]) {
      out.tail.push(barrel(r, 0.02, x * side, 0.738, tail - 0.024, { sides: fine ? 22 : 8 }));
      if (fine) out.chrome.push(ringAt(r + 0.006, 0.006, x * side, 0.738, tail - 0.032));
    }
    // Rounded mirrors on short arms.
    out.paint.push(...own(ball(0.085, 0, 0, 0, fine ? 16 : 6, fine ? 10 : 5).scale(1.05, 0.68, 0.75).translate(0.86 * side, 0.955, 0.4)));
    out.solid.push(...tint(BLACK, box(0.12, 0.024, 0.05, 0.765 * side, 0.92, 0.41)));
    if (!fine) continue;
    out.chrome.push(ball(0.075, 0, 0, 0, 14, 8).scale(1.05, 0.66, 0.1).translate(0.86 * side, 0.955, 0.339));
    out.solid.push(...tint('#ff8a1e', box(0.02, 0.035, 0.12, 0.842 * side, 0.6, 1.76, { ty: -0.1 * side })));
    out.solid.push(...tint(BLACK, box(0.012, 0.024, 0.14, 0.827 * side, 0.765, -0.4)));
    // Two gills behind each front wheel.
    for (let k = 0; k < 2; k += 1) out.solid.push(...tint(BLACK, box(0.03, 0.15, 0.026, 0.838 * side, 0.56, 0.74 - k * 0.065, { tx: -0.3 })));
  }
  // The wing: one hoop from side to side, flattened into a blade.
  const hoop = tube([[0.7, 0.87, 0], [0.7, 1.06, 0], [0.64, 1.17, 0], [0.45, 1.215, 0], [0, 1.225, 0], [-0.45, 1.215, 0], [-0.64, 1.17, 0], [-0.7, 1.06, 0], [-0.7, 0.87, 0]], 0.021, fine ? 10 : 4, fine ? 40 : 10).scale(1, 1, 5.4).rotateX(0.08).translate(0, 0, -1.79);
  out.paint.push(...own(hoop));
  out.paint.push(wrap(box(0.44, 0.112, 0.012, 0, 0.49, tail - 0.076), (x, y) => sheet('plate', 0.5 - x / 0.44, 0.5 - (y - 0.49) / 0.112)));
  if (!fine) return;

  // Mesh in the mouth and an intercooler behind it.
  for (let k = 0; k < 4; k += 1) out.solid.push(...tint('#5a5c6c', box(0.76, 0.008, 0.02, 0, 0.325 + k * 0.03, nose + 0.104)));
  const bonnet = (x, z) => { const { shoulder, crown, half } = plan(z); return shoulder + crown * (1 - (x / (half * 0.95 - 0.08)) ** 2); };
  const tip = (z) => Math.atan2(bonnet(0, z - 0.06) - bonnet(0, z + 0.06), 0.12);
  out.paint.push(wrap(box(0.13, 0.012, 0.08, 0, 0, 0), (x, y, z) => sheet('badge', x / 0.13 + 0.5, z / 0.08 + 0.5)).rotateX(tip(1.9)).translate(0, bonnet(0, 1.9) + 0.004, 1.9));
  for (const side of [1, -1]) {
    // Bonnet vents, pins and washers.
    for (let k = 0; k < 3; k += 1) out.solid.push(...tint(BLACK, box(0.2, 0.012, 0.05, 0.34 * side, bonnet(0.34, 0.98 + k * 0.075) + 0.004, 0.98 + k * 0.075, { tx: -0.12 })));
    out.chrome.push(barrel(0.016, 0.012, 0.48 * side, 0, 0).rotateX(Math.PI / 2).translate(0, bonnet(0.48, 1.72) + 0.004, 1.72));
  }
  out.solid.push(...tint('#ff3d8b', box(0.03, 0.08, 0.05, 0.3, 0.215, nose + 0.075)));
  out.solid.push(...tint('#0e0e14', tube([[0.46, 0.885, 0.62], [0.04, 0.945, 0.52]], 0.007, 5), tube([[-0.06, 0.885, 0.62], [-0.46, 0.94, 0.51]], 0.007, 5)));
  // One huge exhaust, and a third brake lamp under the back window.
  out.chrome.push(barrel(0.068, 0.2, -0.46, 0.262, tail - 0.05, { open: true, sides: 22 }), ringAt(0.068, 0.007, -0.46, 0.262, tail - 0.15));
  out.solid.push(...tint('#060609', barrel(0.063, 0.01, -0.46, 0.262, tail - 0.06, { sides: 22 })));
  out.tail.push(box(0.34, 0.02, 0.02, 0, 0.94, -1.68));
}

export const hayasei = createBody({
  size: CARS['hayasei-rz6'].size,
  front: FRONT,
  back: BACK,
  rows: [
    [-2.1, 0.8, 0.34, 0.86, 0.015], [-1.94, 0.83, 0.27, 0.89, 0.02], [-1.3, 0.86, 0.19, 0.9, 0.02], [-0.6, 0.837, 0.17, 0.872, 0.02],
    [0, 0.83, 0.17, 0.857, 0.02], [0.6, 0.835, 0.17, 0.843, 0.03], [1.3, 0.845, 0.18, 0.802, 0.03], [1.7, 0.825, 0.18, 0.732, 0.035], [1.94, 0.79, 0.19, 0.66, 0.03], [2.08, 0.745, 0.22, 0.6, 0.015],
  ],
  soft: true,
  arch: 0.378,
  round: 0.08,
  ends: [0.24, 0.15, 0.05, 0.07],
  bulges: [0.046, 0.044],
  fade: [0.2, 0.1],
  side: ROUND_SIDE,
  hump: { at: [0.5, 0.34, 0.17], power: 2 },
  hole: { half: 0.6, front: 0.5, back: -1.4 },
  cabin: {
    base: { hw: 0.69, y: 0.872, backY: 0.9, front: 0.68, back: -1.62 },
    roof: { hw: 0.535, y: 1.275, front: -0.08, back: -0.68 },
    curve: 0.06, dome: 0.045,
    bulge: { front: 0.04, back: 0.045, left: 0.03, right: 0.03 },
    windows: {
      front: [[[0.055, 0.07], [0.945, 0.07], [0.935, 0.94], [0.065, 0.94]]],
      back: [[[0.09, 0.12], [0.91, 0.12], [0.9, 0.93], [0.1, 0.93]]],
      left: [[[-1.2, 0.13], [-0.55, 0.1], [-0.6, 0.9], [-0.76, 0.87]], [[-0.49, 0.1], [0.49, 0.1], [-0.06, 0.9], [-0.54, 0.9]]],
    },
  },
  details,
  interior: { seats: '#2c2c38', overalls: '#ff8a2a', belts: '#f7f3ea', move: { scale: [0.94, 0.97, 1], by: [0, -0.02, 0] } },
  rims: { style: 'star', main: '#b98a3e', nut: '#18c7c0' },
  badges: { maker: 'HAYASEI', model: 'RZ6 TURBO', badge: 'RZ6' },
  aerial: [0.28, 1.302, -0.56],
  pipes: [-0.46, 0.262, -2.25],
  flames: [0],
  layout: {
    front: FRONT, back: BACK, wheels: [-1.3, 1.3], crease: 0.7, cowl: 0.62,
    gaps: [[[0.68, 0.88], [0.64, 0.5], [0.64, 0.3]], [[-0.54, 0.92], [-0.58, 0.55], [-0.68, 0.3]], [[FRONT, 0.55], [1.72, 0.56]], [[BACK, 0.58], [-1.72, 0.58]]],
    handles: [], handleY: 0.765, lampY: 0,
    sponsor: [1.24, 0.748], number: [0.2, 0.57, 46], bonnetNumber: 1.42, roofNumber: -0.38,
    bonnet: [0.74, 1.2, 1.3], boot: [-2.06, 0.42, 1.2], tailText: [0.42, 0.612, 110],
  },
});
