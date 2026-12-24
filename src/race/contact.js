// Cars touching each other. Each car is two circles, front and back, so they
// can rub side by side and nudge from behind. Contact is soft: it costs a bit
// of speed, but never throws anyone off the road.
import { clamp, wrapAngle } from '../engine/maths.js';
import { settleCar } from '../car/physics.js';

const REACH = 1.15; // circle centres, ahead of and behind the middle
const RADIUS = 0.9;
const BOUNCE = 0.2;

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

function touch(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  if (dx * dx + dz * dz > 18 || Math.abs(a.y - b.y) > 1.3) return 0;
  let depth = 0;
  let nx = 0;
  let nz = 0;
  let armA = 0;
  let armB = 0;
  for (const p of [REACH, -REACH]) {
    for (const q of [REACH, -REACH]) {
      const gx = dx + Math.sin(b.heading) * q - Math.sin(a.heading) * p;
      const gz = dz + Math.cos(b.heading) * q - Math.cos(a.heading) * p;
      const d = Math.hypot(gx, gz);
      if (RADIUS * 2 - d > depth) { depth = RADIUS * 2 - d; nx = d > 0.01 ? gx / d : 1; nz = d > 0.01 ? gz / d : 0; armA = p; armB = q; }
    }
  }
  if (!depth) return 0;
  a.x -= nx * depth * 0.5;
  a.z -= nz * depth * 0.5;
  b.x += nx * depth * 0.5;
  b.z += nz * depth * 0.5;
  const va = [Math.sin(a.travel) * a.speed, Math.cos(a.travel) * a.speed];
  const vb = [Math.sin(b.travel) * b.speed, Math.cos(b.travel) * b.speed];
  const closing = (va[0] - vb[0]) * nx + (va[1] - vb[1]) * nz;
  if (closing > 0) {
    const push = closing * (1 + BOUNCE) * 0.5;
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
  const force = Math.max(closing, 0.01);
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
