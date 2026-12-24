// The road and everything that follows it: kerbs, verges, gravel, barriers,
// advertising boards, the start line and the marker boards.
import * as THREE from 'three';
import { clamp, createRandom } from '../engine/maths.js';
import { TYRES } from '../tracks/track.js';
import { PALETTE } from './palette.js';
import { BOARDS, armcoTexture, boardsTexture, kerbTexture, paint, roadTexture, tyreTexture } from './textures.js';

const ROAD_TILE = 24;

// Sweeps a row of points along the track. `row(i)` returns the points for one
// sample, from left to right, as [offset, height above ground, u, colour], or
// null to leave a gap.
function ribbon(track, row, { vTile = 1, closed = true } = {}) {
  const positions = [];
  const uvs = [];
  const colours = [];
  const index = [];
  let previous = null;
  const total = track.count + (closed ? 1 : 0);
  for (let n = 0; n < total; n += 1) {
    const i = n % track.count;
    const points = row(i);
    if (!points) { previous = null; continue; }
    const first = positions.length / 3;
    for (const [offset, lift, u, colour] of points) {
      const x = track.x[i] + track.tz[i] * offset;
      const z = track.z[i] - track.tx[i] * offset;
      const h = track.groundHeight(x, z, { i, t: 0, offset });
      positions.push(x, h + lift, z);
      uvs.push(u, (n * track.step) / vTile);
      if (colour) colours.push(colour.r, colour.g, colour.b);
    }
    if (previous !== null) {
      for (let c = 0; c < points.length - 1; c += 1) {
        const a = previous + c;
        const d = first + c;
        index.push(a, a + 1, d, a + 1, d + 1, d);
      }
    }
    previous = first;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (colours.length) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function createVerge(track, ground, { land }) {
  const grass = [new THREE.Color(land.grass), new THREE.Color(land.dark)];
  const gravel = new THREE.Color(land.gravel);
  const deep = new THREE.Color(land.dark);
  const slab = new THREE.Color('#b9b2bb');
  const group = new THREE.Group();
  for (const side of [1, -1]) {
    const width = side > 0 ? track.left : track.right;
    const { wall, trap, edge } = side > 0 ? track.leftSide : track.rightSide;
    const geometry = ribbon(track, (i) => {
      const mown = grass[Math.floor((i * track.step) / 9) % 2];
      const bed = track.deck[i] ? slab : trap[i] ? gravel : mown;
      const rough = track.deck[i] ? slab : deep;
      const near = track.deck[i] ? slab : mown;
      const w = width[i];
      const inner = Math.min(w + 4.4, wall[i] - 0.4);
      const mid = (inner + wall[i]) / 2;
      const spots = [[w, 0, near], [w + 1.5, 0, near], [inner, 0, near], [inner + 0.15, 0, bed], [mid + 0.1, 0, bed], [wall[i], 0, bed], [wall[i] + 0.1, 0, rough], [edge[i] + 0.2, 0, rough], [edge[i] + 0.3, track.deck[i] ? -1.4 : -2.5, rough]];
      const row = spots.map(([o, lift, c]) => [o * side, lift, (o * side) / 6, c]);
      return side > 0 ? row.reverse() : row;
    }, { vTile: 6 });
    const mesh = new THREE.Mesh(geometry, ground);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

// The sides, underside and ends of the bridge where the circuit crosses itself.
function createBridge(track) {
  const group = new THREE.Group();
  if (!track.deck.includes(1)) return group;
  const concrete = new THREE.MeshLambertMaterial({ color: '#a59fae', side: THREE.DoubleSide });
  const [l, r] = [(i) => track.leftSide.edge[i] + 0.35, (i) => -track.rightSide.edge[i] - 0.35];
  const under = ribbon(track, (i) => (track.deck[i] ? [[l(i), 0.12, 0], [l(i), -1.5, 0], [r(i), -1.5, 1], [r(i), 0.12, 1]] : null), { closed: false });
  const mesh = new THREE.Mesh(under, concrete);
  mesh.castShadow = true;
  group.add(mesh);
  const ends = [track.deck.findIndex((on, i) => on && !track.deck[track.at(i - 1)]), track.deck.findIndex((on, i) => on && !track.deck[track.at(i + 1)])];
  for (const i of ends) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(l(i) - r(i), 12, 1.2), concrete);
    const middle = (l(i) + r(i)) / 2;
    wall.position.set(track.x[i] + track.tz[i] * middle, track.y[i] - 7.4, track.z[i] - track.tx[i] * middle);
    wall.rotation.y = track.headingAt(i);
    group.add(wall);
  }
  // A sponsor's name on both sides, for the drivers below.
  const [from, to] = ends;
  const middle = Math.round((from + to) / 2);
  for (const side of [1, -1]) {
    const p = [];
    const uv = [];
    for (const [i, u] of [[middle - 5, 0], [middle + 5, 1]]) {
      const o = (side > 0 ? l(i) : r(i)) + side * 0.04;
      const at = [track.x[i] + track.tz[i] * o, track.z[i] - track.tx[i] * o];
      for (const [drop, v] of [[-1.55, 1], [0.95, 2]]) { p.push(at[0], track.y[i] + drop, at[1]); uv.push(side > 0 ? 1 - u : u, 1 - (3 - v) / 8); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex([0, 2, 1, 1, 2, 3]);
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: boardsTexture(), side: THREE.DoubleSide })));
  }
  return group;
}

