// Makes the car feel alive: the body rolls, squats and dives on soft springs,
// a good deal more than a real car would.
import * as THREE from 'three';
import { clamp, ease } from '../engine/maths.js';

const MOST_ROLL = 0.24; // about 14 degrees: however hard the knocks, the car never looks like tipping over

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
  const whip = [spring(), spring()];
  let spin = 0;
  let steer = 0;
  let pitch = 0;
  let lean = 0;
  let shift = 0;
  let first = true;
  let lit = null;
  let heat = [0, 0];
  let flame = 0;
  let droop = 0;

  function reset() { first = true; heat = [0, 0]; flame = 0; for (const s of [roll, dive, bounce, ...whip]) { s.at = 0; s.speed = 0; } }

  // Returns true when the exhaust pops.
  function update(car, input, dt) {
    const { track } = car;
    const { axle, half, wheel: radius } = model.size;
    const { root, chassis, wheels } = model;
    const sin = Math.sin(car.heading);
    const cos = Math.cos(car.heading);
    const height = (ahead, left) => track.groundHeight(car.x + sin * ahead + cos * left, car.z + cos * ahead - sin * left, undefined, car.spot.i);
    const slope = Math.atan2(height(axle, 0) - height(-axle, 0), axle * 2);
    const tilt = Math.atan2(height(0, half) - height(0, -half), half * 2);
    const follow = first ? 1 : ease(car.airborne ? 2.5 : 22, dt);
    first = false;
    pitch += ((car.airborne ? -0.05 : -slope) - pitch) * follow;
    lean += ((car.airborne ? 0 : tilt) - lean) * follow;
    root.position.set(car.x, car.y, car.z);
    root.rotation.set(pitch, car.heading, lean);

    let popped = false;
    if (car.shifting && !shift) {
      dive.speed += 0.4;
      popped = car.revs > 0.8 && Math.random() < 0.6;
    }
    shift = car.shifting;
    // Lifting off at high revs makes the exhaust spit fire.
    if (input.throttle < 0.1 && car.revs > 0.55 && Math.random() < dt * 8) popped = true;
    if (popped) flame = 0.6 + Math.random() * 0.4;
    flame *= Math.exp(-13 * dt);
    model.setFlame(flame);
    if (car.landed) { bounce.speed -= 2.2 * car.landed; dive.speed += 0.8 * car.landed; }
    if (car.hit > 2) roll.speed += car.hitSide * clamp(car.hit * 0.25, 0.4, 3);
    if (car.bump > 0.8) roll.speed += car.bumpSide * clamp(car.bump * 0.2, 0.2, 1.6);
    const rough = car.surface === 'grass' || car.surface === 'gravel' ? 0.02 : car.surface === 'kerb' ? 0.012 : 0.0015;
    const buzz = clamp(Math.abs(car.speed) / 20, 0, 1) * rough;
    pull(roll, clamp(car.sideForce * 0.0072, -0.145, 0.145), 125, 11, dt);
    if (Math.abs(roll.at) > MOST_ROLL) { roll.at = Math.sign(roll.at) * MOST_ROLL; roll.speed = 0; }
    pull(dive, clamp(car.pushForce * -0.0062, -0.08, 0.115), 115, 10.5, dt);
    // In the air the wheels hang down, and a landing sinks the body onto them.
    pull(bounce, car.airborne ? 0.05 : 0, 170, 10, dt);
    droop += ((car.airborne ? 0.07 : 0) - droop) * ease(car.airborne ? 9 : 30, dt);
    chassis.rotation.set(dive.at + (Math.random() - 0.5) * buzz * 0.5, 0, roll.at + (Math.random() - 0.5) * buzz * 0.6);
    chassis.position.y = clamp(bounce.at, -0.1, 0.16) + (Math.random() - 0.5) * buzz * 0.8;

    // Front wheels point where the car is going, so drifts show opposite lock.
    const lock = clamp(input.steer * (car.drifting ? 0.1 : 0.42 / (1 + Math.abs(car.speed) * 0.025)) - car.slide * 0.9, -0.6, 0.6);
    steer += (lock - steer) * ease(16, dt);
    spin += (car.speed / radius) * dt;
    const locked = input.handbrake && car.speed > 3;
    for (const { hub, wheel, front, side } of wheels) {
      hub.rotation.y = front ? steer : 0;
      hub.position.y = radius - droop + clamp(-roll.at * side * 0.25, -0.02, 0.03) + (Math.random() - 0.4) * buzz * 1.2;
      if (front || !locked) wheel.rotation.x = spin;
    }
    const braking = input.brake > 0.05 && car.speed > 0.2;
    if (braking !== lit) { lit = braking; model.setBrakes(braking ? 1 : 0); }

    // Brake discs heat up under hard braking, the front ones most.
    const work = clamp(car.speed / 45, 0, 1) * dt;
    heat[0] = clamp(heat[0] + input.brake * work * 1.5 - heat[0] * 0.55 * dt, 0, 1);
    heat[1] = clamp(heat[1] + (input.brake * 0.7 + (input.handbrake ? 1 : 0)) * work - heat[1] * 0.55 * dt, 0, 1);
    model.setHeat(heat[0], heat[1]);

    // The aerial bends back with speed and whips about.
    const wind = clamp(car.speed / 60, 0, 1);
    pull(whip[0], -0.55 * wind + car.pushForce * -0.012 + (Math.random() - 0.5) * wind * 0.8, 210, 5, dt);
    pull(whip[1], car.sideForce * -0.016 + (Math.random() - 0.5) * wind * 0.6, 210, 5, dt);
    if (car.landed || car.hit > 2) whip[0].speed += 6;
    model.aerial.rotation.set(clamp(whip[0].at, -1, 0.7), 0, clamp(whip[1].at, -0.8, 0.8));
    return popped;
  }
  return { update, reset };
}
