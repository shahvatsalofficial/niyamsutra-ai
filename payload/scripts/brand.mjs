// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Detects the project's own look (logo, colours, name) so generated documents use it. Falls back to a neutral default.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, read, readJson } from './lib.mjs';

export const DEFAULT_BRAND = { name: '', logo: null, logoData: '', colors: { primary: '#2457d6', accent: '#0a7d3b', bg: '#ffffff', fg: '#15171a' }, sources: ['default palette (no project theme found)'], themed: false };
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const SKIP = /^(node_modules|\.git|dist|build|out|target|vendor|coverage|\.next|Pods|venv|\.venv|__pycache__)$/;
const ROLE = { primary: /^(primary|brand|main|theme|colorPrimary|color-primary|primary-color)$/i, accent: /^(accent|secondary|highlight|colorAccent|color-accent|colorSecondary)$/i, bg: /^(bg|background|surface)$/i, fg: /^(fg|foreground|text|onSurface)$/i };

function files(dir = ROOT, depth = 4, out = []) {
  if (depth < 0 || out.length > 4000) return out;
  let es;
  try { es = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of es) {
    if (SKIP.test(e.name) || (e.name.startsWith('.') && e.name !== '.storybook')) continue;
    const p = path.join(dir, e.name);
    e.isDirectory() ? files(p, depth - 1, out) : out.push(p);
  }
  return out;
}
const hexOf = (s) => { const m = String(s).match(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/); return m ? m[0].toLowerCase() : ''; };
const put = (found, role, hex, src) => { if (HEX.test(hex) && !found.colors[role]) { found.colors[role] = hex; found.sources.push(`${role} ${hex} from ${src}`); } };

export function detectBrand(root = ROOT) {
  const b = { ...DEFAULT_BRAND, colors: { ...DEFAULT_BRAND.colors }, sources: [], themed: false };
  const found = { colors: {}, sources: b.sources };
  const all = files(root);
  const rel = (f) => path.relative(root, f).split(path.sep).join('/');

  const pj = readJson(path.join(root, 'package.json'), {});
  b.name = pj.displayName || pj.name || path.basename(root);

  // logo: prefer svg, then png; folders that usually hold brand assets rank first
  const logos = all.filter((f) => /(^|[\\/])(logo|brand|wordmark|logomark)([-_.][^\\/]*)?\.(svg|png|jpe?g|webp)$/i.test(f) && !/favicon|node_modules/i.test(f) && !fs.lstatSync(f).isSymbolicLink());
  logos.sort((x, y) => (/\.svg$/i.test(y) ? 1 : 0) - (/\.svg$/i.test(x) ? 1 : 0) || (/(brand|public|assets|static|docs|logo)/i.test(rel(y)) ? 1 : 0) - (/(brand|public|assets|static|docs|logo)/i.test(rel(x)) ? 1 : 0) || fs.statSync(x).size - fs.statSync(y).size);
  if (logos.length) {
    const f = logos[0];
    b.logo = rel(f);
    b.sources.push('logo ' + b.logo);
    try { if (fs.statSync(f).size <= 300000) b.logoData = `data:${/svg/i.test(f) ? 'image/svg+xml' : /png/i.test(f) ? 'image/png' : /webp/i.test(f) ? 'image/webp' : 'image/jpeg'};base64,${fs.readFileSync(f).toString('base64')}`; } catch { /* leave empty */ }
  }

  // tailwind.config.*: colors { primary: '#..' } or { primary: { DEFAULT: '#..', 500: '#..' } }
  for (const f of all.filter((x) => /tailwind\.config\.(js|cjs|mjs|ts)$/.test(x))) {
    const t = read(f);
    for (const [role, re] of Object.entries(ROLE)) {
      const m = t.match(new RegExp(`['"]?${re.source.slice(1, -1)}['"]?\\s*:\\s*(?:['"](#[0-9a-fA-F]{3,6})['"]|\\{[^}]*?(?:DEFAULT|500)['"]?\\s*:\\s*['"](#[0-9a-fA-F]{3,6})['"])`, 'i'));
      if (m) put(found, role, (m[2] || m[3] || '').toLowerCase(), rel(f));
    }
  }
  // CSS custom properties / Android colors / SCSS variables
  for (const f of all.filter((x) => /\.(css|scss|less)$/.test(x) && fs.statSync(x).size < 400000).slice(0, 60)) {
    const t = read(f);
    for (const m of t.matchAll(/--([\w-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\b/g)) {
      const key = m[1].replace(/^(color|clr|brand)-/, '');
      for (const [role, re] of Object.entries(ROLE)) if (re.test(key) || re.test(m[1])) put(found, role, m[2].toLowerCase(), rel(f));
    }
    for (const m of t.matchAll(/\$([\w-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\b/g)) for (const [role, re] of Object.entries(ROLE)) if (re.test(m[1])) put(found, role, m[2].toLowerCase(), rel(f));
  }
  for (const f of all.filter((x) => /(colors|styles)\.xml$/.test(x))) for (const m of read(f).matchAll(/<color name="(\w+)">(#[0-9a-fA-F]{3,8})<\/color>/g)) for (const [role, re] of Object.entries(ROLE)) if (re.test(m[1])) put(found, role, m[2].slice(0, 7).toLowerCase(), rel(f));
  // web manifest + html meta
  for (const f of all.filter((x) => /(manifest\.json|\.webmanifest)$/.test(x))) { const j = readJson(f, {}); if (j.theme_color) put(found, 'primary', hexOf(j.theme_color), rel(f)); if (j.background_color) put(found, 'bg', hexOf(j.background_color), rel(f)); }
  for (const f of all.filter((x) => /index\.html$/.test(x)).slice(0, 5)) { const m = read(f).match(/<meta[^>]+name=["']theme-color["'][^>]+content=["'](#[0-9a-fA-F]{3,6})["']/i); if (m) put(found, 'primary', m[1].toLowerCase(), rel(f)); }
  // explicit override in the config (docs.theme)
  for (const [k, v] of Object.entries(found.colors)) b.colors[k] = v;
  b.themed = !!(b.logo || Object.keys(found.colors).length);
  if (!b.themed) b.sources = DEFAULT_BRAND.sources.slice();
  return b;
}
