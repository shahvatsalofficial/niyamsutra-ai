// OSC-1926: every page has its own title and whole-sentence description, a canonical address, share tags and valid
// structured data; the sitemap lists each page once with a date; pages stay inside a byte budget.
// --planted-bad cuts one description in the middle.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, planted, ok, done } from './_lib.mjs';
import { DOCS, SITE, pages } from './_site.mjs';
import { describe } from '../../tools/site/descriptions.mjs';
import { KEY } from '../../tools/site/indexnow.mjs';

const read = (f) => fs.readFileSync(path.join(DOCS, f), 'utf8');
const sitemap = read('sitemap.xml');
const entries = [...sitemap.matchAll(/<url><loc>(.*?)<\/loc>(?:<lastmod>(\d{4}-\d\d-\d\d)<\/lastmod>)?<\/url>/g)];
const titles = new Map(), texts = new Map();
const all = pages.filter((f) => f !== '404.html'); // the error page is not for search engines
all.forEach((f, i) => {
  let html = read(f);
  if (planted && i === 0) html = html.replace(/(<meta name="description" content="[^"]{20})[^"]*/, '$1');
  const url = SITE + f.replace(/(^|\/)index\.html$/, '$1');
  const one = (re) => { const m = [...html.matchAll(re)]; return m.length === 1 ? m[0][1] : ''; };
  const title = one(/<title>([^<]*)<\/title>/g), text = one(/<meta name="description" content="([^"]*)"/g);
  ok(title, `${f}: one title`);
  ok(text.length >= 40 && text.length <= 170, `${f}: one description of 40 to 170 characters (${text.length})`);
  ok(/[.!?]$/.test(text), `${f}: the description ends a sentence`);
  ok(!titles.has(title), `${f}: title repeats ${titles.get(title)}`);
  ok(!texts.has(text), `${f}: description repeats ${texts.get(text)}`);
  titles.set(title, f);
  texts.set(text, f);
  ok(one(/<link rel="canonical" href="([^"]*)"/g) === url, `${f}: canonical is ${url}`);
  for (const tag of ['property="og:title"', 'property="og:description"', 'property="og:url"', 'property="og:image"', 'name="twitter:card"', 'name="twitter:title"', 'name="twitter:description"']) ok(html.includes(`<meta ${tag} content="`), `${f}: ${tag}`);
  let types = [];
  try {
    types = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).flatMap((j) => j['@graph'] || [j]).map((j) => j['@type']);
  } catch (e) { ok(false, `${f}: JSON-LD does not parse (${e.message})`); }
  // the home page and the brand page are not articles
  if (!['index.html', 'brand/index.html'].includes(f)) ok(types.includes('TechArticle') && types.includes('BreadcrumbList'), `${f}: TechArticle and BreadcrumbList`);
  ok(entries.filter((e) => e[1] === url && e[2]).length === 1, `${f}: in the sitemap once, with lastmod`);
  const max = f.startsWith('guides/') ? 160_000 : 70_000;
  ok(Buffer.byteLength(html) <= max, `${f}: ${Buffer.byteLength(html)} bytes, budget ${max}`);
});
ok(entries.length === all.length, `the sitemap lists only built pages (${entries.length} for ${all.length})`);
ok(Buffer.byteLength(read('style.css')) <= 30_000, 'style.css is within 30000 bytes');
ok(read('robots.txt').includes('host root') && read('robots.txt').includes(`Sitemap: ${SITE}sitemap.xml`), 'robots.txt names the sitemap and says crawlers do not read it here');
ok(read(`${KEY}.txt`).trim() === KEY, 'the IndexNow key file is published');
const ping = spawnSync(process.execPath, [path.join(root, 'tools/site/indexnow.mjs'), '--dry-run'], { encoding: 'utf8' });
ok(ping.status === 0 && ping.stdout.includes(`${entries.length} URLs`), 'the IndexNow dry run lists every page');

const flow = fs.readFileSync(path.join(root, '.github/workflows/pages.yml'), 'utf8').replace(/\r\n/g, '\n');
ok(flow.indexOf('tools/site/indexnow.mjs', flow.indexOf('actions/deploy-pages')) > 0 && /continue-on-error: true\n\s+run: node tools\/site\/indexnow\.mjs/.test(flow), 'pages.yml pings IndexNow after the deploy, report only');
const cut = describe('unknown', 'T', 'A first sentence that is long enough to stand. ' + 'word '.repeat(60));
ok(cut === 'A first sentence that is long enough to stand.', 'a new chapter keeps whole sentences only');
done('seo');
