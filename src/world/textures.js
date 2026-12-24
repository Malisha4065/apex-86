// Every texture is painted here in code, so there are no image files.
import * as THREE from 'three';
import { createRandom } from '../engine/maths.js';
import { PALETTE } from './palette.js';

export function paint(width, height, draw, { repeat = false, mips = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.generateMipmaps = mips;
  if (!mips) texture.minFilter = THREE.LinearFilter;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function speckle(ctx, w, h, count, random, tones, size = 2) {
  for (let i = 0; i < count; i += 1) {
    ctx.fillStyle = tones[Math.floor(random() * tones.length)];
    ctx.fillRect(random() * w, random() * h, 1 + random() * size, 1 + random() * size);
  }
}

// Pale noise that gets multiplied by the ground's own colour.
export const groundTexture = () => paint(256, 256, (ctx, w, h) => {
  const random = createRandom(5);
  ctx.fillStyle = '#e9e9e9';
  ctx.fillRect(0, 0, w, h);
  speckle(ctx, w, h, 5200, random, ['#ffffff', '#d2d2d2', '#c2c2c2', '#f4f4f4'], 3);
}, { repeat: true });

// Across: the full width of the road. Along: 24 metres.
export const roadTexture = () => paint(1024, 1024, (ctx, w, h) => {
  const random = createRandom(11);
  ctx.fillStyle = '#85818a';
  ctx.fillRect(0, 0, w, h);
  speckle(ctx, w, h, 26000, random, ['#7c7882', '#8f8b94', '#76727c', '#96929a'], 3);
  // Rubber laid down in two broad tracks.
  for (const centre of [0.36, 0.64]) {
    const band = ctx.createLinearGradient((centre - 0.13) * w, 0, (centre + 0.13) * w, 0);
    band.addColorStop(0, 'rgba(38,34,46,0)');
    band.addColorStop(0.5, 'rgba(48,44,54,.42)');
    band.addColorStop(1, 'rgba(38,34,46,0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.fillStyle = 'rgba(44,40,52,.5)';
  ctx.fillRect(w * 0.497, 0, 3, h); // the join between two strips of asphalt
  ctx.fillStyle = '#f3efe6';
  ctx.fillRect(w * 0.012, 0, w * 0.014, h);
  ctx.fillRect(w * 0.974, 0, w * 0.014, h);
}, { repeat: true });

export const kerbTexture = () => paint(64, 256, (ctx, w, h) => {
  ctx.fillStyle = PALETTE.kerbA;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = PALETTE.kerbB;
  ctx.fillRect(0, h / 2, w, h / 2);
}, { repeat: true });

export const armcoTexture = () => paint(256, 128, (ctx, w, h) => {
  const steel = ctx.createLinearGradient(0, 0, 0, h);
  for (const [at, tone] of [[0, '#f0f1f5'], [0.14, '#b9bdc9'], [0.24, '#7d8292'], [0.33, '#dfe2ea'], [0.47, '#a9aebb'], [0.52, '#5e6273'], [0.57, '#eef0f5'], [0.75, '#a4a9b7'], [0.86, '#6d7182'], [1, '#4d5060']]) steel.addColorStop(at, tone);
  ctx.fillStyle = steel;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(40,42,58,.8)';
  ctx.fillRect(0, 0, 10, h);
}, { repeat: true });

export const tyreTexture = () => paint(256, 128, (ctx, w, h) => {
  ctx.fillStyle = '#17161c';
  ctx.fillRect(0, 0, w, h);
  for (let col = 0; col < 4; col += 1) {
    ctx.fillStyle = col < 2 ? '#e9e4da' : '#d8342c';
    for (let row = 0; row < 3; row += 1) ctx.fillRect(col * 64 + 3, row * 43 + 4, 58, 34);
  }
}, { repeat: true });

export const BOARDS = [
  ['NEONOL', '#ff3d8b', '#fff4de', 'OILS'], ['KORVEX', '#1c2466', '#ffcf3a', 'TYRES'],
  ['GRIDLOCK', '#d8342c', '#ffffff', 'COLA'], ['TURBOZADE', '#ffcf3a', '#1c2466', ''],
  ['PIXELTONE', '#18c7c0', '#1c2466', 'CAR AUDIO'], ['MAXIDRIVE', '#fff4de', '#d8342c', ''],
];
// All the advertising boards in one picture, stacked.
export const boardsTexture = () => paint(1024, 1024, (ctx, w, h) => {
  const row = h / 8;
  BOARDS.forEach(([name, back, front, small], i) => {
    ctx.fillStyle = back;
    ctx.fillRect(0, i * row, w, row);
    ctx.fillStyle = front;
    ctx.fillRect(0, i * row + 8, w, 5);
    ctx.fillRect(0, (i + 1) * row - 13, w, 5);
    ctx.textBaseline = 'middle';
    ctx.font = `italic 900 ${small ? 84 : 92}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = small ? 'left' : 'center';
    ctx.fillText(name, small ? 40 : w / 2, (i + 0.52) * row, small ? w * 0.62 : w * 0.9);
    ctx.font = 'italic 700 48px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(small, w - 40, (i + 0.54) * row, w * 0.27);
  });
});

export const crowdTexture = () => paint(512, 256, (ctx, w, h) => {
  const random = createRandom(23);
  ctx.fillStyle = '#4b4660';
  ctx.fillRect(0, 0, w, h);
  const shirts = ['#ff3d8b', '#ffcf3a', '#18c7c0', '#fff4de', '#d8342c', '#3f6fd8', '#ff8a2a', '#f4f4f4', '#2b2b46'];
  for (let y = 10; y < h; y += 16) {
    ctx.fillStyle = '#35314a';
    ctx.fillRect(0, y + 8, w, 5);
    for (let x = 3; x < w; x += 10) {
      if (random() < 0.14) continue;
      ctx.fillStyle = shirts[Math.floor(random() * shirts.length)];
      ctx.fillRect(x + random() * 2, y, 8, 9);
      ctx.fillStyle = ['#f0c09a', '#c98d62', '#8a5a3c'][Math.floor(random() * 3)];
      ctx.fillRect(x + 2 + random() * 2, y - 5, 4, 5);
    }
  }
}, { repeat: true });

export const wallTexture = () => paint(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#f2ebe2';
  ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 64) {
    ctx.fillStyle = '#6f7fa8';
    ctx.fillRect(x + 10, 70, 44, 90);
    ctx.fillStyle = '#aebde0';
    ctx.fillRect(x + 10, 70, 44, 22);
  }
  ctx.fillStyle = '#cfc4bb';
  ctx.fillRect(0, h - 22, w, 22);
}, { repeat: true });
