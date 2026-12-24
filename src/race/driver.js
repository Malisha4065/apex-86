// One computer driver. It follows the racing line, looks for a way past slower
// cars, leaves room for cars alongside, covers the inside when under attack,
// and now and then gets it wrong. Its car is one the player can drive too.
import { approach, clamp, createRandom, lerp, wrapAngle } from '../engine/maths.js';

const CAR_WIDTH = 2.15; // room to leave between the middles of two cars
const EDGE = 1.15;

export function createDriver(track, pace, { skill = 0.93, bold = 0.5, nerve = 0.7, seed = 1 } = {}) {
  const random = createRandom(seed);
  const input = { steer: 0, throttle: 0, brake: 0, handbrake: false };
  const driver = { input, mistake: null, mistakes: 0, passing: false, defending: false };
  let shift = null; // how far from the racing line we are driving
  let wanted = 0;
  let think = random() * 0.25;
  let pressure = 0;
  let nextCorner = -1;
  let defended = 0;
  let commit = 0;
  const reaction = 0.08 + random() * 0.32;

  const room = (i, offset) => clamp(offset, -(track.right[i] - EDGE), track.left[i] - EDGE);

  // `others` are the nearby cars, as { car, ahead, player }, `ahead` in metres.
  driver.drive = (car, others, { trim = 1, sinceStart = 99 }, dt) => {
    const i = car.spot.i;
    const v = Math.max(car.speed, 0);
    if (shift === null) { shift = car.spot.offset - track.line[i]; wanted = shift; }
    if (sinceStart < reaction) { Object.assign(input, { steer: 0, throttle: 0, brake: 0, handbrake: false }); return input; }

    think -= dt;
    commit -= dt;
    defended -= dt;
    if (think <= 0) { think = 0.2; decide(car, others, i, v, sinceStart); }

    // --- mistakes: rolled once per corner, likelier with someone on the bumper
    const chaser = others.find((o) => o.ahead < 0 && o.ahead > -11);
    pressure = clamp(pressure + (chaser ? dt * 0.12 : -dt * 0.2), 0, 1);
    const turn = pace.corners.findIndex((c) => track.at(c - i) * track.step < 70 + v);
    if (turn >= 0 && turn !== nextCorner) {
      nextCorner = turn;
      if (sinceStart > 12 && random() < (1 - nerve) * (0.1 + 0.3 * pressure)) {
        const kind = random();
        driver.mistake = kind < 0.45 ? { kind: 'late', left: 2.6 } : kind < 0.75 ? { kind: 'wide', left: 2.4 } : { kind: 'gear', left: 0.8 };
        driver.mistakes += 1;
      }
    }
    if (driver.mistake && (driver.mistake.left -= dt) <= 0) driver.mistake = null;
    const slip = driver.mistake?.kind;

    // --- where to point the car
    shift = approach(shift, wanted, dt * clamp(v * 0.09, 0.6, 3.4));
    const far = track.at(i + Math.round((5 + v * 0.42) / track.step));
    let lane = track.line[far] + shift;
    if (slip === 'wide') lane -= Math.sign(track.curve[far]) * 2.4;
    // Never turn in on a car that's alongside.
    for (const { car: other, ahead } of others) {
      if (Math.abs(ahead) > 5.2) continue;
      const gap = other.spot.offset - car.spot.offset;
      lane = gap > 0 ? Math.min(lane, other.spot.offset - CAR_WIDTH) : Math.max(lane, other.spot.offset + CAR_WIDTH);
    }
    lane = room(far, lane);
    const aim = Math.atan2(track.x[far] + track.tz[far] * lane - car.x, track.z[far] - track.tx[far] * lane - car.z);
    input.steer = clamp(wrapAngle(aim - car.travel) * 5.5, -1, 1);

    // --- how fast to go
    const soon = track.at(i + 3);
    const tight = clamp((Math.abs(track.curve[track.at(soon + 5)]) - 0.03) / 0.03, 0, 1);
    // Off the racing line, corners are tighter than they look from it.
    const away = clamp(Math.max(Math.abs(lane - track.line[far]), Math.abs(car.spot.offset - track.line[i]) - 0.6) / lerp(2.4, 0.9, tight), 0, 1);
    let limit = Math.min(pace.line[soon], lerp(pace.line[soon], pace.wide[soon], away)) * skill * trim;
    if (slip === 'late') limit *= 1.16;
    for (const { car: other, ahead } of others) {
      // Don't run into the back of anyone we aren't clearly past.
      if (ahead < 1 || ahead > 9 + v * 0.8) continue;
      const beside = Math.abs(other.spot.offset - car.spot.offset);
      const lined = Math.abs(other.spot.offset - (track.line[i] + shift));
      if (Math.min(beside, lined + 0.5) > 1.95) continue;
      const space = Math.max(ahead - 5.4, 0);
      limit = Math.min(limit, Math.sqrt(Math.max(other.speed, 0) ** 2 + 2 * 9 * space) + (space > 2 ? 0.8 : -0.8));
    }
    // Two cars don't fit side by side round a very tight corner: whoever is on
    // the outside lets the other go first.
    const tightest = tightSoon(i, 12 + v * 1.1);
    if (tightest) {
      for (const { car: other, ahead } of others) {
        if (ahead < -2.5 || ahead > 5.5) continue;
        const inside = (other.spot.offset - car.spot.offset) * Math.sign(tightest);
        if (inside > 0.8 && inside < 4.5) limit = Math.min(limit, Math.max(other.speed - 1.8, 6));
      }
    }
    const spare = limit - v;
    input.throttle = slip === 'gear' ? 0 : clamp(spare * 0.7 + 0.3, 0, 1);
    input.brake = clamp(-spare * 0.4 - 0.15, 0, 1);
    return input;
  };

  // The bend of the first very tight corner within `reach` metres, or 0.
  function tightSoon(i, reach) {
    for (let k = 0; k * track.step < reach; k += 3) {
      const bend = track.curve[track.at(i + k)];
      if (Math.abs(bend) > 0.05) return bend;
    }
    return 0;
  }

  function decide(car, others, i, v, sinceStart) {
    driver.passing = false;
    driver.defending = false;
    const here = car.spot.offset;
    // Hold the grid lane for a moment, then drift across to the racing line.
    let best = sinceStart < 2.5 ? shift : 0;
    const look = track.at(i + Math.round((8 + v * 0.7) / track.step));

    const slower = others.filter((o) => o.ahead > 0 && o.ahead < 10 + v * 0.75
      && Math.abs(o.car.spot.offset - (track.line[look] + wanted)) < CAR_WIDTH && (v - o.car.speed > -1.5 || o.ahead < 9));
    if (slower.length) {
      const target = slower.reduce((a, b) => (a.ahead < b.ahead ? a : b));
      // Try both sides, and stay put if neither has space.
      let lowest = 3.4 + (1 - bold) * 2;
      for (const side of [-1, 1]) {
        for (const extra of [0.15, 0.9]) {
          const lane = target.car.spot.offset + side * (CAR_WIDTH + extra);
          if (Math.abs(room(look, lane) - lane) > 0.05) continue;
          const blocked = others.some((o) => o !== target && o.ahead > -6 && o.ahead < target.ahead + 12 && Math.abs(o.car.spot.offset - lane) < CAR_WIDTH - 0.1);
          if (blocked) continue;
          const inside = Math.sign(track.curve[track.at(look + 15)]) === side ? 0.6 : 0;
          const cost = Math.abs(lane - here) * 0.6 + Math.abs(lane - track.line[look]) * 0.45 - inside;
          if (cost < lowest) { lowest = cost; best = lane - track.line[look]; driver.passing = true; }
        }
      }
    } else if (commit > 0) {
      best = wanted;
    }
    // One move to cover the inside, on the way to a corner.
    const threat = others.find((o) => o.ahead < -5.5 && o.ahead > -14 && o.car.speed > v - 0.5);
    if (threat && !driver.passing && defended < -9 && random() < bold * 0.35) { defended = 2.2; }
    if (defended > 0 && !driver.passing) {
      const ahead = track.at(i + Math.round((v * 1.8) / track.step));
      const inside = Math.sign(track.curve[ahead]);
      if (Math.abs(track.curve[ahead]) > 0.005) { best = room(look, inside * 2.4) - track.line[look]; driver.defending = true; }
    }
    if (Math.abs(best - wanted) > 0.8) commit = driver.passing ? 1.4 : 0.5;
    wanted = best;
  }

  driver.reset = () => { shift = null; };
  return driver;
}
