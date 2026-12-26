// Bespoke minimalist shield + medical cross icon for Hospital Bill 501(r) Shield.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function inShield(nx, ny) {
  // Normalized coordinates [-1, 1]; crisp heraldic shield silhouette
  const ax = Math.abs(nx);
  if (ny < -0.58 || ny > 0.62) return false;
  if (ny <= 0.05) return ax <= 0.52;
  const t = (ny - 0.05) / 0.57; // 0 -> 1
  const halfWidth = 0.52 * (1 - 0.92 * t * t);
  return ax <= halfWidth;
}

function inCross(nx, ny) {
  const ax = Math.abs(nx);
  const ay = Math.abs(ny + 0.04);
  const arm = 0.24;
  const thick = 0.085;
  return (ax <= thick && ay <= arm) || (ay <= thick && ax <= arm);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = ((x + 0.5) / n) * 2 - 1;
      const ny = ((y + 0.5) / n) * 2 - 1;
      const shield = inShield(nx, ny);
      const cross = shield && inCross(nx, ny);
      // Forest green background (#345747), warm paper shield (#f5f3ec), forest cross (#345747)
      const color = shield ? (cross ? 0x345747 : 0xf5f3ec) : 0x345747;
      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
