// Wheels: a tyre, a brake, and a choice of rims. Each rim is also painted as a
// flat picture, for cars far away.
import * as THREE from 'three';
import { barrel, box, faceAway, merge, smooth, tint, tube } from './shapes.js';

const FULL = 0.315; // radius the parts are drawn at

const SPOKES = {
  // Crossed spokes, as on the touring cars of the time.
  mesh({ main }) {
    const spoke = [];
    for (let i = 0; i < 12; i += 1) {
      for (const lean of [-0.2, 0.2]) {
        const a = (i / 12) * Math.PI * 2;
        const from = [0.076, Math.cos(a) * 0.042, Math.sin(a) * 0.042];
        const to = [0.088, Math.cos(a + lean) * 0.194, Math.sin(a + lean) * 0.194];
        spoke.push(tube([from, to], 0.0075, 4));
      }
    }
    return tint(main, ...spoke);
  },
  // Five pairs of flat spokes.
  pairs({ main }) {
    return tint(main, Array.from({ length: 5 }, (_, i) => i).flatMap((i) => [-0.024, 0.024].map((z) => box(0.024, 0.158, 0.02, 0.078, 0.118, z).rotateX((i / 5) * Math.PI * 2))));
  },
  // Five broad spokes that widen toward the rim.
  star({ main }) {
    const arm = new THREE.Shape([[-0.024, 0.03], [0.024, 0.03], [0.04, 0.198], [-0.04, 0.198]].map(([x, y]) => new THREE.Vector2(x, y)));
    return tint(main, Array.from({ length: 5 }, (_, i) => new THREE.ExtrudeGeometry(arm, { depth: 0.02, bevelEnabled: false }).rotateY(Math.PI / 2).translate(0.07, 0, 0).rotateX((i / 5) * Math.PI * 2)));
  },
  // A solid face with five round holes, like an old telephone dial.
  dial({ main, edge }) {
    const face = new THREE.Shape().absarc(0, 0, 0.192, 0, Math.PI * 2);
    face.holes = Array.from({ length: 5 }, (_, i) => new THREE.Path().absarc(Math.cos((i / 5) * Math.PI * 2) * 0.122, Math.sin((i / 5) * Math.PI * 2) * 0.122, 0.044, 0, Math.PI * 2, true));
    const hoop = new THREE.TorusGeometry(0.058, 0.006, 5, 20).rotateY(Math.PI / 2).translate(0.088, 0, 0);
    return [...tint(main, new THREE.ExtrudeGeometry(face, { depth: 0.018, bevelEnabled: false, curveSegments: 9 }).rotateY(Math.PI / 2).translate(0.068, 0, 0)), ...tint(edge, hoop)];
  },
  // A fan that draws air over the brakes.
  fan({ main, edge }) {
    const blades = Array.from({ length: 18 }, (_, i) => box(0.034, 0.128, 0.007, 0.076, 0.126, 0, { ty: 0.75 }).rotateX((i / 18) * Math.PI * 2));
    const hoop = (r) => new THREE.TorusGeometry(r, 0.008, 5, 22).rotateY(Math.PI / 2).translate(0.09, 0, 0);
    return [...tint(main, blades), ...tint(edge, hoop(0.066), hoop(0.186))];
  },
};

export function paintRim(ctx, w, { style, main, edge, nut }) {
  const c = w / 2;
  ctx.fillStyle = style === 'dial' ? main : '#14141c';
  ctx.fillRect(0, 0, w, w);
  ctx.strokeStyle = main;
  const [count, leans, wide] = { mesh: [16, [-0.24, 0.24], 6.5], pairs: [5, [-0.13, 0.13], 13], fan: [18, [0.12], 11], star: [5, [0], 38], dial: [0, [], 1] }[style];
  ctx.lineWidth = wide;
  for (let i = 0; i < count; i += 1) {
    for (const lean of leans) {
      const a = (i / count) * Math.PI * 2;
      const from = style === 'pairs' ? a + lean * 3 : a;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(from) * 26, c + Math.sin(from) * 26);
      ctx.lineTo(c + Math.cos(a + lean) * 106, c + Math.sin(a + lean) * 106);
      ctx.stroke();
    }
  }
  ctx.lineWidth = 17;
  ctx.strokeStyle = '#e8e9f0';
  ctx.beginPath();
  ctx.arc(c, c, 113, 0, 7);
  ctx.stroke();
  ctx.fillStyle = '#14141c';
  for (let i = 0; i < 5 && style === 'dial'; i += 1) {
    ctx.beginPath();
    ctx.arc(c + Math.cos((i / 5) * Math.PI * 2) * 68, c + Math.sin((i / 5) * Math.PI * 2) * 68, 25, 0, 7);
    ctx.fill();
  }
  for (const [colour, r] of [[edge ?? main, 30], [nut, 14]]) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, 7);
    ctx.fill();
  }
}

export function createWheelParts(fine, radius, rims) {
  const w = 0.118;
  const sides = fine ? 32 : 12;
  // From the inside edge of the tyre, over the tread, to the outside edge.
  const profile = fine
    ? [[0.212, -w * 0.9], [0.24, -w], [0.285, -w], [0.307, -w * 0.86], [FULL, -w * 0.62], [FULL, w * 0.62], [0.307, w * 0.86], [0.285, w], [0.24, w], [0.212, w * 0.9]]
    : [[0.212, -w], [0.29, -w], [FULL, -w * 0.7], [FULL, w * 0.7], [0.29, w], [0.212, w]];
  const lathe = (points, n = sides) => new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), n).rotateZ(-Math.PI / 2);
  const tyre = lathe(profile);
  // Uses the height across the tyre, so the lettering sits on the sidewall.
  const uv = tyre.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) { const [r, x] = profile[i % profile.length]; uv.setY(i, x < w * 0.88 ? 0.1 : 1 - (r - 0.2) / 0.12 * 0.5); }
  // Drawn at one size, then scaled to fit the car.
  const fit = (parts) => { if (radius !== FULL) for (const g of Object.values(parts)) g.scale(1, radius / FULL, radius / FULL); return parts; };
  if (!fine) return fit({ tyre, rim: new THREE.CircleGeometry(0.214, 14).rotateY(Math.PI / 2).translate(w * 0.8, 0, 0) });
  const rim = smooth(merge([
    ...tint('#e6e7ee', lathe([[0.19, 0.06], [0.196, 0.088], [0.207, 0.104], [0.216, 0.108], [0.214, 0.094]])),
    ...tint('#8d8f9c', faceAway(lathe([[0.2, -0.1], [0.19, -0.06], [0.19, 0.06]]), (x, y, z) => [x, y * 2, z * 2])),
    ...SPOKES[rims.style](rims), ...tint(rims.main, barrel(0.05, 0.03, 0, 0, 0).rotateY(Math.PI / 2).translate(0.07, 0, 0)),
    ...tint(rims.nut, barrel(0.026, 0.05, 0, 0, 0, { sides: 6 }).rotateY(Math.PI / 2).translate(0.082, 0, 0)),
  ]), 0.8);
  const disc = merge([barrel(0.152, 0.022, 0, 0, 0, { sides: 28 }).rotateY(Math.PI / 2).translate(0.015, 0, 0)]);
  const caliper = merge(tint('#e0222c', box(0.07, 0.15, 0.075, 0.01, 0.02, -0.125, { round: 0.02 })));
  return fit({ tyre, rim, disc, caliper });
}
