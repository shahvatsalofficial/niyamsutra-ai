// OSC-1921: every number on the benchmark page is the one in results.json and every missed case is listed; the page is
// linked and indexed. With a browser: no sideways scroll at 390, 768 and 1440 px, and axe. --planted-bad changes one result.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, planted, root } from './_lib.mjs';
import { DOCS, SITE, serve, browser } from './_site.mjs';
import { RESULTS, BENCH, benchMarkdown, benchHtml, missed } from '../../tools/site/extra.mjs';
import { summarise } from '../../benchmarks/report.mjs';

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const PAGE = 'niyamsutra/html/18-benchmarks.html';
const r = RESULTS();
if (planted) { r.cases.find((c) => c.result === 'caught').result = 'missed'; Object.assign(r, summarise(r.cases)); }

const html = read('documents/' + PAGE);
ok(JSON.stringify({ total: r.total, categories: r.categories }) === JSON.stringify(summarise(r.cases)), 'the totals are the sum of the case rows');
ok(BENCH.exec(read('documents/niyamsutra/18-benchmarks.md'))?.[0] === benchMarkdown(r), '18-benchmarks.md equals results.json (run the site builder)');
ok(html.includes(benchHtml(r)), `${PAGE} equals results.json (run the site builder)`);
for (const c of missed(r)) ok(html.includes(`<li>${c.id}, `), `the page lists missed case ${c.id}`);
ok(read('documents/index.html').includes(`href="${PAGE}"`), 'linked from the home page');
ok(read('documents/sitemap.xml').includes(SITE + PAGE), 'in sitemap.xml');
ok(read('documents/llms.txt').includes(SITE + PAGE), 'in llms.txt');
ok(read('README.md').includes('18-benchmarks'), 'linked from README.md');

const b = await browser();
if (b) {
  const server = await serve();
  try {
    for (const width of [390, 768, 1440]) {
      const tab = await b.tab(width);
      await tab.goto(server.url + PAGE);
      const over = await tab.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(over <= 0, `${width}px: no sideways scroll (${over}px over)`);
      await tab.addScriptTag({ content: b.axe });
      const bad = await tab.evaluate(async () => (await window.axe.run()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id));
      ok(!bad.length, `${width}px: axe (${bad.join(', ')})`);
      if (process.env.NIYAMSUTRA_SHOTS) await tab.screenshot({ path: path.join(process.env.NIYAMSUTRA_SHOTS, `benchmarks-${width}.png`), fullPage: true });
      await tab.close();
    }
  } finally { await b.close(); server.close(); }
}
done('benchmark-page');
