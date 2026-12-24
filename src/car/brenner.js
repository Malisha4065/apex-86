// The Brenner S23: a made-up four-door saloon from the late 80s, small and
// upright, with boxy arches and a tall wing on the boot.
import { smoothstep } from '../engine/maths.js';
import { BLACK, RUBBER, createBody, lamp, noseline, own, slab, turned } from './bodywork.js';
import { CARS } from './cars.js';
import { LONG, WIDE, sheet } from './livery.js';
import { barrel, box, smooth, tint, trim, tube, wrap } from './shapes.js';

const BACK = -2.08;
const FRONT = 2.08;

function details(out, fine, plan) {
  const nose = FRONT;
  const tail = BACK;
  const steps = fine ? 7 : 2;
  const line = { half: 0.785, round: 0.13 };

  // Square bumpers in body colour, with a deep black spoiler below.
  for (const front of [true, false]) {
    const path = (reach, by) => { const p = noseline(FRONT, reach, by, steps, line); return front ? p : turned(p); };
    out.paint.push(...own(smooth(trim(path(1.72, -0.03), slab(0.066, 0.33, 0.515)), 0.9)));
    out.solid.push(...tint(RUBBER, smooth(trim(path(1.72, -0.03), slab(0.08, 0.425, 0.462, 0.01)), 0.9)));
    out.solid.push(...tint(BLACK, smooth(trim(path(1.8, -0.05), slab(front ? 0.062 : 0.052, 0.2, 0.345)), 0.9)));
    if (front) out.solid.push(...tint('#2b2b36', smooth(trim(path(1.82, -0.02), slab(0.085, 0.178, 0.206, 0.008)), 0.9)));
  }
  out.solid.push(...tint(BLACK,
    box(0.05, 0.08, 1.8, 0.81, 0.19, 0, { round: 0.015 }), box(0.05, 0.08, 1.8, -0.81, 0.19, 0, { round: 0.015 }),
    box(1.4, 0.165, 0.03, 0, 0.625, nose + 0.004), box(1.34, 0.022, 0.03, 0, 0.535, tail - 0.004),
    box(1.0, 0.24, 3.8, 0, 0.32, 0), box(1.0, 0.42, 1.0, 0, 0.56, 1.22), box(1.0, 0.42, 1.1, 0, 0.56, -1.42),
    // Uprights of the wing.
    box(0.024, 0.22, 0.17, 0.52, 1.04, -1.93, { tx: 0.12 }), box(0.024, 0.22, 0.17, -0.52, 1.04, -1.93, { tx: 0.12 }),
  ));
  for (const side of [1, -1]) {
    // Four round lamps of the same size, right across to the corners.
    lamp(out, fine, 0.066, 0.605 * side, 0.625, nose + 0.034);
    lamp(out, fine, 0.066, 0.452 * side, 0.625, nose + 0.034);
    lamp(out, fine, 0.045, 0.53 * side, 0.27, nose + 0.066, '#ffe98a', '#d99a1e');
    // Square tail lamps: red above, amber and white below.
    const soft = fine ? { round: 0.008 } : {};
    out.tail.push(box(0.25, 0.105, 0.03, 0.565 * side, 0.835, tail - 0.012, soft));
    out.solid.push(...tint('#ff8a1e', box(0.145, 0.07, 0.03, 0.617 * side, 0.745, tail - 0.012, soft)));
    out.solid.push(...tint('#e9e4dc', box(0.1, 0.07, 0.03, 0.49 * side, 0.745, tail - 0.012, soft)));
    // Mirrors, further forward and squarer than the K3's.
    out.paint.push(...own(box(0.15, 0.12, 0.09, 0.855 * side, 1.0, 0.45, { round: fine ? 0.02 : 0 })));
    out.solid.push(...tint(BLACK, box(0.1, 0.03, 0.05, 0.75 * side, 0.95, 0.46)));
    if (!fine) continue;
    out.chrome.push(box(0.125, 0.09, 0.006, 0.855 * side, 1.0, 0.402));
    out.solid.push(...tint('#3a0a10', box(0.25, 0.005, 0.006, 0.565 * side, 0.835, tail - 0.029)));
    out.solid.push(...tint('#ff8a1e', box(0.02, 0.045, 0.1, 0.79 * side, 0.63, 1.9, { round: 0.008 })));
    for (const z of [-0.2, -0.86]) out.solid.push(...tint(BLACK, box(0.012, 0.028, 0.15, 0.797 * side, 0.812, z, { round: 0.005 })));
    // Vents in the pillar behind the back doors.
    for (let k = 0; k < 4; k += 1) out.solid.push(...tint(BLACK, box(0.012, 0.075, 0.011, 0.684 * side, 1.07, -1.075 - k * 0.026, { tz: 0.34 * side })));
  }
  // A tall wing with a second blade along its back edge.
  const stripe = sheet('top', (1.0 - BACK) / LONG, (-0.36 + 0.14 * 1 + 0.06) / WIDE + 0.5);
  out.paint.push(...own(box(1.44, 0.028, 0.24, 0, 1.15, -1.95, { tx: 0.12, round: fine ? 0.012 : 0 }), box(1.44, 0.018, 0.09, 0, 1.196, -2.09, { tx: 0.5, round: fine ? 0.008 : 0 })));
  for (const side of [1, -1]) out.paint.push(wrap(box(0.02, 0.19, 0.34, 0.728 * side, 1.145, -1.98, { round: fine ? 0.009 : 0 }), stripe));
  out.paint.push(wrap(box(0.44, 0.112, 0.012, 0, 0.8, tail - 0.012), (x, y) => sheet('plate', 0.5 - x / 0.44, 0.5 - (y - 0.8) / 0.112)));
  if (!fine) return;

  // A wide grille of upright slats, with the badge set to one side.
  for (let k = -7; k <= 7; k += 1) out.solid.push(...tint('#4a4a5c', box(0.008, 0.13, 0.02, k * 0.046, 0.625, nose + 0.022)));
  out.chrome.push(box(0.72, 0.01, 0.018, 0, 0.698, nose + 0.026), box(0.72, 0.01, 0.018, 0, 0.552, nose + 0.026));
  for (const x of [0.36, -0.36]) out.chrome.push(box(0.01, 0.155, 0.018, x, 0.625, nose + 0.026));
  out.paint.push(wrap(box(0.13, 0.08, 0.012, -0.24, 0.625, nose + 0.036), (x, y) => sheet('badge', (x + 0.24) / 0.13 + 0.5, 0.5 - (y - 0.625) / 0.08)));
  // Intake, bonnet slots and pins, wipers and tow hook.
  out.solid.push(...tint('#08080c', box(0.7, 0.1, 0.02, 0, 0.27, nose + 0.052)));
  for (let k = 0; k < 4; k += 1) out.solid.push(...tint('#3a3a48', box(0.7, 0.008, 0.02, 0, 0.235 + k * 0.024, nose + 0.058)));
  const bonnet = (z) => plan(z).shoulder + plan(z).crown * 0.7;
  for (const side of [1, -1]) {
    for (let k = 0; k < 2; k += 1) out.solid.push(...tint(BLACK, box(0.3, 0.014, 0.05, 0.3 * side, bonnet(0.95 + k * 0.1) + 0.007, 0.95 + k * 0.1, { tx: -0.25 })));
    out.chrome.push(barrel(0.016, 0.012, 0.5 * side, 0, 0).rotateX(Math.PI / 2).translate(0, bonnet(1.86) + 0.005, 1.86));
  }
  out.solid.push(...tint('#18c7c0', box(0.03, 0.075, 0.06, 0.4, 0.27, nose + 0.08, { round: 0.01 })));
  out.solid.push(...tint('#0e0e14', tube([[0.5, 0.94, 0.615], [0.06, 1.0, 0.54]], 0.007, 5), tube([[-0.06, 0.94, 0.615], [-0.48, 1.0, 0.53]], 0.007, 5)));
  // One wide exhaust.
  out.chrome.push(barrel(0.05, 0.18, 0.46, 0.245, tail - 0.045, { open: true, sides: 18 }));
  out.solid.push(...tint('#060609', barrel(0.046, 0.01, 0.46, 0.245, tail - 0.06, { sides: 18 })));
}

