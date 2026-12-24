// The Kessler K3: a made-up two-door touring car in the boxy style of the late
// 80s.
import { BLACK, RUBBER, createBody, lamp, noseline, own, slab, turned } from './bodywork.js';
import { CARS } from './cars.js';
import { LONG, WIDE, sheet } from './livery.js';
import { barrel, box, smooth, tint, trim, tube, wrap } from './shapes.js';

const BACK = -2.13;
const FRONT = 2.13;

function details(out, fine, plan) {
  const nose = FRONT;
  const tail = BACK;
  const steps = fine ? 7 : 2;

  // Bumpers in body colour with a rubber strip, over a black lip.
  for (const front of [true, false]) {
    const path = front ? noseline(FRONT, 1.7, -0.03, steps) : turned(noseline(FRONT, 1.7, -0.03, steps));
    const low = front ? noseline(FRONT, 1.84, -0.05, steps) : path;
    out.paint.push(...own(smooth(trim(path, slab(0.062, 0.335, 0.5)), 0.9)));
    out.solid.push(...tint(RUBBER, smooth(trim(path, slab(0.076, 0.405, 0.448, 0.01)), 0.9)));
    out.solid.push(...tint(BLACK, smooth(trim(low, front ? slab(0.075, 0.15, 0.195, 0.012) : slab(0.052, 0.2, 0.345)), 0.9)));
  }
  out.solid.push(...tint(BLACK,
    box(1.2, 0.13, 0.1, 0, 0.26, nose - 0.01), box(0.05, 0.07, 1.78, 0.825, 0.185, 0, { round: 0.015 }), box(0.05, 0.07, 1.78, -0.825, 0.185, 0, { round: 0.015 }),
    box(1.36, 0.165, 0.03, 0, 0.588, nose + 0.004), box(1.37, 0.17, 0.03, 0, 0.722, tail - 0.004),
    box(0.026, 0.2, 0.15, 0.5, 0.975, -1.97, { tx: 0.14 }), box(0.026, 0.2, 0.15, -0.5, 0.975, -1.97, { tx: 0.14 }),
    // Fills the middle of the car, so you can't see through the wheel arches.
    box(1.0, 0.24, 3.9, 0, 0.32, 0), box(1.0, 0.4, 1.0, 0, 0.55, 1.25), box(1.0, 0.36, 1.14, 0, 0.53, -1.46),
  ));
  // Four round headlamps and two yellow driving lamps.
  for (const side of [1, -1]) {
    lamp(out, fine, 0.072, 0.572 * side, 0.588, nose + 0.034);
    lamp(out, fine, 0.06, 0.402 * side, 0.588, nose + 0.034);
    lamp(out, fine, 0.052, 0.36 * side, 0.268, nose + 0.05, '#ffe98a', '#d99a1e');
    // Tail lamps: red at the edge, then amber and white.
    out.tail.push(box(0.2, 0.115, 0.03, 0.572 * side, 0.722, tail - 0.026, fine ? { round: 0.008 } : {}));
    out.solid.push(...tint('#ff8a1e', box(0.085, 0.115, 0.03, 0.42 * side, 0.722, tail - 0.026, fine ? { round: 0.008 } : {})));
    out.solid.push(...tint('#e9e4dc', box(0.055, 0.115, 0.03, 0.342 * side, 0.722, tail - 0.026, fine ? { round: 0.008 } : {})));
    // Mirrors.
    out.paint.push(...own(box(0.17, 0.115, 0.1, 0.88 * side, 0.985, 0.47, { round: fine ? 0.03 : 0 })));
    out.solid.push(...tint(BLACK, box(0.1, 0.03, 0.05, 0.77 * side, 0.935, 0.48)));
    if (!fine) continue;
    out.chrome.push(box(0.14, 0.085, 0.006, 0.88 * side, 0.985, 0.418));
    for (let k = -2; k <= 2; k += 1) out.solid.push(...tint('#3a0a10', box(0.35, 0.004, 0.006, 0.5 * side, 0.722 + k * 0.021, tail - 0.043)));
    out.solid.push(...tint('#ff8a1e', box(0.02, 0.05, 0.12, 0.822 * side, 0.6, 1.93, { round: 0.008 })));
    out.solid.push(...tint(BLACK, box(0.012, 0.028, 0.16, 0.822 * side, 0.784, -0.48, { round: 0.005 }), box(0.2, 0.16, 0.012, 0.74 * side, 0.2, -1.74)));
  }
  // Rear wing, with a small lip.
  const stripe = sheet('top', (1.0 - BACK) / LONG, (-0.36 + 0.14 * 1 + 0.06) / WIDE + 0.5);
  out.paint.push(...own(box(1.5, 0.026, 0.28, 0, 1.075, -1.98, { tx: 0.14, round: fine ? 0.012 : 0 })));
  for (const side of [1, -1]) out.paint.push(wrap(box(0.022, 0.15, 0.33, 0.758 * side, 1.055, -1.98, { round: fine ? 0.01 : 0 }), stripe));
  // Number plate.
  out.paint.push(wrap(box(0.44, 0.112, 0.012, 0, 0.722, tail - 0.026), (x, y) => sheet('plate', 0.5 - x / 0.44, 0.5 - (y - 0.722) / 0.112)));
  if (!fine) return;

  // Grille slats in a bright frame, with the badge in the middle.
  for (let k = 0; k < 6; k += 1) out.solid.push(...tint('#4a4a5c', box(0.58, 0.008, 0.02, 0, 0.525 + k * 0.025, nose + 0.024)));
  out.chrome.push(box(0.62, 0.008, 0.016, 0, 0.664, nose + 0.026), box(0.62, 0.008, 0.016, 0, 0.511, nose + 0.026), box(0.008, 0.16, 0.016, 0.31, 0.588, nose + 0.026), box(0.008, 0.16, 0.016, -0.31, 0.588, nose + 0.026));
  out.paint.push(wrap(box(0.13, 0.08, 0.012, 0, 0.588, nose + 0.038), (x, y) => sheet('badge', x / 0.13 + 0.5, 0.5 - (y - 0.588) / 0.08)));
  // Air intakes in the bumper, bonnet vents and pins, wipers and tow hooks.
  for (let k = 0; k < 3; k += 1) out.solid.push(...tint('#3a3a48', box(0.44, 0.008, 0.02, 0, 0.235 + k * 0.032, nose + 0.045)));
  const bonnet = (z) => plan(z).shoulder + plan(z).crown * 0.62;
  for (const side of [1, -1]) {
    for (let k = 0; k < 5; k += 1) out.solid.push(...tint(BLACK, box(0.24, 0.012, 0.03, 0.47 * side, bonnet(0.84 + k * 0.062) + 0.004, 0.84 + k * 0.062, { tx: -0.35 })));
    out.chrome.push(barrel(0.016, 0.012, 0.52 * side, 0, 0).rotateX(Math.PI / 2).translate(0, bonnet(1.9) + 0.004, 1.9));
    out.solid.push(...tint('#ff3d8b', box(0.028, 0.07, 0.05, 0.6 * side, 0.27, nose + 0.075, { round: 0.01 })));
  }
  out.solid.push(...tint('#0e0e14', tube([[0.5, 0.925, 0.655], [0.05, 0.99, 0.565]], 0.007, 5), tube([[-0.08, 0.925, 0.655], [-0.5, 0.985, 0.55]], 0.007, 5)));
  // Twin exhausts and the filler cap.
  for (const x of [-0.53, -0.42]) {
    out.chrome.push(barrel(0.04, 0.17, x, 0.245, tail - 0.045, { open: true, sides: 16 }));
    out.solid.push(...tint('#060609', barrel(0.036, 0.01, x, 0.245, tail - 0.06, { sides: 16 })));
  }
  out.chrome.push(barrel(0.042, 0.012, 0, 0, 0).rotateY(Math.PI / 2).translate(-0.803, 0.8, -1.87));
}

