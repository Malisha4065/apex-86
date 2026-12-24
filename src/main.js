import * as THREE from 'three';
import { CIRCUITS } from './tracks/circuits.js';
import { createTrack } from './tracks/track.js';
import { createStepper } from './engine/loop.js';
import { placeCar } from './car/physics.js';
import { CARS } from './car/cars.js';
import { createAutopilot } from './car/autopilot.js';
import { createCarModel, createFleet } from './car/model.js';
import { createCarVisual } from './car/visual.js';
import { createEffects } from './car/effects.js';
import { createCircuit } from './world/circuit.js';
import { createScenery } from './world/scenery.js';
import { createSky, createSurroundings } from './world/sky.js';
import { LOOKS } from './world/looks.js';
import { groundTexture } from './world/textures.js';
import { createChase } from './game/camera.js';
import { createChooser } from './game/chooser.js';
import { createHud } from './game/hud.js';
import { createInput } from './game/input.js';
import { createStore } from './game/store.js';
import { LIVERIES } from './race/liveries.js';
import { FIELD, LEVELS, YOU, createRace } from './race/race.js';
import { createSound } from './audio/sound.js';
import { createResolution } from './engine/resolution.js';

const canvas = document.getElementById('view');
const loading = document.getElementById('loading');
// Lets the loading text appear before some heavy work starts.
const nextPaint = () => new Promise((done) => { requestAnimationFrame(() => setTimeout(done)); });
// Reading `localStorage` is itself an error where a browser blocks it.
const storage = (() => { try { return localStorage; } catch { return null; } })();
const store = createStore(storage, { cars: CARS, circuits: CIRCUITS, levels: LEVELS });

