import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
export function crc(buf) {
  let c = -1;
  for (const byte of buf) {
    c ^= byte;
    for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return ~c >>> 0;
}
function int(n) {
  const buf = Buffer.alloc(4);
  buf.writeUInt32BE(n);
  return buf;
}
function chunk(k, d) {
  const data = Buffer.concat([Buffer.from(k), d]);
  return Buffer.concat([int(d.length), data, int(crc(data))]);
}
export function icons(dir) {
  for (const n of [16, 32, 48, 128]) {
    const pixels = Buffer.alloc((n * 4 + 1) * n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        let i = y * (n * 4 + 1) + 1 + x * 4,
          a = (x + 0.5) / n,
          b = (y + 0.5) / n;
        let d = Math.hypot(Math.max(Math.abs(a - 0.5) - 0.23, 0), Math.max(Math.abs(b - 0.5) - 0.23, 0));
        let bubble =
          Math.hypot(a - 0.5, b - 0.47) < 0.317 ||
          (a >= 0.23 && a < 0.48 && b < 0.98 - a * 0.66 && b > 0.5);
        let star = Math.sqrt(Math.abs(a - 0.5)) + Math.sqrt(Math.abs(b - 0.47)) < 0.445;
        pixels.set(
          bubble && !star
            ? [255, 255, 255, 255]
            : [63 + 65 * b, 96 - 24 * b, 242, Math.min(255, Math.max(0, 255 * ((0.27 - d) * n + 0.5)))],
          i,
        );
      }
    writeFileSync(
      dir + '/' + n + '.png',
      Buffer.concat([
        Buffer.from('89504e470d0a1a0a', 'hex'),
        chunk('IHDR', Buffer.concat([int(n), int(n), Buffer.from([8, 6, 0, 0, 0])])),
        chunk('IDAT', deflateSync(pixels)),
        chunk('IEND', Buffer.alloc(0)),
      ]),
    );
  }
}