function createRoad(track) {
  const geometry = ribbon(track, (i) => {
    const l = track.left[i];
    const r = track.right[i];
    return [0, 0.25, 0.5, 0.75, 1].map((t) => [l - (l + r) * t, 0, t]);
  }, { vTile: ROAD_TILE });
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: roadTexture() }));
  mesh.receiveShadow = true;
  return mesh;
}

function createKerbs(track, look) {
  const group = new THREE.Group();
  const material = new THREE.MeshLambertMaterial({ map: kerbTexture(look.kerb), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const side of [1, -1]) {
    const width = side > 0 ? track.left : track.right;
    const wanted = Array.from(track.curve, (k) => Math.abs(k) > 0.006);
    // Fill short gaps, so there are no lone scraps of kerb.
    const on = wanted.map((_, i) => { for (let k = -5; k <= 5; k += 1) if (wanted[track.at(i + k)]) return true; return false; });
    const geometry = ribbon(track, (i) => {
      if (!on[i]) return null;
      const w = width[i];
      const row = [[w - 0.12, 0.012, 0], [w + 0.5, 0.07, 0.5], [w + 1.15, 0.06, 0.95], [w + 1.25, -0.05, 1]].map(([o, lift, u]) => [o * side, lift, u]);
      return side > 0 ? row.reverse() : row;
    }, { vTile: look.kerb.length * 2 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

function createBarriers(track) {
  const group = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({ map: armcoTexture(), side: THREE.DoubleSide });
  const tyres = new THREE.MeshLambertMaterial({ map: tyreTexture(), side: THREE.DoubleSide });
  for (const side of [1, -1]) {
    const { wall, trap } = side > 0 ? track.leftSide : track.rightSide;
    // Barrier textures run along the track, so swap the two directions.
    const upright = (geometry, tile) => {
      const uv = geometry.getAttribute('uv');
      for (let k = 0; k < uv.count; k += 1) uv.setXY(k, uv.getY(k) / tile, uv.getX(k));
      return geometry;
    };
    group.add(new THREE.Mesh(upright(ribbon(track, (i) => [[wall[i] * side, 0.95, 1], [(wall[i] + 0.02) * side, 0, 0]]), 4), steel));
    group.add(new THREE.Mesh(upright(ribbon(track, (i) => (trap[i]
      ? [[(wall[i] + 0.1) * side, 1.05, 1], [(wall[i] - TYRES + 0.05) * side, 1.02, 0.96], [(wall[i] - TYRES) * side, -0.05, 0]] : null)), 2.6), tyres));
  }
  return group;
}

function createBoards(track) {
  const random = createRandom(42);
  const positions = [];
  const uvs = [];
  const index = [];
  let order = 0;
  for (const side of [1, -1]) {
    const { wall } = side > 0 ? track.leftSide : track.rightSide;
    for (let i = 10; i < track.count - 12; i += 1) {
      const straight = Math.abs(track.curve[i]) < 0.012 && !track.deck[i];
      if (!straight || random() > 0.075) continue;
      const run = 1 + Math.floor(random() * 3);
      const kind = order % BOARDS.length;
      order += 1;
      for (let k = 0; k < run; k += 1) {
        for (const [n, u] of [[i, 0], [i + 4, 1]]) {
          const a = track.at(n);
          const out = (wall[a] + 0.35) * side;
          const x = track.x[a] + track.tz[a] * out;
          const z = track.z[a] - track.tx[a] * out;
          const h = track.groundHeight(x, z, { i: a, t: 0, offset: out });
          const read = side > 0 ? u : 1 - u; // so the words face the driver
          for (const [lift, v] of [[1.0, 0], [2.15, 1]]) {
            positions.push(x, h + lift, z);
            uvs.push(read, 1 - (kind + 1 - v) / 8);
          }
        }
        const b = positions.length / 3 - 4;
        index.push(...(side > 0 ? [b, b + 2, b + 1, b + 2, b + 3, b + 1] : [b, b + 1, b + 2, b + 2, b + 1, b + 3]));
        i += 4;
      }
      i += 6;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: boardsTexture() })), new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: '#4a4658', side: THREE.BackSide })));
  return group;
}

