// Puts a car together: its materials, the parts that move, and a cheap way to
// draw a whole grid of them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp } from '../engine/maths.js';
import { paint } from '../world/textures.js';
import { CARS } from './cars.js';
import * as kessler from './kessler.js';
import { paintLivery } from './livery.js';

// The shape of each car in cars.js.
export const BODIES = { 'kessler-k3': kessler };
const CLOSE = 34; // metres within which an opponent gets the full detail
const CLOSEST = 3; // and how many can have it at once

// A plain picture of the wheel, for cars far away.
const rimTexture = () => paint(256, 256, (ctx, w) => {
  const c = w / 2;
  ctx.fillStyle = '#14141c';
  ctx.fillRect(0, 0, w, w);
  ctx.strokeStyle = '#d9a83c';
  ctx.lineWidth = 6.5;
  // Crossed spokes, as on the wheels of the time.
  for (let i = 0; i < 16; i += 1) {
    for (const lean of [-0.24, 0.24]) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 26, c + Math.sin(a) * 26);
      ctx.lineTo(c + Math.cos(a + lean) * 106, c + Math.sin(a + lean) * 106);
      ctx.stroke();
    }
  }
  ctx.lineWidth = 17;
  ctx.strokeStyle = '#e8e9f0';
  ctx.beginPath();
  ctx.arc(c, c, 113, 0, 7);
  ctx.stroke();
  ctx.fillStyle = '#e2b34a';
  ctx.beginPath();
  ctx.arc(c, c, 30, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#ff3d8b';
  ctx.beginPath();
  ctx.arc(c, c, 14, 0, 7);
  ctx.fill();
});

const tyreTexture = () => paint(1024, 128, (ctx, w, h) => {
  ctx.fillStyle = '#1c1b22';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#121117';
  ctx.fillRect(0, h * 0.44, w, 3);
  // Lettering on the sidewall, its feet toward the middle of the wheel.
  ctx.fillStyle = '#e9e2d2';
  ctx.font = 'italic 900 23px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const at of [0.25, 0.75]) {
    ctx.save();
    ctx.translate(w * at, h * 0.255);
    ctx.rotate(Math.PI);
    ctx.fillText('KORVEX RACING', 0, 1, 260);
    ctx.restore();
  }
});

// Each car's shapes are made once, the first time they are needed.
const made = {};
function carParts(id) {
  const body = BODIES[id];
  made[id] ??= { fine: body.createParts(true), far: body.createParts(false), aerial: body.createAerial(), flame: createFlame() };
  return made[id];
}

