// How fast each part of the track can be taken, on the racing line and away
// from it. Worked out once per car on each track, and shared by
// its drivers.
import { HANDLING } from '../car/physics.js';
import { clamp } from '../engine/maths.js';

// Less than the car really has, to leave room for error.
const GRIP = 0.86;
const BRAKES = 0.61;

export function createPace(track, { grip, brakes } = HANDLING) {
  const { count, step, at } = track;
  const profile = (bendAt) => {
    const speed = Float32Array.from({ length: count }, (_, i) => Math.min(80, Math.sqrt((GRIP * grip) / Math.max(Math.abs(bendAt(i)), 1e-4))));
    for (let i = count * 2 - 1; i >= 0; i -= 1) speed[at(i)] = Math.min(speed[at(i)], Math.sqrt(speed[at(i + 1)] ** 2 + 2 * BRAKES * brakes * step));
    return speed;
  };
  const px = Float32Array.from({ length: count }, (_, i) => track.x[i] + track.tz[i] * track.line[i]);
  const pz = Float32Array.from({ length: count }, (_, i) => track.z[i] - track.tx[i] * track.line[i]);
  const raw = Float32Array.from({ length: count }, (_, i) => {
    const [a, b] = [at(i - 5), at(i + 5)];
    const [ux, uz, vx, vz] = [px[i] - px[a], pz[i] - pz[a], px[b] - px[i], pz[b] - pz[i]];
    const size = Math.hypot(ux, uz) * Math.hypot(vx, vz);
    return Math.asin(clamp((uz * vx - ux * vz) / size, -1, 1)) / ((Math.hypot(ux, uz) + Math.hypot(vx, vz)) / 2);
  });
  const bend = raw.map((_, i) => (raw[at(i - 2)] + raw[at(i - 1)] + raw[i] + raw[at(i + 1)] + raw[at(i + 2)]) / 5);

  // Corners, for deciding when a driver might make a mistake.
  const corners = [];
  for (let i = 0; i < count; i += 1) {
    const tight = Math.abs(bend[i]) > 0.009;
    if (tight && Math.abs(bend[at(i - 1)]) <= 0.009 && (!corners.length || (i - corners.at(-1)) * step > 90)) corners.push(i);
  }
  return { line: profile((i) => bend[i]), wide: profile((i) => track.curve[i] * 1.12), corners };
}
