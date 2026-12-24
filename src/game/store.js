// What the game remembers between visits: your car and circuit, the level, the
// volumes, and your best lap for each car on each circuit.
const PREFIX = 'apex-86.';

// `storage` is the browser's local storage. It can be missing or refuse to
// work, in a private window for example, and then nothing is kept.
export function createStore(storage, { cars, circuits, levels }) {
  const read = (key) => { try { return storage.getItem(PREFIX + key); } catch { return null; } };
  const write = (key, value) => { try { storage.setItem(PREFIX + key, value); return true; } catch { return false; } };
  const parse = (text) => { try { return JSON.parse(text) ?? {}; } catch { return {}; } };
  const known = (list, id) => (Object.hasOwn(list, id ?? '') ? id : Object.keys(list)[0]);
  const lapKey = (circuit, car) => `best.${circuit}.${car}`;

  // Best laps used to be saved without the car, when there was only the K3.
  const old = read('best.brands-hatch');
  if (old !== null && (read(lapKey('brands-hatch', 'kessler-k3')) !== null || write(lapKey('brands-hatch', 'kessler-k3'), old))) {
    try { storage.removeItem(`${PREFIX}best.brands-hatch`); } catch { /* it is simply left behind */ }
  }

  return {
    best(circuit, car) { const lap = Number(read(lapKey(circuit, car))); return lap > 0 ? lap : null; },
    keepBest(circuit, car, lap) { write(lapKey(circuit, car), String(lap)); },
    // Falls back to the first car or circuit if the saved one is gone.
    choice() { const kept = parse(read('choice')); return { car: known(cars, kept.car), circuit: known(circuits, kept.circuit) }; },
    keepChoice({ car, circuit }) { write('choice', JSON.stringify({ car, circuit })); },
    level() { const kept = read('level'); return Object.hasOwn(levels, kept ?? '') ? kept : 'normal'; },
    keepLevel(level) { write('level', level); },
    volumes() {
      const usual = { music: 0.7, effects: 0.8 };
      const kept = parse(read('volume'));
      for (const name of Object.keys(usual)) if (kept[name] >= 0 && kept[name] <= 1) usual[name] = kept[name];
      return usual;
    },
    keepVolumes(volumes) { write('volume', JSON.stringify(volumes)); },
  };
}
