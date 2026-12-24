import test from 'node:test';
import assert from 'node:assert/strict';

// Just enough of a browser for the controls: key events and a gamepad.
const listeners = {};
globalThis.addEventListener = (name, fn) => { listeners[name] = fn; };
let pads = [];
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
const { createInput } = await import('../src/game/input.js');

const press = (code) => listeners.keydown({ code, preventDefault() {} });
const release = (code) => listeners.keyup({ code });

test('keys steer, drive and drift, and let go cleanly', () => {
  const taps = [];
  const input = createInput((name) => taps.push(name));
  press('ArrowLeft');
  press('KeyW');
  press('Space');
  for (let i = 0; i < 120; i += 1) input.read(20, 1 / 120);
  assert.deepEqual([input.state.steer, input.state.throttle, input.state.handbrake], [1, 1, true]);
  ['ArrowLeft', 'KeyW', 'Space'].forEach(release);
  for (let i = 0; i < 120; i += 1) input.read(20, 1 / 120);
  assert.deepEqual([input.state.steer, input.state.throttle, input.state.handbrake], [0, 0, false]);
  press('KeyR');
  assert.deepEqual(taps, ['reset']);
});

test('a gamepad drives, and holding a button counts as one press', () => {
  const taps = [];
  const input = createInput((name) => taps.push(name));
  const pad = { connected: true, mapping: 'standard', axes: [0.95, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  pad.buttons[7] = { pressed: true, value: 0.8 };
  pad.buttons[9] = { pressed: true, value: 1 };
  pads = [pad];
  input.poll();
  input.poll();
  const state = input.read(20, 1 / 120);
  assert.equal(state.steer, -1); // stick right steers right
  assert.equal(state.throttle, 0.8);
  assert.deepEqual(taps, ['pause']);
  pads = [];
});

test('holding V, B or the right stick looks at your car, and letting go stops', () => {
  const input = createInput(() => {});
  assert.equal(input.look(), null);
  press('KeyB');
  assert.equal(input.look(), 'side');
  press('KeyV');
  assert.equal(input.look(), 'front');
  release('KeyV');
  release('KeyB');
  assert.equal(input.look(), null);
  const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: [] };
  pads = [pad];
  for (const [x, y, wanted] of [[0.1, 0.2, null], [0.2, 0.9, 'front'], [-0.9, 0.3, 'left'], [0.9, -0.3, 'right'], [0, -1, null]]) {
    pad.axes[2] = x;
    pad.axes[3] = y;
    assert.equal(input.look(), wanted);
  }
  pads = [{ ...pad, axes: [0, 0] }]; // a pad without a right stick
  assert.equal(input.look(), null);
  pads = [];
});
