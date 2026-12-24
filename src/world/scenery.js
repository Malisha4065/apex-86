// The land around the circuit: hills, woods, buildings and grandstands.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, createRandom, lerp } from '../engine/maths.js';
import { isOpenGround } from './circuit.js';
import { createLandmarks } from './landmarks.js';
import { createSkyline } from './skyline.js';
import { crowdTexture, wallTexture } from './textures.js';

function pointInside(shape, x, z) {
  let inside = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i, i += 1) {
    const [xi, zi] = shape[i];
    const [xj, zj] = shape[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
const boundsOf = (shape) => {
  const xs = shape.map((p) => p[0]);
  const zs = shape.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
};

function createLand(track, woods, cleared, ground, { land }) {
  const { x0, z0, step, cols, rows } = track.data.terrain;
  const positions = [];
  const uvs = [];
  const colours = [];
  const index = [];
  const tone = new THREE.Color();
  const [grass, meadow, floor] = [land.grass, land.meadow, land.wood].map((c) => new THREE.Color(c));
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = x0 + c * step;
      const z = z0 + r * step;
      const spot = track.locate(x, z);
      let h = track.groundHeight(x, z);
      if (spot) {
        // Duck under the strip that belongs to the circuit.
        const edge = (spot.offset > 0 ? track.leftSide : track.rightSide).edge[spot.i];
        if (Math.abs(spot.offset) < edge) h -= 2;
      }
      h = Math.min(h, track.deckAbove(x, z) - 1.8);
      positions.push(x, h, z);
      uvs.push(x / 6, z / 6);
      const patch = 0.5 + 0.5 * Math.sin(x * 0.013 + Math.sin(z * 0.017) * 2) * Math.cos(z * 0.011);
      tone.copy(grass).lerp(meadow, patch * 0.8);
      if (woods.some((w) => x > w.box.x0 && x < w.box.x1 && z > w.box.z0 && z < w.box.z1 && pointInside(w.shape, x, z)) && !cleared(x, z)) tone.copy(floor);
      colours.push(tone.r, tone.g, tone.b);
      if (r && c) {
        const d = r * cols + c;
        index.push(d - cols - 1, d - 1, d - cols, d - cols, d - 1, d);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, ground);
}

// Paints a shape one colour, darker toward the bottom.
function tint(geometry, colour, low = 0.62) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute('uv');
  flat.computeBoundingBox();
  const { min, max } = flat.boundingBox;
  const p = flat.getAttribute('position');
  const c = new THREE.Color(colour);
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) {
    const light = lerp(low, 1.12, clamp((p.getY(i) - min.y) / (max.y - min.y), 0, 1));
    out.set([c.r * light, c.g * light, c.b * light], i * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return flat;
}
function lump(radius, x, y, z, squash, random, detail = 1) {
  const geometry = new THREE.IcosahedronGeometry(radius, detail);
  const p = geometry.getAttribute('position');
  const push = new Map();
  for (let i = 0; i < p.count; i += 1) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join();
    if (!push.has(key)) push.set(key, 0.82 + random() * 0.36);
    const k = push.get(key);
    p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k * squash + y, p.getZ(i) * k + z);
  }
  geometry.computeVertexNormals();
  return geometry;
}
// Stretches a plain crown to fill the same space as the detailed one. `turn`
// lines it up with a crown that is longer one way, and `slim` makes it narrower.
function fit(plain, detailed, { turn = 0, slim = 1 } = {}) {
  const crown = detailed.clone().rotateY(turn);
  crown.computeBoundingBox();
  plain.computeBoundingBox();
  const size = crown.boundingBox.getSize(new THREE.Vector3());
  const middle = crown.boundingBox.getCenter(new THREE.Vector3());
  const from = plain.boundingBox.getSize(new THREE.Vector3());
  const centre = plain.boundingBox.getCenter(new THREE.Vector3());
  plain.translate(-centre.x, -centre.y, -centre.z).scale((size.x / from.x) * slim, size.y / from.y, (size.z / from.z) * slim);
  return plain.translate(middle.x, middle.y, middle.z).rotateY(-turn);
}
export function treeShapes() {
  const random = createRandom(3);
  const trunk = (h) => tint(new THREE.CylinderGeometry(0.16, 0.26, h, 5, 1, true).translate(0, h / 2, 0), '#6d4b3a', 0.8);
  const oakCrown = mergeGeometries([
    tint(lump(2.5, 0, 5, 0, 0.9, random), '#ffffff', 0.5), tint(lump(1.8, 1.4, 4, 0.7, 0.85, random), '#f0f0f0', 0.5), tint(lump(1.6, -1.2, 4.2, -0.8, 0.9, random), '#f6f6f6', 0.5),
  ]);
  const oak = mergeGeometries([trunk(3), oakCrown]);
  const birchCrown = tint(lump(1.7, 0, 5.6, 0, 1.55, random), '#ffffff', 0.55);
  const birch = mergeGeometries([trunk(3.4), birchCrown]);
  const cone = (r, h, y) => tint(new THREE.ConeGeometry(r, h, 7, 1, true).translate(0, y, 0), '#ffffff', 0.5);
  const pineCrown = mergeGeometries([cone(2.1, 3.6, 3), cone(1.6, 3.2, 5), cone(1, 2.8, 7)]);
  const pine = mergeGeometries([trunk(2), pineCrown]);
  // Plainer versions for the distance. They have the same size, trunk and
  // colours, so nobody sees a tree change from one to the other.
  const stem = (h) => tint(new THREE.CylinderGeometry(0.18, 0.24, h, 3, 1, true).translate(0, h / 2, 0), '#6d4b3a', 0.8);
  const far = {
    oak: mergeGeometries([stem(3), tint(fit(lump(3, 0, 4.4, 0, 0.95, random, 0), oakCrown, { turn: 0.55, slim: 0.96 }), '#ffffff', 0.5)]),
    birch: mergeGeometries([stem(3.4), tint(fit(lump(1.8, 0, 5.4, 0, 1.6, random, 0), birchCrown), '#ffffff', 0.55)]),
    pine: mergeGeometries([stem(2), tint(fit(new THREE.ConeGeometry(2, 7.4, 5, 1, true), pineCrown, { slim: 0.93 }), '#ffffff', 0.5)]),
  };
  return { near: { oak, birch, pine }, far };
}

