// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// OSC-1923: the architecture page has a complete module map, light and dark diagrams, a threat table and links to it.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, root, planted } from './_lib.mjs';
import { diagram } from '../../tools/site/tokens.mjs';
import { CHAPTER, modules, render } from '../../tools/build-module-map.mjs';

const read = (f) => { try { return fs.readFileSync(path.resolve(root, f), 'utf8').replace(/\r\n/g, '\n'); } catch { return ''; } };
let md = read(CHAPTER);
if (planted) md = md.replace(/\n\| `gate\.mjs` \|[^\n]*/, ''); // a module drops out of the map

const map = /<!-- module-map:start -->([\s\S]*?)<!-- module-map:end -->/.exec(md)?.[1] ?? '';
for (const m of modules()) ok(map.includes(`| \`${m}\` |`), `module map lists ${m}`);
ok(render(md) === md, 'module map is up to date (node tools/build-module-map.mjs)');

const pics = [...md.matchAll(/^!\[([^\]]*)\]\(\.\.\/img\/([a-z-]+)\.svg\)$/gm)];
for (const n of ['context', 'install', 'gate', 'ci', 'data']) ok(pics.some((p) => p[2] === 'arch-' + n), `diagram arch-${n} is on the page`);
for (const [, alt, name] of pics) {
  ok(alt.length >= 20, `${name} has a text description on the page`);
  for (const [suffix, theme] of [['', diagram.light], ['-dark', diagram.dark]]) {
    const svg = read(`documents/img/${name}${suffix}.svg`);
    ok(/<title>[^<]+<\/title>/.test(svg) && /<desc>[^<]+<\/desc>/.test(svg), `${name}${suffix}.svg has a title and a description`);
    ok(svg.includes(`rx="14" fill="${theme.paper}"`), `${name}${suffix}.svg uses the ${suffix ? 'dark' : 'light'} colours`);
  }
}
ok(/^\| Threat \| Control \| What it cannot stop \|$/m.test(md), 'threat table has threat, control and limit');
ok(/^## (.*)$/m.exec(md)?.[1] === 'Summary', 'the plain summary comes first');

const page = 'niyamsutra/html/06-architecture.html';
const html = read('documents/' + page);
ok(/<h2 id="threat-model">/.test(html) && /<h2 id="module-map">/.test(html) && html.includes('arch-data-dark.svg'), 'the built page is current (run the site builder)');
ok(read('documents/index.html').includes(`href="${page}"`), 'the home page links to the architecture page');
ok(read('README.md').includes('documents/niyamsutra/06-architecture.md'), 'README links to the architecture page');
ok(read('documents/sitemap.xml').includes(page), 'sitemap.xml lists the page');
ok(read('documents/llms.txt').includes(page), 'llms.txt lists the page');
done('architecture-page');
