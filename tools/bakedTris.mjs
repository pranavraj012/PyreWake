// node tools/bakedTris.mjs [prefix] : triangles of each baked model, full and lo (and xs), and its size (m), from the .bin headers.
import fs from 'node:fs';
const dir = 'public/baked', pre = process.argv[2] ?? 'ash';
const head = f => { const b = fs.readFileSync(`${dir}/${f}`); const hl = b.readUInt32LE(0); return JSON.parse(b.subarray(4, 4 + hl).toString()); };
const names = fs.readdirSync(dir).filter(f => f.startsWith(pre) && f.endsWith('.bin') && !/\.(lo|xs)\.bin$/.test(f)).map(f => f.slice(0, -4));
for (const n of names) {
  const h = head(n + '.bin'), row = [n.padEnd(14), String(h.ni / 3).padStart(7), 'size', h.hi.map((v, i) => (v - h.lo[i]).toFixed(1)).join('x')];
  for (const l of ['.lo', '.xs']) if (fs.existsSync(`${dir}/${n}${l}.bin`)) row.push(l, String(head(n + l + '.bin').ni / 3));
  console.log(row.join(' '));
}
