#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// OSC-1890: the brand kit passes its check, and the check fails on each planted fault. --planted-bad plants a script in the logo.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { root, planted, ok, done } from './_lib.mjs';
import { checkBrand } from '../../tools/check-brand.mjs';
import { encodePng } from '../../payload/scripts/png.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-brand-'));
const src = path.join(root, 'documents', 'brand');
const file = (f) => path.join(tmp, f);
const reset = () => { fs.rmSync(tmp, { recursive: true, force: true }); fs.cpSync(src, tmp, { recursive: true }); };
const inject = (f, s) => fs.writeFileSync(file(f), fs.readFileSync(file(f), 'utf8').replace('</svg>', s + '</svg>'));
const edit = (f, a, b) => fs.writeFileSync(file(f), fs.readFileSync(file(f), 'utf8').replace(a, b));

reset();
if (planted) inject('logo-mark.svg', '<script>alert(1)</script>');
const clean = checkBrand(tmp);
ok(clean.bad.length === 0, `brand kit is clean: ${clean.bad.join('; ')}`);

const faults = [
  ['broken XML', () => inject('logo-mark.svg', '<g>'), /not valid XML/],
  ['bare ampersand', () => inject('logo-mark.svg', 'a & b'), /not valid XML/],
  ['external href', () => inject('logo-mark.svg', '<image href="https://example.com/a.png"/>'), /external reference/],
  ['external url()', () => inject('logo-mark.svg', '<rect fill="url(other.svg#a)"/>'), /external reference/],
  ['script', () => inject('logo-mark.svg', '<script>1</script>'), /<script>/],
  ['event handler', () => inject('logo-mark.svg', '<rect onload="1"/>'), /script handler/],
  ['text element', () => inject('logo-mark.svg', '<text>N</text>'), /<text>/],
  ['wrong PNG size', () => fs.renameSync(file('favicon-32x32.png'), file('favicon-33x33.png')), /is 32x32/],
  ['opaque corner', () => fs.writeFileSync(file('favicon-16x16.png'), encodePng(16, 16, Buffer.alloc(1024, 255))), /corner alpha/],
  ['wrong token', () => edit('brand-tokens.css', '#16213A', '#000000'), /niyam-navy/],
  ['low contrast pair', () => edit('brand-tokens.json', '"textPairs": [', '"textPairs": [{"text":"sutra-saffron","background":"white"},'), /under 4.5:1/],
  ['missing file', () => fs.rmSync(file('favicon.ico')), /missing/],
];
for (const [label, plant, want] of faults) { reset(); plant(); ok(checkBrand(tmp).bad.some((b) => want.test(b)), `check catches: ${label}`); }
fs.rmSync(tmp, { recursive: true, force: true });
const readme = fs.readFileSync(new URL('../../README.md', import.meta.url), 'utf8');
const header = /<picture>[\s\S]*?<\/picture>/.exec(readme)?.[0] || '';
ok(['logo-horizontal-dark.svg', 'logo-horizontal-light.svg', 'alt="NiyamSutra AI"', 'width="420"'].every((x) => header.includes(x)), 'the README header shows the logo for light and dark');
done('brand');
