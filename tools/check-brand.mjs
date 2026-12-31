#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Checks documents/brand (or the folder given): SVG safety and XML form, PNG sizes and corners, favicon.ico, colour tokens. Exit 0 = good, 1 = not.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng } from '../payload/scripts/png.mjs';

const COLORS = { 'niyam-navy': '#16213A', 'thread-navy': '#2C4170', 'sutra-saffron': '#F0933F', 'deep-saffron': '#C2570C', 'saffron-ink': '#9A4306', 'seam-sand': '#FFD9B0', glow: '#FFB877', white: '#FFFFFF', paper: '#F7F8FC', deep: '#0D1321', fog: '#E9EDF6' };
const PAIRS = ['niyam-navy/white', 'niyam-navy/paper', 'saffron-ink/white', 'saffron-ink/paper', 'white/deep-saffron', 'glow/deep', 'glow/niyam-navy', 'fog/deep', 'fog/niyam-navy'];
const OPAQUE = new Set(['apple-touch-icon-180x180.png']); // iOS fills transparency with black
const NEEDED = ['logo-mark.svg', 'logo-mark-on-dark.svg', 'logo-mark-white.svg', 'logo-mark-mono.svg', 'logo-glyph.svg', 'favicon.svg', 'favicon.ico', 'logo-horizontal-light.svg', 'logo-horizontal-dark.svg', 'logo-stacked-light.svg', 'logo-stacked-dark.svg', 'favicon-16x16.png', 'favicon-32x32.png', 'logo-mark-512x512.png', 'apple-touch-icon-180x180.png', 'brand-tokens.css', 'brand-tokens.json', 'README.md'];

// shortcut: a strict subset of XML (no DOCTYPE, CDATA or processing instructions besides the declaration), which is all a logo needs
function svgProblems(src) {
  const out = [], stack = []; let roots = 0, last = 0;
  let s = src.replace(/^\uFEFF?(<\?xml\s[^?]*\?>)?/, '');
  for (let p; p !== s;) { p = s; s = s.replace(/<!--(?:(?!--)[\s\S])*-->/g, ''); }
  const textOk = (t) => !/<|&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(t);
  const tag = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[A-Za-z_][\w.:-]*\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/g;
  for (const m of s.matchAll(tag)) {
    const between = s.slice(last, m.index); last = m.index + m[0].length;
    if (!textOk(between) || (!stack.length && between.trim())) out.push('not valid XML');
    const [, close, name, attrs, self] = m, local = name.split(':').pop().toLowerCase();
    if (close) { if (attrs || self || stack.pop() !== name) out.push(`not valid XML: </${name}>`); continue; }
    if (!stack.length) { roots++; if (local !== 'svg') out.push('root is not <svg>'); }
    if (!self) stack.push(name);
    if (local === 'script' || local === 'foreignobject') out.push(`<${local}> element`);
    if (local === 'text') out.push('<text> element');
    if (local === 'style' && /@import|url\(|\\/i.test(s.slice(last, s.indexOf('<', last)))) out.push('external reference in <style>');
    const seen = new Set();
    for (const [, key, v1, v2] of attrs.matchAll(/([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const v = v1 ?? v2, k = key.toLowerCase();
      if (seen.has(key)) out.push(`not valid XML: repeated ${key}`);
      seen.add(key);
      if (!textOk(v)) out.push('not valid XML: bad character in attribute');
      if (k.startsWith('on')) out.push(`script handler ${key}`);
      if (k === 'xmlns' || k.startsWith('xmlns:')) continue;
      if ((/(^|:)(href|src)$/.test(k) && !v.startsWith('#')) || /url\(\s*(?!['"]?#)|@import|\/\/|\\/i.test(v) || k === 'xml:base') out.push(`external reference in ${key}`);
    }
  }
  if (!textOk(s.slice(last)) || s.slice(last).trim() || stack.length || roots !== 1) out.push('not valid XML');
  return [...new Set(out)];
}

const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

export function checkBrand(dir) {
  const bad = []; let count = 0;
  const read = (f) => fs.readFileSync(path.join(dir, f));
  for (const f of NEEDED) if (!fs.existsSync(path.join(dir, f))) bad.push(`${f}: missing`);
  const names = fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).map(String) : [];
  for (const f of names) {
    if (/\.svg$/i.test(f)) { count++; for (const p of svgProblems(read(f).toString('utf8'))) bad.push(`${f}: ${p}`); }
    if (!/\.png$/i.test(f)) continue;
    count++;
    try {
      const size = /-(\d+)x(\d+)\.png$/.exec(f), img = decodePng(read(f));
      if (!size) bad.push(`${f}: no WxH in the file name`);
      else if (img.w !== +size[1] || img.h !== +size[2]) bad.push(`${f}: is ${img.w}x${img.h}`);
      if (!OPAQUE.has(path.basename(f)) && img.data[3] !== 0) bad.push(`${f}: corner alpha is ${img.data[3]}, not 0`);
    } catch (e) { bad.push(`${f}: ${e.message}`); }
  }
  try {
    const b = read('favicon.ico'), n = b.readUInt16LE(4);
    if (b.readUInt16LE(0) !== 0 || b.readUInt16LE(2) !== 1 || !n) throw new Error('not an icon file');
    for (let i = 0; i < n; i++) {
      const p = 6 + 16 * i, len = b.readUInt32LE(p + 8), off = b.readUInt32LE(p + 12), img = decodePng(b.subarray(off, off + len));
      if (img.w !== (b[p] || 256) || img.h !== (b[p + 1] || 256)) throw new Error(`entry ${i} size does not match`);
    }
  } catch (e) { bad.push(`favicon.ico: ${e.message}`); }
  try {
    const json = JSON.parse(read('brand-tokens.json')), css = read('brand-tokens.css').toString('utf8');
    const vars = Object.fromEntries([...css.matchAll(/--ns-([\w-]+)\s*:\s*([^;}]+)/g)].map((m) => [m[1], m[2].trim()]));
    for (const [from, got] of [['json', json.colors], ['css', vars]]) {
      for (const k of new Set([...Object.keys(COLORS), ...Object.keys(got)])) if (got[k] !== COLORS[k]) bad.push(`brand-tokens.${from}: ${k} is ${got[k]}, expected ${COLORS[k]}`);
    }
    const listed = json.textPairs.map((p) => `${p.text}/${p.background}`);
    for (const p of PAIRS) if (!listed.includes(p)) bad.push(`brand-tokens.json: text pair ${p} is missing`);
    for (const p of json.textPairs) {
      const r = contrast(json.colors[p.text], json.colors[p.background]);
      if (!(r >= 4.5)) bad.push(`contrast ${p.text} on ${p.background} is ${r.toFixed(2)}:1, under 4.5:1`);
    }
  } catch (e) { bad.push(`brand tokens: ${e.message}`); }
  return { bad, count };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { bad, count } = checkBrand(process.argv[2] ?? fileURLToPath(new URL('../documents/brand', import.meta.url)));
  for (const b of bad) console.log('FAIL ' + b);
  console.log(`check-brand: ${count} images checked, ${bad.length} problems`);
  process.exit(bad.length ? 1 : 0);
}
