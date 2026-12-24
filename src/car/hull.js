// Each car's outline seen from above: a box with its corners cut off. Barriers
// and other cars touch this shape, so nothing you can see goes through them.
const CUT = { side: 0.12, end: 0.22 };

// The corners as [to the left, ahead] of the middle, in metres. `hull` is how far
// the body reaches from the middle: to each side, to the front and to the back.
export function createHull([side, front, back] = [0.88, 2.24, 2.26]) {
  const half = [[side, front - CUT.end], [side - CUT.side, front], [side - CUT.side, -back], [side, CUT.end - back]];
  return [...half, ...half.map(([left, ahead]) => [-left, ahead])];
}

// Where each corner is in the world, written into `out` as x, z, x, z...
export function placeHull(car, out) {
  const sin = Math.sin(car.heading);
  const cos = Math.cos(car.heading);
  car.hull.forEach(([left, ahead], i) => {
    out[i * 2] = car.x + sin * ahead + cos * left;
    out[i * 2 + 1] = car.z + cos * ahead - sin * left;
  });
  return out;
}
