// OSC-1893: site colours come from the one token file; light and dark pass axe; the switch works by keyboard and is remembered.
// --planted-bad writes a colour into the stylesheet source.
import fs from 'node:fs';
import path from 'node:path';
import { root, planted, ok, done } from './_lib.mjs';
import { DOCS, pages, serve, browser } from './_site.mjs';
import * as tokens from '../../tools/site/tokens.mjs';

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const HEX = /(?<![\w&/])(?:#|%23)(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
const lint = (text) => text.match(HEX) || [];
for (const f of ['tools/site/style.css', 'tools/site/tokens.mjs', 'tools/build-site.mjs', 'tools/build-diagrams.mjs']) {
  const src = read(f) + (planted && f.endsWith('.css') ? '\n.x { color: #123456; }\n' : '');
  ok(!lint(src).length, `${f}: hex colour outside the token file (${lint(src).slice(0, 5).join(' ')})`);
}
ok(lint('a { color: #0007 } b { fill: %2316213a }').length === 2 && !lint('href="#main" id="#faq-q"').length, 'the lint sees short and encoded colours, not anchors');

const known = new Set([tokens.light, tokens.dark, tokens.fixed].flatMap(Object.values).map((c) => c.toLowerCase()));
ok(lint(read('documents/style.css')).every((c) => known.has(c.toLowerCase())), 'the built stylesheet only uses token colours');
const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
for (const [name, d] of Object.entries(tokens.diagram)) {
  for (const [text, grounds] of [['ink', ['paper', 'tint', 'threadTint', 'blueTint', 'passTint', 'failTint']], ['soft', ['paper', 'tint', 'threadTint', 'blueTint', 'passTint', 'failTint']], ['thread', ['paper']], ['fail', ['paper']]]) {
    for (const g of grounds) ok(contrast(d[text], d[g]) >= 4.5, `${name} diagram: ${text} on ${g} is ${contrast(d[text], d[g]).toFixed(2)}:1`);
  }
}
ok(read('documents/img/journey.svg').includes(tokens.diagram.light.ink) && read('documents/img/journey-dark.svg').includes(tokens.diagram.dark.ink), 'diagrams have a light and a dark copy from the tokens');

const b = await browser();
if (b) {
  const server = await serve();
  try {
    const tab = await b.tab(1440);
    for (const f of pages) {
      await tab.goto(server.url + f);
      for (const theme of ['light', 'dark']) {
        await tab.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
        if (!(await tab.evaluate(() => !!window.axe))) await tab.addScriptTag({ content: b.axe });
        const bad = await tab.evaluate(async () => (await window.axe.run()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} x${v.nodes.length} ${v.nodes[0].target}`));
        ok(!bad.length, `${f} ${theme}: axe (${bad.join(', ')})`);
      }
    }
    // the switch: light first, keyboard, remembered after reload
    for (const f of ['index.html', 'guides/user-guide.html', 'samples/sample-gate-report.html']) {
      await tab.goto(server.url + f);
      await tab.evaluate(() => localStorage.clear());
      await tab.reload();
      const state = () => tab.evaluate(() => [document.documentElement.dataset.theme || 'light', document.querySelector('meta[name="theme-color"]').content, getComputedStyle(document.body).backgroundColor]);
      const first = await state();
      ok(first[0] === 'light' && first[1] === tokens.light.paper, `${f}: light on the first visit`);
      await tab.locator('.theme, .ns-theme, #theme').first().focus();
      await tab.keyboard.press('Enter');
      await tab.reload();
      const after = await state();
      ok(after[0] === 'dark' && after[1] === tokens.dark.paper && after[2] !== first[2], `${f}: Enter switches to dark and reload keeps it`);
      await tab.evaluate(() => localStorage.clear());
    }
    await tab.close();
    const blocked = await b.tab(390), errors = [];
    blocked.on('pageerror', (e) => errors.push(e.message));
    await blocked.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
    for (const f of ['index.html', 'guides/user-guide.html']) {
      await blocked.goto(server.url + f);
      await blocked.locator('.theme, .ns-theme').first().click();
      ok((await blocked.evaluate(() => document.documentElement.dataset.theme)) === 'dark', `${f}: the switch works with localStorage blocked`);
    }
    ok(!errors.some((e) => e.includes('blocked')), `blocked localStorage throws nothing (${errors.join('; ')})`);
  } finally { await b.close(); server.close(); }
}
done('theme');
