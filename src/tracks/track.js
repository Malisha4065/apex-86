// The track as the game sees it: evenly spaced samples along the centre line,
// and questions like "where on the track is this point?" and "how high is the
// ground here?". No graphics, so tests can use it too.
//
// x is east, y is up, z is south. A heading of 0 faces +z and grows to the
// left. Sideways offsets are positive to the left of the driving direction.
import { clamp, lerp, smoothstep } from '../engine/maths.js';

const SPACING = 2;
const CELL = 40;
const REACH = 36; // how far from the centre line the track still shapes the ground
const VERGE = 3; // flat strip beside the road
export const TYRES = 0.55; // how far the tyre stacks stick out from the wall
const BLEND = 19; // the ground is fully natural this far from the road edge
const NEAR = 120; // where roads cross, only road within this many metres along the lap counts

function spline(p0, p1, p2, p3, t) {
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
}

// Averages a closed loop of values over `radius` samples each way.
function blur(values, radius) {
  const n = values.length;
  const out = new Float32Array(n);
  let total = 0;
  for (let i = 0; i < n; i += 1) {
    let sum = 0;
    total = 0;
    for (let k = -radius; k <= radius; k += 1) {
      const w = 1 + Math.cos((Math.PI * k) / (radius + 1));
      sum += values[(i + k + n) % n] * w;
      total += w;
    }
    out[i] = sum / total;
  }
  return out;
}

function widest(values, back, ahead, pick = Math.max) {
  const n = values.length;
  return values.map((_, i) => {
    let best = values[i];
    for (let k = -back; k <= ahead; k += 1) best = pick(best, values[(i + k + n) % n]);
    return best;
  });
}

