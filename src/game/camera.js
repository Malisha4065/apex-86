import * as THREE from 'three';
import { clamp, ease, lerp, wrapAngle } from '../engine/maths.js';

const VIEWS = [
  { name: 'Chase', back: 6.1, up: 2.15, look: 1.1, fov: 58 },
  { name: 'Far chase', back: 9, up: 3.3, look: 1, fov: 56 },
  { name: 'Bonnet', back: -0.35, up: 1.22, look: 1.1, fov: 66, fixed: true },
];

export function createChase(camera) {
  let view = 0;
  let angle = 0;
  let height = null;
  let fov = 60;
  let tilt = 0;
  let shake = 0;
  let push = 0;
  let orbit = 0;
  const target = new THREE.Vector3();
  const spot = {};

  function update(car, dt, { snap = false } = {}) {
    const v = VIEWS[view];
    const speed = Math.max(car.speed, 0);
    const pace = clamp(speed / 65, 0, 1);
    // Follow the direction of travel more than the nose, so drifts show the car's side.
    const wanted = v.fixed ? car.heading : car.travel + wrapAngle(car.heading - car.travel) * 0.35;
    if (snap) { angle = wanted; height = null; }
    angle += wrapAngle(wanted - angle) * (v.fixed ? 1 : ease(lerp(5, 9, pace), dt));
    shake = Math.max(shake * Math.exp(-6 * dt), clamp(car.hit / 22, 0, 1), clamp(car.bump / 14, 0, 0.6), car.landed * 0.6);
    push += (clamp(car.pushForce / 11, -1.5, 1) - push) * ease(4, dt);

    const back = v.fixed ? v.back : v.back + push * 0.55 + pace * 0.5;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    let x = car.x - sin * back;
    let z = car.z - cos * back;
    // Stay on the track side of the barriers.
    const at = !v.fixed && car.track.locate(x, z, spot, car.spot.i);
    if (at) {
      const over = Math.abs(at.offset) - (car.track.wallAt(at) - 0.9);
      if (over > 0) {
        x -= at.tz * Math.sign(at.offset) * over;
        z += at.tx * Math.sign(at.offset) * over;
      }
    }
    // With a barrier close behind there is no room back there, so rise over the
    // car and look down at it instead of ending up inside it.
    const cramped = v.fixed ? 0 : clamp(1 - Math.hypot(x - car.x, z - car.z) / back, 0, 1);
    const floor = car.track.groundHeight(x, z, undefined, car.spot.i);
    const level = Math.max(car.y + v.up + cramped * 4.6, floor + 0.9);
    height = height === null || v.fixed ? level : height + (level - height) * ease(11, dt);
    const buzz = shake * 0.32 + pace ** 3 * 0.012 + (car.surface === 'grass' || car.surface === 'gravel' ? pace * 0.07 : 0);
    const j = () => (Math.random() - 0.5) * buzz;
    camera.position.set(x + j(), height + j(), z + j());
    const reach = v.fixed ? 12 : lerp(7, 0.2, cramped);
    const ahead = car.track.groundHeight(car.x + sin * reach, car.z + cos * reach, undefined, car.spot.i);
    target.set(car.x + sin * reach, lerp(car.y, ahead, 0.55) + v.look, car.z + cos * reach);
    camera.lookAt(target);
    tilt += (clamp(car.sideForce * 0.0028, -0.05, 0.05) - tilt) * ease(5, dt);
    camera.rotateZ(tilt * (v.fixed ? 0.6 : 1));
    fov += (v.fov + pace ** 1.5 * 20 + Math.max(push, 0) * 2 - fov) * ease(snap ? 1000 : 4, dt);
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  // Slow circling view behind the menus. `aside` moves the car to the right of
  // the picture, in metres, so a panel on the left doesn't cover it.
  function showOff(car, dt, aside = 0) {
    orbit += dt * 0.16;
    const a = car.heading + 2.5 + Math.sin(orbit) * 1.1;
    const x = car.x + Math.sin(a) * 6.4;
    const z = car.z + Math.cos(a) * 6.4;
    camera.position.set(x, Math.max(car.track.groundHeight(x, z, undefined, car.spot.i) + 0.7, car.y + 1.25 + Math.sin(orbit * 1.7) * 0.4), z);
    target.set(car.x - Math.cos(a) * aside, car.y + 0.75, car.z + Math.sin(a) * aside);
    camera.lookAt(target);
    camera.fov = 48;
    camera.updateProjectionMatrix();
  }
  return { update, showOff, next() { view = (view + 1) % VIEWS.length; height = null; return VIEWS[view].name; }, get inside() { return Boolean(VIEWS[view].fixed); } };
}
