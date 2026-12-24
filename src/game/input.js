// Keyboard and gamepad, turned into one set of controls.
import { easeSteering } from '../car/physics.js';
import { approach, clamp } from '../engine/maths.js';

const KEYS = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'drift', KeyV: 'front', KeyB: 'side',
};
const TAPS = { KeyR: 'reset', KeyC: 'camera', Escape: 'pause', KeyP: 'pause', Enter: 'start', KeyM: 'mute' };
const PAD_TAPS = { 1: 'reset', 3: 'camera', 9: 'pause', 0: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };

// `driving` says whether the keys belong to the car or to the menus.
export function createInput(onTap, driving = () => true) {
  const held = new Set();
  const pressed = new Set();
  const state = { steer: 0, throttle: 0, brake: 0, handbrake: false, device: 'keys' };

  addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const name = driving() ? KEYS[event.code] : null;
    // On a menu, Enter presses whichever button is selected. On a choice it starts.
    const tap = event.code === 'Enter' && event.target?.closest?.('button, a, input:not([type="radio"])') ? null : TAPS[event.code];
    if (name || tap) event.preventDefault();
    if (name) { held.add(name); state.device = 'keys'; }
    if (tap && !event.repeat) onTap(tap);
  });
  addEventListener('keyup', (event) => { if (KEYS[event.code]) held.delete(KEYS[event.code]); });
  addEventListener('blur', () => held.clear());

  // Once per frame: gamepad buttons that act on a press, such as pause.
  function poll() {
    const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected && p.mapping === 'standard');
    if (pad) {
      for (const [button, name] of Object.entries(PAD_TAPS)) {
        const down = pad.buttons[button]?.pressed;
        if (down && !pressed.has(button)) onTap(name);
        if (down) pressed.add(button); else pressed.delete(button);
      }
      if (Math.abs(pad.axes[0]) > 0.25 || pad.buttons.some((b) => b.pressed)) state.device = 'pad';
    }
    return pad;
  }

  // Which look at your own car is being held: its front, or a side of it. The
  // right stick picks the left or right side, the key leaves that to the camera.
  function look() {
    const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected && p.mapping === 'standard');
    const [x, y] = [pad?.axes[2] ?? 0, pad?.axes[3] ?? 0];
    if (held.has('front') || (y > 0.5 && y > Math.abs(x))) return 'front';
    if (held.has('side')) return 'side';
    if (Math.abs(x) > 0.5) return x < 0 ? 'left' : 'right';
    return null;
  }

  function read(speed, dt) {
    const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected && p.mapping === 'standard');
    if (state.device === 'pad' && pad) {
      const raw = -pad.axes[0];
      const past = clamp((Math.abs(raw) - 0.12) / 0.83, 0, 1);
      state.steer = Math.sign(raw) * past ** 1.5;
      state.throttle = pad.buttons[7]?.value ?? 0;
      state.brake = pad.buttons[6]?.value ?? 0;
      state.handbrake = Boolean(pad.buttons[0]?.pressed || pad.buttons[5]?.pressed);
      return state;
    }
    const wanted = (held.has('left') ? 1 : 0) - (held.has('right') ? 1 : 0);
    state.steer = easeSteering(state.steer, wanted, speed, dt);
    state.throttle = approach(state.throttle, held.has('up') ? 1 : 0, 8 * dt);
    state.brake = approach(state.brake, held.has('down') ? 1 : 0, 8 * dt);
    state.handbrake = held.has('drift');
    return state;
  }
  return { poll, read, look, state, release() { held.clear(); Object.assign(state, { steer: 0, throttle: 0, brake: 0, handbrake: false }); } };
}
