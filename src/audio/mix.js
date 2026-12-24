// Turns what a car is doing into how loud and how high each sound should be.
import { clamp, smoothstep } from '../engine/maths.js';

export const LAYERS = [1900, 3700, 6300]; // engine speeds that have a loop

export const rpmOf = (revs) => 1000 + clamp((revs - 0.14) / 0.86, 0, 1) * 6500;

// How much of each engine loop to play. Neighbours blend at equal power.
export function layerMix(rpm) {
  const at = LAYERS.findIndex((l) => l > rpm);
  if (at === 0) return [1, 0, 0];
  if (at === -1) return [0, 0, 1];
  const t = Math.log(rpm / LAYERS[at - 1]) / Math.log(LAYERS[at] / LAYERS[at - 1]);
  return LAYERS.map((_, i) => (i === at - 1 ? Math.cos((t * Math.PI) / 2) : i === at ? Math.sin((t * Math.PI) / 2) : 0));
}

export function tyreMix(car, input) {
  const speed = Math.abs(car.speed);
  const down = car.airborne ? 0 : 1;
  const paved = car.surface === 'road' || car.surface === 'kerb';
  const rolling = clamp(speed / 30, 0, 1) * down;
  const slip = clamp((Math.abs(car.slide) - 0.1) / 0.32, 0, 1) * clamp(speed / 14, 0, 1);
  const lock = speed > 6 ? (input.handbrake ? 0.7 : input.brake > 0.9 ? 0.22 : 0) : 0;
  const launch = speed > 0.5 && speed < 8 && input.throttle > 0.8 ? 0.45 : 0;
  return {
    squeal: paved ? Math.max(slip, lock, launch) * down : 0,
    gravel: car.surface === 'gravel' ? rolling : 0,
    grass: car.surface === 'grass' ? rolling : 0,
    kerb: car.surface === 'kerb' ? rolling : 0,
    wind: smoothstep(18, 70, speed),
  };
}
