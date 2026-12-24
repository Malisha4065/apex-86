// The Veltrano V8: a made-up mid-engined supercar from the 80s. One sharp wedge
// from the nose to the engine deck, very wide, and barely waist high.
import { BLACK, createBody, noseline, own, slab, turned } from './bodywork.js';
import { CARS } from './cars.js';
import { LONG, WIDE, sheet } from './livery.js';
import { ball, barrel, box, smooth, tint, trim, tube, wrap } from './shapes.js';

const BACK = -2.06;
const FRONT = 2.08;

function details(out, fine, plan) {
  const nose = FRONT;
  const tail = BACK;
  const steps = fine ? 7 : 2;
  const line = { half: 0.81, round: 0.16 };
  const wide = { half: 0.875, round: 0.14 };

  // A sharp chin in front, and a black bumper at the back.
  const front = (reach, by) => noseline(FRONT, reach, by, steps, line);
  const rear = (reach, by) => turned(noseline(-BACK, reach, by, steps, wide));
  out.paint.push(...own(smooth(trim(front(1.72, -0.04), [[0, 0.22], [0.05, 0.225], [0.075, 0.27], [0.05, 0.335], [0, 0.345]]), 0.5)));
  out.solid.push(...tint(BLACK, smooth(trim(front(1.74, -0.05), slab(0.1, 0.15, 0.18, 0.01)), 0.9), smooth(trim(front(1.74, -0.06), slab(0.05, 0.17, 0.235, 0.01)), 0.9)));
  out.solid.push(...tint(BLACK, smooth(trim(rear(1.7, -0.04), slab(0.066, 0.33, 0.47)), 0.9), smooth(trim(rear(1.7, -0.06), slab(0.05, 0.2, 0.34)), 0.9)));
  out.solid.push(...tint(BLACK,
    box(0.06, 0.09, 1.72, 0.865, 0.18, 0, { round: 0.015 }), box(0.06, 0.09, 1.72, -0.865, 0.18, 0, { round: 0.015 }),
    box(1.0, 0.2, 3.7, 0, 0.29, 0), box(1.0, 0.24, 0.7, 0, 0.44, 1.16), box(1.2, 0.4, 1.1, 0, 0.54, -1.36),
    // The whole tail is one dark grille.
    box(1.52, 0.17, 0.03, 0, 0.6, tail - 0.004),
    // Louvres over the engine.
    ...[0, 1, 2, 3, 4].map((k) => box(0.92, 0.014, 0.085, 0, 0.992 - k * 0.0245, -0.98 - k * 0.112, { tx: -0.08 })),
  ));
  for (const side of [1, -1]) {
    // Wide lamps in the nose, under the closed pop-up ones.
    out.glow.push(...tint('#fffdf2', box(0.27, 0.05, 0.02, 0.5 * side, 0.392, nose + 0.012)));
    out.glow.push(...tint('#ff9a2e', box(0.07, 0.05, 0.02, 0.68 * side, 0.392, nose + 0.004, { ty: 0.35 * side })));
    out.solid.push(...tint(BLACK, box(0.3, 0.07, 0.02, 0.5 * side, 0.392, nose + 0.004)));
    // Twin square lamps on each side of the tail.
    for (const x of [0.62, 0.4]) out.tail.push(box(0.19, 0.11, 0.03, x * side, 0.6, tail - 0.022));
    // Mirrors on long stalks.
    out.paint.push(...own(box(0.17, 0.085, 0.12, 0.93 * side, 0.9, 0.62, { round: fine ? 0.025 : 0, ty: 0.12 * side })));
    out.solid.push(...tint(BLACK, box(0.2, 0.02, 0.05, 0.79 * side, 0.835, 0.63, { tz: 0.4 * side })));
    // A deep intake behind each door.
    out.solid.push(...tint('#0b0b11', box(0.05, 0.2, 0.36, 0.849 * side, 0.55, -0.55, { ty: -0.05 * side })));
    if (!fine) continue;
    out.chrome.push(box(0.145, 0.062, 0.006, 0.93 * side, 0.9, 0.557, { ty: 0.12 * side }));
    // Fins across the intake, in the car's colour.
    for (let k = 0; k < 3; k += 1) out.paint.push(...own(box(0.024, 0.02, 0.4, 0.872 * side, 0.488 + k * 0.062, -0.55, { ty: -0.05 * side })));
    // The outline and hinge of each pop-up lamp.
    const top = (z) => plan(z).shoulder + plan(z).crown + 0.002;
    const slope = Math.atan2(top(1.5) - top(1.8), 0.3);
    out.solid.push(...tint('#3a3a48', box(0.36, 0.006, 0.012, 0.5 * side, top(1.83), 1.83, { tx: slope }), box(0.36, 0.006, 0.012, 0.5 * side, top(1.6), 1.6, { tx: slope })));
    for (const x of [0.32, 0.68]) out.solid.push(...tint('#3a3a48', box(0.012, 0.006, 0.24, x * side, top(1.715), 1.715, { tx: slope })));
    out.chrome.push(ball(0.045, 0, 0, 0, 14, 8).scale(0.2, 1, 1).translate(0.884 * side, 0.7, -1.74));
    // Slats between the lamps.
    for (let k = 0; k < 4; k += 1) out.solid.push(...tint('#34343f', box(1.5, 0.007, 0.012, 0, 0.542 + k * 0.039, tail - 0.04)));
  }
  // A low wing right across the tail, with ends that sweep down.
  const stripe = sheet('top', (1.0 - BACK) / LONG, (-0.36 + 0.14 * 1 + 0.06) / WIDE + 0.5);
  out.paint.push(...own(box(1.66, 0.03, 0.32, 0, 1.0, -1.9, { tx: 0.1, round: fine ? 0.013 : 0 })));
  for (const side of [1, -1]) {
    out.paint.push(wrap(box(0.03, 0.2, 0.36, 0.835 * side, 0.93, -1.89, { round: fine ? 0.012 : 0, tz: -0.12 * side }), stripe));
    out.solid.push(...tint(BLACK, box(0.03, 0.16, 0.18, 0.42 * side, 0.91, -1.86, { tx: 0.1 })));
  }
  out.paint.push(wrap(box(0.44, 0.112, 0.012, 0, 0.4, tail - 0.082), (x, y) => sheet('plate', 0.5 - x / 0.44, 0.5 - (y - 0.4) / 0.112)));
  if (!fine) return;

  // Two outlets in the bonnet, the badge, and one big wiper.
  const top = (z) => plan(z).shoulder + plan(z).crown;
  const tip = (z) => Math.atan2(top(z - 0.05) - top(z + 0.05), 0.1);
  for (const side of [1, -1]) out.solid.push(...tint(BLACK, box(0.34, 0.01, 0.1, 0, 0, 0).rotateX(tip(1.12)).translate(0.27 * side, top(1.12) + 0.003, 1.12)));
  out.paint.push(wrap(box(0.13, 0.01, 0.08, 0, 0, 0), (x, y, z) => sheet('badge', x / 0.13 + 0.5, z / 0.08 + 0.5)).rotateX(tip(1.96)).translate(0, top(1.96) + 0.003, 1.96));
  out.solid.push(...tint('#ffcf3a', box(0.03, 0.05, 0.06, 0.34, 0.205, nose + 0.05)));
  out.solid.push(...tint('#0e0e14', tube([[0.1, 0.775, 0.9], [0.34, 0.875, 0.7]], 0.008, 5)));
  // Four exhausts in the middle.
  for (const x of [-0.2, -0.07, 0.07, 0.2]) {
    out.chrome.push(barrel(0.046, 0.2, x, 0.262, tail - 0.045, { open: true, sides: 16 }));
    out.solid.push(...tint('#060609', barrel(0.042, 0.01, x, 0.262, tail - 0.055, { sides: 16 })));
  }
}

