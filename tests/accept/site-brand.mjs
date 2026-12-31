// OSC-1892: every published page carries the logo, icons, manifest and share card; icons answer 200; no sideways scroll.
// --planted-bad takes the manifest link out of one page.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { planted, ok, done } from './_lib.mjs';
import { DOCS, SITE, pages, serve, browser } from './_site.mjs';
import { decodePng } from '../../payload/scripts/png.mjs';

const read = (f) => fs.readFileSync(path.join(DOCS, f), 'utf8');
const OLD = /viewBox=["']0 0 32 32["'][\s\S]{0,80}rx=["']7["']/;
ok(pages.length >= 27, `all pages found (${pages.length})`);
// the home page shares og.png, every other page its own card (the error page too)
const card = (f) => (f === 'index.html' ? 'og.png' : `cards/${f.replace(/\.html$/, '').replace(/\//g, '-')}.png`);
pages.forEach((f, i) => {
  const html = planted && i === 0 ? read(f).replace('rel="manifest"', 'rel="x"') : read(f);
  for (const tag of ['header', 'footer']) ok([...html.matchAll(new RegExp(`<${tag}[\\s>][\\s\\S]*?</${tag}>`, 'g'))].some(([h]) => h.includes('ns-brand') && h.includes('NiyamSutra AI')), `${f}: logo and name in the ${tag}`);
  for (const want of ['favicon.ico"', 'favicon.svg"', 'apple-touch-icon.png"', 'rel="manifest"', 'name="theme-color"', `property="og:image" content="${SITE}${card(f)}"`, 'og:image:width" content="1200"', 'og:image:height" content="630"', 'og:image:alt"', `name="twitter:image" content="${SITE}${card(f)}"`]) ok(html.includes(want), `${f}: ${want}`);
  ok(!OLD.test(html) && !html.includes("viewBox='0 0 32 32'"), `${f}: no old inline logo`);
});
for (const [f, w, h] of [['og.png', 1200, 630], ['apple-touch-icon.png', 180, 180], ['icon-192.png', 192, 192], ['icon-512-maskable.png', 512, 512]]) {
  const img = decodePng(fs.readFileSync(path.join(DOCS, f)));
  ok(img.w === w && img.h === h, `${f} is ${w}x${h}`);
  if (f.includes('maskable')) ok(img.data[3] === 255, 'the maskable icon has no transparent corner');
}
ok(pages.includes('brand/index.html') && /<a href="logo-mark\.svg" download>/.test(read('brand/index.html')), 'the brand page offers the logo');

const server = await serve();
// not fetch(): its kept sockets can abort Node on Windows when done() exits
const status = (url) => new Promise((res, rej) => http.get(url, { agent: false }, (r) => { r.resume(); r.on('end', () => res(r.statusCode)); }).on('error', rej));
const manifest = JSON.parse(read('site.webmanifest'));
for (const f of ['favicon.ico', 'favicon.svg', 'favicon-mark.svg', 'apple-touch-icon.png', 'site.webmanifest', 'og.png', ...manifest.icons.map((i) => i.src)]) ok((await status(server.url + f)) === 200, `${f} answers 200`);
ok(manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'), 'manifest has the maskable icon');

const b = await browser();
if (b) {
  const shots = process.env.NIYAMSUTRA_SHOTS;
  try {
    for (const width of [390, 1440]) {
      const tab = await b.tab(width);
      for (const f of pages) {
        await tab.goto(server.url + f);
        const over = await tab.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        ok(over <= 0, `${f} at ${width}px: no sideways scroll (${over}px over)`);
        ok(await tab.evaluate(() => [...document.querySelectorAll('header .ns-brand img, header .ns-brand svg')].some((i) => i.getBoundingClientRect().width >= 16 && i.complete !== false && i.naturalWidth !== 0)), `${f} at ${width}px: the header mark is drawn`);
        if (shots && /^(index|brand\/index)\.html$/.test(f)) await tab.screenshot({ path: path.join(shots, `${f.replace(/\W/g, '-')}-${width}.png`) });
      }
      await tab.close();
    }
  } finally { await b.close(); }
}
server.close();
done('site-brand');
