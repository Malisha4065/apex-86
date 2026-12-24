import * as THREE from 'three';
import { clamp, ease, lerp, smoothstep, wrapAngle } from '../engine/maths.js';

const VIEWS = [
  { name: 'Chase', back: 6.1, up: 2.15, look: 1.1, fov: 58 },
  { name: 'Far chase', back: 9, up: 3.3, look: 1, fov: 56 },
  { name: 'Bonnet', back: -0.35, up: 1.22, look: 1.1, fov: 66, fixed: true },
];

// Looks at your own car while a button is held: where the camera stands, in
// metres ahead of the car and to its side.
const LOOKS = {
  front: { ahead: 5.4, aside: 0.5, up: 1.15, fov: 50 },
  side: { ahead: 0.5, aside: 5.6, up: 1.05, fov: 52 },
};
const GAP = 0.6; // metres kept from the barriers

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

  let held = null; // the look that is being held, if any
  let side = 1;

  // `look` is a view of your own car: 'front', 'left', 'right', or 'side' for
  // whichever side has the most room. `others` are the cars to stay clear of.
  function update(car, dt, { snap = false, look = null, others = [] } = {}) {
    if (look !== held) {
      snap = true;
      if (look && look !== 'front') side = look === 'side' ? roomier(car, others) : look === 'left' ? 1 : -1;
      held = look;
    }
    const v = VIEWS[view];
    const speed = Math.max(car.speed, 0);
    const pace = clamp(speed / 65, 0, 1);
    // Follow the direction of travel more than the nose, so drifts show the car's side.
    const wanted = v.fixed ? car.heading : car.travel + wrapAngle(car.heading - car.travel) * 0.35;
    shake = Math.max(shake * Math.exp(-6 * dt), clamp(car.hit / 22, 0, 1), clamp(car.bump / 14, 0, 0.6), car.landed * 0.6);
    if (look) { showCar(car, dt, LOOKS[look] ?? LOOKS.side, others, snap); return; }
    if (snap) { angle = wanted; height = null; }
    angle += wrapAngle(wanted - angle) * (v.fixed ? 1 : ease(lerp(5, 9, pace), dt));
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

  // Which side of the car has the most room for the camera.
  function roomier(car, others) {
    const room = [1, -1].map((s) => {
      const at = car.track.locate(car.x + Math.cos(car.heading) * s, car.z - Math.sin(car.heading) * s, spot, car.spot.i) ?? car.spot;
      const outward = Math.sign(at.offset - car.spot.offset) || s;
      const free = car.track.faceAt({ ...at, offset: outward }) - outward * car.spot.offset;
      const taken = others.some((o) => {
        const [dx, dz] = [o.x - car.x, o.z - car.z];
        const left = (dx * Math.cos(car.heading) - dz * Math.sin(car.heading)) * s;
        return left > 0.8 && left < 7 && Math.abs(dx * Math.sin(car.heading) + dz * Math.cos(car.heading)) < 5;
      });
      return Math.min(free, 9) - (taken ? 5 : 0);
    });
    return room[0] >= room[1] ? 1 : -1;
  }

  // Seen from ahead or from the side, always from the track side of the barriers.
  function showCar(car, dt, v, others, snap) {
    const { track } = car;
    const pace = clamp(Math.abs(car.speed) / 65, 0, 1);
    const wanted = car.travel + wrapAngle(car.heading - car.travel) * 0.35;
    angle = snap ? wanted : angle + wrapAngle(wanted - angle) * ease(9, dt);
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const across = v.aside * (v === LOOKS.side ? side : 1);
    let dx = sin * v.ahead + cos * across;
    let dz = cos * v.ahead - sin * across;
    const full = Math.hypot(dx, dz);
    const over = (px, pz) => {
      const at = track.locate(px, pz, spot, car.spot.i);
      return at ? Math.abs(at.offset) - (track.faceAt(at) - GAP) : 0;
    };
    // Slide along a barrier that is in the way.
    const past = over(car.x + dx, car.z + dz);
    if (past > 0) {
      dx -= spot.tz * Math.sign(spot.offset) * past;
      dz += spot.tx * Math.sign(spot.offset) * past;
    }
    // Then come closer if there is still one in between, as in a hairpin.
    let free = 1;
    for (let k = 1; k <= 12; k += 1) if (over(car.x + (dx * k) / 12, car.z + (dz * k) / 12) > 0.02) { free = (k - 1) / 12; break; }
    dx *= free;
    dz *= free;
    const x = car.x + dx;
    const z = car.z + dz;
    // Rise when it gets cramped, and over any car that is in the way.
    const cramped = clamp(1 - Math.hypot(dx, dz) / full, 0, 1);
    let blocked = 0; // only the half nearest the camera counts, not a car alongside
    for (const o of others) {
      if (Math.abs(o.y - car.y) > 3) continue;
      const along = clamp(((o.x - car.x) * dx + (o.z - car.z) * dz) / (dx * dx + dz * dz || 1), 0.45, 1);
      blocked = Math.max(blocked, 1 - smoothstep(1.7, 3.6, Math.hypot(o.x - car.x - dx * along, o.z - car.z - dz * along)));
    }
    const rise = Math.max(cramped * 3.8, blocked * 2.4);
    const floor = track.groundHeight(x, z, undefined, car.spot.i);
    const above = track.deckAbove(x, z);
    const ceiling = above > car.y + 3 ? above - 2.1 : Infinity;
    const buzz = shake * 0.2 + pace ** 3 * 0.01;
    const j = () => (Math.random() - 0.5) * buzz;
    camera.position.set(x + j(), Math.min(Math.max(car.y + v.up + rise, floor + 0.8), ceiling) + j(), z + j());
    target.set(car.x + sin * 0.1, car.y + 0.62, car.z + cos * 0.1);
    camera.lookAt(target);
    fov = v.fov + pace * 6;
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
