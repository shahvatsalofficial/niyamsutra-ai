// Report pages: verdict and counts equal the JSON, one offline file, long lists folded; with a browser: no sideways scroll, axe clean.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ok, done, docs, planted, fixtureRepo } from './_lib.mjs';
import { html } from '../../payload/scripts/report.mjs';

const data = (bad) => ({ project: 'demo', branch: 'main', generatedAt: '2026-01-01T00:00:00Z', areas: ['1A', '1B', '1C', '2A', '2B', '2C', '3A', '3B', '3C'].map((id, i) => ({ id, title: 'Area ' + id, status: i === 0 && bad ? 'fail' : 'pass', checks: [
  { name: 'Skills present', status: 'pass', detail: Array.from({ length: 64 }, (_, k) => 'niyamsutra-skill-' + k).join(', ') },
  ...(i === 0 ? Array.from({ length: bad }, (_, k) => ({ name: 'Finding ' + k, status: k % 2 ? 'warn' : 'fail', detail: 'src/' + 'a-very-long-path-without-spaces/'.repeat(4) + k + '.js' })) : []),
] })) });
const pages = {};
for (const bad of [0, 1, 500]) {
  const d = data(bad), out = html(d);
  pages['gate-' + bad] = out;
  const all = d.areas.flatMap((a) => a.checks);
  for (const s of ['fail', 'warn', 'pass']) ok(out.includes(`<div class="tile"><b>${planted && s === 'fail' ? -1 : all.filter((c) => c.status === s).length}</b>${s}</div>`), `${bad} findings: the ${s} tile equals the data`);
  ok(new RegExp(`class="verdict ${bad ? 'fail' : 'pass'}"`).test(out), `${bad} findings: verdict banner`);
  ok(/<summary>64 items<\/summary>/.test(out), 'a list over 10 items is folded');
  ok(!/(src|href)\s*=\s*["']?(https?:)?\/\/|@import|url\(\s*["']?http|fetch\(|XMLHttpRequest/i.test(out), 'no network request in the page');
  ok(/name="viewport"/.test(out) && /@media\(max-width:640px\)/.test(out) && /@media print/.test(out) && /data-theme=dark/.test(out), 'phone, print and theme styles');
}
const r = fixtureRepo();
try {
  r.ns('gate'); r.ns('report'); r.ns('maturity', '--no-gh');
  const rep = path.join(r.dir, '.niyamsutra/reports');
  pages.gate = fs.readFileSync(path.join(rep, 'niyamsutra-report.html'), 'utf8');
  const mat = fs.readdirSync(rep, { recursive: true }).map(String).find((f) => f.endsWith('niyamsutra-maturity.html'));
  pages.maturity = fs.readFileSync(path.join(rep, mat), 'utf8');
  ok(/class="verdict /.test(pages.maturity) && /class="tiles"/.test(pages.maturity) && /id="q"/.test(pages.maturity), 'maturity report uses the shared page');
} finally { r.remove(); }

// real browser: needs playwright + axe-core (installed by the CI job). Without them this part is NOT_RUN, never a pass.
let pw, axe;
try { pw = await import('playwright'); axe = fs.readFileSync(new URL(import.meta.resolve('axe-core/axe.min.js')), 'utf8'); } catch { /* not installed */ }
if (!pw) {
  console.log('NOT_RUN: browser checks (playwright / axe-core not installed)');
  ok(!process.env.NIYAMSUTRA_VISUAL, 'NIYAMSUTRA_VISUAL is set but the browser checks could not run');
} else {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-vis-')), shots = process.env.NIYAMSUTRA_SHOTS;
  const browser = await pw.chromium.launch();
  try {
    for (const [name, content] of Object.entries(pages)) {
      const file = path.join(dir, name + '.html');
      fs.writeFileSync(file, content);
      for (const [width, scheme] of [[390, 'light'], [390, 'dark'], [1440, 'light'], [1440, 'dark']]) {
        const tab = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: scheme });
        await tab.goto(pathToFileURL(file).href);
        const over = await tab.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        ok(over <= 0, `${name} at ${width}px: no sideways scroll (${over}px over)`);
        await tab.addScriptTag({ content: axe });
        const bad = await tab.evaluate(async () => (await window.axe.run()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id + ' x' + v.nodes.length));
        ok(!bad.length, `${name} ${scheme} ${width}px: axe (${bad.join(', ')})`);
        if (shots) await tab.screenshot({ path: path.join(shots, `${name}-${width}-${scheme}.png`), fullPage: false });
        await tab.close();
      }
    }
  } finally { await browser.close(); fs.rmSync(dir, { recursive: true, force: true }); }
}
docs('HTML reports', '09-quality-gate-and-approvals');
done('report-mobile');
