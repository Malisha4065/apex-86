// The race: grid, start lights, running order, slipstream and finish. No
// graphics here, so whole races can be run in the tests.
import { CARS } from '../car/cars.js';
import { createCar, stepCar } from '../car/physics.js';
import { clamp, createRandom } from '../engine/maths.js';
import { createLaps } from '../game/laps.js';
import { comeBack } from './comeback.js';
import { resolveContact } from './contact.js';
import { createDriver } from './driver.js';
import { createPace } from './pace.js';

const LIGHT_GAP = 0.75;
const HOLD = { throttle: 0, brake: 0, steer: 0, handbrake: false };

// Quickest first. Made-up drivers, each with a style and a car of their own.
export const FIELD = [
  { name: 'Rita Falcone', short: 'FAL', number: '1', car: 'veltrano-v8', skill: 1.0, bold: 0.75, nerve: 0.9 },
  { name: 'Sven Holt', short: 'HOL', number: '7', car: 'kessler-k3', skill: 0.985, bold: 0.45, nerve: 0.95 },
  { name: 'Dex Marlowe', short: 'MAR', number: '22', car: 'falkner-t9', skill: 0.97, bold: 1, nerve: 0.45 },
  { name: 'Kenji Mori', short: 'MOR', number: '34', car: 'hayasei-rz6', skill: 0.955, bold: 0.6, nerve: 0.8 },
  { name: 'Bea Thorne', short: 'THO', number: '11', car: 'brenner-s23', skill: 0.94, bold: 0.85, nerve: 0.65 },
  { name: 'Lou Castell', short: 'CAS', number: '58', car: 'hayasei-rz6', skill: 0.928, bold: 0.3, nerve: 0.75 },
  { name: 'Mika Ranta', short: 'RAN', number: '40', car: 'veltrano-v8', skill: 0.915, bold: 0.9, nerve: 0.4 },
  { name: 'Tomas Vidal', short: 'VID', number: '15', car: 'brenner-s23', skill: 0.9, bold: 0.5, nerve: 0.6 },
  { name: 'Gus Pellew', short: 'PEL', number: '63', car: 'kessler-k3', skill: 0.885, bold: 0.35, nerve: 0.5 },
];
// How hard the others drive. Their cars are always the same as yours.
export const LEVELS = { easy: 0.895, normal: 0.945, hard: 1 };
export const YOU = { name: 'You', short: 'YOU', number: '86', player: true };

export const gridSpot = (track, place) => ({ s: track.length - 8.6 - place * 8, offset: place % 2 ? -2.4 : 2.4 });

