// Paints a car's livery into one picture that covers the whole body.
import { clamp } from '../engine/maths.js';
import { PALETTE } from '../world/palette.js';
import { paint } from '../world/textures.js';

export const BACK = -2.13; // the picture covers this much of the car's length
const FRONT = 2.13;
export const LONG = FRONT - BACK;

// Where each part of the body sits in the paint picture.
export const SHEET = { w: 1440, h: 928 };
const REGION = { left: [0, 0, 1024, 256], right: [0, 256, 1024, 256], top: [0, 512, 1024, 416], front: [1024, 0, 416, 256], back: [1024, 256, 416, 256],
  strip: [1024, 512, 416, 60], plate: [1024, 576, 220, 56], badge: [1248, 576, 80, 56], helmet: [1024, 640, 256, 128],
};
export const TALL = 1.1; // metres of height in the side, front and back pictures
export const WIDE = 1.78; // metres of width in the top, front and back pictures
export function sheet(name, fx, fy) {
  const [x, y, w, h] = REGION[name];
  return [(x + clamp(fx, 0, 1) * w) / SHEET.w, 1 - (y + clamp(fy, 0, 1) * h) / SHEET.h];
}

// `layout` says where things go on this car, in metres.
export function paintLivery(number, look, { badges: { maker, model, badge }, layout }, scale) {
  const { base, dark, stripes, sponsor, ink, sill, style } = look;
  return paint(Math.round(SHEET.w * scale), Math.round(SHEET.h * scale), (ctx) => {
    ctx.scale(scale, scale);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, SHEET.w, SHEET.h);
    const px = 1024 / LONG;
    const py = 256 / TALL;
    const text = (words, x, y, size, colour, wide) => {
      ctx.fillStyle = colour;
      ctx.font = `italic 900 ${size}px "Arial Black", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(words, x, y, wide);
    };
    const roundel = (x, y, r) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
      ctx.lineWidth = r * 0.09;
      ctx.strokeStyle = dark;
      ctx.stroke();
      ctx.fillStyle = dark;
      ctx.font = `900 ${r * 1.12}px "Arial Black", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(number, x, y + r * 0.08, r * 1.6);
    };
    // Both sides. `X` turns metres from the middle (front positive) into pixels.
    for (const [name, facing] of [['left', -1], ['right', 1]]) {
      const [ox, oy, w, h] = REGION[name];
      const X = (z) => ox + (facing > 0 ? z - BACK : FRONT - z) * px;
      const Y = (y) => oy + (TALL - y) * py;
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, w, h);
      ctx.clip();
      if (style === 'sweep') {
        // Stripes sweep up toward the tail.
        stripes.forEach((colour, i) => {
          ctx.fillStyle = colour;
          const g = i * 0.23;
          ctx.beginPath();
          ctx.moveTo(X(0.35 - g), Y(0));
          ctx.lineTo(X(0.12 - g), Y(0));
          ctx.lineTo(X(-0.95 - g), Y(1.1));
          ctx.lineTo(X(-0.72 - g), Y(1.1));
          ctx.fill();
        });
      } else if (style === 'band') {
        // Straight bands along the whole side.
        [0.12, 0.05, 0.05, 0.03].reduce((y, tall, i) => {
          ctx.fillStyle = stripes[i];
          ctx.fillRect(ox, Y(y), w, tall * py);
          return y - tall - 0.015;
        }, 0.68);
      } else {
        // A solid tail with a slanted edge.
        stripes.slice(0, 3).forEach((colour, i) => {
          ctx.fillStyle = colour;
          const g = -0.28 - i * 0.16;
          ctx.beginPath();
          ctx.moveTo(X(g + 0.35), Y(0));
          ctx.lineTo(X(g - 0.35), Y(1.1));
          ctx.lineTo(X(BACK), Y(1.1));
          ctx.lineTo(X(BACK), Y(0));
          ctx.fill();
        });
      }
      ctx.fillStyle = dark;
      ctx.fillRect(ox, Y(0.305), w, h);
      text(sponsor, X(layout.sponsor[0]), Y(layout.sponsor[1]), 24, ink, 160);
      text('KORVEX', X(-0.05), Y(0.235), 22, sill, 200);
      roundel(X(layout.number[0]), Y(layout.number[1]), layout.number[2]);
      // Panel gaps, door handle and rubbing strip.
      ctx.strokeStyle = 'rgba(20,20,34,.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (const line of layout.gaps) line.forEach(([z, y], n) => (n ? ctx.lineTo(X(z), Y(y)) : ctx.moveTo(X(z), Y(y))));
      ctx.stroke();
      ctx.translate(facing * -2.6, 0);
      ctx.strokeStyle = 'rgba(255,255,255,.4)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.translate(facing * 2.6, 0);
      const low = ctx.createLinearGradient(0, Y(0.52), 0, Y(0.17));
      low.addColorStop(0, 'rgba(24,14,52,0)');
      low.addColorStop(1, 'rgba(24,14,52,.5)');
      ctx.fillStyle = low;
      ctx.fillRect(ox, Y(0.52), w, h);
      for (const wheel of layout.wheels) {
        const round = ctx.createRadialGradient(X(wheel), Y(0.315), 0.34 * px, X(wheel), Y(0.315), 0.5 * px);
        round.addColorStop(0, 'rgba(24,14,52,.5)');
        round.addColorStop(1, 'rgba(24,14,52,0)');
        ctx.fillStyle = round;
        ctx.fillRect(ox, oy, w, h);
      }
      ctx.fillStyle = '#1b1b28';
      for (const z of layout.handles) ctx.fillRect(Math.min(X(z + 0.08), X(z - 0.08)), Y(layout.handleY), 0.16 * px, 8);
      ctx.fillStyle = 'rgba(20,20,34,.28)';
      ctx.fillRect(ox, Y(layout.crease), w, 2.5);
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.fillRect(ox, Y(layout.crease + 0.015), w, 2);
      // The rear lamps wrap round the corners.
      ctx.fillStyle = '#c3202a';
      if (layout.lampY) ctx.fillRect(Math.min(X(layout.back), X(layout.back + 0.12)), Y(layout.lampY), 0.12 * px, 0.115 * py);
      ctx.restore();
    }
    // From above: the bonnet, roof and boot.
    {
      const [ox, oy, w, h] = REGION.top;
      const X = (z) => ox + (z - BACK) * px;
      const mid = oy + h / 2;
      const q = h / WIDE;
      stripes.map((colour, i) => [colour, -0.36 + i * 0.14]).forEach(([colour, at]) => {
        ctx.fillStyle = colour;
        ctx.fillRect(ox, mid + at * q, w, 0.13 * q);
      });
      // The bonnet number reads from the front, the roof number from behind.
      for (const [z, r, turn] of [[layout.bonnetNumber, 58, 1], [layout.roofNumber, 62, -1]]) {
        ctx.save();
        ctx.translate(X(z), mid);
        ctx.rotate(turn * Math.PI / 2);
        roundel(0, 0, r);
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(20,20,34,.7)';
      ctx.lineWidth = 2.5;
      for (const [from, long, wide] of [layout.bonnet, layout.boot]) ctx.strokeRect(X(from), mid - (wide / 2) * q, long * px, wide * q);
      ctx.fillStyle = 'rgba(20,20,34,.85)';
      ctx.fillRect(X(layout.cowl), mid - 0.7 * q, 0.06 * px, 1.4 * q);
    }
    // The nose and the tail.
    const face = (name) => {
      const [ox, oy, w] = REGION[name];
      return { X: (x) => ox + (x / WIDE + 0.5) * w, Y: (y) => oy + (TALL - y) * py, q: w / WIDE, ox, oy, w };
    };
    {
      const { Y, ox, w } = face('front');
      ctx.fillStyle = dark;
      ctx.fillRect(ox, Y(0.33), w, 80);
    }
    {
      const { X, Y, ox, w } = face('back');
      const [x, y, wide = 130] = layout.tailText;
      text(maker, X(-x), Y(y), 21, ink, wide);
      text(model, X(x), Y(y), 21, ink, wide);
      ctx.fillStyle = dark;
      ctx.fillRect(ox, Y(0.33), w, 80);
    }
    // Small parts: the sun strip, number plate, badge and helmet.
    const patch = (name, colour, words, size, inkColour) => {
      const [ox, oy, w, h] = REGION[name];
      ctx.fillStyle = colour;
      ctx.fillRect(ox, oy, w, h);
      if (words) text(words, ox + w / 2, oy + h / 2 + 2, size, inkColour, w * 0.88);
      return [ox, oy, w, h];
    };
    patch('strip', PALETTE.neon.navy, maker, 48, '#ffcf3a');
    const [px0, py0, pw, ph] = patch('plate', '#ffcf3a', 'APEX 86', 40, '#15151f');
    ctx.strokeStyle = '#15151f';
    ctx.lineWidth = 3;
    ctx.strokeRect(px0 + 5, py0 + 5, pw - 10, ph - 10);
    patch('badge', '#15151f', badge, 38, '#ff3d8b');
    const [hx, hy, hw, hh] = patch('helmet', stripes[0]);
    ctx.fillStyle = base === stripes[0] ? dark : base;
    ctx.fillRect(hx, hy + hh * 0.3, hw, hh * 0.14);
    ctx.fillStyle = stripes[1];
    ctx.fillRect(hx, hy + hh * 0.44, hw, hh * 0.1);
  });
}
