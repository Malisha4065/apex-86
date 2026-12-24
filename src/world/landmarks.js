// The big things you remember a circuit by: arches over the road, old bridges
// and the wheel at the funfair.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOARDS, paint } from './textures.js';

const quads = (list) => {
  const p = [];
  const uv = [];
  for (const [a, b, c, d, u = [0, 0, 1, 0, 1, 1, 0, 1]] of list) {
    p.push(...a, ...b, ...c, ...a, ...c, ...d);
    uv.push(u[0], u[1], u[2], u[3], u[4], u[5], u[0], u[1], u[4], u[5], u[6], u[7]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
};
// Moves something built around the origin to the middle of the road, facing
// oncoming cars. `left` and `right` are how far it is to each barrier there.
function onRoad(track, s, build) {
  const i = track.at(Math.round(s / track.step));
  const left = track.leftSide.wall[i];
  const right = track.rightSide.wall[i];
  const object = build(left, right);
  object.position.set(track.x[i], track.y[i], track.z[i]);
  object.rotation.y = track.headingAt(i) + Math.PI;
  return object;
}

// A giant half tyre across the road.
function createArch(track, [s, sponsor]) {
  const [name, back, front] = BOARDS.find((b) => b[0] === sponsor);
  const face = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: paint(2048, 128, (ctx, w, h) => {
    ctx.fillStyle = '#17161f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = back;
    ctx.fillRect(w * 0.2, 14, w * 0.6, h - 28);
    ctx.fillStyle = front;
    ctx.font = 'italic 900 84px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const at of [0.32, 0.5, 0.68]) ctx.fillText(name, w * at, h / 2 + 4, w * 0.15);
    ctx.fillRect(0, 0, w, 6);
    ctx.fillRect(0, h - 6, w, 6);
  }) });
  const tread = new THREE.MeshLambertMaterial({ color: '#22212c', side: THREE.DoubleSide });
  return onRoad(track, s, (left, right) => {
    const middle = (right - left) / 2; // the object faces the cars, so its left is their right
    const half = (left + right) / 2 + 1.6;
    const at = (t, out, z) => [middle - Math.cos(t * Math.PI) * (half + out), Math.sin(t * Math.PI) ** 0.8 * (7 + out) - 0.6, z];
    const [faces, treads] = [[], []];
    for (let k = 0; k < 28; k += 1) {
      const [a, b] = [k / 28, (k + 1) / 28];
      faces.push([at(a, 0, 1), at(b, 0, 1), at(b, 1.9, 1), at(a, 1.9, 1), [a, 0, b, 0, b, 1, a, 1]]);
      faces.push([at(b, 0, -1), at(a, 0, -1), at(a, 1.9, -1), at(b, 1.9, -1), [1 - b, 0, 1 - a, 0, 1 - a, 1, 1 - b, 1]]);
      treads.push([at(a, 1.9, 1), at(b, 1.9, 1), at(b, 1.9, -1), at(a, 1.9, -1)], [at(b, 0, 1), at(a, 0, 1), at(a, 0, -1), at(b, 0, -1)]);
    }
    const group = new THREE.Group();
    group.add(new THREE.Mesh(quads(faces), face), new THREE.Mesh(quads(treads), tread));
    return group;
  });
}