const paces = new WeakMap();
export function createRace(track, { laps = 3, best = null, seed = 1, field = FIELD, level = 'normal', rolling = false, car: yours = 'kessler-k3' } = {}) {
  if (!paces.has(track)) paces.set(track, {});
  const known = paces.get(track);
  const paceFor = (id) => (known[id] ??= createPace(track, CARS[id].handling));
  const random = createRandom(seed);
  // Shuffle the grid slightly, so no two races start the same. You start last.
  const grid = field.map((who) => ({ who, at: who.skill + (random() - 0.5) * 0.035 })).sort((a, b) => b.at - a.at).map((g) => g.who);
  const entries = [...grid, { ...YOU, car: yours }].map((who, place) => {
    const { s, offset } = gridSpot(track, place);
    const car = createCar(track, s, offset, CARS[who.car]);
    return {
      who, car, player: Boolean(who.player), grid: place + 1, place: place + 1, input: HOLD,
      laps: createLaps(track.length, car.spot.s, who.player ? best : null),
      driver: who.player ? null : createDriver(track, paceFor(who.car), { ...who, skill: who.skill * LEVELS[level], seed: seed * 97 + place * 13 }),
      time: null, stuck: 0, sand: false, home: s - track.length, canReturn: false, justFinished: false, lapped: false,
    };
  });
  const player = entries.at(-1);
  const cars = entries.map((e) => e.car);
  const race = {
    entries, player, laps, order: [...entries], state: rolling ? 'racing' : 'lights', lights: 0,
    clock: rolling ? 0 : -(LIGHT_GAP * 6 + 0.5 + random() * 0.9), hardest: 0, contacts: 0, passes: 0,
  };
  const nearby = entries.map(() => []);

  function lookAround() {
    entries.forEach((e, n) => {
      const list = nearby[n];
      list.length = 0;
      let tow = 0;
      for (const other of entries) {
        if (other === e) continue;
        // Distance along the track, whichever lap each car is on.
        let ahead = other.car.spot.s - e.car.spot.s;
        if (ahead > track.length / 2) ahead -= track.length;
        if (ahead < -track.length / 2) ahead += track.length;
        if (ahead > 90 || ahead < -30) continue;
        list.push({ car: other.car, ahead, player: other.player });
        const beside = Math.abs(other.car.spot.offset - e.car.spot.offset);
        if (ahead > 3.5 && ahead < 34 && beside < 2.2 && other.car.speed > 25) tow = Math.max(tow, (1 - beside / 2.2) * (1 - (ahead - 3.5) / 34) * 1.4);
      }
      e.car.tow += (clamp(tow, 0, 1) - e.car.tow) * 0.02;
    });
  }

  // Gently keeps the field together: leaders ease off a touch when you're far
  // behind, and chasers push a little when you're far ahead. It only changes
  // how hard they try, never what their cars can do.
  const trimFor = (e) => {
    const gap = e.laps.distance - player.laps.distance;
    return 1 - clamp(gap / 240, -0.4, 1) * 0.075;
  };

  function sort() {
    race.order.sort((a, b) => {
      if (a.time !== null || b.time !== null) return (a.time ?? Infinity) - (b.time ?? Infinity);
      return b.laps.distance - a.laps.distance;
    });
    race.order.forEach((e, n) => { if (e.place > n + 1 && race.clock > 5) race.passes += 1; e.place = n + 1; });
  }

  // Notices when a car has been in the sand or can't get away by itself.
  function watch(e, dt, computer) {
    const { car } = e;
    const off = car.surface === 'grass' || car.surface === 'gravel';
    if (car.surface === 'gravel') e.sand = true;
    else if (!off) e.sand = false;
    // How far it got on the road: it never comes back further ahead than this.
    if (!off) e.home = e.laps.distance;
    const facing = Math.cos(car.heading - Math.atan2(car.spot.tx, car.spot.tz));
    const still = computer ? car.speed < 3 : Math.abs(car.speed) < 3 && (off || e.input.throttle > 0.5);
    e.stuck = still || facing < 0 ? e.stuck + dt : 0;
    e.canReturn = e.time === null && (e.sand || e.stuck > 2);
    if (computer && e.stuck > 3) putBack(e);
  }
  function putBack(e) {
    comeBack(e, Math.min(e.home, e.laps.distance), entries, track, paceFor(e.who.car));
    (e.driver ?? e.auto)?.reset();
    Object.assign(e, { stuck: 0, sand: false, canReturn: false });
  }
  // Puts you back on the road, if you have been in the sand or are stuck.
  race.comeBack = () => {
    if (race.state === 'lights' || !player.canReturn) return false;
    putBack(player);
    return true;
  };

  race.update = (controls, dt, autoPlayer = null) => {
    race.clock += dt;
    if (race.state === 'lights') {
      race.lights = clamp(Math.floor((race.clock + LIGHT_GAP * 6 + 0.5) / LIGHT_GAP), 0, 5);
      if (race.clock >= 0) { race.state = 'racing'; race.lights = 0; race.started = true; }
      // Held on the grid, but you can rev.
      const { car } = player;
      car.revs += (0.16 + controls.throttle * 0.72 - car.revs) * Math.min(1, dt * 9);
      player.input = controls;
      return;
    }
    race.started = race.clock < dt * 1.5 && !rolling;
    lookAround();
    entries.forEach((e, n) => {
      if (e.player && !autoPlayer && e.time === null) e.input = controls;
      else {
        const driver = e.driver ?? (e.auto ??= createDriver(track, paceFor(yours), autoPlayer ?? { skill: 0.86, bold: 0.2, nerve: 1, seed: 5 }));
        e.input = driver.drive(e.car, nearby[n], { trim: e.time !== null ? 0.72 : e.player ? 1 : trimFor(e), sinceStart: rolling ? 99 : race.clock }, dt);
      }
      stepCar(e.car, e.input, dt);
    });
    race.hardest = resolveContact(cars);
    if (race.hardest > 1.5) race.contacts += 1;

    for (const e of entries) {
      e.lapped = e.laps.update(e.car.spot.s, dt);
      e.justFinished = false;
      if (e.lapped && e.laps.finished === laps && e.time === null) { e.time = race.clock - e.laps.current; e.justFinished = true; }
      watch(e, dt, !e.player || autoPlayer || e.time !== null);
    }
    sort();
    if (player.time !== null) race.state = 'finished';
  };
  return race;
}