// `data` is the track data for the circuit in `choice`.
function start(choice, data) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#fff', 1, 2);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.25, 2600);
  scene.add(camera);

  const sky = createSky();
  scene.add(sky);
  const sunDirection = new THREE.Vector3();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 60 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  const shade = new THREE.HemisphereLight();
  scene.add(sun, sun.target, shade);
  // The cars' paint reflects the same sky.
  const skyScene = new THREE.Scene();
  const reflected = createSky();
  skyScene.add(reflected, createSurroundings());
  const reflections = new THREE.PMREMGenerator(renderer);
  let mirror = null;
  const reflectIn = (root) => root.traverse(({ material }) => { for (const m of [material ?? []].flat()) if (m.envMap) m.envMap = mirror.texture; });
  // Sets the time of day.
  function light(look) {
    sky.userData.setLook(look);
    reflected.userData.setLook(look);
    renderer.toneMappingExposure = look.exposure;
    scene.fog.color.set(look.haze.colour);
    Object.assign(scene.fog, { near: look.haze.from, far: look.haze.to });
    sunDirection.set(...look.sun.from).normalize();
    sun.color.set(look.sun.colour);
    sun.intensity = look.sun.power;
    shade.color.set(look.shade.sky);
    shade.groundColor.set(look.shade.ground);
    shade.intensity = look.shade.power;
    const old = mirror;
    mirror = reflections.fromScene(skyScene, 0.02);
    old?.dispose();
  }
  light(LOOKS[choice.circuit]);

  const ground = new THREE.MeshLambertMaterial({ map: groundTexture(), vertexColors: true });
  // One set of opponent cars is kept, and handed to the drivers of each race.
  const fleet = createFleet(mirror.texture, FIELD.map(({ car, number }) => ({ car, number, livery: LIVERIES[number] })));
  scene.add(fleet.group);
  const rivals = FIELD.map((who, n) => ({ who, visual: createCarVisual(fleet.models[n]) }));
  const effects = createEffects(scene, camera);
  const chase = createChase(camera);
  const hud = createHud();
  const volumes = store.volumes();
  const sound = createSound(volumes);

  const STILL = { steer: 0, throttle: 0, brake: 0, handbrake: false };
  const SHOW = { skill: 0.93, bold: 0.6, nerve: 1, seed: 9 };
  let track;
  let scenery;
  let circuit;
  let built = null; // the id of the circuit in the scene
  let model;
  let visual;
  let screen = 'loading';
  let versus = true;
  let race;
  let level = store.level();
  let clock = 0;
  let wrongWay = 0;
  let snap = true;
  let placed = { now: 0, since: 0, told: 0 };
  let refresh = 0;

  const garage = {};
  // Swaps the whole world for another circuit.
  function build(id, data) {
    const look = LOOKS[id];
    if (track) {
      light(look);
      reflectIn(fleet.group);
      for (const { model: made } of Object.values(garage)) reflectIn(made.root);
    }
    for (const old of [circuit, scenery]) {
      if (!old) continue;
      scene.remove(old);
      old.traverse((part) => {
        if (part.isInstancedMesh) part.dispose();
        part.geometry?.dispose();
        for (const material of [part.material ?? []].flat()) if (material !== ground) { material.map?.dispose(); material.dispose(); }
      });
    }
    track = createTrack(data);
    scenery = createScenery(track, ground, look);
    circuit = createCircuit(track, ground, look);
    scene.add(circuit, scenery);
    hud.setTrack(track);
    effects.setTrack(track);
    built = id;
  }
  // Puts you in the car you chose. Cars stay in the garage once made.
  function takeCar(id) {
    if (model) scene.remove(model.root);
    if (!garage[id]) {
      const made = createCarModel(mirror.texture, { car: id, number: YOU.number, livery: LIVERIES[YOU.number] });
      garage[id] = { model: made, visual: createCarVisual(made) };
    }
    ({ model, visual } = garage[id]);
    scene.add(model.root);
  }
  // Runs `then` on the chosen circuit, building it first if it isn't there yet.
  async function onCircuit(then) {
    const id = choice.circuit;
    if (id !== built) {
      loading.textContent = `Building ${CIRCUITS[id].name}…`;
      show('loading');
      try {
        const data = await CIRCUITS[id].load();
        await nextPaint();
        build(id, data);
      } catch (error) {
        console.error(error);
        choice.circuit = built;
        store.keepChoice(choice);
        openChooser();
        chooser.problem(`${CIRCUITS[id].name} could not be loaded. Check your connection and try again.`);
        return;
      }
    }
    then();
  }

  function show(name) { screen = name; hud.screen(name); if (name !== 'drive') input.release(); }
  function newRace(options) {
    race = createRace(track, { best: store.best(built, choice.car), seed: Math.floor(Math.random() * 1e6), level, car: choice.car, ...options });
    for (const e of race.entries) e.colour = LIVERIES[e.who.number].style === 'split' ? LIVERIES[e.who.number].stripes[0] : LIVERIES[e.who.number].base;
    for (const rival of rivals) { rival.entry = race.entries.find((e) => e.who === rival.who); rival.visual.reset(); }
    fleet.group.visible = race.entries.length > 1;
    visual.reset();
    effects.reset();
    hud.hush();
    sound.newRace();
    placed = { now: race.player.place, since: 0, told: race.player.place };
    wrongWay = 0;
    snap = true;
  }
  function drive(withRivals = versus) {
    versus = withRivals;
    if (versus) newRace({ laps: CIRCUITS[built].laps });
    else { newRace({ laps: Infinity, field: [], rolling: true }); hud.say('GO!', clock, 1.4, 'good'); sound.go(); }
    show('drive');
    document.activeElement?.blur();
  }
  // The menus have a race going on behind them.
  const demo = () => newRace({ laps: Infinity, rolling: true });
  function toTitle() {
    demo();
    document.getElementById('where').textContent = `${CARS[choice.car].name} · ${CIRCUITS[choice.circuit].name} · ${CIRCUITS[choice.circuit].laps} laps · ${FIELD.length + 1} cars`;
    show('title');
    document.getElementById('drive').focus();
  }
  const chooser = createChooser({
    cars: CARS, circuits: CIRCUITS, choice, bestLap: store.best,
    onPick(kind, id) { store.keepChoice(choice); if (kind === 'car') { takeCar(id); demo(); } },
  });
  function openChooser() { show('choose'); chooser.open(); }
  function pause() { show('pause'); document.getElementById('resume').focus(); }
  function resume() { show('drive'); document.activeElement?.blur(); }
  function backOnTrack() {
    const { car } = race.player;
    if (race.state === 'lights') return;
    // Pick the lane with the most space around it.
    const space = (lane) => Math.min(...race.entries.filter((e) => !e.player).map((e) => Math.hypot(
      track.x[car.spot.i] + track.tz[car.spot.i] * lane - e.car.x, track.z[car.spot.i] - track.tx[car.spot.i] * lane - e.car.z)), 99);
    placeCar(car, car.spot.s, [0, 3, -3].reduce((a, b) => (space(b) > space(a) + 1 ? b : a)));
    visual.reset();
    effects.reset();
    snap = true;
  }

  const input = createInput((tap) => {
    if (tap === 'start') { if (['title', 'choose', 'results'].includes(screen)) onCircuit(() => drive(true)); else if (screen === 'pause') resume(); }
    else if (tap === 'pause') { if (screen === 'drive') pause(); else if (screen === 'pause') resume(); else if (screen === 'choose') onCircuit(toTitle); }
    else if (tap === 'camera' && screen === 'title') openChooser();
    else if (tap === 'camera' && screen === 'drive') { hud.say(chase.next(), clock, 0.8); snap = true; }
    else if (tap === 'reset' && screen === 'drive') backOnTrack();
    else if (tap === 'reset' && screen === 'choose') onCircuit(toTitle);
    else if (['up', 'down', 'left', 'right'].includes(tap)) { if (screen === 'choose') chooser.move(tap); }
    else if (tap === 'mute') hud.say(sound.mute() ? 'SOUND OFF' : 'SOUND ON', clock, 0.9);
  }, () => screen === 'drive');
  const click = (id, action) => { document.getElementById(id).onclick = action; };
  click('drive', () => drive(true));
  click('trial', () => drive(false));
  click('change', openChooser);
  click('go-race', () => onCircuit(() => drive(true)));
  click('go-trial', () => onCircuit(() => drive(false)));
  click('go-back', () => onCircuit(toTitle));
  click('resume', resume);
  click('restart', () => drive());
  click('quit', toTitle);
  click('again', () => drive(true));
  click('leave', toTitle);
  for (const choice of document.querySelectorAll('[name="level"]')) {
    choice.checked = choice.value === level;
    choice.onchange = () => { level = choice.value; store.keepLevel(level); };
  }
  for (const slider of document.querySelectorAll('[data-volume]')) {
    const which = slider.dataset.volume;
    slider.value = volumes[which] * 100;
    slider.oninput = () => {
      sound.setVolume(which, slider.value / 100);
      for (const twin of document.querySelectorAll(`[data-volume="${which}"]`)) twin.value = slider.value;
    };
    slider.onchange = () => { store.keepVolumes(volumes); if (which === 'effects') sound.ui('select'); };
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'drive') pause(); sound.sleep(document.hidden); });
  // Browsers keep a page silent until the first key press or click.
  for (const name of ['pointerdown', 'keydown']) addEventListener(name, sound.wake, true);
  document.addEventListener('click', ({ target }) => { if (target.closest('button')) sound.ui('click'); });
  document.addEventListener('change', ({ target }) => { if (target.type === 'radio') sound.ui('select'); });

  function step(dt, forced) {
    if (screen === 'pause') return;
    clock += dt;
    const me = race.player;
    const { car, laps } = me;
    const driving = screen === 'drive';
    const controls = driving ? forced ?? input.read(car.speed, dt) : STILL;
    race.update(controls, dt, driving ? null : SHOW);
    const popped = visual.update(car, me.input, dt);
    effects.update(car, me.input, dt);
    if (!driving) return;
    sound.knock(car);
    if (popped) sound.pop();

    if (race.started && versus) { hud.say('GO!', clock, 1.2, 'good'); sound.go(); }
    if (me.lapped) {
      if (laps.isBest) { store.keepBest(built, choice.car, laps.best); sound.ui('confirm'); }
      if (versus && laps.lap === race.laps) hud.say('FINAL LAP', clock, 2.4, 'good');
      else if (!versus || laps.isBest) hud.say(laps.isBest ? 'BEST LAP!' : 'LAP DONE', clock, 2.4, laps.isBest ? 'good' : '');
    }
    if (me.justFinished) {
      hud.hush();
      show('results');
      if (me.place <= 3) sound.cheer();
      refresh = 0;
      document.getElementById('again').focus();
      return;
    }
    // Call out a place gained, once it has held for a moment.
    if (me.place !== placed.now) { placed.now = me.place; placed.since = clock; }
    if (placed.now !== placed.told && clock - placed.since > 0.8) {
      if (placed.now < placed.told && race.clock > 6) hud.say(`${hud.ordinal(placed.now)}!`, clock, 0.9, 'good');
      placed.told = placed.now;
    }
    const facing = Math.sin(car.travel) * car.spot.tx + Math.cos(car.travel) * car.spot.tz;
    wrongWay = car.speed > 6 && facing < -0.3 ? wrongWay + dt : 0;
    if (wrongWay > 1) { hud.say('WRONG WAY', clock, 0.9, 'bad'); wrongWay = 0.3; }
  }

  function frame(dt) {
    const { car, laps } = race.player;
    const moving = screen !== 'pause';
    if (screen !== 'drive' && screen !== 'pause') chase.showOff(car, dt, screen === 'choose' ? 1.7 : 0);
    else chase.update(car, moving ? dt : 0, { snap });
    snap = false;
    if (moving) {
      const calm = Math.min(dt, 1 / 30);
      for (const { entry, visual: look } of rivals) {
        if (!entry) continue;
        look.update(entry.car, entry.input, calm);
        const near = Math.hypot(entry.car.x - camera.position.x, entry.car.z - camera.position.z) < 120;
        if (near) effects.update(entry.car, entry.input, calm, 0.4);
      }
      effects.frame(car, dt, screen === 'drive');
    }
    if (fleet.group.visible) fleet.sync(camera);
    circuit.userData.setLights(race.lights);
    sun.target.position.set(car.x, car.y, car.z);
    sun.position.copy(sun.target.position).addScaledVector(sunDirection, 30);
    scenery.userData.update(camera.position, clock);
    effects.resize(renderer.domElement.height, camera.fov);
    if (screen === 'drive' || screen === 'pause') { hud.update(car, laps, clock, race); hud.lights(race.lights); }
    if (screen === 'results' && (refresh -= dt) <= 0) { refresh = 0.5; hud.results(race); }
    renderer.render(scene, camera);
    sound.update({ screen, race, camera }, dt);
  }

  const resolution = createResolution(renderer, camera);
  const advance = createStepper((dt) => step(dt));
  build(choice.circuit, data);
  takeCar(choice.car);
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
      renderer, camera, scene, resolution, sound, drive, pause, toTitle,
      get track() { return track; }, get race() { return race; }, get car() { return race.player.car; }, get laps() { return race.player.laps; }, get screen() { return screen; },
      run(seconds, controls) {
        const auto = createAutopilot(track);
        for (let n = 0; n < seconds * 120; n += 1) {
          step(1 / 120, controls ?? { ...auto(race.player.car) });
          if (n % 2) frame(1 / 60);
        }
        frame(1 / 60);
      },
    };
  }
}

function fail(error, text) {
  console.error(error);
  document.body.dataset.screen = 'error';
  const message = document.getElementById('error');
  message.textContent = text;
  message.hidden = false;
}

const choice = store.choice();
const { name, load } = CIRCUITS[choice.circuit];
loading.textContent = `Building ${name}…`;
load().then(async (data) => {
  await nextPaint();
  try { start(choice, data); } catch (error) { fail(error, 'Apex 86 could not start. It needs WebGL: turn on hardware acceleration in your browser, then reload.'); }
}, (error) => fail(error, `${name} could not be loaded. Check your connection, then reload.`));
