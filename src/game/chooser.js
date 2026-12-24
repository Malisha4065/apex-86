// The screen where you pick a car and a circuit.
import { formatTime } from './laps.js';
import { drawOutline, fitMap } from './map.js';

const $ = (id) => document.getElementById(id);
const MAP = 84;

// `choice` is { car, circuit }. `onPick(kind, id)` runs when either changes, and
// `bestLap(circuit, car)` looks up a record.
export function createChooser({ cars, circuits, choice, bestLap, onPick }) {
  const lists = { car: cars, circuit: circuits };
  const inputs = { car: [], circuit: [] };
  const maps = [];

  for (const [kind, list] of Object.entries(lists)) {
    for (const [id, item] of Object.entries(list)) {
      const label = document.createElement('label');
      const input = Object.assign(document.createElement('input'), { type: 'radio', name: kind, value: id });
      input.setAttribute('aria-describedby', `${kind}-about`);
      const card = document.createElement('span');
      const name = document.createElement('b');
      name.textContent = item.name;
      const note = document.createElement('small');
      note.textContent = kind === 'car' ? item.kind : `${(item.length / 1000).toFixed(1)} km`;
      card.append(name, note);
      if (kind === 'circuit') card.prepend(createMap(item));
      label.append(input, card);
      input.onchange = () => { choice[kind] = id; describe(); onPick(kind, id); };
      inputs[kind].push(input);
      $(`${kind}s`).append(label);
    }
  }

  // Each map is drawn once its track data has arrived.
  function createMap(circuit) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = MAP * 2;
    canvas.setAttribute('aria-hidden', 'true');
    let drawn = false;
    maps.push(async () => {
      if (drawn) return;
      drawn = true;
      try {
        const { points } = await circuit.load();
        const ctx = canvas.getContext('2d');
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        drawOutline(ctx, fitMap(points.map((p) => [p[0], p[2]]), MAP, 8).outline, 3);
      } catch { drawn = false; /* tries again the next time the screen opens */ }
    });
    return canvas;
  }

  function describe() {
    const car = cars[choice.car];
    const circuit = circuits[choice.circuit];
    for (const kind of Object.keys(lists)) for (const input of inputs[kind]) input.checked = input.value === choice[kind];
    $('car-about').textContent = `${car.about} Top speed ${Math.round(car.handling.topSpeed * 3.6)}\u00a0km/h.`;
    $('circuit-about').textContent = `${circuit.country}. ${circuit.about}`;
    const best = bestLap(choice.circuit, choice.car);
    $('record').textContent = best ? `Best lap in the ${car.name}: ${formatTime(best)}` : `No lap set in the ${car.name} yet`;
  }

  return {
    open() {
      describe();
      for (const draw of maps) draw();
      $('choose-problem').hidden = true;
      inputs.car.find((input) => input.checked).focus();
    },
    // For the gamepad: left and right change the choice, up and down switch lists.
    move(tap) {
      const kind = inputs.circuit.includes(document.activeElement) ? 'circuit' : 'car';
      if (tap === 'up' || tap === 'down') { inputs[kind === 'car' ? 'circuit' : 'car'].find((input) => input.checked).focus(); return; }
      const list = inputs[kind];
      const next = list[(list.findIndex((input) => input.checked) + (tap === 'right' ? 1 : -1) + list.length) % list.length];
      next.focus();
      if (!next.checked) next.click();
    },
    problem(text) { $('choose-problem').textContent = text; $('choose-problem').hidden = false; },
  };
}