// Fire from the exhaust: a tongue from each pipe that fades along its length.
function createFlame() {
  const outline = [[0.026, 0], [0.045, 0.07], [0.05, 0.16], [0.04, 0.3], [0.02, 0.48], [0, 0.62]].map(([r, z]) => new THREE.Vector2(r, z));
  const g = mergeGeometries([-0.055, 0.055].map((x) => new THREE.LatheGeometry(outline, 12).rotateX(-Math.PI / 2).translate(x, 0, 0)));
  const p = g.getAttribute('position');
  const colour = new Float32Array(p.count * 3);
  const [hot, warm, out] = ['#e88a30', '#d63c08', '#000000'].map((c) => new THREE.Color(c));
  for (let i = 0; i < p.count; i += 1) {
    const t = clamp(-p.getZ(i) / 0.62, 0, 1);
    colour.set((t < 0.4 ? hot.clone().lerp(warm, t / 0.4) : warm.clone().lerp(out, (t - 0.4) / 0.6)).toArray(), i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  return g;
}

function carMaterials(environment) {
  const glossy = (options) => new THREE.MeshStandardMaterial({ envMap: environment, ...options });
  const glass = (opacity) => glossy({ color: '#10131f', roughness: 0.04, metalness: 0.75, envMapIntensity: 1.5, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });
  return {
    // Coloured lacquer under a clear, shiny coat.
    lacquer: (map) => new THREE.MeshPhysicalMaterial({ envMap: environment, map, roughness: 0.48, metalness: 0.12, envMapIntensity: 0.85, clearcoat: 1, clearcoatRoughness: 0.05 }),
    paint: (map) => glossy({ map, roughness: 0.27, metalness: 0.1, envMapIntensity: 0.9 }),
    solid: glossy({ vertexColors: true, roughness: 0.62, envMapIntensity: 0.45, side: THREE.DoubleSide }),
    glass: glass(0.5),
    glassFar: glass(1),
    chrome: glossy({ color: '#dfe2ec', roughness: 0.14, metalness: 1, envMapIntensity: 1.2, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    tail: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    tyre: new THREE.MeshLambertMaterial({ map: tyreTexture() }),
    rim: glossy({ vertexColors: true, roughness: 0.26, metalness: 0.75, envMapIntensity: 1.15, side: THREE.DoubleSide }),
    rimFar: glossy({ map: rimTexture(), roughness: 0.35, metalness: 0.35 }),
    disc: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    flame: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
  };
}
const TAIL = { dim: new THREE.Color('#8f1019'), bright: new THREE.Color('#ff3a35') };
const DISC = { cold: new THREE.Color('#54545f'), hot: new THREE.Color('#ff5a14') };

// The moving frame of a car: a body that leans, an aerial that whips, and four
// wheels. `face` turns the right-hand wheels round, so both sides look outward.
function createRig(id) {
  const { AERIAL, PIPES } = BODIES[id];
  const { size } = CARS[id];
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const chassis = new THREE.Group();
  const aerial = new THREE.Group();
  aerial.position.set(...AERIAL);
  const pipes = new THREE.Group();
  pipes.position.set(...PIPES);
  chassis.add(aerial, pipes);
  root.add(chassis);
  const wheels = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z]) => [x * size.half, z * size.axle]).map(([x, z], i) => {
    const hub = new THREE.Group();
    hub.position.set(x, size.wheel, z);
    hub.rotation.order = 'YXZ';
    const wheel = new THREE.Group();
    const face = new THREE.Group();
    face.rotation.y = x < 0 ? Math.PI : 0;
    wheel.add(face);
    const still = new THREE.Group(); // turns with the steering, but doesn't spin
    still.rotation.y = face.rotation.y;
    if (x < 0) still.scale.z = -1; // keeps the caliper behind the axle
    hub.add(wheel, still);
    root.add(hub);
    return { hub, wheel, face, still, front: i < 2, side: Math.sign(x) };
  });
  return { size, root, chassis, aerial, pipes, wheels };
}

export function createCarModel(environment, { car, number, livery }) {
  const { fine, aerial, flame } = carParts(car);
  const materials = carMaterials(environment);
  const rig = createRig(car);
  const add = (parent, geometry, material, { shadow = false, order = 0 } = {}) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.renderOrder = order;
    parent.add(mesh);
    return mesh;
  };
  add(rig.chassis, fine.paint, materials.lacquer(paintLivery(number, livery, BODIES[car].BADGES, 2)), { shadow: true });
  add(rig.chassis, fine.solid, materials.solid, { shadow: true });
  for (const name of ['chrome', 'glow', 'tail']) add(rig.chassis, fine[name], materials[name]);
  // After skid marks, before smoke.
  add(rig.chassis, fine.glass, materials.glass, { order: 1 });
  add(rig.aerial, aerial, new THREE.MeshBasicMaterial({ color: '#16161e' }));
  const fire = add(rig.pipes, flame, materials.flame, { order: 3 });
  const discs = rig.wheels.map(({ face, still }, i) => {
    add(face, fine.tyre, materials.tyre, { shadow: true });
    add(face, fine.rim, materials.rim);
    add(still, fine.caliper, materials.solid);
    return add(face, fine.disc, i < 2 ? materials.disc : materials.disc.clone());
  });
  return {
    ...rig,
    setBrakes(glow) { materials.tail.color.copy(TAIL.dim).lerp(TAIL.bright, glow); },
    setHeat(front, rear) { discs[0].material.color.copy(DISC.cold).lerp(DISC.hot, front); for (const d of [discs[2], discs[3]]) d.material.color.copy(DISC.cold).lerp(DISC.hot, rear); },
    setFlame(size) { fire.visible = size > 0.03; fire.scale.set(0.6 + size * 0.7, 0.6 + size * 0.7, size); },
  };
}

