// OSC-1929 and OSC-1928: drafts carry no banned word or unbacked number, every page has a 1200x630 card and share
// links, the weekly job only reads. --planted-bad puts a banned word into a draft.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { root, planted, ok, done } from './_lib.mjs';
import { DOCS, SITE, pages } from './_site.mjs';
import { problems, allowed } from '../../tools/check-launch.mjs';
import { decodePng } from '../../payload/scripts/png.mjs';

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const drafts = fs.readdirSync(path.join(root, 'launch')).filter((f) => f.endsWith('.md'));
for (const f of ['badge', 'release-post', 'show-hn', 'reddit', 'linkedin', 'demo-script', 'directories']) ok(drafts.includes(f + '.md'), `launch/${f}.md exists`);
drafts.forEach((f, i) => {
  const found = problems(read('launch/' + f) + (planted && i === 0 ? '\nThe best kit.\n' : ''));
  ok(!found.length, `launch/${f}: ${found.join(', ')}`);
});
ok(problems('the number 1 tool', allowed()).length && problems('saves 40 hours', allowed()).length, 'the checker sees a banned word and an unbacked number');
ok(/not a certification/.test(read('launch/badge.md')) && /not a certification/.test(read('documents/badge.svg')), 'the badge says it is not a certification');

for (const f of pages) {
  const html = fs.readFileSync(path.join(DOCS, f), 'utf8');
  const image = /<meta property="og:image" content="([^"]*)"/.exec(html)?.[1] || '';
  const file = path.join(DOCS, image.slice(SITE.length));
  const size = image.startsWith(SITE) && fs.existsSync(file) ? decodePng(fs.readFileSync(file)) : {};
  ok(size.w === 1200 && size.h === 630, `${f}: og:image is a 1200x630 PNG`);
  const share = /<p class="share">[\s\S]*?<\/p>/.exec(html)?.[0] || '';
  ok(share && !/utm_|fbclid|<script/i.test(share), `${f}: share links without tracking`);
}
ok(/<rss version="2.0">[\s\S]*<item><title>NiyamSutra AI \d/.test(read('documents/releases.xml')), 'the release feed has items');

const flow = read('.github/workflows/growth.yml');
ok(/schedule:/.test(flow) && !/pull_request|: write|gh (issue|pr|release)/.test(flow), 'the weekly job is scheduled, read only and never runs on a pull request');
// recorded answers on 127.0.0.1; traffic is refused, as it is for a token without push access
const server = http.createServer((req, res) => {
  const body = req.url.startsWith('/downloads/') ? { downloads: 5 } : req.url.includes('/traffic/') ? null : { stargazers_count: 3, forks_count: 1 };
  res.writeHead(body && req.method === 'GET' ? 200 : 403, { connection: 'close' });
  res.end(JSON.stringify(body));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-growth-'));
const url = `http://127.0.0.1:${server.address().port}`;
const code = await new Promise((r) => spawn(process.execPath, [path.join(root, 'tools/growth.mjs'), path.join(tmp, 'g.json')], { stdio: 'ignore', env: { ...process.env, GROWTH_API: url, GROWTH_NPM: url } }).on('close', r));
const record = JSON.parse(fs.readFileSync(path.join(tmp, 'g.json'), 'utf8'));
ok(code === 0 && record.stars === 3 && record.npmDownloadsLastWeek === 5 && record.views14d === 'NOT_AVAILABLE', 'the record keeps what it can read and marks the rest');
server.close();
fs.rmSync(tmp, { recursive: true, force: true });

ok(JSON.parse(read('launch/ai-questions.json')).length >= 5, 'a fixed list of test questions');
ok(spawnSync(process.execPath, [path.join(root, 'tools/ai-questions.mjs')]).status === 2, 'the question runner explains itself');
done('launch-kit');
