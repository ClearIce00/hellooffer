import fs from 'node:fs';
import path from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { crc } from './icons.mjs';
const u16 = (n) => {
  const b = Buffer.alloc(2);
  b.writeUInt16LE(n);
  return b;
};
const u32 = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};
function pack(name, entries) {
  const files = [],
    central = [];
  let offset = 0;
  for (const [label, p] of entries) {
    const n = Buffer.from(label.replaceAll('\\', '/')),
      data = fs.readFileSync(p),
      zip = deflateRawSync(data, { level: 9 });
    const header = Buffer.concat([
      u16(20),
      u16(2048),
      u16(8),
      u16(0),
      u16(0x5c99),
      u32(crc(data)),
      u32(zip.length),
      u32(data.length),
      u16(n.length),
      u16(0),
    ]);
    const item = Buffer.concat([u32(0x04034b50), header, n, zip]);
    files.push(item);
    central.push(Buffer.concat([u32(0x02014b50), u16(20), header, Buffer.alloc(10), u32(offset), n]));
    offset += item.length;
  }
  const index = Buffer.concat(central);
  fs.writeFileSync(
    'release/' + name + '.zip',
    Buffer.concat([
      ...files,
      index,
      u32(0x06054b50),
      u32(0),
      u16(entries.length),
      u16(entries.length),
      u32(index.length),
      u32(offset),
      u16(0),
    ]),
  );
}
const tree = (p, base = '') =>
  fs
    .readdirSync(p, { recursive: true })
    .filter((f) => fs.statSync(path.join(p, f)).isFile())
    .map((f) => [base + f, path.join(p, f)]);
fs.mkdirSync('release', { recursive: true });
pack('hellooffer-1.3.0', tree('dist/chrome'));
pack('hellooffer-web-1.3.0', [
  ...tree('dist/web', 'web/'),
  ['serve.mjs', 'scripts/serve.mjs'],
  ['Start-HelloOffer.cmd', 'scripts/Start-HelloOffer.cmd'],
  ['README.md', 'README.md'],
]);
pack('hellooffer-source-1.3.0', [
  ...['src', 'scripts', 'tests'].flatMap((p) => tree(p, p + '/')),
  ...[
    '.gitignore',
    'manifest.json',
    'index.html',
    'package.json',
    'README.md',
    'PRIVACY.md',
    'PUBLISH.md',
    'tsconfig.json',
  ].map((p) => [p, p]),
]);