// All the opponents. Apart from the paint, each part is drawn in one go for
// every car of the same make, which keeps a full grid cheap.
export function createFleet(environment, drivers) {
  const materials = carMaterials(environment);
  const group = new THREE.Group();
  const shadeMap = paint(64, 128, (ctx, w, h) => {
    ctx.filter = 'blur(7px)';
    ctx.fillStyle = '#fff';
    ctx.fillRect(13, 13, w - 26, h - 26);
  });
  const many = (geometry, material, count, order = 0) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  };
  // The shared parts for one make of car: detailed ones, and simple ones.
  const createKit = (id, all) => {
    const { fine, far, aerial, flame } = carParts(id);
    const few = Math.min(all, CLOSEST);
    return {
      fine, far, counts: [0, 0],
      near: {
        body: [many(fine.solid, materials.solid, few), many(fine.chrome, materials.chrome, few), many(fine.glow, materials.glow, few), many(fine.glass, materials.glass, few, 1)],
        aerial: many(aerial, whipMaterial, few), flame: many(flame, materials.flame, few, 3),
        tail: many(fine.tail, materials.tail, few), tyre: many(fine.tyre, materials.tyre, few * 4), rim: many(fine.rim, materials.rim, few * 4),
        disc: many(fine.disc, materials.disc, few * 4), caliper: many(fine.caliper, materials.solid, few * 4),
      },
      away: {
        body: [many(far.solid, materials.solid, all), many(far.glow, materials.glow, all), many(far.glass, materials.glassFar, all)],
        tail: many(far.tail, materials.tail, all), tyre: many(far.tyre, materials.tyre, all * 4), rim: many(far.rim, materials.rimFar, all * 4),
      },
    };
  };
  const whipMaterial = new THREE.MeshBasicMaterial({ color: '#16161e' });
  const kits = {};
  for (const { car } of drivers) kits[car] ??= createKit(car, drivers.filter((d) => d.car === car).length);
  const shade = many(new THREE.PlaneGeometry(2.5, 5.2).rotateX(-Math.PI / 2).translate(0.25, 0.03, -0.1),
    new THREE.MeshBasicMaterial({ color: '#17122e', alphaMap: shadeMap, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), drivers.length);
  shade.count = drivers.length;
  const tone = new THREE.Color();
  const ahead = new THREE.Vector3();
  const offset = new THREE.Vector3();

  const models = drivers.map(({ car, number, livery }) => {
    const rig = createRig(car);
    const shell = new THREE.Mesh(kits[car].far.paint, materials.paint(paintLivery(number, livery, BODIES[car].BADGES, 1.1)));
    rig.chassis.add(shell);
    group.add(rig.root);
    const state = { glow: 0, heat: [0, 0], flame: 0 };
    return {
      ...rig, kit: kits[car], shell, state,
      setBrakes(glow) { state.glow = glow; },
      setHeat(front, rear) { state.heat[0] = front; state.heat[1] = rear; },
      setFlame(size) { state.flame = size; },
    };
  });
  const nearest = models.map((model) => ({ model, d: 0 }));

  // Copies each car's position into the shared parts. Call once per frame.
  function sync(camera) {
    camera.getWorldDirection(ahead);
    for (const entry of nearest) {
      offset.copy(entry.model.root.position).sub(camera.position);
      // Cars behind the camera can't be seen, so they don't need the detail.
      entry.d = offset.length() + (offset.dot(ahead) < -3 ? 1000 : 0);
    }
    nearest.sort((a, b) => a.d - b.d);
    for (const kit of Object.values(kits)) kit.counts.fill(0);
    nearest.forEach(({ model, d }, order) => {
      const { kit, root, chassis, aerial: whip, pipes, wheels, shell, state } = model;
      const { near, away, counts } = kit;
      const close = order < CLOSEST && d < CLOSE;
      const set = close ? near : away;
      const n = counts[close ? 0 : 1];
      counts[close ? 0 : 1] += 1;
      shell.geometry = (close ? kit.fine : kit.far).paint;
      if (close) { const size = state.flame > 0.03 ? state.flame : 0; pipes.scale.set(size ? 0.6 + size * 0.7 : 0, size ? 0.6 + size * 0.7 : 0, size); }
      root.updateMatrixWorld(true);
      for (const mesh of set.body) mesh.setMatrixAt(n, chassis.matrixWorld);
      set.tail.setMatrixAt(n, chassis.matrixWorld);
      set.tail.setColorAt(n, tone.copy(TAIL.dim).lerp(TAIL.bright, state.glow));
      shade.setMatrixAt(order, root.matrixWorld);
      if (close) { near.aerial.setMatrixAt(n, whip.matrixWorld); near.flame.setMatrixAt(n, pipes.matrixWorld); }
      wheels.forEach(({ face, still, front }, k) => {
        const at = n * 4 + k;
        set.tyre.setMatrixAt(at, face.matrixWorld);
        set.rim.setMatrixAt(at, face.matrixWorld);
        if (!close) return;
        near.disc.setMatrixAt(at, face.matrixWorld);
        near.disc.setColorAt(at, tone.copy(DISC.cold).lerp(DISC.hot, state.heat[front ? 0 : 1]));
        near.caliper.setMatrixAt(at, still.matrixWorld);
      });
    });
    for (const { near, away, counts } of Object.values(kits)) [near, away].forEach((set, which) => {
      for (const [name, mesh] of Object.entries(set).flatMap(([key, v]) => [v].flat().map((m) => [key, m]))) {
        mesh.count = counts[which] * (['tyre', 'rim', 'disc', 'caliper'].includes(name) ? 4 : 1);
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    });
    shade.instanceMatrix.needsUpdate = true;
  }
  return { group, models, sync };
}
