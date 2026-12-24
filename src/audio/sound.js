// Everything you hear. Two volumes, music and effects, feed one limiter.
import { clamp, ease } from '../engine/maths.js';
import { CARS } from '../car/cars.js';
import { ENGINES } from './engines.js';
import { createJukebox } from './jukebox.js';
import { layerMix, rpmOf, tyreMix } from './mix.js';
import { RATE, blowOff, clampRate, crash, engineLoop, kerbLoop, looseLoop, squealLoop, windLoop } from './synth.js';
import clickUrl from './files/click.ogg';
import confirmUrl from './files/confirm.ogg';
import selectUrl from './files/select.ogg';
import houseUrl from './files/synthwave-house-loop.ogg';
import cityUrl from './files/space-city.ogg';
import menuUrl from './files/vintage-menu.ogg';

const EARSHOT = 90; // metres
const VOICES = 4; // opponents heard at once
const MUSIC = { menu: 0.42, race: 0.3, pause: 0.15 };
// Evens out how loud the tracks were made.
const TRACKS = { menu: { url: menuUrl, trim: 1 }, city: { url: cityUrl, trim: 0.8 }, house: { url: houseUrl, trim: 0.89 } };
const RACE_LIST = ['city', 'house', 'house'];

// `volumes` is { music, effects }, each 0 to 1. Nothing is built until the
// first key press or click, because browsers keep pages silent until then.
export function createSound(volumes) {
  // Painted ahead of time, one per idle moment, so the first press doesn't stall.
  const recipes = {
    ...Object.fromEntries(Object.entries(ENGINES).flatMap(([name, engine]) => engine.layers.map((rpm) => [`${name}${rpm}`, () => engineLoop(rpm, engine)]))),
    squeal: squealLoop, gravel: () => looseLoop(420, 3), grass: () => looseLoop(60, 4), kerb: kerbLoop, wind: windLoop, blow: blowOff,
    ...Object.fromEntries([1, 2, 3].map((s) => [`crash${s}`, () => crash(s, 1)])),
    ...Object.fromEntries([4, 5, 6].map((s) => [`bump${s}`, () => crash(s, 0.25)])),
  };
  const samples = {};
  const painted = (name) => (samples[name] ??= recipes[name]());
  Object.keys(recipes).forEach((name, i) => setTimeout(() => painted(name), 300 + i * 60));
  let ctx = null;
  let out;
  let kit;
  let mine;
  let voices = [];
  let muted = false;
  const music = {};
  let jukebox = null;
  let song = 0;
  let lamps = 0;
  let screenNow = 'loading';
  let lastKnock = -1;
  let lastCrackle = -1;

  const buffer = (name) => { const s = painted(name); const b = ctx.createBuffer(1, s.length, RATE); b.copyToChannel(s, 0); return b; };
  const gainNode = (value, to) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };
  const glide = (param, value, time = 0.03) => param.setTargetAtTime(value, ctx.currentTime, time);
  function looping(sound, to) {
    const source = ctx.createBufferSource();
    source.buffer = sound;
    source.loop = true;
    const gain = gainNode(0, to);
    source.connect(gain);
    source.start(0, Math.random() * sound.duration);
    return { source, gain: gain.gain, rate: source.playbackRate };
  }
  function shot(sound, volume, rate = 1, pan = 0) {
    if (!ready() || !sound) return;
    const source = ctx.createBufferSource();
    source.buffer = sound;
    source.playbackRate.value = rate;
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    side.connect(gainNode(volume, out.effects));
    source.connect(side);
    source.start();
  }
  const ready = () => ctx?.state === 'running';

  // An engine that can be swapped for another make's.
  function engineVoice() {
    const side = ctx.createStereoPanner();
    side.connect(out.world);
    const loud = gainNode(0, side);
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.8;
    tone.connect(loud);
    let loops = [];
    let engine = null;
    return {
      pitch: 1, side, loud, squeal: null,
      get engine() { return engine; },
      use(car) {
        const wanted = ENGINES[CARS[car].engine];
        if (wanted === engine) return;
        engine = wanted;
        for (const { source, gain } of loops) { glide(gain, 0, 0.02); source.stop(ctx.currentTime + 0.15); }
        loops = kit.engines[CARS[car].engine].map((b) => looping(b, tone));
      },
      set(revs, throttle, volume, shiftRate = 1) {
        const { layers } = engine;
        const rpm = rpmOf(revs, engine.revs) * this.pitch;
        const mix = layerMix(rpm, layers);
        loops.forEach((l, i) => { glide(l.gain, mix[i]); glide(l.rate, clampRate((rpm / layers[i]) * shiftRate), 0.02); });
        glide(tone.frequency, 500 + 1700 * revs + 5200 * throttle * (0.35 + 0.65 * revs), 0.05);
        glide(loud.gain, volume, 0.04);
      },
    };
  }

  function build() {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.18;
    const master = gainNode(muted ? 0 : 1, ctx.destination);
    limiter.connect(master);
    const effects = gainNode(volumes.effects ** 2, limiter);
    out = { master, effects, world: gainNode(0, effects), music: gainNode(volumes.music ** 2, limiter) };
    kit = {
      engines: Object.fromEntries(Object.entries(ENGINES).map(([name, { layers }]) => [name, layers.map((rpm) => buffer(`${name}${rpm}`))])),
      ...Object.fromEntries(['squeal', 'gravel', 'grass', 'kerb', 'wind', 'blow'].map((name) => [name, buffer(name)])),
      crash: [1, 2, 3].map((s) => buffer(`crash${s}`)), bump: [4, 5, 6].map((s) => buffer(`bump${s}`)),
    };
    mine = { engine: engineVoice(), boost: 0, last: { throttle: 0, gear: 1 } };
    for (const name of ['squeal', 'gravel', 'grass', 'kerb', 'wind']) mine[name] = looping(kit[name], out.world);
    const whistle = ctx.createOscillator();
    mine.whistle = { rate: whistle.frequency, gain: gainNode(0, out.world) };
    whistle.connect(mine.whistle.gain);
    whistle.start();
    voices = Array.from({ length: VOICES }, () => {
      const voice = engineVoice();
      voice.squeal = looping(kit.squeal, voice.side);
      voice.entry = null;
      return voice;
    });
    for (const [name, url] of Object.entries({ click: clickUrl, select: selectUrl, confirm: confirmUrl })) {
      fetch(url).then((r) => r.arrayBuffer()).then((d) => ctx.decodeAudioData(d)).then((b) => { kit[name] = b; }).catch(() => { /* a menu click is no loss */ });
    }
    for (const [name, { url, trim }] of Object.entries(TRACKS)) {
      const player = new Audio();
      player.preload = 'none';
      player.src = url;
      player.loop = name === 'menu';
      const fader = gainNode(0, out.music);
      ctx.createMediaElementSource(player).connect(fader);
      player.onended = () => { if (jukebox.playing === name) { song += 1; jukebox.finished(); pickSong(); } };
      music[name] = { player, fader, trim };
    }
    jukebox = createJukebox(Object.fromEntries(Object.entries(music).map(([name, { player }]) => [name, player])), (name) => glide(music[name].fader.gain, 0, 0.25));
  }

  function pickSong() {
    if (!ctx) return;
    const racing = screenNow === 'drive' || screenNow === 'pause';
    const name = racing ? RACE_LIST[song % RACE_LIST.length] : 'menu';
    const loud = screenNow === 'pause' ? MUSIC.pause : racing ? MUSIC.race : MUSIC.menu;
    jukebox.play(name, { fromTop: racing });
    glide(music[name].fader.gain, loud * music[name].trim, 0.4);
  }

  // Call on any key press or click.
  function wake() {
    if (typeof AudioContext === 'undefined' || document.hidden) return;
    if (!ctx) build();
    if (ctx.state !== 'running') ctx.resume().then(pickSong).catch(() => { /* still not allowed: the next press tries again */ });
    else if (!jukebox.playing) pickSong();
  }

  function tone(hz, length, volume, shape = 'square', delay = 0) {
    if (!ready()) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = shape;
    osc.frequency.value = hz;
    const soft = ctx.createBiquadFilter();
    soft.frequency.value = 3200;
    const g = gainNode(0, out.effects);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.008);
    g.gain.setValueAtTime(volume, t + length * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0005, t + length);
    osc.connect(soft).connect(g);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  function updateMine({ car, who, input }, dt) {
    const { throttle } = input;
    const { last } = mine;
    const revs = car.revs;
    mine.engine.use(who.car);
    const { turbo } = mine.engine.engine;
    mine.boost += ((turbo && throttle > 0.3 ? throttle * clamp((revs - 0.3) / 0.4, 0, 1) : 0) - mine.boost) * ease(throttle > 0.3 ? 2.6 : 9, dt);
    if (turbo && throttle < 0.2 && last.throttle >= 0.2 && mine.boost > 0.45) shot(kit.blow, turbo.blow * mine.boost, turbo.pitch);
    if (turbo && car.gear > last.gear && mine.boost > 0.4) shot(kit.blow, 0.4 * turbo.blow * mine.boost, 1.35 * turbo.pitch);
    last.throttle = throttle;
    last.gear = car.gear;
    mine.engine.set(revs, car.shifting ? 0.1 : throttle, (car.shifting ? 0.3 : 0.42 + 0.42 * throttle) * (0.75 + 0.25 * revs));
    glide(mine.whistle.rate, 2300 + 4300 * mine.boost * (0.6 + 0.4 * revs), 0.06);
    glide(mine.whistle.gain.gain, (turbo?.whistle ?? 0) * mine.boost ** 2, 0.06);
    const tyres = tyreMix(car, input);
    const speed = Math.abs(car.speed);
    glide(mine.squeal.gain, 0.5 * tyres.squeal ** 0.8);
    glide(mine.squeal.rate, 0.86 + 0.2 * tyres.squeal + speed * 0.0016, 0.06);
    glide(mine.gravel.gain, 0.95 * tyres.gravel);
    glide(mine.gravel.rate, clampRate(0.6 + speed / 45), 0.06);
    glide(mine.grass.gain, 0.7 * tyres.grass);
    glide(mine.grass.rate, clampRate(0.5 + speed / 55), 0.06);
    glide(mine.kerb.gain, 0.7 * tyres.kerb);
    glide(mine.kerb.rate, clampRate(speed / 10), 0.04);
    glide(mine.wind.gain, 0.5 * tyres.wind);
    glide(mine.wind.rate, 0.8 + speed / 110, 0.1);
  }

  function updateOthers(race, camera) {
    const e = camera.matrixWorld.elements; // its first column points right
    const near = race.entries.filter((r) => !r.player)
      .map((entry) => ({ entry, d: Math.hypot(entry.car.x - e[12], entry.car.z - e[14]) }))
      .filter((r) => r.d < EARSHOT).sort((a, b) => a.d - b.d).slice(0, VOICES);
    // Cars keep the voice they had, so the sound doesn't jump between them.
    for (const v of voices) if (!near.some((r) => r.entry === v.entry)) { v.entry = null; }
    for (const r of near) {
      if (voices.some((v) => v.entry === r.entry)) continue;
      const free = voices.find((v) => !v.entry);
      if (free) { free.entry = r.entry; free.use(r.entry.who.car); free.pitch = 0.93 + (Number(r.entry.who.number) % 7) * 0.022; }
    }
    const me = race.player.car;
    for (const v of voices) {
      if (!v.entry) { glide(v.loud.gain, 0, 0.06); glide(v.squeal.gain, 0, 0.06); continue; }
      const { car, input } = v.entry;
      const dx = car.x - e[12];
      const dz = car.z - e[14];
      const d = Math.max(Math.hypot(dx, dz), 1);
      const away = ((Math.sin(car.travel) * car.speed - Math.sin(me.travel) * me.speed) * dx + (Math.cos(car.travel) * car.speed - Math.cos(me.travel) * me.speed) * dz) / d;
      const volume = (1 / (1 + (d / 9) ** 1.5)) * clamp((EARSHOT - d) / 25, 0, 1);
      glide(v.side.pan, clamp(((dx * e[0] + dz * e[2]) / d) * 0.85, -0.85, 0.85), 0.05);
      v.set(car.revs, car.shifting ? 0.1 : input.throttle, volume * (0.4 + 0.3 * input.throttle), clamp(1 - away / 200, 0.75, 1.3));
      glide(v.squeal.gain, 0.35 * volume * tyreMix(car, input).squeal);
    }
  }

  return {
    wake,
    // Once per frame.
    update({ screen, race, camera }, dt) {
      if (screen !== screenNow) {
        if (screen === 'drive' && screenNow !== 'pause') lamps = 0;
        screenNow = screen;
        if (ready()) pickSong();
      }
      if (!ready()) return;
      // Behind the menus the race is only a murmur, and paused it is silent.
      glide(out.world.gain, { drive: 0.8, title: 0.12, choose: 0.12, results: 0.2 }[screen] ?? 0, 0.08);
      if (screen === 'pause') return;
      updateMine(race.player, dt);
      updateOthers(race, camera);
      if (screen === 'drive' && race.lights > lamps) tone(440, 0.22, 0.16);
      lamps = race.lights;
    },
    // Once per physics step, since a knock only lasts for one.
    knock(car) {
      const force = Math.max(car.hit, car.bump * 1.1, car.landed * 5);
      if (force < 1.2 || !ready() || ctx.currentTime - lastKnock < 0.09) return;
      lastKnock = ctx.currentTime;
      const pick = Math.floor(Math.random() * 3);
      const pan = car.landed ? 0 : clamp(-(car.hit ? car.hitSide : car.bumpSide) * 0.5, -0.5, 0.5);
      if (force > 6) shot(kit.crash[pick], clamp(force / 20, 0.3, 0.9), 0.85 + Math.random() * 0.3, pan);
      else shot(kit.bump[pick], clamp(force / 9, 0.15, 0.6), 0.8 + Math.random() * 0.4, pan);
    },
    // The exhaust spitting fire.
    pop() {
      if (!ready() || ctx.currentTime - lastCrackle < 0.07) return;
      lastCrackle = ctx.currentTime;
      shot(kit.bump[Math.floor(Math.random() * 3)], 0.14 + Math.random() * 0.12, 1.5 + Math.random());
    },
    go() { tone(880, 0.6, 0.2); },
    cheer() { [523, 659, 784, 1047].forEach((hz, i) => tone(hz, 0.26 + (i === 3 ? 0.3 : 0), 0.13, 'sawtooth', i * 0.09)); },
    ui(name) { shot(kit?.[name], 0.5); },
    newRace() { song = Math.floor(Math.random() * 2); },
    setVolume(which, value) { volumes[which] = value; if (ctx) glide(out[which].gain, value ** 2, 0.03); },
    mute() { muted = !muted; if (ctx) glide(out.master.gain, muted ? 0 : 1, 0.03); return muted; },
    sleep(hidden) {
      if (!ctx) return;
      if (hidden) { ctx.suspend(); jukebox.sleep(true); } else ctx.resume().then(() => jukebox.sleep(false)).catch(() => { /* the next press wakes it */ });
    },
    get state() { return { context: ctx?.state ?? 'none', playing: jukebox?.playing ?? null, heard: jukebox?.heard ?? false, song, muted, voices: voices.filter((v) => v.entry).length }; },
    get graph() { return { ctx, out, mine, music }; },
  };
}
