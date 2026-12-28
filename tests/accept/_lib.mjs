// Shared by tests/accept/*.mjs. Exit 0 = accepted, 1 = not. --planted-bad breaks the product on purpose, so the script must exit 1.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const planted = process.argv.includes('--planted-bad');
const fails = [];
let n = 0;
export const ok = (cond, label) => { n++; if (!cond) fails.push(label); };
const text = (f) => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return ''; } };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// the new section must be in README.md, its documents/ page and the built website page, and every local link there must resolve
export function docs(heading, page) {
  const html = `documents/niyamsutra/html/${page}.html`;
  ok(text('README.md').includes(heading), `README.md has "${heading}"`);
  ok(text(`documents/niyamsutra/${page}.md`).includes(heading), `documents page ${page}.md has "${heading}"`);
  ok(text(html).replace(/<[^>]*>/g, '').includes(esc(heading)), `built ${page}.html has "${heading}" (run the site builder)`);
  for (const [, href] of text(html).matchAll(/href="([^"#?]+)[^"]*"/g)) {
    if (/^[a-z]+:|^\/\//i.test(href)) continue;
    ok(fs.existsSync(path.resolve(root, path.dirname(html), href)), `link ${href} in ${page}.html resolves`);
  }
}
export function done(name) {
  for (const f of fails.slice(0, 30)) console.log('FAIL ' + f);
  console.log(`${name}: ${n - fails.length}/${n} passed`);
  process.exit(fails.length ? 1 : 0);
}