// Places a mesh on the track, facing oncoming cars.
function stand(track, mesh, i, offset, lift = 0) {
  const a = track.at(i);
  const x = track.x[a] + track.tz[a] * offset;
  const z = track.z[a] - track.tx[a] * offset;
  mesh.position.set(x, track.groundHeight(x, z) + lift, z);
  mesh.rotation.y = track.headingAt(a) + Math.PI;
  return mesh;
}

function createStart(track) {
  const group = new THREE.Group();
  const flat = (map) => new THREE.MeshLambertMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const l = track.left[0];
  const r = track.right[0];
  // The chequered line and grid boxes are laid on the road's own slope.
  const lay = (from, to, a, b, map) => {
    const geometry = new THREE.BufferGeometry();
    const p = [];
    for (const n of [from, to]) {
      for (const o of [a, b]) {
        const s = ((n % track.length) + track.length) % track.length;
        const i = Math.floor(s / track.step);
        const spot = { i: track.at(i), t: s / track.step - i, offset: o };
        const x = track.mix(track.x, spot) + track.mix(track.tz, spot) * o;
        const z = track.mix(track.z, spot) - track.mix(track.tx, spot) * o;
        p.push(x, track.groundHeight(x, z, spot) + 0.015, z);
      }
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
    geometry.setIndex([0, 1, 2, 1, 3, 2]);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, flat(map));
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const chequer = paint(512, 64, (ctx, w, h) => {
    for (let x = 0; x < 32; x += 1) for (let y = 0; y < 4; y += 1) { ctx.fillStyle = (x + y) % 2 ? '#f6f1e6' : '#1b1a22'; ctx.fillRect(x * 16, y * 16, w / 32, h / 4); }
  });
  lay(-0.6, 0.8, l - 0.3, -r + 0.3, chequer);
  const box = paint(128, 64, (ctx, w, h) => { ctx.fillStyle = '#f6f1e6'; ctx.fillRect(0, 0, w, 7); ctx.fillRect(0, 0, 6, h); ctx.fillRect(w - 6, 0, 6, h); });
  for (let n = 0; n < 12; n += 1) {
    const side = n % 2 ? -1 : 1;
    lay(-8 - n * 8, -6 - n * 8, side * 2.4 + 1.1, side * 2.4 - 1.1, box);
  }

  // The gantry over the line.
  const steel = new THREE.MeshLambertMaterial({ color: '#2a2c4a' });
  const span = l + r + 6;
  const middle = (l - r) / 2;
  const banner = paint(1024, 128, (ctx, w, h) => {
    const fade = ctx.createLinearGradient(0, 0, w, 0);
    fade.addColorStop(0, PALETTE.neon.pink);
    fade.addColorStop(0.5, PALETTE.neon.orange);
    fade.addColorStop(1, PALETTE.neon.pink);
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = PALETTE.neon.navy;
    ctx.fillRect(0, 0, w, 10);
    ctx.fillRect(0, h - 10, w, 10);
    ctx.fillStyle = '#fff';
    ctx.font = 'italic 900 88px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('APEX 86', w / 2, h / 2 + 4);
  });
  const gantry = new THREE.Group();
  const part = (w, h, d, x, y, material) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, 0); gantry.add(m); };
  part(0.35, 7, 0.35, -span / 2, 3.5, steel);
  part(0.35, 7, 0.35, span / 2, 3.5, steel);
  part(span, 0.25, 0.5, 0, 7, steel);
  part(span, 0.2, 0.5, 0, 5.3, steel);
  const face = new THREE.MeshLambertMaterial({ map: banner });
  part(span, 1.5, 0.3, 0, 6.15, [steel, steel, steel, steel, face, face]);
  // Five start lights hang from the gantry.
  const lamps = [-2, -1, 0, 1, 2].map((n) => {
    part(0.75, 0.75, 0.3, n * 0.95, 4.78, steel);
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.29, 20), new THREE.MeshBasicMaterial({ color: '#3a1420' }));
    lamp.position.set(n * 0.95, 4.78, 0.16);
    gantry.add(lamp);
    return lamp;
  });
  group.userData.setLights = (count) => lamps.forEach((lamp, n) => lamp.material.color.set(n < count ? '#ff2a2a' : '#3a1420'));
  group.add(stand(track, gantry, 1, middle));
  return group;
}

