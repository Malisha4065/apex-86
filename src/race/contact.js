// Cars touching each other. Their real outlines meet, so they can rub side by
// side and nudge from behind without sinking into one another. Contact is soft:
// it costs a bit of speed, but never throws anyone off the road.
import { clamp, wrapAngle } from '../engine/maths.js';
import { placeHull } from '../car/hull.js';
import { settleCar } from '../car/physics.js';

const REACH = 1.15; // the furthest from the middle that a knock can twist a car
const BOUNCE = 0.2;
const RUB = 3; // m/s: anything gentler only pushes the cars apart, so rubbing steers nobody off line
const AGAIN = 1.5; // m/s more than that before cars that already touch feel a new knock

function setVelocity(car, vx, vz) {
  const speed = Math.hypot(vx, vz);
  if (speed < 0.05) { car.speed = 0; return; }
  const way = Math.atan2(vx, vz);
  if (Math.cos(way - car.heading) >= 0) {
    car.speed = speed;
    car.travel = way;
  } else {
    car.speed = -speed;
    car.travel = wrapAngle(way + Math.PI);
  }
}

// Where two outlines overlap the least, and so the shortest way to part them:
// `depth` metres along (x, z), which points from a to b. False if they are apart.
const outlineA = [];
const outlineB = [];
const least = { depth: 0, x: 0, z: 0 };
function overlap(a, b) {
  placeHull(a, outlineA);
  placeHull(b, outlineB);
  least.depth = Infinity;
  for (const { heading, hull } of [a, b]) {
    // One direction for the sides, one for the ends, and two for the cut corners.
    const cut = Math.atan2(hull[0][0] - hull[1][0], hull[1][1] - hull[0][1]);
    for (const turn of [0, Math.PI / 2, Math.PI / 2 - cut, cut - Math.PI / 2]) {
      const x = Math.sin(heading + turn);
      const z = Math.cos(heading + turn);
      const [lowA, highA] = extent(outlineA, x, z);
      const [lowB, highB] = extent(outlineB, x, z);
      const depth = Math.min(highA - lowB, highB - lowA);
      if (depth <= 0) return false;
      if (depth >= least.depth) continue;
      const way = highA - lowB < highB - lowA ? 1 : -1;
      least.depth = depth;
      least.x = x * way;
      least.z = z * way;
    }
  }
  return true;
}
function extent(outline, x, z) {
  let low = Infinity;
  let high = -Infinity;
  for (let k = 0; k < outline.length; k += 2) {
    const at = outline[k] * x + outline[k + 1] * z;
    if (at < low) low = at;
    if (at > high) high = at;
  }
  return [low, high];
}

// How far ahead of the car's middle the other car touches it.
function armOf(car, other) {
  const ahead = (other.x - car.x) * Math.sin(car.heading) + (other.z - car.z) * Math.cos(car.heading);
  return clamp(ahead * 0.5, -REACH, REACH);
}

function touch(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  if (dx * dx + dz * dz > 25 || Math.abs(a.y - b.y) > 1.3 || !overlap(a, b)) return 0;
  const { depth, x: nx, z: nz } = least;
  const armA = armOf(a, b);
  const armB = armOf(b, a);
  a.x -= nx * depth * 0.5;
  a.z -= nz * depth * 0.5;
  b.x += nx * depth * 0.5;
  b.z += nz * depth * 0.5;
  const va = [Math.sin(a.travel) * a.speed, Math.cos(a.travel) * a.speed];
  const vb = [Math.sin(b.travel) * b.speed, Math.cos(b.travel) * b.speed];
  const closing = (va[0] - vb[0]) * nx + (va[1] - vb[1]) * nz;
  if (closing > RUB) {
    const push = (closing - RUB) * (1 + BOUNCE) * 0.5;
    setVelocity(a, va[0] - nx * push, va[1] - nz * push);
    setVelocity(b, vb[0] + nx * push, vb[1] + nz * push);
    // A small twist, depending on which corner was hit.
    const twist = (car, arm, sign) => {
      const lever = (Math.cos(car.heading) * nx - Math.sin(car.heading) * nz) * arm * sign;
      car.heading = wrapAngle(car.heading + clamp(lever * push * 0.012, -0.05, 0.05));
    };
    twist(a, armA, -1);
    twist(b, armB, 1);
  }
  // One long push is only felt when it starts, not again on every step. Cars that
  // lean hard on each other keep closing at just over RUB, so allow for that.
  const rubbing = closing <= RUB + AGAIN && a.rub > 0 && b.rub > 0;
  a.rub = b.rub = 0.25;
  const force = rubbing ? 0.01 : Math.max(closing, 0.01);
  const sideOf = (car, sign) => Math.sign((Math.cos(car.heading) * nx - Math.sin(car.heading) * nz) * sign) || 1;
  if (force > a.bump) { a.bump = force; a.bumpSide = sideOf(a, 1); }
  if (force > b.bump) { b.bump = force; b.bumpSide = sideOf(b, -1); }
  return force;
}

export function resolveContact(cars) {
  let hardest = 0;
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const force = touch(cars[i], cars[j]);
      if (force) { settleCar(cars[i]); settleCar(cars[j]); hardest = Math.max(hardest, force); }
    }
  }
  return hardest;
}
