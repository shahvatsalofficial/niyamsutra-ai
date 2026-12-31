// One FAQ source: every copy equals documents/faq.json, answers are short and readable, links resolve; with a browser: phone, desktop, keyboard, axe.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ok, done, docs, planted, root } from './_lib.mjs';
import * as faq from '../../tools/build-faq.mjs';

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const CHAPTER = 'documents/niyamsutra/15-troubleshooting-faq.md';
const PAGE = 'documents/niyamsutra/html/15-troubleshooting-faq.html';
const SITE = 'https://shahvatsalofficial.github.io/niyamsutra-ai/';
// planted-bad: the source changes and no copy is rebuilt
const src = faq.FAQ.map((f, i) => (planted && i === 0 ? { ...f, answer: f.answer + ' Planted.' } : f));

ok(faq.block(read('README.md')) === faq.readme(src), 'README.md FAQ block equals faq.json');
ok(faq.block(read(CHAPTER)) === faq.chapter(src), 'guide section equals faq.json');
ok(read('documents/index.html').includes(faq.home(src)), 'home page block equals faq.json');
ok(read(PAGE).includes(faq.page(src)), 'FAQ page equals faq.json');
for (const f of ['llms.txt', 'documents/llms.txt']) ok(read(f).includes(faq.llms(src, SITE)), `${f} equals faq.json`);
for (const [file, items] of [['documents/index.html', src.filter((f) => f.top)], [PAGE, src]]) {
  const all = [...read(file).matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1])).flatMap((j) => j['@graph'] || [j]);
  const got = all.find((j) => j['@type'] === 'FAQPage');
  ok(JSON.stringify(got?.mainEntity) === JSON.stringify(faq.ld(items).mainEntity), `${file}: FAQPage JSON-LD equals the visible questions`);
}

// Flesch-Kincaid grade, pinned here so the limit means the same on every run
const syllables = (w) => Math.max(1, (w.toLowerCase().replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').match(/[aeiouy]+/g) || []).length);
const grade = (text) => {
  const sentences = text.split(/[.?!](?:\s|$)/).filter((s) => s.trim()).length, words = text.match(/[A-Za-z][A-Za-z'-]*/g) || [];
  return 0.39 * (words.length / sentences) + 11.8 * (words.reduce((n, w) => n + syllables(w), 0) / words.length) - 15.59;
};
ok(src.length >= 30, `at least 30 questions (${src.length})`);
ok(new Set(src.map((f) => f.id)).size === src.length, 'ids are unique');
ok(src.filter((f) => f.top).length === 8, 'eight questions are marked top');
for (const f of src) {
  ok(f.id && f.group && f.question && f.answer && f.link && /^\d{4}-\d\d-\d\d$/.test(f.lastReviewed), `${f.id}: every field is filled`);
  const words = f.answer.split(/\s+/).length;
  ok(words <= 40, `${f.id}: ${words} words, limit 40`);
  ok(grade(f.answer) <= 9, `${f.id}: reading grade ${grade(f.answer).toFixed(1)}, limit 9`);
  ok(!/[`*[\]<>|]/.test(f.question + f.answer), `${f.id}: plain text only`);
  const [chapter, anchor] = f.link.split('#'), target = path.join(root, `documents/niyamsutra/html/${chapter}.html`);
  ok(fs.existsSync(target) && (!anchor || fs.readFileSync(target, 'utf8').includes(`id="${anchor}"`)), `${f.id}: link ${f.link} resolves`);
}
const { TOOL_ORDER } = await import('../../payload/scripts/toolcalls.mjs');
for (const f of src) for (const [, n] of f.answer.matchAll(/(\d+) built in/g)) ok(+n === TOOL_ORDER.length, `${f.id}: tool count is ${TOOL_ORDER.length}`);
for (const f of ['.github/CODEOWNERS', '.github/pull_request_template.md']) ok(read(f).includes('@vatsalshah-ai'), `${f} names @vatsalshah-ai`);

// real browser: needs playwright + axe-core (installed by the CI job). Without them this part is NOT_RUN, never a pass.
let pw, axe;
try { pw = await import('playwright'); axe = fs.readFileSync(new URL(import.meta.resolve('axe-core/axe.min.js')), 'utf8'); } catch { /* not installed */ }
if (!pw) {
  console.log('NOT_RUN: browser checks (playwright / axe-core not installed)');
  ok(!process.env.NIYAMSUTRA_VISUAL, 'NIYAMSUTRA_VISUAL is set but the browser checks could not run');
} else {
  const shots = process.env.NIYAMSUTRA_SHOTS, browser = await pw.chromium.launch();
  try {
    const tab = await browser.newPage(); // one tab, resized: opening a tab per case is slow on Windows
    for (const [name, file] of [['home', 'documents/index.html'], ['faq', PAGE]]) {
      for (const width of [390, 1440]) for (const theme of ['light', 'dark']) {
        const at = `${name} ${width}px ${theme}`;
        await tab.setViewportSize({ width, height: 900 });
        await tab.goto(pathToFileURL(path.join(root, file)).href);
        await tab.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
        const first = tab.locator('.faq-item').first(), isOpen = () => first.evaluate((d) => d.open);
        await first.locator('summary').focus();
        await tab.keyboard.press('Enter');
        ok(await isOpen(), `${at}: Enter opens a question`);
        const over = await tab.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        ok(over <= 0, `${at}: no sideways scroll (${over}px over)`);
        await tab.addScriptTag({ content: axe });
        const bad = await tab.evaluate(async () => (await window.axe.run()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id + ' x' + v.nodes.length));
        ok(!bad.length, `${at}: axe (${bad.join(', ')})`);
        if (shots) await tab.screenshot({ path: path.join(shots, `${name}-${width}-${theme}.png`) });
        await tab.keyboard.press('Enter');
        ok(!(await isOpen()), `${at}: Enter closes it`);
        if (name === 'faq') {
          const group = tab.locator('.faq-group').first();
          await group.locator(':scope > summary').focus();
          await tab.keyboard.press('Enter');
          ok(!(await group.evaluate((d) => d.open)), `${at}: Enter closes a group`);
          await tab.fill('#faq-q', 'uninstall command');
          ok(await tab.locator('.faq-item:visible').count() >= 1 && await tab.locator('#q-uninstall-command').isVisible() && !(await first.isVisible()), `${at}: search filters`);
          await tab.evaluate(() => { location.hash = '#q-cost'; });
          await tab.fill('#faq-q', '');
          await tab.waitForFunction(() => document.getElementById('q-cost').open);
          ok(await tab.locator('#q-cost p').first().isVisible(), `${at}: a question link opens it`);
        }
      }
    }
  } finally { await browser.close(); }
}
docs('Add a question', '15-troubleshooting-faq');
done('faq');
