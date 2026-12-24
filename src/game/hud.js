import { clamp } from '../engine/maths.js';
import { formatTime } from './laps.js';
import { drawOutline, fitMap } from './map.js';

const $ = (id) => document.getElementById(id);

export function createHud() {
  let track;
  const shown = new Map();
  const set = (id, text) => { if (shown.get(id) !== text) { shown.set(id, text); $(id).textContent = text; } };
  const lights = $('revs');
  const cells = Array.from({ length: 18 }, (_, i) => {
    const cell = document.createElement('i');
    cell.className = i > 15 ? 'red' : i > 11 ? 'amber' : '';
    lights.append(cell);
    return cell;
  });
  let lit = -1;
  let until = 0;
  let corner = null;
  let mapped = -1;

  // The circuit map, with the cars as dots on top.
  const map = $('map');
  const size = 180;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  map.width = map.height = size * ratio;
  const ctx = map.getContext('2d');
  let at;
  let outline;

  function drawMap(car, others) {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, size, size);
    drawOutline(ctx, outline, 3.5);
    const [sx, sy] = at(track.x[0], track.z[0]);
    ctx.fillStyle = '#18c7c0';
    ctx.fillRect(sx - 2, sy - 7, 4, 14);
    ctx.strokeStyle = '#140e30';
    ctx.lineWidth = 1.5;
    for (const other of others) {
      ctx.fillStyle = other.colour;
      ctx.beginPath();
      ctx.arc(...at(other.car.x, other.car.z), 4, 0, 7);
      ctx.fill();
      ctx.stroke();
    }
    const [x, y] = at(car.x, car.z);
    ctx.fillStyle = '#ff3d8b';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, 7);
    ctx.fill();
    ctx.stroke();
  }

  const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 10 > 3 || (n % 100 > 10 && n % 100 < 14) ? 0 : n % 10]}`;
  const row = (tag, cells, mine) => {
    const el = document.createElement('tr');
    if (mine) el.className = 'you';
    cells.forEach((text) => { const cell = document.createElement(tag); cell.textContent = text; el.append(cell); });
    return el;
  };
  let listed = -1;

  function updateRace(race, now) {
    const me = race.player;
    set('place', String(me.place));
    set('field', `/${race.entries.length}`);
    if (now - listed < 0.25 && now > listed) return;
    listed = now;
    const gap = (front, back) => ((front.laps.distance - back.laps.distance) / Math.max(back.car.speed, 12)).toFixed(1);
    $('tower').replaceChildren(...race.order.map((e, n) => {
      const el = document.createElement('li');
      if (e.player) el.className = 'you';
      const name = document.createElement('b');
      name.textContent = e.who.short;
      const time = document.createElement('span');
      const next = Math.abs(n + 1 - me.place) === 1 && race.clock > 4 && e.time === null;
      time.textContent = !next ? '' : n + 1 < me.place ? `+${gap(e, me)}` : `-${gap(me, e)}`;
      const chip = document.createElement('i');
      chip.style.background = e.colour;
      el.append(chip, name, time);
      return el;
    }));
  }

  return {
    ordinal,
    setTrack(next) {
      track = next;
      corner = null;
      ({ at, outline } = fitMap(Array.from({ length: Math.ceil(track.count / 4) }, (_, i) => [track.x[i * 4], track.z[i * 4]]), size, 12));
    },
    lights(count) {
      if (shown.get('lights') === count) return;
      shown.set('lights', count);
      $('lights').hidden = !count;
      [...$('lights').children].forEach((lamp, n) => lamp.toggleAttribute('data-on', n < count));
    },
    results(race) {
      const { place } = race.player;
      set('verdict', place === 1 ? 'YOU WIN!' : place <= 3 ? `${ordinal(place).toUpperCase()}: PODIUM!` : `${ordinal(place).toUpperCase()} PLACE`);
      const first = race.order[0].time;
      $('board').replaceChildren(...race.order.map((e, n) => row('td', [
        n + 1, e.who.name, e.time === null ? 'Still racing' : n ? `+${(e.time - first).toFixed(1)} s` : formatTime(e.time), formatTime(e.laps.quickest),
      ], e.player)));
    },
    // The blinking reminder that you can go back on track, and which button does it.
    rescue(ready, device) {
      if (shown.get('rescue') !== ready) { shown.set('rescue', ready); $('rescue').hidden = !ready; }
      set('rescue-key', device === 'pad' ? 'B' : 'R');
    },
    update(car, laps, now, race) {
      const versus = race.entries.length > 1;
      document.body.toggleAttribute('data-versus', versus);
      if (versus) updateRace(race, now);
      set('speed', String(Math.round(Math.abs(car.speed) * 3.6)));
      set('gear', car.speed < -0.3 ? 'R' : String(car.gear));
      const count = Math.round(clamp((car.revs - 0.1) / 0.88, 0, 1) * cells.length);
      if (count !== lit) { lit = count; cells.forEach((c, i) => c.toggleAttribute('data-on', i < count)); }
      const lap = Math.max(laps.lap, 1);
      set('lap', versus ? `${Math.min(lap, race.laps)}/${race.laps}` : String(lap));
      set('current', laps.started ? formatTime(laps.current).slice(0, -2) : '0:00.0');
      set('last', formatTime(laps.last));
      set('best', formatTime(laps.best));
      if (now - mapped > 0.06 || now < mapped) { mapped = now; drawMap(car, race.entries.filter((e) => !e.player)); }
      const here = track.cornerAt(car.spot.s);
      if (here && here !== corner && car.speed > 8) { set('corner', here.name); $('corner').classList.remove('show'); void $('corner').offsetWidth; $('corner').classList.add('show'); }
      corner = here;
      if (until && now > until) { until = 0; $('message').hidden = true; }
    },
    say(text, now, seconds = 2.4, tone = '') {
      const el = $('message');
      el.textContent = text;
      el.className = tone;
      el.hidden = true;
      void el.offsetWidth; // restarts the animation
      el.hidden = false;
      until = now + seconds;
    },
    hush() { until = 0; $('message').hidden = true; },
    screen(name) { document.body.dataset.screen = name; },
  };
}
