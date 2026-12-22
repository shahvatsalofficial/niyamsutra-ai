// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// canary / benchmark: look at a RUNNING site after a deploy. Zero dependencies (Node fetch).
//   canary --url <url> [--minutes 5] [--interval 15] [--expect 200] [--max-ms 2000] [--yes]
//        asks the URL every <interval> seconds for <minutes>; fails on a wrong status, an error, or a slow answer (95th percentile).
//   benchmark --url <url> [--runs 10] [--save | --compare] [--tolerance 20]
//        times first byte and full response; --save stores a baseline; --compare fails when the median got more than <tolerance> % slower.
// A URL that is not localhost needs --yes (a request leaves this machine; an egress receipt is written first).
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, ASD, readJson, writeJson, write, today, slug, die, config } from './lib.mjs';
import { egress } from './egress.mjs';

export const isLocal = (u) => /^(localhost|127\.0\.0\.1|\[::1\]|.*\.localhost)$/.test(new URL(u).hostname);
export function urlOf(a) {
  let u; try { u = new URL(String(a.url === true ? '' : a.url)); } catch { die('--url <http(s) url> is required'); }
  if (!/^https?:$/.test(u.protocol)) die('--url must be http or https');
  if (u.username || u.password) die('credentials in the URL are not allowed');
  return u.href;
}
export async function hit(url, ms = 15000, needle = '') { // redirects are followed only inside the same origin: consent and receipt covered the first URL only
  const t0 = performance.now();
  try {
    let cur = url, r;
    for (let hop = 0; hop <= 5; hop++) {
      r = await fetch(cur, { redirect: 'manual', signal: AbortSignal.timeout(ms), headers: { 'user-agent': 'niyamsutra-ops/1' } });
      const loc = r.status >= 300 && r.status < 400 && r.headers.get('location');
      if (!loc) break;
      const next = new URL(loc, cur);
      if (next.origin !== new URL(url).origin) return { ok: false, error: 'redirect to another origin (' + next.origin + ') was not followed', total: performance.now() - t0 };
      cur = next.href;
      if (hop === 5) return { ok: false, error: 'too many redirects', total: performance.now() - t0 };
    }
    const ttfb = performance.now() - t0;
    const buf = await r.arrayBuffer();
    return { ok: true, status: r.status, ttfb, total: performance.now() - t0, bytes: buf.byteLength, missing: needle && !new TextDecoder().decode(buf).includes(needle) };
  } catch (e) { return { ok: false, error: (e && e.name === 'TimeoutError') ? 'timeout' : String(e && e.cause && e.cause.code || e.message).slice(0, 80), total: performance.now() - t0 }; }
}
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)] : 0; };
export const consent = (a, url, why, bytes = 0) => {
  if (!isLocal(url) && !a.yes) die(`this sends requests to ${new URL(url).origin} (off this machine). Add --yes to allow it. An egress receipt is written first.`);
  if (!isLocal(url)) egress({ kind: 'http-probe', target: url, bytes, why });
};

