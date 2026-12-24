// Drives a lap by itself: used behind the title screen and by the tests.
import { clamp, wrapAngle } from '../engine/maths.js';

export function createAutopilot(track, { pace = 0.9, grip = 17, brakes = 18 } = {}) {
  // Fastest speed at each sample, allowing for braking into what comes next.
  const limit = Float32Array.from(track.curve, (k) => Math.min(80, Math.sqrt((grip * pace * pace) / Math.max(Math.abs(k), 1e-4))));
  for (let i = track.count * 2 - 1; i >= 0; i -= 1) {
    const a = track.at(i);
    limit[a] = Math.min(limit[a], Math.sqrt(limit[track.at(i + 1)] ** 2 + 2 * brakes * 0.6 * pace * track.step));
  }
  const input = { steer: 0, throttle: 0, brake: 0, handbrake: false };
  return function drive(car) {
    const ahead = track.at(car.spot.i + Math.round((5 + Math.abs(car.speed) * 0.42) / track.step));
    const aim = Math.atan2(track.x[ahead] - car.x, track.z[ahead] - car.z);
    input.steer = clamp(wrapAngle(aim - car.travel) * 5.5, -1, 1);
    const spare = limit[track.at(car.spot.i + 3)] - car.speed;
    input.throttle = clamp(spare * 0.6 + 0.25, 0, 1);
    input.brake = clamp(-spare * 0.35 - 0.15, 0, 1);
    return input;
  };
}
