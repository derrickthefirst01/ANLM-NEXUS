import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'public/icons');
mkdirSync(outDir, { recursive: true });

const NAVY = [16, 42, 67, 255];
const TEAL = [15, 157, 145, 255];
const GOLD = [214, 168, 79, 255];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Color of the mark at normalized coordinates (0..1), content scaled about the center.
function sample(u, v, contentScale) {
  const su = 0.5 + (u - 0.5) / contentScale;
  const sv = 0.5 + (v - 0.5) / contentScale;
  let color = NAVY;

  const tealDist = Math.hypot(su - 0.485, sv - 0.45);
  if (Math.abs(tealDist - 0.295) < 0.072) color = TEAL;

  const goldDist = Math.hypot(su - 0.615, sv - 0.605);
  if (goldDist < 0.205 && goldDist > 0.145) color = GOLD;

  const nodes = [
    [0.485 + Math.cos(Math.PI * 0.86) * 0.295, 0.45 + Math.sin(Math.PI * 0.86) * 0.295],
  ];
  for (const [nx, ny] of nodes) {
    if (Math.hypot(su - nx, sv - ny) < 0.045) color = GOLD;
  }

  if (Math.hypot(su - 0.485, sv - 0.45) < 0.055) color = GOLD;

  return color;
}

function render(size, contentScale = 0.92, supersample = 3) {
  const big = size * supersample;
  const pixels = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < supersample; sy += 1) {
        for (let sx = 0; sx < supersample; sx += 1) {
          const [pr, pg, pb] = sample(
            (x * supersample + sx + 0.5) / big,
            (y * supersample + sy + 0.5) / big,
            contentScale,
          );
          r += pr;
          g += pg;
          b += pb;
        }
      }
      const count = supersample * supersample;
      const index = (y * size + x) * 4;
      pixels[index] = Math.round(r / count);
      pixels[index + 1] = Math.round(g / count);
      pixels[index + 2] = Math.round(b / count);
      pixels[index + 3] = 255;
    }
  }
  return encodePng(size, size, pixels);
}

const outputs = [
  ['icon-192.png', 192, 0.92],
  ['icon-512.png', 512, 0.92],
  ['icon-maskable-512.png', 512, 0.8],
  ['apple-touch-icon.png', 180, 0.92],
];

for (const [name, size, scale] of outputs) {
  writeFileSync(resolve(outDir, name), render(size, scale));
  console.log(`generated public/icons/${name} (${size}x${size})`);
}
