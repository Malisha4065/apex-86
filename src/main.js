import * as THREE from 'three';
import { createStepper } from './engine/loop.js';

const canvas = document.getElementById('view');

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#ff8a5c');
  scene.fog = new THREE.Fog('#ff8a5c', 40, 220);
  scene.add(new THREE.HemisphereLight('#ffe2c4', '#4b2a63', 3));
  scene.add(new THREE.GridHelper(600, 120, '#ff4fa3', '#5b2f86'));

  const block = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 1.2, 4.3),
    new THREE.MeshStandardMaterial({ color: '#e8322f' }),
  );
  block.position.y = 0.6;
  scene.add(block);

  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
  camera.position.set(4, 3, 8);
  camera.lookAt(0, 0.6, 0);

  const advance = createStepper((dt) => { block.rotation.y += dt * 0.6; });

  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    advance((now - last) / 1000);
    last = now;
    renderer.render(scene, camera);
  });
}

try {
  start();
} catch (error) {
  console.error(error);
  const message = document.getElementById('error');
  message.textContent = 'Apex 86 needs WebGL. Turn on hardware acceleration in your browser and reload.';
  message.hidden = false;
}
