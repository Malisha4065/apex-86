import { clamp } from '../engine/maths.js';
import { formatTime } from './laps.js';

const $ = (id) => document.getElementById(id);

export function createHud(track) {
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

  // The circuit map, drawn once; the car is a dot on top.
  const map = $('map');
  const size = 180;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  map.width = map.height = size * ratio;
  const ctx = map.getContext('2d');
  const xs = [Math.min(...track.x), Math.max(...track.x)];
  const zs = [Math.min(...track.z), Math.max(...track.z)];
  const scale = (size - 24) / Math.max(xs[1] - xs[0], zs[1] - zs[0]);
  const at = (x, z) => [size / 2 + (x - (xs[0] + xs[1]) / 2) * scale, size / 2 + (z - (zs[0] + zs[1]) / 2) * scale];
  const outline = new Path2D();
  for (let i = 0; i < track.count; i += 4) outline.lineTo(...at(track.x[i], track.z[i]));
  outline.closePath();

  function drawMap(car) {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(20,14,48,.75)';
    ctx.lineWidth = 9;
    ctx.stroke(outline);
    ctx.strokeStyle = '#fff4de';
    ctx.lineWidth = 3.5;
    ctx.stroke(outline);
    const [sx, sy] = at(track.x[0], track.z[0]);
    ctx.fillStyle = '#18c7c0';
    ctx.fillRect(sx - 2, sy - 7, 4, 14);
    const [x, y] = at(car.x, car.z);
    ctx.fillStyle = '#ff3d8b';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, 7);
    ctx.fill();
    ctx.stroke();
  }

  return {
    update(car, laps, now) {
      set('speed', String(Math.round(Math.abs(car.speed) * 3.6)));
      set('gear', car.speed < -0.3 ? 'R' : String(car.gear));
      const count = Math.round(clamp((car.revs - 0.1) / 0.88, 0, 1) * cells.length);
      if (count !== lit) { lit = count; cells.forEach((c, i) => c.toggleAttribute('data-on', i < count)); }
      set('lap', laps.started ? String(laps.lap) : '-');
      set('current', laps.started ? formatTime(laps.current).slice(0, -2) : '0:00.0');
      set('last', formatTime(laps.last));
      set('best', formatTime(laps.best));
      if (now - mapped > 0.06 || now < mapped) { mapped = now; drawMap(car); }
      const here = track.cornerAt(car.spot.s);
      if (here && here !== corner && car.speed > 8) { set('corner', here.name); $('corner').classList.remove('show'); void $('corner').offsetWidth; $('corner').classList.add('show'); }
      corner = here;
      if (until && now > until) { until = 0; $('message').hidden = true; }
    },
    say(text, now, seconds = 2.4, tone = '') {
      const el = $('message');
      el.textContent = text;
      el.className = tone;
      el.hidden = false;
      until = now + seconds;
    },
    screen(name) { document.body.dataset.screen = name; },
  };
}
