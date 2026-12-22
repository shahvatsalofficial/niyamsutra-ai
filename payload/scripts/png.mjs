// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Minimal PNG reader / writer (no dependency) for visual comparison. Reads 8-bit grey, grey+alpha, RGB, RGBA and palette images that are not interlaced
// (what browsers write); writes 8-bit RGBA. shortcut: 16-bit and interlaced files are refused, upgrade if a tool ever produces them.
import zlib from 'node:zlib';
import { crc32 } from './docx.mjs';

const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function decodePng(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 33 || !buf.subarray(0, 8).equals(SIG)) throw new Error('not a PNG file');
  let p = 8, w = 0, h = 0, depth = 0, ct = 0, il = 0, plte = null, trns = null; const idat = [];
  while (p + 8 <= buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; ct = d[9]; il = d[12]; }
    else if (type === 'PLTE') plte = d; else if (type === 'tRNS') trns = d; else if (type === 'IDAT') idat.push(d); else if (type === 'IEND') break;
    p += 12 + len;
  }
  if (!w || !h || w * h > 40e6) throw new Error('PNG size is missing or too large');
  if (depth !== 8 || il !== 0 || ![0, 2, 3, 4, 6].includes(ct)) throw new Error(`PNG kind not supported (depth ${depth}, colour type ${ct}, interlace ${il})`);
  const bpp = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct], stride = w * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  if (raw.length < (stride + 1) * h) throw new Error('PNG data is truncated');
  const out = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[dst + x - bpp] : 0, b = y ? out[dst - stride + x] : 0, c = x >= bpp && y ? out[dst - stride + x - bpp] : 0;
      let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      else if (f !== 0) throw new Error('bad PNG filter');
      out[dst + x] = v & 255;
    }
  }
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const s = i * bpp, o = i * 4;
    if (ct === 6) { out.copy(rgba, o, s, s + 4); }
    else if (ct === 2) { rgba[o] = out[s]; rgba[o + 1] = out[s + 1]; rgba[o + 2] = out[s + 2]; rgba[o + 3] = 255; }
    else if (ct === 0) { rgba[o] = rgba[o + 1] = rgba[o + 2] = out[s]; rgba[o + 3] = 255; }
    else if (ct === 4) { rgba[o] = rgba[o + 1] = rgba[o + 2] = out[s]; rgba[o + 3] = out[s + 1]; }
    else { const k = out[s]; if (!plte || k * 3 + 2 >= plte.length) throw new Error('bad palette'); rgba[o] = plte[k * 3]; rgba[o + 1] = plte[k * 3 + 1]; rgba[o + 2] = plte[k * 3 + 2]; rgba[o + 3] = trns && k < trns.length ? trns[k] : 255; }
  }
  return { w, h, data: rgba };
}

export function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); // filter 0 on every row
  const chunk = (type, d) => { const t = Buffer.from(type, 'latin1'), len = Buffer.alloc(4), crc = Buffer.alloc(4); len.writeUInt32BE(d.length); crc.writeUInt32BE(crc32(Buffer.concat([t, d]))); return Buffer.concat([len, t, d, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// compare two decoded images: share of pixels that differ by more than `tol` in any channel, plus a diff image (differences red, the rest faded)
export function diffImages(a, b, tol = 16) {
  if (a.w !== b.w || a.h !== b.h) return { sizeChanged: true, a: `${a.w}x${a.h}`, b: `${b.w}x${b.h}` };
  const out = Buffer.alloc(a.w * a.h * 4); let n = 0;
  for (let i = 0; i < a.w * a.h; i++) {
    const o = i * 4; const d = Math.max(Math.abs(a.data[o] - b.data[o]), Math.abs(a.data[o + 1] - b.data[o + 1]), Math.abs(a.data[o + 2] - b.data[o + 2]), Math.abs(a.data[o + 3] - b.data[o + 3]));
    if (d > tol) { n++; out[o] = 230; out[o + 1] = 30; out[o + 2] = 30; out[o + 3] = 255; }
    else { out[o] = 255 - ((255 - b.data[o]) >> 2); out[o + 1] = 255 - ((255 - b.data[o + 1]) >> 2); out[o + 2] = 255 - ((255 - b.data[o + 2]) >> 2); out[o + 3] = 255; }
  }
  return { sizeChanged: false, different: n, total: a.w * a.h, percent: (n / (a.w * a.h)) * 100, image: encodePng(a.w, a.h, out) };
}
