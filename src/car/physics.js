// Arcade handling. The car has a direction of travel and a nose direction.
// The angle between them (the slide angle) is what makes it corner: the
// steering asks for a small angle when gripping and a big one when drifting,
// and the car always settles at that angle instead of spinning.
import { approach, clamp, ease, lerp, smoothstep, wrapAngle } from '../engine/maths.js';
import { createHull, placeHull } from './hull.js';

// The usual numbers. Each car in cars.js changes the ones that make it different.
export const HANDLING = {
  topSpeed: 67, // m/s, about 240 km/h
  push: 11, // m/s² off the line
  brakes: 18,
  grip: 17,
  driftGrip: 16.2,
  tightest: 6.5, // turning circle radius at crawling speed
  driftSpeed: 13, // slowest speed that can start a drift
  gears: [15, 26, 38, 51, 69], // speed at the red line in each gear
  turnIn: 9, // how quickly the nose follows the steering
  driftAngle: 0.3, // how far the tail hangs out in a drift, in radians
  rough: 1, // how much grip is left on kerbs, grass and gravel, next to the K3
  liftOff: 0, // how far the tail swings out when you lift off in a corner
  slowGrip: 1, // share of the grip left in slow corners, for heavy cars
  launch: 0, // extra push at low speed
};
// The grip a car has at some speed, before anything else is counted.
export const gripAt = (setup, speed) => setup.grip * lerp(setup.slowGrip, 1, smoothstep(20, 40, speed));
const SURFACE = {
  road: { grip: 1, push: 1, drag: 0 },
  kerb: { grip: 0.96, push: 1, drag: 0 },
  grass: { grip: 0.62, push: 0.8, drag: 0.1 },
  gravel: { grip: 0.55, push: 0.75, drag: 0.3 },
};
const GRAVITY = 15; // stronger than real, so jumps stay short

const bite = (v) => { const t = clamp(v, -1, 1); return 1.5 * t - 0.5 * t * t * t; };

// `make` is one of the CARS in cars.js.
export function createCar(track, s = 0, offset = 0, make = {}) {
  const car = { track, spot: {}, setup: make.handling ?? HANDLING, size: make.size, hull: createHull(make.size?.hull) };
  placeCar(car, s, offset);
  return car;
}

// Puts the car on the track, standing still and facing the right way.
export function placeCar(car, s, offset = 0) {
  const { track } = car;
  const i = track.at(Math.round(s / track.step));
  const heading = track.headingAt(i);
  Object.assign(car, {
    x: track.x[i] + track.tz[i] * offset,
    z: track.z[i] - track.tx[i] * offset,
    heading, travel: heading, speed: 0, slide: 0, sideForce: 0, pushForce: 0, yaw: 0,
    drift: 0, drifting: false, driftSide: 0, driftIdle: 0, swing: 0,
    gear: 1, revs: 0.2, shifting: 0, climb: 0, airborne: false, surface: 'road',
    hit: 0, hitSide: 0, landed: 0, tow: 0, bump: 0, bumpSide: 0, rub: 0,
  });
  track.locate(car.x, car.z, car.spot, i);
  car.y = track.groundHeight(car.x, car.z, car.spot);
  return car;
}

function updateDrift(car, input, dt) {
  const { setup } = car;
  const steering = Math.abs(input.steer);
  if (!car.drifting && input.handbrake && steering > 0.2 && car.speed > setup.driftSpeed && !car.airborne) {
    car.drifting = true;
    car.driftSide = Math.sign(input.steer);
    car.driftIdle = 0;
  }
  if (car.drifting) {
    // Let go of the steering, steer out of it, or lift off, and it straightens.
    const holding = input.steer * car.driftSide > 0.08 && (input.throttle > 0.1 || input.handbrake);
    car.driftIdle = holding ? 0 : car.driftIdle + dt;
    if (car.driftIdle > 0.22 || car.speed < setup.driftSpeed * 0.65) car.drifting = false;
  }
  car.drift += ((car.drifting ? 1 : 0) - car.drift) * ease(car.drifting ? 7 : 4.5, dt);
}

function updateGears(car, input, dt) {
  const { gears } = car.setup;
  car.shifting = Math.max(0, car.shifting - dt);
  const speed = Math.abs(car.speed);
  if (!car.shifting) {
    if (car.gear < gears.length && speed > gears[car.gear - 1] * 0.97) { car.gear += 1; car.shifting = 0.14; }
    else if (car.gear > 1 && speed < gears[car.gear - 2] * 0.78) { car.gear -= 1; car.shifting = 0.1; }
  }
  const spin = car.drifting ? 0.08 : 0;
  const wanted = clamp(speed / gears[car.gear - 1] + spin + (speed < 4 ? input.throttle * 0.35 : 0), 0.14, 1);
  car.revs += (wanted - car.revs) * ease(16, dt);
}

