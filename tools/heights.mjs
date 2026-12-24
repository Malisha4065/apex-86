// Reads "terrarium" height tiles (256 px PNG, 8-bit RGB) from a folder.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';

const SIZE = 256;

function decodePng(file) {
  const data = readFileSync(file);
  let at = 8;
  let header;
  const parts = [];
  while (at < data.length) {
    const length = data.readUInt32BE(at);
    const type = data.toString('latin1', at + 4, at + 8);
    const body = data.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') {
      header = { width: body.readUInt32BE(0), height: body.readUInt32BE(4), depth: body[8], colour: body[9], interlace: body[12] };
    }
    if (type === 'IDAT') parts.push(body);
    at += 12 + length;
  }
  const channels = { 2: 3, 6: 4 }[header.colour];
  if (!channels || header.depth !== 8 || header.interlace) throw new Error(`${file}: unsupported PNG type`);
  const raw = inflateSync(Buffer.concat(parts));
  const stride = header.width * channels;
  const out = new Uint8Array(stride * header.height);
  for (let y = 0; y < header.height; y += 1) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x += 1) {
      const a = x >= channels ? out[y * stride + x - channels] : 0;
      const b = y ? out[(y - 1) * stride + x] : 0;
      const c = x >= channels && y ? out[(y - 1) * stride + x - channels] : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) {
        const pa = Math.abs(b - c);
        const pb = Math.abs(a - c);
        const pc = Math.abs(a + b - 2 * c);
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[y * stride + x] = raw[y * (stride + 1) + 1 + x] + add;
    }
  }
  return { out, channels };
}

export function openHeights(folder, zoom, prefix = 't') {
  const cache = new Map();
  const world = SIZE * 2 ** zoom;

  function pixel(px, py) {
    const key = `${Math.floor(px / SIZE)}_${Math.floor(py / SIZE)}`;
    if (!cache.has(key)) cache.set(key, decodePng(join(folder, `${prefix}_${key}.png`)));
    const { out, channels } = cache.get(key);
    const i = ((py % SIZE) * SIZE + (px % SIZE)) * channels;
    return out[i] * 256 + out[i + 1] + out[i + 2] / 256 - 32768;
  }

  // Height in metres at a latitude and longitude, blended between pixels.
  return function heightAt(lat, lon) {
    const x = ((lon + 180) / 360) * world - 0.5;
    const y = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * world - 0.5;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    return (pixel(x0, y0) * (1 - fx) + pixel(x0 + 1, y0) * fx) * (1 - fy)
      + (pixel(x0, y0 + 1) * (1 - fx) + pixel(x0 + 1, y0 + 1) * fx) * fy;
  };
}

// Reads a plain grid of heights: { lat0, lon0, dLat, dLon, cols, rows, values }.
export function openGrid(file) {
  const { lat0, lon0, dLat, dLon, cols, rows, values } = JSON.parse(readFileSync(file, 'utf8'));
  return function heightAt(lat, lon) {
    const x = Math.min(Math.max((lon - lon0) / dLon, 0), cols - 1.001);
    const y = Math.min(Math.max((lat - lat0) / dLat, 0), rows - 1.001);
    const c = Math.floor(x);
    const r = Math.floor(y);
    const h = (cc, rr) => values[rr * cols + cc];
    return (h(c, r) * (1 - x + c) + h(c + 1, r) * (x - c)) * (1 - y + r) + (h(c, r + 1) * (1 - x + c) + h(c + 1, r + 1) * (x - c)) * (y - r);
  };
}