// An old concrete bridge that another road once used. `turn` is its angle to
// ours, in degrees.
function createOverpass(track, [s, turn]) {
  const stone = new THREE.MeshLambertMaterial({ color: '#b9ada2', side: THREE.DoubleSide });
  return onRoad(track, s, (left, right) => {
    const group = new THREE.Group();
    const reach = Math.max(left, right) + 2;
    const deck = new THREE.Group();
    const parts = [new THREE.BoxGeometry(reach * 2 + 44, 1.1, 11).translate(0, 6.6, 0)];
    // Leans like a banked corner, with ribs underneath.
    for (const z of [-5.4, 5.4]) parts.push(new THREE.BoxGeometry(reach * 2 + 44, 0.9, 0.35).translate(0, 7.6, z));
    for (let x = -reach - 18; x <= reach + 18; x += 4) parts.push(new THREE.BoxGeometry(0.5, 0.6, 10.4).translate(x, 5.8, 0));
    for (const x of [-reach - 1, reach + 1, -reach - 12, reach + 12]) for (const z of [-3.6, 0, 3.6]) parts.push(new THREE.BoxGeometry(1, 9, 1).translate(x, 2, z));
    deck.add(new THREE.Mesh(mergeGeometries(parts), stone));
    deck.rotation.y = (turn * Math.PI) / 180;
    group.add(deck);
    return group;
  });
}

// The big wheel, lit up and slowly turning.
function createWheel(track, [x, z, radius]) {
  const group = new THREE.Group();
  const floor = track.groundHeight(x, z);
  const steel = new THREE.MeshLambertMaterial({ color: '#f1e6f5' });
  const wheel = new THREE.Group();
  const ring = (r, thick, colour) => new THREE.Mesh(new THREE.TorusGeometry(r, thick, 6, 60), new THREE.MeshBasicMaterial({ color: colour, fog: false }));
  for (const side of [-1.6, 1.6]) {
    const outer = ring(radius, 0.32, '#ff5fa8');
    const inner = ring(radius * 0.62, 0.2, '#5ff0ea');
    outer.position.z = inner.position.z = side;
    wheel.add(outer, inner);
  }
  const spokes = [];
  const cabins = [];
  for (let k = 0; k < 20; k += 1) {
    const a = (k / 20) * Math.PI * 2;
    for (const side of [-1.6, 1.6]) spokes.push(new THREE.BoxGeometry(0.16, radius, 0.16).translate(0, radius / 2, side).rotateZ(a));
    cabins.push({ a, colour: ['#ffcf3a', '#ff3d8b', '#18c7c0', '#fff4de'][k % 4] });
  }
  wheel.add(new THREE.Mesh(mergeGeometries(spokes), steel));
  const cabin = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 2.3, 2.3), new THREE.MeshLambertMaterial({ emissive: '#8a5a70' }), cabins.length);
  cabins.forEach((c, k) => cabin.setColorAt(k, new THREE.Color(c.colour)));
  cabin.frustumCulled = false;
  const legs = [];
  for (const side of [-3.4, 3.4]) for (const lean of [-0.32, 0.32]) legs.push(new THREE.BoxGeometry(0.9, (radius + 4) * 1.06, 0.9).translate(0, -(radius + 4) * 0.53, 0).rotateZ(lean).translate(0, 0, side));
  const frame = new THREE.Mesh(mergeGeometries(legs), steel);
  const hub = new THREE.Group();
  hub.position.set(x, floor + radius + 4, z);
  hub.add(wheel, cabin, frame);
  group.add(hub);
  // Faces the middle of the circuit.
  hub.rotation.y = Math.atan2(track.x[0] - x, track.z[0] - z);
  const place = new THREE.Matrix4();
  group.userData.turn = (time) => {
    wheel.rotation.z = time * 0.07;
    // The cabins hang level as the wheel goes round.
    cabins.forEach(({ a }, k) => cabin.setMatrixAt(k, place.makeTranslation(Math.sin(-a - time * 0.07) * radius, Math.cos(-a - time * 0.07) * radius - 1.4, 0)));
    cabin.instanceMatrix.needsUpdate = true;
  };
  group.userData.turn(0);
  return group;
}

export function createLandmarks(track, look) {
  const group = new THREE.Group();
  for (const arch of look.arches) group.add(createArch(track, arch));
  for (const bridge of look.overpasses) group.add(createOverpass(track, bridge));
  const wheel = look.wheel ? createWheel(track, look.wheel) : null;
  if (wheel) group.add(wheel);
  group.userData.update = (time) => wheel?.userData.turn(time);
  return group;
}
