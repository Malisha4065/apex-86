import test from 'node:test';
import assert from 'node:assert/strict';
import { createStepper } from '../src/engine/loop.js';

function stepsIn(seconds, fps) {
  let steps = 0;
  const advance = createStepper(() => { steps += 1; });
  for (let i = 0; i < Math.round(seconds * fps); i += 1) advance(1 / fps);
  return steps;
}

test('runs the same number of steps at any frame rate', () => {
  for (const fps of [30, 60, 75, 144]) {
    assert.ok(Math.abs(stepsIn(2, fps) - 240) <= 1, `${fps} fps ran ${stepsIn(2, fps)} steps`);
  }
});

test('does not race ahead after a long pause', () => {
  let steps = 0;
  createStepper(() => { steps += 1; })(30);
  assert.ok(steps <= 12);
});
