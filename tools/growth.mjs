// SPDX-License-Identifier: Apache-2.0
// Records stars, forks, npm downloads and the traffic the token may read. Read only: it never posts anything.
// A value that cannot be read is "NOT_AVAILABLE". Always exits 0. Usage: node tools/growth.mjs [out.json]
import fs from 'node:fs';

const API = process.env.GROWTH_API || 'https://api.github.com';
const NPM = process.env.GROWTH_NPM || 'https://api.npmjs.org';
const repo = 'shahvatsalofficial/niyamsutra-ai';
const token = process.env.GH_TOKEN;

async function get(url, headers = {}) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': 'niyamsutra-growth', ...headers }, signal: AbortSignal.timeout(20_000) });
    return res.ok ? await res.json() : null;
  } catch { return null; }
}
const gh = (p) => get(`${API}/repos/${repo}${p}`, { accept: 'application/vnd.github+json', ...(token ? { authorization: `Bearer ${token}` } : {}) });
const pick = (o, k) => (Number.isFinite(o?.[k]) ? Number(o[k]) : 'NOT_AVAILABLE'); // numbers only: nothing else from the network is written

const [info, views, clones, npm] = await Promise.all([gh(''), gh('/traffic/views'), gh('/traffic/clones'), get(`${NPM}/downloads/point/last-week/niyamsutra`)]);
const record = {
  date: process.env.NIYAMSUTRA_DATE || new Date().toISOString().slice(0, 10),
  stars: pick(info, 'stargazers_count'), forks: pick(info, 'forks_count'), npmDownloadsLastWeek: pick(npm, 'downloads'),
  views14d: pick(views, 'count'), uniqueViewers14d: pick(views, 'uniques'), clones14d: pick(clones, 'count'), uniqueCloners14d: pick(clones, 'uniques'),
};
const out = JSON.stringify(record, null, 2) + '\n';
fs.writeFileSync(process.argv[2] || 'growth.json', out);
console.log(out);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '```json\n' + out + '```\n');
