import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CARS } from '../src/car/cars.js';
import { createCar } from '../src/car/physics.js';
import { createChase } from '../src/game/camera.js';
import { brands, outside, STEP, tracks } from './helpers.mjs';

const lens = () => new THREE.PerspectiveCamera(60, 16 / 9, 0.25, 2600);
// Where a point ends up in the picture: from -1 to 1 across and up.
const inPicture = (camera, x, y, z) => { camera.updateMatrixWorld(); return new THREE.Vector3(x, y, z).project(camera); };
const LOOKS = ['front', 'side', 'left', 'right'];

test('looking at your car never goes through a barrier, the ground or the bridge', () => {
  const makes = Object.values(CARS);
  let turn = 0;
  for (const [id, track] of Object.entries(tracks)) {
    // Closer together around Suzuka's bridge, over it and under it.
    const near = (i) => track.deck.includes(1) && track.deckAbove(track.x[i], track.z[i]) < Infinity;
    for (let i = 0; i < track.count; i += near(i) ? 2 : 23) for (const where of [0, 1, -1]) {
      turn += 1;
      const wall = (where > 0 ? track.leftSide : track.rightSide).face[i];
      const car = createCar(track, i * track.step, where * (wall - 1.3), makes[turn % 5]);
      car.speed = 30;
      car.heading += (turn % 7 - 3) * 0.12;
      for (const look of LOOKS) {
        const camera = lens();
        createChase(camera).update(car, STEP, { look });
        const { x, y, z } = camera.position;
        const at = `${id} at ${i}, ${where}, ${look}`;
        // Every step of the way from the car is on the track side of the barriers.
        for (let k = 1; k <= 8; k += 1) {
          const spot = track.locate(car.x + ((x - car.x) * k) / 8, car.z + ((z - car.z) * k) / 8, {}, car.spot.i);
          assert.ok(Math.abs(spot.offset) < track.faceAt(spot) - 0.25, `${at}: behind a barrier`);
        }
        assert.ok(y > track.groundHeight(x, z, undefined, car.spot.i) + 0.5, `${at}: in the ground`);
        const deck = track.deckAbove(x, z);
        if (deck > car.y + 3) assert.ok(y < deck - 1.7, `${at}: in the bridge`);
        const [dx, dz] = [x - car.x, z - car.z];
        const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
        assert.ok(y > car.y + 1.6 || outside(car.hull, dx * cos - dz * sin, dx * sin + dz * cos) > 0.3, `${at}: inside the car`);
        const seen = inPicture(camera, car.x, car.y + 0.6, car.z);
        assert.ok(Math.abs(seen.x) < 0.3 && Math.abs(seen.y) < 0.3 && seen.z < 1, `${at}: the car is out of the picture`);
      }
    }
  }
});

test('looking at your car rises over cars that are in the way', () => {
  const car = createCar(brands, 300, 0);
  const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
  for (let ahead = -9; ahead <= 9; ahead += 0.5) for (let left = -9; left <= 9; left += 0.5) {
    if (Math.abs(ahead) < 4.4 && Math.abs(left) < 1.8) continue; // the other car would be in this one
    const other = createCar(brands, 300, 0);
    other.x += sin * ahead + cos * left;
    other.z += cos * ahead - sin * left;
    for (const look of LOOKS) {
      const camera = lens();
      createChase(camera).update(car, STEP, { look, others: [other] });
      const [dx, dz] = [camera.position.x - other.x, camera.position.z - other.z];
      const clear = outside(other.hull, dx * cos - dz * sin, dx * sin + dz * cos);
      assert.ok(clear > 0.3 || camera.position.y > other.y + 1.6, `${look}: inside a car ${ahead} ahead, ${left} to the left`);
    }
  }
});

test('the front view faces the nose, the sides show the side you ask for, and letting go looks ahead again', () => {
  const car = createCar(brands, 300, 0);
  car.speed = 30;
  const camera = lens();
  const chase = createChase(camera);
  const place = () => {
    const [dx, dz] = [camera.position.x - car.x, camera.position.z - car.z];
    return { ahead: dx * Math.sin(car.heading) + dz * Math.cos(car.heading), left: dx * Math.cos(car.heading) - dz * Math.sin(car.heading) };
  };
  chase.update(car, STEP, { look: 'front' });
  assert.ok(place().ahead > 4);
  chase.update(car, STEP, { look: 'left' });
  assert.ok(place().left > 4);
  chase.update(car, STEP, { look: 'right' });
  assert.ok(place().left < -4);
  chase.update(car, STEP);
  assert.ok(place().ahead < -5 && camera.position.y > car.y + 1.8, 'behind the car at once');
  // The key picks the free side.
  for (const [offset, way] of [[brands.leftSide.face[150] - 1.4, -1], [1.4 - brands.rightSide.face[150], 1]]) {
    const close = createCar(brands, 300, offset);
    createChase(camera).update(close, STEP, { look: 'side' });
    const left = (camera.position.x - close.x) * Math.cos(close.heading) - (camera.position.z - close.z) * Math.sin(close.heading);
    assert.ok(left * way > 4, `${left}`);
  }
});