export function stepCar(car, input, dt) {
  const { track, setup } = car;
  const { steer, throttle, brake } = input;
  const ground = SURFACE[car.surface];
  car.hit = 0;
  car.landed = 0;
  car.bump = 0;
  car.rub = Math.max(0, car.rub - dt);
  updateDrift(car, input, dt);
  updateGears(car, input, dt);

  const forward = car.speed >= 0;
  const v = Math.abs(car.speed);
  const slide = wrapAngle(car.heading - car.travel);
  const wheels = car.airborne ? 0 : 1;

  // --- speeding up and slowing down
  // Tucked in behind another car there's less air to push.
  const fade = 1 - (v / (setup.topSpeed * (1 + 0.07 * car.tow))) ** 1.8;
  let push = 0;
  if (forward) {
    push = throttle * setup.push * (1 + setup.launch * (1 - smoothstep(8, 26, v))) * (1 + 0.12 * car.tow) * ground.push * fade * (car.shifting ? 0.25 : 1);
    if (v > 0.4) push -= brake * setup.brakes * Math.sqrt(ground.grip);
    else if (brake > 0.1 && throttle < 0.1) push -= 5;
    if (input.handbrake && v > 1) push -= car.drifting ? 2.5 : 9;
    push -= Math.abs(slide) * lerp(4, 2.6, car.drift) * Math.min(1, v / 10);
    if (throttle < 0.05) push -= Math.min(2.2, v);
  } else {
    push = throttle * 14 - (v < 9 ? brake * 5 : 0);
    if (brake < 0.05 && throttle < 0.05) push += 3;
  }
  push *= wheels;
  const drag = v * v * 0.0004 + v * ground.drag * wheels;
  const nose = Math.sin(car.travel);
  const slopeAhead = (track.groundHeight(car.x + nose * 2, car.z + Math.cos(car.travel) * 2, undefined, car.spot.i) - car.y) / 2;
  const before = car.speed;
  car.speed += (push - Math.sign(car.speed) * drag - (wheels && v > 0.5 ? clamp(slopeAhead, -0.3, 0.3) * 6 : 0)) * dt;
  // Braking stops the car first; it only backs up once the pedal is still down.
  if (before > 0.4 && car.speed < 0) car.speed = 0;
  if (before < 0 && car.speed > 0 && throttle < 0.05) car.speed = 0;
  car.pushForce += ((car.speed - before) / dt - car.pushForce) * ease(12, dt);

  // --- cornering
  if (car.speed > 0.2) {
    const slow = Math.min(1, v / 7);
    const hold = ground.grip * (car.surface === 'road' ? 1 : setup.rough);
    const grip = lerp(gripAt(setup, v), setup.driftGrip, car.drift) * hold * (1 - 0.18 * brake + 0.05 * (1 - throttle));
    // Lifting off in a hard corner swings the tail, and power brings it back.
    const load = clamp((Math.abs(car.sideForce) / setup.grip - 0.5) / 0.4, 0, 1);
    const lifted = setup.liftOff && throttle < 0.3 && !car.drifting ? load * Math.abs(steer) : 0;
    car.swing += (lifted - car.swing) * ease(lifted > car.swing ? 5 : 3, dt);
    const gripAngle = steer * (0.075 + setup.liftOff * car.swing);
    const driftAngle = car.driftSide * (setup.driftAngle + 0.3 * Math.max(0, steer * car.driftSide));
    const target = lerp(gripAngle, car.drifting ? driftAngle : gripAngle, car.drift) * slow;
    let side = grip * bite(slide / lerp(0.08, 0.52, car.drift)) * wheels;
    side = clamp(side, -(v * v) / setup.tightest, (v * v) / setup.tightest);
    const turn = side / Math.max(v, 1);
    car.yaw = car.airborne ? car.yaw * (1 - dt) : clamp(turn + (target - slide) * lerp(setup.turnIn, 4.6, car.drift), -2.6, 2.6);
    car.travel = wrapAngle(car.travel + turn * dt);
    car.heading = wrapAngle(car.heading + car.yaw * dt);
    car.sideForce = side;
  } else {
    // Reversing, or almost standing: the car simply goes where it points.
    car.travel = wrapAngle(car.travel + slide * ease(10, dt));
    car.yaw = (steer * car.speed) / setup.tightest;
    car.heading = wrapAngle(car.heading + car.yaw * dt);
    car.sideForce = 0;
  }
  car.slide = wrapAngle(car.heading - car.travel);

  car.x += Math.sin(car.travel) * car.speed * dt;
  car.z += Math.cos(car.travel) * car.speed * dt;
  track.locate(car.x, car.z, car.spot, car.spot.i);
  hitBarrier(car);
  car.surface = track.surface(car.spot);

  // --- up and down, including short jumps over crests
  const floor = track.groundHeight(car.x, car.z, car.spot);
  if (car.airborne) {
    car.climb -= GRAVITY * dt;
    car.y += car.climb * dt;
    if (car.y <= floor) {
      car.landed = clamp(-car.climb / 6, 0.1, 1);
      car.airborne = false;
      car.climb = 0;
      car.y = floor;
    }
  } else {
    const rise = (floor - car.y) / dt;
    if (rise < car.climb - GRAVITY * dt * 2.2 && v > 25 && car.climb > 0.5) {
      car.airborne = true;
      car.y += car.climb * dt;
    } else {
      car.climb = lerp(car.climb, rise, 0.2);
      car.y = floor;
    }
  }
  return car;
}

