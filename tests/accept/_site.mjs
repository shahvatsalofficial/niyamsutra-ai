// Shared by the site checks: the published pages, a local server under /niyamsutra-ai/, and an optional browser.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { root, ok } from './_lib.mjs';

export const DOCS = path.join(root, 'documents');
export const BASE = '/niyamsutra-ai/';
export const SITE = 'https://shahvatsalofficial.github.io' + BASE;
export const pages = fs.readdirSync(DOCS, { recursive: true }).map((f) => String(f).replace(/\\/g, '/')).filter((f) => f.endsWith('.html')).sort();

const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', ico: 'image/x-icon', json: 'application/json', webmanifest: 'application/manifest+json', txt: 'text/plain' };
const local = (url) => {
  const p = decodeURIComponent(url.split(/[?#]/)[0]);
  const file = path.join(DOCS, p.slice(BASE.length), p.endsWith('/') ? 'index.html' : '');
  return p.startsWith(BASE) && file.startsWith(DOCS) && fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
};
export async function serve() {
  const server = http.createServer((req, res) => {
    const file = local(req.url);
    if (!file) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${server.address().port}${BASE}`, close: () => { server.closeAllConnections(); server.close(); } };
}

// real browser: needs playwright + axe-core (installed by the CI job). Without them that part is NOT_RUN, never a pass.
export async function browser() {
  let pw, axe;
  try { pw = await import('playwright'); axe = fs.readFileSync(new URL(import.meta.resolve('axe-core/axe.min.js')), 'utf8'); } catch {
    console.log('NOT_RUN: browser checks (playwright / axe-core not installed)');
    ok(!process.env.NIYAMSUTRA_VISUAL, 'NIYAMSUTRA_VISUAL is set but the browser checks could not run');
    return null;
  }
  const chromium = await pw.chromium.launch();
  return {
    axe,
    close: () => chromium.close(),
    // a tab that never leaves this machine: the live site's address (404.html uses it) is answered from documents/
    async tab(width) {
      const tab = await chromium.newPage({ viewport: { width, height: 900 } });
      await tab.route((u) => u.protocol.startsWith('http') && u.hostname !== '127.0.0.1', (route) => {
        const u = new URL(route.request().url()), file = u.href.startsWith(SITE) ? local(u.pathname) : null;
        return file ? route.fulfill({ body: fs.readFileSync(file), contentType: TYPES[path.extname(file).slice(1)] }) : route.abort();
      });
      return tab;
    },
  };
}