function createMarkers(track) {
  const group = new THREE.Group();
  const post = new THREE.MeshLambertMaterial({ color: '#33354f' });
  const sign = (text) => new THREE.MeshLambertMaterial({ map: paint(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#fff4de';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d8342c';
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#1c2466';
    ctx.font = '900 60px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 4, w - 28);
  }) });
  const faces = { 150: sign('150'), 100: sign('100'), 50: sign('50') };
  const arrows = (left) => new THREE.MeshLambertMaterial({ map: paint(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d8342c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 20;
    for (const x of [64, 170]) {
      ctx.beginPath();
      ctx.moveTo(x + (left ? 24 : -4), 18);
      ctx.lineTo(x + (left ? -16 : 36), h / 2);
      ctx.lineTo(x + (left ? 24 : -4), h - 18);
      ctx.stroke();
    }
  }) });
  const chevron = { left: arrows(true), right: arrows(false) };
  const board = new THREE.PlaneGeometry(1.1, 1.1);
  const wide = new THREE.PlaneGeometry(2.6, 1.3);
  const leg = new THREE.BoxGeometry(0.1, 1.4, 0.06);

  // Find each corner's turn-in point from the road itself.
  const sharp = [];
  for (let i = 0; i < track.count; i += 1) {
    const k = Math.abs(track.curve[i]);
    if (k > 0.0125 && Math.abs(track.curve[track.at(i - 1)]) <= 0.0125) sharp.push(i);
  }
  let last = -Infinity;
  for (const i of sharp) {
    const turn = Math.sign(track.curve[i]);
    if ((i - last) * track.step > 260) {
      for (const metres of [150, 100, 50]) {
        const a = track.at(i - Math.round(metres / track.step));
        const side = -turn;
        const offset = side * ((side > 0 ? track.left : track.right)[a] + 3);
        const mesh = new THREE.Mesh(board, faces[metres]);
        group.add(stand(track, mesh, a, offset, 1.7));
        const pole = new THREE.Mesh(leg, post);
        pole.position.set(0, -1, -0.05);
        mesh.add(pole);
      }
    }
    last = i;
    for (let k = 4; k < 34; k += 5) {
      const a = track.at(i + k);
      if (Math.abs(track.curve[a]) < 0.0125) continue;
      const side = -turn;
      const out = (side > 0 ? track.leftSide : track.rightSide).wall[a];
      const mesh = new THREE.Mesh(wide, turn > 0 ? chevron.left : chevron.right);
      group.add(stand(track, mesh, a, side * (out + 0.5), 1.75));
      mesh.rotation.y += -turn * 0.55;
    }
  }
  return group;
}

export function createCircuit(track, ground, look) {
  const group = new THREE.Group();
  const start = createStart(track);
  group.add(createVerge(track, ground, look), createBridge(track), createRoad(track), createKerbs(track, look), createBarriers(track), createBoards(track), start, createMarkers(track));
  group.userData.setLights = start.userData.setLights;
  group.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });
  return group;
}
export const isOpenGround = (track, x, z, margin = 4) => {
  const spot = track.locate(x, z);
  if (track.deckAbove(x, z) < Infinity) return false;
  if (!spot) return true;
  const side = spot.offset > 0 ? track.leftSide : track.rightSide;
  return Math.abs(spot.offset) > clamp(side.wall[spot.i] + margin, 0, 60);
};