// Metres from the camera within which trees are drawn in full. They are so small
// by then that the change to the plain ones can't be seen.
const DETAIL = 300;

export function createTrees(track, woods, cleared, look) {
  const mix = look.trees;
  const random = createRandom(86);
  const spots = [];
  const add = (x, z, size) => {
    if (!isOpenGround(track, x, z, 3.5)) return;
    spots.push({ x, z, size: size * mix.size, kind: random() < mix.pine ? 'pine' : random() < mix.birch ? 'birch' : 'oak' });
  };
  const near = (x, z, limit) => {
    for (let i = 0; i < track.count; i += 25) if ((track.x[i] - x) ** 2 + (track.z[i] - z) ** 2 < limit * limit) return true;
    return false;
  };
  for (const wood of woods) {
    const { x0, x1, z0, z1 } = wood.box;
    for (let x = x0; x < x1; x += mix.gap) {
      for (let z = z0; z < z1; z += mix.gap) {
        const px = x + random() * (mix.gap - 1);
        const pz = z + random() * (mix.gap - 1);
        if (!pointInside(wood.shape, px, pz) || cleared(px, pz)) continue;
        // Dense beside the track, thinner where nobody goes.
        if (!near(px, pz, 95) && random() > 0.2) continue;
        add(px, pz, 0.95 + random() * 0.75);
      }
    }
  }
  for (const [x, z] of track.data.trees) add(x, z, 1 + random() * 0.4);
  for (let i = 0; i < track.count; i += 1) {
    if (random() > 0.16) continue;
    const side = random() > 0.5 ? 1 : -1;
    const out = side * ((side > 0 ? track.leftSide : track.rightSide).wall[i] + 6 + random() * 26);
    add(track.x[i] + track.tz[i] * out, track.z[i] - track.tx[i] * out, 0.7 + random() * 0.5);
  }

  const shapes = treeShapes();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const group = new THREE.Group();
  const blocks = [];
  const cells = new Map();
  for (const spot of spots) {
    const key = `${spot.kind} ${Math.floor(spot.x / 100)} ${Math.floor(spot.z / 100)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(spot);
  }
  const place = new THREE.Object3D();
  const colour = new THREE.Color();
  for (const list of cells.values()) {
    const mesh = new THREE.InstancedMesh(shapes.near[list[0].kind], material, list.length);
    list.forEach((spot, i) => {
      place.position.set(spot.x, track.groundHeight(spot.x, spot.z) - 0.2, spot.z);
      place.rotation.y = random() * 6.3;
      place.scale.set(spot.size, spot.size * (0.85 + random() * 0.4), spot.size);
      place.updateMatrix();
      mesh.setMatrixAt(i, place.matrix);
      const tones = spot.kind === 'pine' ? look.pine : look.leaf;
      // Mostly greens, with the odd turning tree.
      const pick = spot.kind === 'pine' ? Math.floor(random() * 2) : random() < mix.turning ? 4 : Math.floor(random() * 4);
      mesh.setColorAt(i, colour.set(tones[pick]).offsetHSL(0, 0, (random() - 0.5) * 0.05));
    });
    mesh.computeBoundingSphere();
    blocks.push({ kind: list[0].kind, count: list.length, places: mesh.instanceMatrix.array, colours: mesh.instanceColor.array, sphere: mesh.boundingSphere, shown: null });
  }
  // One batch for each kind of tree, near and far. Every frame they are filled
  // with the blocks that are in the picture, so all the trees take six drawing
  // orders instead of one for each block, which would keep the processor busy.
  const batches = { near: {}, far: {} };
  for (const range of ['near', 'far']) for (const kind of Object.keys(shapes[range])) {
    const most = blocks.reduce((sum, b) => sum + (b.kind === kind ? b.count : 0), 0);
    if (!most) continue;
    const batch = new THREE.InstancedMesh(shapes[range][kind], material, most);
    batch.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
    for (const list of [batch.instanceMatrix, batch.instanceColor]) list.setUsage(THREE.DynamicDrawUsage);
    batch.count = 0;
    batch.frustumCulled = false; // it only holds what is in the picture
    batches[range][kind] = batch;
    group.add(batch);
  }
  const picture = new THREE.Frustum();
  const lens = new THREE.Matrix4();
  group.userData.count = spots.length;
  group.userData.blocks = blocks;
  group.userData.update = (camera) => {
    camera.updateMatrixWorld();
    picture.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let changed = false;
    for (const block of blocks) {
      const { center, radius } = block.sphere;
      const away = Math.hypot(center.x - camera.position.x, center.z - camera.position.z) - radius;
      // Further off than the haze reaches, nobody sees them.
      const shown = away >= look.haze.to || !picture.intersectsSphere(block.sphere) ? null : away < DETAIL ? 'near' : 'far';
      if (shown !== block.shown) { block.shown = shown; changed = true; }
    }
    if (!changed) return;
    for (const batch of group.children) batch.count = 0;
    for (const { kind, count, places, colours, shown } of blocks) {
      if (!shown) continue;
      const batch = batches[shown][kind];
      batch.instanceMatrix.array.set(places, batch.count * 16);
      batch.instanceColor.array.set(colours, batch.count * 3);
      batch.count += count;
    }
    for (const batch of group.children) {
      batch.visible = batch.count > 0;
      for (const list of [batch.instanceMatrix, batch.instanceColor]) {
        list.clearUpdateRanges();
        list.addUpdateRange(0, batch.count * list.itemSize);
        list.needsUpdate = true;
      }
    }
  };
  return group;
}

const HEIGHTS = { house: 6, detached: 6, garage: 2.8, garages: 2.8, shed: 2.6, hut: 2.8, kiosk: 3, roof: 4, hotel: 11, industrial: 7, barn: 6, office: 8, retail: 5, silo: 9 };

function createBuildings(track, look) {
  const group = new THREE.Group();
  const walls = [];
  const roofs = [];
  const stands = [];
  for (const { kind, levels, shape } of track.data.buildings) {
    if (!shape.every(([x, z]) => isOpenGround(track, x, z, 1.5))) continue;
    const heights = shape.map(([x, z]) => track.groundHeight(x, z));
    const low = Math.min(...heights) - 0.5;
    if (kind === 'grandstand') { stands.push({ shape, low }); continue; }
    const top = Math.max(...heights) + (levels ? levels * 3 : HEIGHTS[kind] ?? 4.5);
    // Drawn in the x, -z plane, then stood up.
    const outline = new THREE.Shape(shape.map(([x, z]) => new THREE.Vector2(x, -z)));
    const roof = new THREE.ShapeGeometry(outline).rotateX(-Math.PI / 2).translate(0, top, 0);
    roofs.push(roof);
    const points = THREE.ShapeUtils.isClockWise(outline.getPoints()) ? [...shape].reverse() : shape;
    const p = [];
    const uv = [];
    points.forEach(([x, z], i) => {
      const [xb, zb] = points[(i + 1) % points.length];
      const w = Math.hypot(xb - x, zb - z) / 12;
      const h = (top - low) / 4;
      p.push(x, low, z, xb, low, zb, xb, top, zb, x, low, z, xb, top, zb, x, top, z);
      uv.push(0, 0, w, 0, w, h, 0, 0, w, h, 0, h);
    });
    const side = new THREE.BufferGeometry();
    side.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    side.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    side.computeVertexNormals();
    walls.push(side);
  }
  group.add(new THREE.Mesh(mergeGeometries(walls), new THREE.MeshLambertMaterial({ map: wallTexture() })));
  group.add(new THREE.Mesh(mergeGeometries(roofs), new THREE.MeshLambertMaterial({ color: look.roof, side: THREE.DoubleSide })));
  group.add(createStands(track, stands, look));
  return group;
}

// Each stand slopes up and away from the road, with a crowd and a roof.
function createStands(track, stands, look) {
  const group = new THREE.Group();
  const crowd = new THREE.MeshLambertMaterial({ map: crowdTexture(look.shirts), side: THREE.DoubleSide });
  const frame = new THREE.MeshLambertMaterial({ color: '#e9e2ea', side: THREE.DoubleSide });
  const cover = new THREE.MeshLambertMaterial({ color: look.stand, emissive: look.stand, emissiveIntensity: 0.22, side: THREE.DoubleSide });
  const parts = new Map([[crowd, []], [frame, []], [cover, []]]);
  const quad = (a, b, c, d, material, u = 1, v = 1) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
    geometry.computeVertexNormals();
    parts.get(material).push(geometry);
  };
  const build = (start, along, back, length, depth, low) => {
    const at = (a, b, y) => [start[0] + along[0] * a + back[0] * b, low + y, start[1] + along[1] * a + back[1] * b];
    const tall = Math.min(8, 2 + depth * 0.55);
    quad(at(0, 0, 1.4), at(length, 0, 1.4), at(length, depth, tall), at(0, depth, tall), crowd, length / 9, 1);
    quad(at(0, 0, -1), at(length, 0, -1), at(length, 0, 1.4), at(0, 0, 1.4), frame);
    quad(at(0, depth, -1), at(length, depth, -1), at(length, depth, tall + 3.2), at(0, depth, tall + 3.2), frame);
    quad(at(0, -1, tall + 3.6), at(length, -1, tall + 3.6), at(length, depth + 0.4, tall + 3.1), at(0, depth + 0.4, tall + 3.1), cover);
    for (const a of [0, length]) quad(at(a, 0, -1), at(a, depth, -1), at(a, depth, tall), at(a, 0, 1.4), frame);
  };
  for (const { shape, low } of stands) {
    let front = null;
    shape.forEach((p, i) => {
      const q = shape[(i + 1) % shape.length];
      const size = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (size < 8) return;
      const spot = track.locate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      const away = spot ? Math.abs(spot.offset) : 60;
      const score = size - away * 1.5;
      if (!front || score > front.score) front = { p, q, size, score };
    });
    if (!front) continue;
    const { p, q, size } = front;
    const along = [(q[0] - p[0]) / size, (q[1] - p[1]) / size];
    const middle = shape.reduce((sum, s) => [sum[0] + s[0] / shape.length, sum[1] + s[1] / shape.length], [0, 0]);
    let back = [along[1], -along[0]];
    if ((middle[0] - p[0]) * back[0] + (middle[1] - p[1]) * back[1] < 0) back = back.map((v) => -v);
    const depth = Math.max(...shape.map((s) => (s[0] - p[0]) * back[0] + (s[1] - p[1]) * back[1]));
    build(p, along, back, size, clamp(depth, 4, 16), low + 0.5);
  }
  for (const [s, side, length] of look.stands) {
    const i = track.at(Math.round(s / track.step));
    const out = (side > 0 ? track.leftSide : track.rightSide).wall[i] + 5;
    const f = [track.tx[i], track.tz[i]];
    const away = [track.tz[i] * side, -track.tx[i] * side];
    const start = [track.x[i] + away[0] * out, track.z[i] + away[1] * out];
    if (!isOpenGround(track, start[0] + f[0] * length, start[1] + f[1] * length, 1)) continue;
    build(start, f, away, length, 10, track.groundHeight(...start));
  }
  for (const [material, list] of parts) group.add(new THREE.Mesh(mergeGeometries(list), material));
  return group;
}

export function createScenery(track, ground, look) {
  const woods = track.data.woods.map((shape) => ({ shape, box: boundsOf(shape) }));
  // Gaps inside a wood, such as a field or the circuit itself.
  const gaps = (track.data.clearings ?? []).map((shape) => ({ shape, box: boundsOf(shape) }));
  const cleared = (x, z) => gaps.some(({ shape, box }) => x > box.x0 && x < box.x1 && z > box.z0 && z < box.z1 && pointInside(shape, x, z));
  const group = new THREE.Group();
  const landmarks = createLandmarks(track, look);
  const trees = createTrees(track, woods, cleared, look);
  group.add(createLand(track, woods, cleared, ground, look), trees, landmarks, createBuildings(track, look));
  if (track.data.skyline && look.ridges) group.add(createSkyline(track.data.skyline, look));
  group.userData.trees = trees.userData.count;
  group.userData.update = (camera, time) => { trees.userData.update(camera); landmarks.userData.update(time); };
  return group;
}
