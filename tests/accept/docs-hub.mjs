// OSC-1924: every built page is in the docs hub and the sitemap and can be reached from the home page; pages follow
// their source files. --planted-bad takes one page out of the hub.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, planted, ok, done } from './_lib.mjs';
import { DOCS, SITE, pages } from './_site.mjs';

const read = (f) => fs.readFileSync(path.join(DOCS, f), 'utf8');
const hub = planted ? read('docs.html').replaceAll('href="security.html"', 'href="x.html"') : read('docs.html');
const locs = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
// local page links of one page, as paths under documents/
const links = (f, html = f === 'docs.html' ? hub : read(f)) => [...html.matchAll(/<a\b[^<>]*?\shref="([^"#?]+)/g)].map((m) => m[1])
  .filter((h) => !/^[a-z]+:/i.test(h)).map((h) => path.posix.join(path.posix.dirname(f), h.endsWith('/') ? h + 'index.html' : h));
const all = pages.filter((f) => f !== '404.html');

// the hub's own list, not its menu or footer
const listed = new Set(links('docs.html', /<article>[\s\S]*<\/article>/.exec(hub)[0]));
for (const f of all) {
  if (f !== 'docs.html') ok(listed.has(f), `${f} is listed in the docs hub`);
  ok(locs.includes(SITE + f.replace(/(^|\/)index\.html$/, '$1')), `${f} is in the sitemap`);
}
const seen = new Set(['index.html']);
for (const f of seen) for (const l of links(f)) if (all.includes(l)) seen.add(l);
for (const f of all) ok(seen.has(f), `${f} can be reached from the home page`);
for (const f of pages) ok(/href="[^"]*docs\.html"/.test(read(f)), `${f} has a link to the docs hub`);
for (const n of ['whats-new', 'contribute', 'security', 'privacy']) ok(read('llms.txt').includes(`${SITE}${n}.html`), `llms.txt lists ${n}`);
ok(spawnSync(process.execPath, [path.join(root, 'tools/check-links.mjs')]).status === 0, 'no broken links');

// change each source in a copy of the repository, build there, and look for the change
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-hub-'));
try {
  fs.cpSync(root, tmp, { recursive: true, filter: (p) => !['.git', 'node_modules', 'ready'].includes(path.relative(root, p)) });
  const sources = [['CHANGELOG.md', 'whats-new'], ['CONTRIBUTING.md', 'contribute'], ['SECURITY.md', 'security'], ['PRIVACY.md', 'privacy']];
  for (const [src] of sources) fs.appendFileSync(path.join(tmp, src), '\nMarker from ' + src + '\n');
  fs.writeFileSync(path.join(tmp, 'documents/niyamsutra/99-new-chapter.md'), '# New chapter\n\nA chapter added by the test to see that it is published.\n');
  const build = spawnSync(process.execPath, [path.join(tmp, 'tools/build-site.mjs')], { encoding: 'utf8', env: { ...process.env, NIYAMSUTRA_DATE: '2030-01-02' } });
  ok(build.status === 0, 'the site builds in a copy: ' + build.stderr.slice(-300));
  const built = (f) => { try { return fs.readFileSync(path.join(tmp, 'documents', f), 'utf8'); } catch { return ''; } };
  for (const [src, page] of sources) ok(built(page + '.html').includes('Marker from ' + src), `${page}.html follows ${src}`);
  ok(built('docs.html').includes('niyamsutra/html/99-new-chapter.html'), 'a new chapter appears in the hub');
  ok(built('sitemap.xml').includes(`${SITE}whats-new.html</loc><lastmod>2030-01-02<`), 'a changed page gets a new lastmod');
  const quiet = `${SITE}brand/</loc><lastmod>`;
  ok(built('sitemap.xml').split(quiet)[1]?.slice(0, 10) === read('sitemap.xml').split(quiet)[1].slice(0, 10), 'an unchanged page keeps its lastmod');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
done('docs-hub');