// Finds the corner of the car that is deepest in a barrier, and moves the car
// back out. Returns which way the barrier faces there, or null if none touch.
const corners = [];
const probe = {};
const deepest = { over: 0, x: 0, z: 0, tx: 0, tz: 0, side: 1 };
function pushOut(car) {
  const { track, spot } = car;
  const middle = Math.abs(spot.offset);
  if (middle < track.faceAt(spot) - 4.5) return null; // nowhere near one
  placeHull(car, corners);
  const side = Math.sign(spot.offset);
  deepest.over = 0;
  for (let k = 0; k < corners.length; k += 2) {
    const out = ((corners[k] - car.x) * spot.tz - (corners[k + 1] - car.z) * spot.tx) * side;
    if (out < 0 || !track.locate(corners[k], corners[k + 1], probe, spot.i) || Math.sign(probe.offset) !== side) continue;
    const over = Math.abs(probe.offset) - track.faceAt(probe);
    if (over > deepest.over) Object.assign(deepest, { over, x: probe.tz * side, z: -probe.tx * side, tx: probe.tx, tz: probe.tz, side });
  }
  if (!deepest.over) return null;
  car.x -= deepest.x * deepest.over;
  car.z -= deepest.z * deepest.over;
  track.locate(car.x, car.z, spot, spot.i);
  return deepest;
}

function hitBarrier(car) {
  const touch = pushOut(car);
  if (!touch) return;
  let vx = Math.sin(car.travel) * car.speed;
  let vz = Math.cos(car.travel) * car.speed;
  const into = vx * touch.x + vz * touch.z;
  if (into > 0) {
    // Glance off: lose the speed into the barrier, keep most of the rest.
    vx -= touch.x * into * 1.2;
    vz -= touch.z * into * 1.2;
    const speed = Math.hypot(vx, vz) * (1 - clamp(into / 45, 0, 0.45));
    if (car.speed >= 0) {
      car.speed = speed;
      if (speed > 0.5) car.travel = Math.atan2(vx, vz);
      // Turn the nose back along the barrier, so the car is never pinned.
      const along = Math.atan2(touch.tx, touch.tz);
      const facing = Math.cos(wrapAngle(car.heading - along)) >= 0 ? along : along + Math.PI;
      car.heading = wrapAngle(car.heading + wrapAngle(facing - car.heading) * clamp(into / 14, 0.04, 0.7));
    } else car.speed = -speed;
    car.drifting = false;
    car.hit = into;
    car.hitSide = touch.side;
  }
  // Turning moves the corners, and a curved barrier can touch two of them.
  for (let n = 0; n < 6 && pushOut(car); n += 1);
}

// Finds a car's place again after something else has moved it.
export function settleCar(car) {
  const { track } = car;
  track.locate(car.x, car.z, car.spot, car.spot.i);
  hitBarrier(car);
  if (!car.airborne) car.y = track.groundHeight(car.x, car.z, car.spot);
}

// Smoothed controls for keys, which are only ever fully on or off.
export function easeSteering(current, wanted, speed, dt) {
  const back = wanted === 0 || Math.sign(wanted) !== Math.sign(current);
  return approach(current, wanted, (back ? 9 : lerp(6, 3.4, clamp(speed / 60, 0, 1))) * dt);
}
