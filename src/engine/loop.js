// Runs the game logic in equal steps, however fast the screen refreshes, so
// the car drives the same at 30, 60 or 144 frames per second.
export const STEP = 1 / 120;
const MAX_FRAME = 0.1; // after a pause or a stall, don't try to catch up

export function createStepper(step, stepSize = STEP) {
  let left = 0;
  // Advances by `seconds`, and returns how far we are into the next step (0-1).
  return function advance(seconds) {
    left += Math.min(Math.max(seconds, 0), MAX_FRAME);
    while (left >= stepSize - 1e-9) {
      step(stepSize);
      left -= stepSize;
    }
    return Math.max(left, 0) / stepSize;
  };
}
