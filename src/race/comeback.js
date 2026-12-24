// Getting back on the road after a trip into the sand. The same rules hold for
// you and the computer drivers: a car comes back a little before the place where
// it left, already rolling, but always slower than if it had stayed on.
import { clamp } from '../engine/maths.js';
import { placeCar } from '../car/physics.js';

// Metres before the place where the car left the road. Much less, and it pays to
// fly into the sand without braking and come straight back; the tests check.
const BACK = 60;
const ROLLING = 16; // m/s, or less before a slow corner
const EVERY = 6; // how far to step back while looking for a gap in the traffic
const FURTHEST = 180;

// `from` is where the car left the road, as distance driven in the race.
export function comeBack(entry, from, entries, track, pace) {
  const { car } = entry;
  const others = entries.filter((e) => e !== entry).map((e) => e.car);
  let best = null;
  for (let back = BACK; back <= FURTHEST; back += EVERY) {
    const s = (((from - back) % track.length) + track.length) % track.length;
    const i = track.at(Math.round(s / track.step));
    const speed = clamp(pace.line[i] * 0.6, 7, ROLLING);
    // Prefer the side that the others don't use.
    const lanes = [track.left[i] - 1.6, 0, 1.6 - track.right[i]].sort((a, b) => Math.abs(b - track.line[i]) - Math.abs(a - track.line[i]));
    for (const lane of lanes) {
      const room = Math.min(...others.map((other) => spare(track, s, lane, speed, other)), 9);
      if (!best || room > best.room + 0.01) best = { s, lane, speed, room };
      if (room >= 2) break;
    }
    if (best.room >= 2) break;
  }
  placeCar(car, best.s, best.lane);
  car.speed = best.speed;
  car.gear = Math.max(1, car.setup.gears.findIndex((top) => top * 0.9 > best.speed) + 1);
}

// Seconds until another car would be in the way there: 0 if it already is.
function spare(track, s, lane, speed, other) {
  let ahead = other.spot.s - s;
  if (ahead > track.length / 2) ahead -= track.length;
  if (ahead < -track.length / 2) ahead += track.length;
  const beside = Math.abs(other.spot.offset - lane);
  if (beside > 3 || Math.abs(ahead) > 200) return 9;
  const gap = Math.abs(ahead) - 5.5;
  if (gap < 0) return 0;
  const closing = ahead < 0 ? other.speed - speed : speed - other.speed;
  return closing > 0 ? Math.min(gap / closing, 9) : 9;
}