export const kessler = createBody({
  size: CARS['kessler-k3'].size,
  front: FRONT,
  back: BACK,
  rows: [
    [-2.13, 0.775, 0.3, 0.885, 0.01], [-2.05, 0.79, 0.24, 0.915, 0.02], [-1.5, 0.815, 0.2, 0.925, 0.025], [-0.8, 0.82, 0.17, 0.915, 0.03],
    [0, 0.82, 0.17, 0.9, 0.03], [0.65, 0.82, 0.17, 0.885, 0.035], [1.4, 0.81, 0.17, 0.835, 0.045], [1.95, 0.79, 0.17, 0.775, 0.03], [2.13, 0.775, 0.2, 0.745, 0.015],
  ],
  arch: 0.372,
  hole: { half: 0.655, front: 0.5, back: -1.36 }, // in the body, below the cabin
  // Corners of the cabin: half width, height, and where it starts and ends.
  cabin: {
    base: { hw: 0.735, y: 0.9, front: 0.66, back: -1.52 },
    roof: { hw: 0.565, y: 1.335, front: -0.08, back: -1.0 },
    windows: {
      front: [[[0.055, 0.07], [0.945, 0.07], [0.935, 0.94], [0.065, 0.94]]],
      back: [[[0.075, 0.13], [0.925, 0.13], [0.91, 0.92], [0.09, 0.92]]],
      left: [[[0.2, 0.1], [0.425, 0.1], [0.385, 0.9], [0.115, 0.9]], [[0.46, 0.1], [0.915, 0.1], [0.945, 0.9], [0.43, 0.9]]],
    },
  },
  details,
  rims: { style: 'mesh', main: '#dda52f', nut: '#ff3d8b' },
  badges: { maker: 'KESSLER', model: 'K3 TURBO', badge: 'K3' },
  // Where the parts that move on their own are attached.
  aerial: [-0.3, 1.365, -0.86],
  pipes: [-0.475, 0.245, -2.27],
  // Where the paint goes, in metres.
  layout: {
    front: FRONT, back: BACK, wheels: [-1.28, 1.28], crease: 0.72, cowl: 0.6,
    gaps: [[[0.72, 0.9], [0.7, 0.3]], [[-0.55, 0.95], [-0.6, 0.5], [-0.72, 0.3]], [[1.86, 0.8], [1.86, 0.5]], [[FRONT, 0.5], [1.72, 0.5]], [[BACK, 0.52], [-1.7, 0.52]]],
    handles: [-0.48], handleY: 0.8, lampY: 0.78,
    sponsor: [1.28, 0.755], number: [0.28, 0.6, 46], bonnetNumber: 1.42, roofNumber: -0.54,
    bonnet: [0.72, 1.32, 1.4], boot: [-2.09, 0.55, 1.36], tailText: [0.42, 0.582],
  },
});
