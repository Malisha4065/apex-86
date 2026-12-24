// Tyre smoke, dust, sparks, skid marks and speed lines.
import * as THREE from 'three';
import { clamp } from '../engine/maths.js';

const PUFFS = 360;
const SPARKS = 90;
const MARKS = 700;
const LINES = 46;

function createPuffs() {
  const geometry = new THREE.BufferGeometry();
  const position = new Float32Array(PUFFS * 3);
  const look = new Float32Array(PUFFS * 2); // size, opacity
  const tint = new Float32Array(PUFFS * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('look', new THREE.BufferAttribute(look, 2));
  geometry.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { scale: { value: 500 } },
    vertexShader: /* glsl */ `
      attribute vec2 look; attribute vec3 tint; uniform float scale;
      varying float fade; varying vec3 shade;
      void main() {
        vec4 at = modelViewMatrix * vec4(position, 1.0);
        fade = look.y * smoothstep(0.6, 2.6, -at.z);
        shade = tint;
        gl_PointSize = min(look.x * scale / max(-at.z, 0.1), 420.0);
        gl_Position = projectionMatrix * at;
        // Sort each puff as if it were nearer, so the road doesn't slice it.
        vec4 nearer = projectionMatrix * vec4(at.xyz * max(0.3, 1.0 - look.x * 0.9 / max(-at.z, 0.1)), 1.0);
        gl_Position.z = nearer.z / nearer.w * gl_Position.w;
      }`,
    fragmentShader: /* glsl */ `
      varying float fade; varying vec3 shade;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r = length(p);
        // Two-tone, with a lit top: closer to drawn smoke than to a photo.
        float a = 1.0 - smoothstep(0.55, 1.0, r);
        vec3 c = shade * mix(0.78, 1.12, smoothstep(0.5, -0.6, p.y + 0.35 * r));
        gl_FragColor = vec4(c, a * fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const list = Array.from({ length: PUFFS }, () => ({ life: 0, age: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, alpha: 0 }));
  let next = 0;
  const colour = new THREE.Color();
  return {
    points,
    spawn(x, y, z, vx, vy, vz, size, life, alpha, shade) {
      const p = list[next];
      Object.assign(p, { x, y, z, vx, vy, vz, size, life, alpha, age: 0 });
      colour.set(shade);
      tint.set([colour.r, colour.g, colour.b], next * 3);
      geometry.attributes.tint.needsUpdate = true;
      next = (next + 1) % PUFFS;
    },
    update(dt) {
      list.forEach((p, i) => {
        p.age += dt;
        const t = p.age / (p.life || 1);
        if (t >= 1) { look[i * 2 + 1] = 0; return; }
        const slow = Math.exp(-2.4 * dt);
        p.vx *= slow;
        p.vz *= slow;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        position.set([p.x, p.y, p.z], i * 3);
        look[i * 2] = p.size * (0.4 + 1.5 * Math.sqrt(t));
        look[i * 2 + 1] = p.alpha * (1 - t) * Math.min(1, t * 12);
      });
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.look.needsUpdate = true;
    },
    clear() { list.forEach((p) => { p.age = 1e9; }); },
    setScale(v) { material.uniforms.scale.value = v; },
  };
}

function createSparks() {
  const position = new Float32Array(SPARKS * 6);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#ffd27a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  lines.frustumCulled = false;
  const list = Array.from({ length: SPARKS }, () => ({ left: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  let next = 0;
  return {
    lines,
    spawn(x, y, z, vx, vy, vz) {
      const s = list[next];
      s.left = 0.25 + Math.random() * 0.45;
      s.p.set(x, y, z);
      s.v.set(vx, vy, vz);
      next = (next + 1) % SPARKS;
    },
    update(dt) {
      list.forEach((s, i) => {
        s.left -= dt;
        if (s.left <= 0) { position.fill(0, i * 6, i * 6 + 6); return; }
        s.v.y -= 14 * dt;
        s.p.addScaledVector(s.v, dt);
        position.set([s.p.x, s.p.y, s.p.z, s.p.x - s.v.x * 0.035, s.p.y - s.v.y * 0.035, s.p.z - s.v.z * 0.035], i * 6);
      });
      geometry.attributes.position.needsUpdate = true;
    },
  };
}

function createSkids() {
  let track;
  const position = new Float32Array(MARKS * 12);
  const shade = new Float32Array(MARKS * 16);
  const index = [];
  for (let i = 0; i < MARKS; i += 1) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(shade, 4));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  mesh.frustumCulled = false;
  const last = [null, null];
  let next = 0;
  return {
    mesh,
    // `near` is the car's place on the lap, for circuits that cross over themselves.
    draw(which, x, z, strength, near) {
      const old = last[which];
      if (strength <= 0.02) { last[which] = null; return; }
      if (!old) { last[which] = { x, z, strength, edge: null }; return; }
      const dx = x - old.x;
      const dz = z - old.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.35) return;
      if (d > 4) { last[which] = null; return; }
      const nx = (dz / d) * 0.1;
      const nz = (-dx / d) * 0.1;
      const corner = (px, pz) => [px, track.groundHeight(px, pz, undefined, near) + 0.012, pz];
      const edge = [corner(x + nx, z + nz), corner(x - nx, z - nz)];
      const from = old.edge ?? [corner(old.x + nx, old.z + nz), corner(old.x - nx, old.z - nz)];
      position.set([...from[0], ...from[1], ...edge[0], ...edge[1]], next * 12);
      const a = old.strength * 0.6;
      const b = strength * 0.6;
      shade.set([0.02, 0.018, 0.03, a, 0.02, 0.018, 0.03, a, 0.02, 0.018, 0.03, b, 0.02, 0.018, 0.03, b], next * 16);
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
      next = (next + 1) % MARKS;
      last[which] = { x, z, strength, edge };
    },
    lift() { last[0] = null; last[1] = null; },
    // Marks from the old track are wiped.
    setTrack(to) { track = to; position.fill(0); shade.fill(0); geometry.attributes.position.needsUpdate = true; geometry.attributes.color.needsUpdate = true; },
  };
}

// Streaks that rush past the camera at high speed.
function createSpeedLines() {
  const position = new Float32Array(LINES * 6);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  const material = new THREE.LineBasicMaterial({ color: '#fff6e4', transparent: true, opacity: 0, depthWrite: false, fog: false });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  const list = Array.from({ length: LINES }, () => ({ a: Math.random() * 6.3, r: 2.6 + Math.random() * 3.4, z: -Math.random() * 34 }));
  return {
    lines,
    update(speed, dt) {
      const strength = clamp((speed - 42) / 24, 0, 1);
      material.opacity = strength * 0.34;
      lines.visible = strength > 0;
      if (!lines.visible) return;
      list.forEach((l, i) => {
        l.z += speed * 1.3 * dt;
        if (l.z > -1.5) { l.z = -34; l.a = Math.random() * 6.3; l.r = 2.6 + Math.random() * 3.4; }
        const x = Math.cos(l.a) * l.r * 1.5;
        const y = Math.sin(l.a) * l.r;
        position.set([x, y, l.z, x, y, l.z - 1 - strength * 2.4], i * 6);
      });
      geometry.attributes.position.needsUpdate = true;
    },
  };
}

export function createEffects(scene, camera) {
  const puffs = createPuffs();
  const sparks = createSparks();
  const skids = createSkids();
  const streaks = createSpeedLines();
  // Smoke is drawn over the cars' windows, which are see-through too.
  puffs.points.renderOrder = 2;
  sparks.lines.renderOrder = 2;
  streaks.lines.renderOrder = 4;
  scene.add(puffs.points, sparks.lines, skids.mesh);
  camera.add(streaks.lines);
  const owing = new WeakMap();

  // `share` thins out the smoke of the other cars, and only yours leaves marks.
  function update(car, input, dt, share = 1) {
    const sin = Math.sin(car.heading);
    const cos = Math.cos(car.heading);
    const speed = Math.abs(car.speed);
    const { axle, half } = car.size;
    const wheel = (ahead, left) => ({ x: car.x + sin * ahead + cos * left, z: car.z + cos * ahead - sin * left });
    const vx = Math.sin(car.travel) * car.speed;
    const vz = Math.cos(car.travel) * car.speed;
    const paved = car.surface === 'road' || car.surface === 'kerb';
    const slip = car.airborne ? 0 : clamp((Math.abs(car.slide) - 0.09) / 0.3, 0, 1) * clamp(speed / 14, 0, 1);
    const lockup = !car.airborne && car.speed > 6 && (input.brake > 0.9 ? 0.25 : input.handbrake ? 0.7 : 0);
    // Just a wisp while revving on the grid, so the smoke doesn't hide the car.
    const launch = !car.airborne && input.throttle > 0.8 && car.speed >= 0 && speed < 7 ? 0.5 * clamp(speed / 3, 0.08, 1) : 0;
    const marks = paved ? Math.max(slip, lockup || 0, launch * 0.7) : 0;

    let owed = (owing.get(car) ?? 0) + share * dt * (paved ? Math.max(slip, launch, (lockup || 0) * 0.4) * 95 : clamp(speed / 25, 0, 1) * 60);
    while (owed >= 1) {
      owed -= 1;
      const w = wheel(-axle, (Math.random() > 0.5 ? 1 : -1) * half);
      const y = car.y + 0.12;
      const drag = 0.32 + Math.random() * 0.2;
      const j = () => (Math.random() - 0.5) * 2.2;
      if (paved) puffs.spawn(w.x, y, w.z, vx * drag + j(), 0.7 + Math.random() * 1.1, vz * drag + j(), 1 + Math.random() * 0.9, 0.7 + Math.random() * 0.7, 0.24 + marks * 0.3, Math.random() > 0.4 ? '#f3eaf2' : '#dccfe0');
      else puffs.spawn(w.x, y, w.z, vx * 0.4 + j(), 1 + Math.random() * 1.4, vz * 0.4 + j(), 0.9 + Math.random(), 0.6 + Math.random() * 0.6, 0.42, car.surface === 'gravel' ? '#e0c493' : '#a99a63');
    }
    owing.set(car, owed);
    if (share === 1) [1, -1].forEach((side, n) => { const w = wheel(-axle, side * half); skids.draw(n, w.x, w.z, marks, car.spot.i); });

    if (car.hit > 2) {
      const w = wheel(0.6, 0);
      const { spot } = car;
      const x = w.x + spot.tz * car.hitSide * 0.9;
      const z = w.z - spot.tx * car.hitSide * 0.9;
      for (let i = 0; i < clamp(car.hit * 2, 6, 34); i += 1) {
        sparks.spawn(x, car.y + 0.4 + Math.random() * 0.4, z, vx * (0.4 + Math.random() * 0.5) - spot.tz * car.hitSide * Math.random() * 6, 1 + Math.random() * 5, vz * (0.4 + Math.random() * 0.5) + spot.tx * car.hitSide * Math.random() * 6);
      }
    }
    if (car.bump > 1.2) {
      const w = wheel(0, car.bumpSide * 0.85);
      for (let i = 0; i < clamp(car.bump * 2, 3, 14); i += 1) sparks.spawn(w.x, car.y + 0.35 + Math.random() * 0.4, w.z, vx * 0.8 + Math.random() * 4 - 2, 1 + Math.random() * 3, vz * 0.8 + Math.random() * 4 - 2);
    }
    if (car.landed > 0.25) {
      for (let i = 0; i < 10; i += 1) { const w = wheel(Math.random() * 3 - 1.5, Math.random() * 1.6 - 0.8); sparks.spawn(w.x, car.y + 0.1, w.z, vx * 0.7 + Math.random() * 3 - 1.5, 1 + Math.random() * 2.5, vz * 0.7 + Math.random() * 3 - 1.5); }
    }
  }
  return {
    update,
    setTrack(next) { skids.setTrack(next); },
    frame(car, dt, showStreaks) { puffs.update(dt); sparks.update(dt); streaks.update(showStreaks ? car.speed : 0, dt); },
    reset() { skids.lift(); puffs.clear(); },
    resize(height, fov) { puffs.setScale(height / (2 * Math.tan((fov * Math.PI) / 360))); },
  };
}