export const veltrano = createBody({
  size: CARS['veltrano-v8'].size,
  front: FRONT,
  back: BACK,
  rows: [
    [-2.06, 0.865, 0.34, 0.838, 0.01], [-1.9, 0.882, 0.27, 0.856, 0.01], [-1.24, 0.895, 0.18, 0.868, 0.012], [-0.7, 0.875, 0.16, 0.835, 0.015],
    [0.1, 0.862, 0.16, 0.775, 0.015], [0.9, 0.855, 0.16, 0.742, 0.012], [1.24, 0.85, 0.165, 0.728, 0.004], [1.6, 0.835, 0.17, 0.64, 0], [2.08, 0.79, 0.2, 0.49, 0],
  ],
  arch: 0.364,
  round: 0.034,
  bulges: [0.052, 0.054],
  fade: [0.1, 0.05],
  stops: [1.24, -1.24].flatMap((z) => [0.385, 0.41, 0.435, 0.464].flatMap((d) => [z - d, z + d])),
  // The sides fold along a line halfway up.
  side: {
    fine: [[0.95, 0], [0.962, 0.08], [0.975, 0.2], [0.988, 0.34], [1, 0.5], [1, 0.53], [0.993, 0.62], [0.984, 0.72], [0.975, 0.82], [0.966, 0.92], [0.958, 1]],
    far: [[0.95, 0], [1, 0.5], [0.98, 0.76], [0.958, 1]],
  },
  hole: { half: 0.64, front: 0.8, back: -1.3 },
  cabin: {
    base: { hw: 0.725, y: 0.775, backY: 0.855, front: 0.98, back: -1.52 },
    roof: { hw: 0.5, y: 1.1, front: 0.2, back: -0.4 },
    dome: 0.03, metres: true,
    bulge: { front: 0.035, back: 0.012, left: 0.02, right: 0.02 },
    windows: {
      front: [[[0.055, 0.07], [0.945, 0.07], [0.935, 0.94], [0.065, 0.94]]],
      back: [[[0.16, 0.64], [0.84, 0.64], [0.84, 0.93], [0.16, 0.93]]],
      left: [[[-0.98, 0.16], [-0.34, 0.12], [-0.34, 0.86], [-0.46, 0.84]], [[-0.27, 0.12], [0.76, 0.12], [0.23, 0.88], [-0.27, 0.88]]],
    },
  },
  details,
  interior: { seats: '#c9a15a', overalls: '#c9352f', belts: '#f7f3ea', move: { scale: [0.9, 0.88, 0.94], by: [0, -0.066, 0.24] } },
  rims: { style: 'dial', main: '#cfd3de', edge: '#e2b34a', nut: '#ff3d8b' },
  badges: { maker: 'VELTRANO', model: 'V8', badge: 'V8' },
  aerial: [0.26, 1.115, -0.3],
  pipes: [0, 0.262, -2.21],
  flames: [-0.2, -0.07, 0.07, 0.2],
  layout: {
    front: FRONT, back: BACK, wheels: [-1.24, 1.24], crease: 0.62, cowl: 0.93,
    gaps: [[[0.82, 0.78], [0.8, 0.45], [0.74, 0.25]], [[-0.3, 0.84], [-0.3, 0.5], [-0.36, 0.25]], [[FRONT, 0.36], [1.66, 0.36]], [[BACK, 0.48], [-1.66, 0.48]]],
    handles: [-0.18], handleY: 0.72, lampY: 0,
    sponsor: [0.5, 0.67], number: [0.02, 0.5, 40], bonnetNumber: 1.45, roofNumber: -0.1,
    bonnet: [0.98, 1.0, 1.4], boot: [-2.0, 0.42, 1.4], tailText: [0.5, 0.738, 120],
  },
});
