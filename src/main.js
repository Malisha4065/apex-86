import * as THREE from 'three';
import brandsHatch from './tracks/brands-hatch.json';
import { createTrack } from './tracks/track.js';
import { createStepper } from './engine/loop.js';
import { createCar, placeCar, stepCar } from './car/physics.js';
import { createAutopilot } from './car/autopilot.js';
import { createCarModel } from './car/model.js';
import { createCarVisual } from './car/visual.js';
import { createEffects } from './car/effects.js';
import { createCircuit } from './world/circuit.js';
import { createScenery } from './world/scenery.js';
import { createSky } from './world/sky.js';
import { PALETTE, SUN } from './world/palette.js';
import { groundTexture } from './world/textures.js';
import { createChase } from './game/camera.js';
import { createHud } from './game/hud.js';
import { createInput } from './game/input.js';
import { createLaps } from './game/laps.js';
import { createResolution } from './engine/resolution.js';

const canvas = document.getElementById('view');
const BEST = 'apex-86.best.brands-hatch';
const store = {
  read() { try { return Number(localStorage.getItem(BEST)) || null; } catch { return null; } },
  write(v) { try { localStorage.setItem(BEST, String(v)); } catch { /* private window: the best lap just isn't kept */ } },
};

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#f0b8a0', 260, 1500);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.25, 2600);
  scene.add(camera);

  // The car's paint reflects the same evening sky.
  const sky = createSky();
  const skyScene = new THREE.Scene();
  skyScene.add(createSky());
  const environment = new THREE.PMREMGenerator(renderer).fromScene(skyScene, 0.02).texture;
  scene.add(sky);

  const sunDirection = new THREE.Vector3(...SUN).normalize();
  const sun = new THREE.DirectionalLight(PALETTE.light, 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 60 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target, new THREE.HemisphereLight(PALETTE.shade, PALETTE.bounce, 2.3));

  const track = createTrack(brandsHatch);
  const ground = new THREE.MeshLambertMaterial({ map: groundTexture(), vertexColors: true });
  const scenery = createScenery(track, ground);
  scene.add(createCircuit(track, ground), scenery);

  const GRID = track.length - 46;
  const LANE = 2.4;
  const car = createCar(track, GRID, LANE);
  const model = createCarModel(environment);
  model.root.traverse((o) => { o.receiveShadow = false; });
  scene.add(model.root);
  const visual = createCarVisual(model);
  const effects = createEffects(scene, camera, track);
  const chase = createChase(camera);
  const hud = createHud(track);
  const pilot = createAutopilot(track, { pace: 0.82 });

  let screen = 'title';
  let laps = createLaps(track.length, GRID, store.read());
  let clock = 0;
  let wrongWay = 0;
  let snap = true;

  function show(name) { screen = name; hud.screen(name); }
  function toGrid() {
    placeCar(car, GRID, LANE);
    laps = createLaps(track.length, GRID, store.read());
    visual.reset();
    effects.reset();
    snap = true;
  }
  function drive() { toGrid(); show('drive'); hud.say('GO!', clock, 1.4, 'good'); document.activeElement?.blur(); }
  function toTitle() { placeCar(car, 3500); visual.reset(); effects.reset(); show('title'); document.getElementById('drive').focus(); }
  function pause() { show('pause'); document.getElementById('resume').focus(); }
  function resume() { show('drive'); document.activeElement?.blur(); }

  const input = createInput((tap) => {
    if (tap === 'start' && input.state.device === 'pad') { if (screen === 'title') drive(); else if (screen === 'pause') resume(); }
    else if (tap === 'start' && screen === 'title') drive();
    else if (tap === 'pause') { if (screen === 'drive') pause(); else if (screen === 'pause') resume(); }
    else if (tap === 'camera' && screen === 'drive') { hud.say(chase.next(), clock, 0.8); snap = true; }
    else if (tap === 'reset' && screen === 'drive') { placeCar(car, car.spot.s); visual.reset(); effects.reset(); snap = true; }
  });
  document.getElementById('drive').onclick = drive;
  document.getElementById('resume').onclick = resume;
  document.getElementById('restart').onclick = drive;
  document.getElementById('quit').onclick = toTitle;
  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'drive') pause(); });

  function step(dt, forced) {
    if (screen === 'pause') return;
    clock += dt;
    const controls = forced ?? (screen === 'title' ? pilot(car) : input.read(car.speed, dt));
    stepCar(car, controls, dt);
    visual.update(car, controls, dt);
    effects.update(car, controls, dt);
    if (screen !== 'drive') return;
    if (laps.update(car.spot.s, dt)) {
      if (laps.isBest) store.write(laps.best);
      hud.say(laps.isBest ? 'BEST LAP!' : 'LAP DONE', clock, 2.6, laps.isBest ? 'good' : '');
    }
    const facing = Math.sin(car.travel) * car.spot.tx + Math.cos(car.travel) * car.spot.tz;
    wrongWay = car.speed > 6 && facing < -0.3 ? wrongWay + dt : 0;
    if (wrongWay > 1) { hud.say('WRONG WAY', clock, 0.6, 'bad'); wrongWay = 0.5; }
  }

  function frame(dt) {
    if (screen === 'title') chase.showOff(car, dt);
    else chase.update(car, screen === 'pause' ? 0 : dt, { snap });
    snap = false;
    if (screen !== 'pause') effects.frame(car, dt, screen === 'drive');
    sun.target.position.set(car.x, car.y, car.z);
    sun.position.copy(sun.target.position).addScaledVector(sunDirection, 30);
    scenery.userData.update(camera.position);
    effects.resize(renderer.domElement.height, camera.fov);
    if (screen !== 'title') hud.update(car, laps, clock);
    renderer.render(scene, camera);
  }

  const resolution = createResolution(renderer, camera);
  const advance = createStepper((dt) => step(dt));
  toTitle();
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const gap = (now - last) / 1000;
    const dt = Math.min(gap, 0.1);
    last = now;
    input.poll();
    advance(dt);
    frame(dt);
    resolution.update(gap, screen !== 'pause');
  });

  if (import.meta.env.DEV) {
    // For testing in the console: apex.run(10) drives ten seconds at once.
    window.apex = {
      car, track, renderer, camera, scene, resolution, drive, pause, get laps() { return laps; },
      run(seconds, controls) { const auto = createAutopilot(track); for (let t = 0; t < seconds; t += 1 / 120) { step(1 / 120, controls ?? auto(car)); if (Math.round(t * 120) % 2 === 0) { chase.update(car, 1 / 60); effects.frame(car, 1 / 60, true); } } frame(1 / 60); },
      scenery,
    };
  }
}

// Let the loading text appear before the heavy work starts.
requestAnimationFrame(() => setTimeout(() => {
  try {
    start();
  } catch (error) {
    console.error(error);
    document.body.dataset.screen = 'error';
    const message = document.getElementById('error');
    message.textContent = 'Apex 86 could not start. It needs WebGL: turn on hardware acceleration in your browser, then reload.';
    message.hidden = false;
  }
}));