export async function canary(a) {
  const url = urlOf(a);
  const minutes = Math.min(60, Math.max(0.1, +a.minutes || 5)), every = Math.max(1, +a.interval || 15), expect = +a.expect || 200, maxMs = +a['max-ms'] || 2000;
  consent(a, url, 'canary ' + minutes + ' min');
  const targets = a.paths && a.paths !== true ? String(a.paths).split(',').map((p) => new URL(p.trim(), url).href).filter((h) => new URL(h).origin === new URL(url).origin) : [url];
  const needle = a.contains && a.contains !== true ? String(a.contains) : '';
  const end = Date.now() + minutes * 60000, res = [];
  console.log(`canary: ${url} for ${minutes} min, every ${every}s, expect ${expect}, p95 under ${maxMs} ms`);
  do {
    for (const tg of targets) {
      const r = await hit(tg, 15000, needle);
      if (r.ok && r.missing) { r.ok = false; r.error = `page does not contain "${needle}"`; }
      res.push(r);
      console.log(`  ${new Date().toISOString().slice(11, 19)} ${r.ok ? r.status : 'ERR ' + r.error} ${Math.round(r.total)} ms${targets.length > 1 ? '  ' + new URL(tg).pathname : ''}`);
    }
    if (Date.now() + every * 1000 >= end) break;
    await new Promise((x) => setTimeout(x, every * 1000));
  } while (Date.now() < end);
  const bad = res.filter((r) => !r.ok || r.status !== expect);
  const p95 = pct(res.filter((r) => r.ok).map((r) => r.total), 95);
  const fail = bad.length > 0 || p95 > maxMs;
  const md = `# Canary ${today()} ${url}\n\n- checks: ${res.length}; wrong or failed: ${bad.length}; p95: ${Math.round(p95)} ms (limit ${maxMs})\n- result: **${fail ? 'FAIL' : 'PASS'}**\n${bad.slice(0, 10).map((r) => `- ${r.ok ? 'status ' + r.status : r.error}`).join('\n')}\n`;
  write(path.join(ASD, 'reports', `canary-${today()}-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}-${slug(new URL(url).hostname)}.md`), md);
  console.log(md);
  process.exitCode = fail ? 1 : 0;
}
export async function benchmark(a) {
  const url = urlOf(a);
  const runs = Math.min(100, Math.max(3, +a.runs || 10)), tol = Math.max(1, +a.tolerance || 20);
  consent(a, url, 'benchmark ' + runs + ' runs');
  const rs = [];
  for (let i = 0; i < runs; i++) { const r = await hit(url); if (!r.ok) die(`request ${i + 1} failed: ${r.error}`); rs.push(r); }
  const stats = { url, at: new Date().toISOString(), runs, status: rs[0].status, bytes: rs[0].bytes, ttfbMedian: Math.round(pct(rs.map((r) => r.ttfb), 50)), totalMedian: Math.round(pct(rs.map((r) => r.total), 50)), totalP95: Math.round(pct(rs.map((r) => r.total), 95)) };
  console.log(`benchmark ${url}: status ${stats.status}, ${stats.bytes} bytes, first byte ${stats.ttfbMedian} ms, total median ${stats.totalMedian} ms, p95 ${stats.totalP95} ms (${runs} runs)`);
  const B = config().perf?.budget || {}, maxT = +a['max-ttfb'] || +B.ttfbMs || 0, maxA = +a['max-total'] || +B.totalMs || 0; // performance budget: fail when over
  if ((maxT && stats.ttfbMedian > maxT) || (maxA && stats.totalMedian > maxA)) { console.log(`OVER BUDGET: first byte ${stats.ttfbMedian} ms (limit ${maxT || 'none'}), total ${stats.totalMedian} ms (limit ${maxA || 'none'})`); process.exitCode = 1; } else if (maxT || maxA) console.log(`within budget (first byte limit ${maxT || 'none'} ms, total limit ${maxA || 'none'} ms)`);
  const f = path.join(ASD, 'reports', 'benchmarks', slug(url).slice(0, 30) + '-' + crypto.createHash('sha1').update(url).digest('hex').slice(0, 8) + '.json');
  if (a.save) { writeJson(f, stats); console.log('baseline saved: ' + path.relative(ROOT, f).split(path.sep).join('/')); return; }
  if (a.compare) {
    const base = readJson(f, null);
    if (!base) die('no baseline for this URL: run benchmark --url ... --save first');
    const slower = ((stats.totalMedian - base.totalMedian) / Math.max(1, base.totalMedian)) * 100;
    console.log(`baseline median ${base.totalMedian} ms; now ${stats.totalMedian} ms (${slower >= 0 ? '+' : ''}${Math.round(slower)} %, tolerance ${tol} %)`);
    if (slower > tol) { console.log('REGRESSION'); process.exitCode = 1; } else console.log('within tolerance');
  }
}
