// The hills on the horizon, in the shape they really have from the circuit.
// They are painted on a ring that moves with the camera, so they stay far away.
import * as THREE from 'three';
import { clamp, createRandom, lerp } from '../engine/maths.js';

const RADIUS = 9; // drawn behind everything, so the size doesn't matter
const TALLER = [0.9, 1.7, 2.3]; // the far hills are taller than life, as in a painted backdrop
const DOWN = -0.12;
const ROWS = [1, 0.74, 0.45, 0]; // how far up the hill each row of corners sits

export function createSkyline(ridges, look) {
  const positions = [];
  const colours = [];
  const snow = new THREE.Color('#ffffff');
  const haze = new THREE.Color(look.haze.colour);
  const random = createRandom(12);
  const sunAngle = Math.atan2(look.sun.from[0], look.sun.from[2]);
  // Far to near, so nearer hills cover the ones behind.
  for (let layer = ridges.length - 1; layer >= 0; layer -= 1) {
    const angles = ridges[layer];
    const steps = angles.length * 3;
    const base = new THREE.Color(look.ridges[layer]);
    const corners = Array.from({ length: steps }, (_, k) => {
      const i = Math.floor(k / 3);
      const t = (k % 3) / 3;
      const real = lerp(angles[i], angles[(i + 1) % angles.length], t * t * (3 - 2 * t)) / 1000; // the tangent of its angle
      const high = Math.max(real * TALLER[layer], 0.005) * (k % 3 ? 0.9 + random() * 0.18 : 1);
      return ROWS.map((share, row) => {
        const a = ((k + (row && row < 3 ? (random() - 0.5) * 1.1 : 0)) / steps) * Math.PI * 2;
        return { a, h: high * (row && row < 3 ? share + (random() - 0.5) * 0.16 : share), share };
      });
    });
    const tone = new THREE.Color();
    // Each face gets one flat colour: lighter towards the sun, white high up,
    // and lost in the haze at the bottom.
    const face = (...three) => {
      const [p, q] = three;
      const h = (three[0].h + three[1].h + three[2].h) / 3;
      const share = (three[0].share + three[1].share + three[2].share) / 3;
      const lean = clamp(((q.h - p.h) / 0.03) * Math.sign(Math.sin(sunAngle - p.a) || 1), -1, 1);
      tone.copy(base).multiplyScalar(0.94 + lean * 0.1 + random() * 0.14);
      if (look.snow && layer > 0) tone.lerp(snow, clamp((h - 0.13 - random() * 0.05) / 0.03, 0, 0.9));
      tone.lerp(haze, 0.55 * (1 - share) ** 2);
      for (const { a, h: up } of three) {
        positions.push(Math.sin(a) * RADIUS, up * RADIUS, Math.cos(a) * RADIUS);
        colours.push(tone.r, tone.g, tone.b);
      }
    };
    for (let k = 0; k < steps; k += 1) {
      const left = corners[k];
      const right = k + 1 < steps ? corners[k + 1] : corners[0].map((c) => ({ ...c, a: c.a + Math.PI * 2 }));
      for (let row = 0; row < 3; row += 1) {
        if ((k + row) % 2) { face(left[row], right[row], left[row + 1]); face(left[row + 1], right[row + 1], right[row]); }
        else { face(left[row], right[row], right[row + 1]); face(left[row + 1], right[row + 1], left[row]); }
      }
      if (layer) continue;
      const skirt = [[left[3], 0], [right[3], 0], [right[3], 1], [left[3], 0], [right[3], 1], [left[3], 1]];
      for (const [{ a }, low] of skirt) { positions.push(Math.sin(a) * RADIUS, low * DOWN * RADIUS, Math.cos(a) * RADIUS); colours.push(haze.r, haze.g, haze.b); }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthWrite: false });
  // Only the direction counts, and it sits just in front of the sky.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = vec4(mat3(modelViewMatrix) * transformed, 1.0); gl_Position = projectionMatrix * mvPosition; gl_Position.z = gl_Position.w * 0.99998;');
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 11; // after the sky
  mesh.frustumCulled = false;
  return mesh;
}