export function createTrack(data) {
  const source = data.points;
  const m = source.length;

  // Resample the source points to even spacing.
  const fine = [];
  for (let i = 0; i < m; i += 1) {
    const p = [source[(i - 1 + m) % m], source[i], source[(i + 1) % m], source[(i + 2) % m]];
    for (let t = 0; t < 1; t += 0.05) fine.push([0, 1, 2, 3, 4, 5].map((c) => spline(p[0][c], p[1][c], p[2][c], p[3][c], t)));
  }
  const reach = [0];
  for (let i = 0; i < fine.length; i += 1) {
    const a = fine[i];
    const b = fine[(i + 1) % fine.length];
    reach.push(reach[i] + Math.hypot(b[0] - a[0], b[2] - a[2]));
  }
  const length = reach[fine.length];
  const count = Math.round(length / SPACING);
  const step = length / count;
  const [x, y, z, right, left, ideal] = [0, 1, 2, 3, 4, 5].map(() => new Float32Array(count));
  for (let i = 0, j = 0; i < count; i += 1) {
    const s = i * step;
    while (reach[j + 1] < s) j += 1;
    const t = (s - reach[j]) / (reach[j + 1] - reach[j]);
    const a = fine[j];
    const b = fine[(j + 1) % fine.length];
    [x, y, z, right, left, ideal].forEach((list, c) => { list[i] = lerp(a[c], b[c], t); });
  }

  const at = (i) => ((i % count) + count) % count;
  const tx = new Float32Array(count);
  const tz = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const dx = x[at(i + 1)] - x[at(i - 1)];
    const dz = z[at(i + 1)] - z[at(i - 1)];
    const d = Math.hypot(dx, dz);
    tx[i] = dx / d;
    tz[i] = dz / d;
  }
  const bend = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = at(i - 2);
    const b = at(i + 2);
    // Positive when the road turns left.
    bend[i] = Math.asin(clamp(tz[a] * tx[b] - tx[a] * tz[b], -1, 1)) / (4 * step);
  }
  const curve = blur(bend, 5);
  // Lean gently into the corners.
  const bank = blur(curve.map((k) => -clamp(k * 2.2, -0.06, 0.06)), 8);

  const cells = new Map();
  const keyOf = (cx, cz) => cx * 4096 + cz;
  for (let i = 0; i < count; i += 1) {
    const key = keyOf(Math.floor(x[i] / CELL), Math.floor(z[i] / CELL));
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(i);
  }

  // The part of the lap that runs over a bridge, if this circuit has one.
  const deck = new Uint8Array(count);
  const crossing = new Uint8Array(count); // both roads, where they cross
  if (data.bridge) {
    const { from, to, under } = data.bridge;
    for (let i = Math.round(from / step); i * step <= to; i += 1) deck[at(i)] = crossing[at(i)] = 1;
    for (let i = Math.round((under - 45) / step); i * step <= under + 45; i += 1) crossing[at(i)] = 1;
  }
  const within = Math.round(NEAR / step);
  const apart = (i, j) => { const d = Math.abs(i - j); return Math.min(d, count - d); };

  // Nearest place on the centre line, or null when it's more than 40 m away.
  // Where one road crosses another, `near` (a sample close by on the lap) says
  // which of the two is meant. Without it, it's the lower one.
  function locate(px, pz, out = {}, near = -1) {
    const cx = Math.floor(px / CELL);
    const cz = Math.floor(pz / CELL);
    let best = -1;
    let nearest = CELL * CELL;
    for (let gx = cx - 1; gx <= cx + 1; gx += 1) {
      for (let gz = cz - 1; gz <= cz + 1; gz += 1) {
        const list = cells.get(keyOf(gx, gz));
        if (!list) continue;
        for (const i of list) {
          if (near < 0 ? deck[i] : (deck[i] || crossing[near]) && apart(i, near) > within) continue;
          const d = (x[i] - px) ** 2 + (z[i] - pz) ** 2;
          if (d < nearest) { nearest = d; best = i; }
        }
      }
    }
    if (best < 0) return null;
    const along = (px - x[best]) * tx[best] + (pz - z[best]) * tz[best];
    const i = along < 0 ? at(best - 1) : best;
    const t = clamp(along < 0 ? 1 + along / step : along / step, 0, 1);
    const j = at(i + 1);
    const dx = lerp(tx[i], tx[j], t);
    const dz = lerp(tz[i], tz[j], t);
    const size = Math.hypot(dx, dz);
    out.i = i;
    out.t = t;
    out.s = ((i + t) * step) % length;
    out.tx = dx / size;
    out.tz = dz / size;
    out.offset = (px - lerp(x[i], x[j], t)) * out.tz - (pz - lerp(z[i], z[j], t)) * out.tx;
    return out;
  }
  // How high the bridge is over a point, or Infinity where there isn't one.
  function deckAbove(px, pz) {
    let height = Infinity;
    for (let i = 0; i < count; i += 1) {
      if (!deck[i] || (x[i] - px) ** 2 + (z[i] - pz) ** 2 > 225) continue;
      height = Math.min(height, y[i]);
    }
    return height;
  }
  const mix = (list, spot) => lerp(list[spot.i], list[at(spot.i + 1)], spot.t);
  const halfWidth = (spot) => mix(spot.offset > 0 ? left : right, spot);

  const { x0, z0, step: grid, cols, rows, heights } = data.terrain;
  function naturalHeight(px, pz) {
    const gx = clamp((px - x0) / grid, 0, cols - 1.001);
    const gz = clamp((pz - z0) / grid, 0, rows - 1.001);
    const c = Math.floor(gx);
    const r = Math.floor(gz);
    const h = (cc, rr) => heights[rr * cols + cc] / 10;
    return lerp(lerp(h(c, r), h(c + 1, r), gx - c), lerp(h(c, r + 1), h(c + 1, r + 1), gx - c), gz - r);
  }
  const spare = {};
  function groundHeight(px, pz, known, near) {
    const spot = known === undefined ? locate(px, pz, spare, near) : known;
    if (!spot || Math.abs(spot.offset) > REACH) return naturalHeight(px, pz);
    const past = Math.abs(spot.offset) - halfWidth(spot);
    const road = mix(y, spot) + mix(bank, spot) * clamp(spot.offset, -12, 12);
    if (past <= VERGE || deck[spot.i]) return road;
    return lerp(road, naturalHeight(px, pz), smoothstep(VERGE, BLEND, past));
  }

  // How far out each side is free: not past the middle of a hairpin, and not
  // closer to another part of the track.
  function freeRoom(side) {
    const spot = {};
    return Float32Array.from({ length: count }, (_, i) => {
      const least = (side > 0 ? left : right)[i] + (deck[i] ? 3.7 : 4.4);
      if (deck[i]) return least; // the bridge is only just wider than the road
      let out = Math.max(4, least);
      while (out < 34) {
        const px = x[i] + tz[i] * side * (out + 1);
        const pz = z[i] - tx[i] * side * (out + 1);
        if (!locate(px, pz, spot) || Math.abs(Math.abs(spot.offset) - out - 1) > 0.4) break;
        out += 1;
      }
      return out;
    });
  }
  // Barriers stand further back on the outside of corners.
  function barrier(side, width) {
    const room = freeRoom(side);
    const outside = Float32Array.from(curve, (k) => clamp((-k * side - 0.004) / 0.012, 0, 1));
    const extra = blur(widest(outside, 45, 8), 14);
    const wanted = Float32Array.from(width, (w, i) => Math.min(w + 7.5 + extra[i] * 15, room[i] - 1.5));
    const wall = blur(widest(wanted, 5, 5, Math.min), 5);
    // The stacks of tyres in front of the wall stick out towards the road. The
    // wall you can hit tapers out to them, so cars slide on without a jolt.
    const trap = extra.map((e) => (e > 0.45 ? 1 : 0));
    const stacks = blur(widest(trap, 4, 4), 3);
    const face = wall.map((w, i) => w - 0.04 - stacks[i] * TYRES);
    return { wall, trap, face, edge: wall.map((w, i) => Math.min(w + 7, Math.max(room[i], w + 0.5))) };
  }
  // The racing line, kept a car's width inside the road.
  const line = blur(ideal.map((o, i) => clamp(o, -(right[i] - 1.25), left[i] - 1.25)), 4);
  const leftSide = barrier(1, left);
  const rightSide = barrier(-1, right);

  function surface(spot) {
    const isLeft = spot.offset > 0;
    const past = Math.abs(spot.offset) - halfWidth(spot);
    if (past < 0.2) return 'road';
    if (past < 1.4 && Math.abs(curve[spot.i]) > 0.006) return 'kerb';
    if (past > 4.5 && (isLeft ? leftSide : rightSide).trap[spot.i]) return 'gravel';
    return 'grass';
  }

  return {
    name: data.name, data, length, count, step, at, x, y, z, tx, tz, left, right, curve, bank, line,
    leftSide, rightSide, deck, locate, surface, groundHeight, naturalHeight, deckAbove, halfWidth, mix,
    faceAt: (spot) => mix((spot.offset > 0 ? leftSide : rightSide).face, spot),
    wallAt: (spot) => mix((spot.offset > 0 ? leftSide : rightSide).wall, spot),
    headingAt: (i) => Math.atan2(tx[at(i)], tz[at(i)]),
    cornerAt: (s) => data.corners.find((c) => s > c.from - 60 && s < c.to) ?? null,
  };
}
