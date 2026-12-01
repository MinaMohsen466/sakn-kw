import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function png(S) {
  const raw = Buffer.alloc((S * 3 + 1) * S);
  const inTri = (x, y) => y >= 0.2 && y <= 0.47 && Math.abs(x - 0.5) <= (y - 0.2) * (0.3 / 0.27);
  for (let y = 0; y < S; y++) {
    raw[y * (S * 3 + 1)] = 0;
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      let c = [27 + (42 - 27) * (u + v) / 2, 51 + (74 - 51) * (u + v) / 2, 88 + (122 - 88) * (u + v) / 2];
      const roof = inTri(u, v);
      const body = u >= 0.29 && u <= 0.71 && v >= 0.45 && v <= 0.72;
      const door = u >= 0.45 && u <= 0.55 && v >= 0.58 && v <= 0.72;
      const bar = u >= 0.29 && u <= 0.71 && v >= 0.77 && v <= 0.81;
      if ((roof || body) && !door) c = [255, 255, 255];
      if (bar) c = [95, 211, 155];
      const o = y * (S * 3 + 1) + 1 + x * 3; raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2];
    }
  }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(S, 0); ih.writeUInt32BE(S, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
mkdirSync('public', { recursive: true });
for (const s of [192, 512]) writeFileSync(`public/icon-${s}.png`, png(s));
console.log('icons generated');