export const brenner = createBody({
  size: CARS['brenner-s23'].size,
  front: FRONT,
  back: BACK,
  rows: [
    [-2.08, 0.75, 0.3, 0.93, 0.01], [-2.0, 0.77, 0.24, 0.95, 0.015], [-1.5, 0.795, 0.2, 0.955, 0.02], [-0.8, 0.8, 0.17, 0.935, 0.025],
    [0, 0.8, 0.17, 0.915, 0.025], [0.62, 0.8, 0.17, 0.9, 0.03], [1.4, 0.79, 0.17, 0.86, 0.04], [1.92, 0.775, 0.17, 0.81, 0.03], [2.08, 0.765, 0.2, 0.785, 0.015],
  ],
  arch: 0.362,
  round: 0.04,
  // Squared-off arches: the bulge is wide and stops short.
  bulges: [0.062, 0.066],
  fade: [0.075, 0.05],
  stops: [1.29, -1.29].flatMap((z) => [0.38, 0.398, 0.418, 0.437].flatMap((d) => [z - d, z + d])),
  // The nose leans forward over the bumper.
  lean: (y, z) => 0.24 * Math.max(y - 0.54, 0) * smoothstep(1.7, 2.05, z),
  hole: { half: 0.64, front: 0.47, back: -1.18 },
  cabin: {
    base: { hw: 0.718, y: 0.92, backY: 0.945, front: 0.62, back: -1.34 },
    roof: { hw: 0.575, y: 1.362, front: -0.02, back: -1.0 },
    windows: {
      front: [[[0.055, 0.07], [0.945, 0.07], [0.935, 0.94], [0.065, 0.94]]],
      back: [[[0.075, 0.13], [0.925, 0.13], [0.91, 0.92], [0.09, 0.92]]],
      left: [[[0.19, 0.1], [0.52, 0.1], [0.6, 0.9], [0.165, 0.9]], [[0.552, 0.1], [0.915, 0.1], [0.94, 0.9], [0.652, 0.9]]],
    },
  },
  details,
  interior: { seats: '#2d6f78', overalls: '#c9352f', belts: '#f0ece4', move: { scale: [0.98, 1, 1], by: [0, 0.02, 0.02] } },
  rims: { style: 'pairs', main: '#f1f1ee', nut: '#18c7c0' },
  badges: { maker: 'BRENNER', model: 'S23', badge: 'S23' },
  aerial: [0.3, 1.392, -0.88],
  pipes: [0.46, 0.245, -2.22],
  flames: [0],
  layout: {
    front: FRONT, back: BACK, wheels: [-1.29, 1.29], crease: 0.745, cowl: 0.56,
    gaps: [[[0.68, 0.92], [0.66, 0.3]], [[-0.3, 0.95], [-0.3, 0.3]], [[-0.98, 0.95], [-0.96, 0.72], [-0.84, 0.5], [-0.82, 0.3]], [[1.84, 0.82], [1.84, 0.52]], [[FRONT, 0.52], [1.7, 0.52]], [[BACK, 0.53], [-1.7, 0.53]]],
    handles: [], handleY: 0.8, lampY: 0.885,
    sponsor: [1.24, 0.78], number: [0.16, 0.6, 46], bonnetNumber: 1.5, roofNumber: -0.5,
    bonnet: [0.68, 1.34, 1.36], boot: [-2.04, 0.68, 1.32], tailText: [0.44, 0.62],
  },
});
