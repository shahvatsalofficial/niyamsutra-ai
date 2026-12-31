// OSC-1894: reports carry the mark, ask for nothing over the network, keep status colours apart from brand colours and print readably.
// --planted-bad paints "fail" in the brand's saffron.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, planted, ok, done } from './_lib.mjs';
import { browser } from './_site.mjs';
import { html } from '../../payload/scripts/report.mjs';
import { page, MARK } from '../../payload/scripts/report-page.mjs';
import * as tokens from '../../tools/site/tokens.mjs';

const data = { project: 'demo', branch: 'main', generatedAt: '2026-01-01T00:00:00Z', areas: [{ id: '1A', title: 'Area', status: 'fail', checks: ['pass', 'warn', 'fail'].map((status) => ({ name: status, status, detail: 'detail' })) }] };
const plain = page({ title: 't', heading: 'h', sub: 's', verdict: 'pass', verdictText: 'PASS', tiles: [[1, 'pass']], filters: ['pass'], sections: [], footer: 'f' });
const gate = planted ? html(data).replace(/--fail:#\w+/g, '--fail:' + tokens.colors['deep-saffron']) : html(data);

const brandColours = new Set(Object.values(tokens.colors).map((c) => c.toUpperCase()));
const paths = (s) => [...s.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join('|');
ok(paths(MARK) === paths(fs.readFileSync(path.join(root, 'documents/brand/logo-mark.svg'), 'utf8')), 'the report mark is the brand mark');
for (const [name, out] of [['gate', gate], ['page', plain]]) {
  ok(out.includes('class="ns-mark"') && /<header[^<>]*class="ns-head"/.test(out), `${name}: the mark is in the report`);
  ok(!/(src|href)\s*=\s*["']?(https?:)?\/\/|@import|url\(\s*["']?http|fetch\(|XMLHttpRequest/i.test(out), `${name}: no network request`);
  const status = [...out.matchAll(/--(pass|fail|warn|skip|unk):(#[0-9a-fA-F]+)/g)];
  ok(status.length >= 10, `${name}: status colours are declared`);
  for (const [, key, c] of status) ok(!brandColours.has(c.toUpperCase()), `${name}: --${key} is not a brand colour (${c})`);
  const accents = [...out.matchAll(/--acc:(#[0-9a-fA-F]+)/g)];
  ok(accents.length >= 2 && accents.every(([, c]) => brandColours.has(c.toUpperCase())), `${name}: the accent is a brand colour`);
}

const b = await browser();
if (b) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-report-'));
  try {
    const file = path.join(dir, 'report.html');
    fs.writeFileSync(file, gate);
    const tab = await b.tab(1440), asked = [];
    tab.on('request', (r) => { if (!/^(file|data):/.test(r.url())) asked.push(r.url()); });
    await tab.goto(pathToFileURL(file).href);
    ok(!asked.length, `no network request (${asked.join(' ')})`);
    ok((await tab.locator('.ns-head .ns-mark').boundingBox()).width >= 16, 'the mark is drawn');
    await tab.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    await tab.emulateMedia({ media: 'print' });
    const [filter, ink, paper] = await tab.evaluate(() => [getComputedStyle(document.querySelector('.ns-mark')).filter, getComputedStyle(document.querySelector('.ns-brand')).color, getComputedStyle(document.body).backgroundColor]);
    const light = (rgb) => rgb.match(/\d+/g).slice(0, 3).reduce((n, v) => n + +v, 0) / 3;
    ok(filter.includes('grayscale') && light(paper) > 240 && light(ink) < 60, `print view: grey mark, dark name on white, also from dark theme (${filter}, ${ink}, ${paper})`);
  } finally { await b.close(); fs.rmSync(dir, { recursive: true, force: true }); }
}
done('report-brand');
