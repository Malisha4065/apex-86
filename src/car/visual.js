// Makes the car feel alive: the body rolls, squats and dives on soft springs,
// a good deal more than a real car would.
import * as THREE from 'three';
import { clamp, ease } from '../engine/maths.js';
import { AXLE, TRACK_WIDTH, WHEEL } from './model.js';

const spring = () => ({ at: 0, speed: 0 });
function pull(s, target, stiffness, damping, dt) {
  s.speed += ((target - s.at) * stiffness - s.speed * damping) * dt;
  s.at += s.speed * dt;
  return s.at;
}

export function createCarVisual(model) {
  const roll = spring();
  const dive = spring();
  const bounce = spring();
  let spin = 0;
  let steer = 0;
  let pitch = 0;
  let lean = 0;
  let shift = 0;
  let first = true;
  let lit = null;

  function reset() { first = true; for (const s of [roll, dive, bounce]) { s.at = 0; s.speed = 0; } }

  function update(car, input, dt) {
    const { track } = car;
    const { root, chassis, wheels } = model;
    const sin = Math.sin(car.heading);
    const cos = Math.cos(car.heading);
    const height = (ahead, left) => track.groundHeight(car.x + sin * ahead + cos * left, car.z + cos * ahead - sin * left);
    const slope = Math.atan2(height(AXLE, 0) - height(-AXLE, 0), AXLE * 2);
    const tilt = Math.atan2(height(0, TRACK_WIDTH) - height(0, -TRACK_WIDTH), TRACK_WIDTH * 2);
    const follow = first ? 1 : ease(car.airborne ? 2.5 : 22, dt);
    first = false;
    pitch += ((car.airborne ? -0.05 : -slope) - pitch) * follow;
    lean += ((car.airborne ? 0 : tilt) - lean) * follow;
    root.position.set(car.x, car.y, car.z);
    root.rotation.set(pitch, car.heading, lean);

    if (car.shifting && !shift) dive.speed += 0.35;
    shift = car.shifting;
    if (car.landed) { bounce.speed -= 2.2 * car.landed; dive.speed += 0.8 * car.landed; }
    if (car.hit > 2) roll.speed += car.hitSide * clamp(car.hit * 0.25, 0.4, 3);
    if (car.bump > 0.8) roll.speed += car.bumpSide * clamp(car.bump * 0.2, 0.2, 1.6);
    const rough = car.surface === 'grass' || car.surface === 'gravel' ? 0.02 : car.surface === 'kerb' ? 0.012 : 0.0015;
    const buzz = clamp(Math.abs(car.speed) / 20, 0, 1) * rough;
    pull(roll, clamp(car.sideForce * 0.0062, -0.13, 0.13), 130, 13, dt);
    pull(dive, clamp(car.pushForce * -0.0052, -0.07, 0.1), 120, 12, dt);
    pull(bounce, 0, 190, 13, dt);
    chassis.rotation.set(dive.at + (Math.random() - 0.5) * buzz * 0.5, 0, roll.at + (Math.random() - 0.5) * buzz * 0.6);
    chassis.position.y = clamp(bounce.at, -0.1, 0.16) + (Math.random() - 0.5) * buzz * 0.8;

    // Front wheels point where the car is going, so drifts show opposite lock.
    const lock = clamp(input.steer * (car.drifting ? 0.1 : 0.42 / (1 + Math.abs(car.speed) * 0.025)) - car.slide * 0.9, -0.6, 0.6);
    steer += (lock - steer) * ease(16, dt);
    spin += (car.speed / WHEEL) * dt;
    const locked = input.handbrake && car.speed > 3;
    for (const { hub, wheel, front, side } of wheels) {
      hub.rotation.y = front ? steer : 0;
      hub.position.y = WHEEL + clamp(-roll.at * side * 0.25, -0.02, 0.03);
      if (front || !locked) wheel.rotation.x = spin;
    }
    const braking = input.brake > 0.05 && car.speed > 0.2;
    if (braking !== lit) { lit = braking; model.setBrakes(braking ? 1 : 0); }
  }
  return { update, reset };
}
