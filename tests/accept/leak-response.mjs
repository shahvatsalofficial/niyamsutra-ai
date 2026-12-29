// A removed key is found in history, a packed key is "published artefact", live checks need --verify --yes, values stay masked.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { ok, done, docs, planted, fixtureRepo } from './_lib.mjs';

const OLD = 'ghp_' + 'abcd'.repeat(9), SHIPPED = 'ghp_' + 'wxyz'.repeat(9);
const calls = [];
const server = http.createServer((q, s) => { calls.push(q.url); s.statusCode = q.headers.authorization === 'Bearer ' + OLD ? 401 : 200; s.end('{}'); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const r = fixtureRepo();
try {
  r.put('old.js', `const k = "${planted ? 'none' : OLD}";\n`); r.git('add', '-A'); r.git('commit', '-qm', 'chore: add');
  fs.rmSync(path.join(r.dir, 'old.js')); r.git('add', '-A'); r.git('commit', '-qm', 'chore: remove');
  r.put('package.json', '{"name":"x","version":"1.0.0","files":["dist"]}\n'); r.put('dist/app.js', `export const k = "${SHIPPED}";\n`);
  r.git('remote', 'add', 'origin', 'https://github.com/o/r.git'); r.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  const env = { ...process.env, NIYAMSUTRA_VERIFY_BASE: 'http://127.0.0.1:' + server.address().port };
  const ns = (...args) => new Promise((done) => { const c = spawn(process.execPath, [path.join(r.dir, '.niyamsutra/scripts/niyamsutra.mjs'), ...args], { cwd: r.dir, env }); let out = ''; c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d)); c.on('close', (status) => done({ status, out })); });
  let x = await ns('leak');
  ok(x.status === 1 && /in commit [0-9a-f]+/.test(x.out) && x.out.includes('old.js'), 'a key added then removed is reported from history: ' + x.out.slice(0, 700));
  ok(/Exposure: published artefact[\s\S]*dist\/app\.js/.test(x.out), 'a key in a packed file is a published artefact');
  ok(/Exposure: pushed/.test(x.out) && !/public repo/.test(x.out) && /Exposure: published artefact/.test(x.out) && /Rotate here: https:\/\/github\.com\/settings\/tokens/.test(x.out) && /What to do now/.test(x.out), 'exposure and rotation steps are printed');
  ok(!calls.length, 'without --verify --yes no request is made');
  x = await ns('leak', '--verify');
  ok(x.status !== 0 && !calls.length, '--verify alone makes no request');
  x = await ns('leak', '--verify', '--yes');
  ok(calls.length === 3 && calls.includes('/repos/o/r') && /pushed, public repo/.test(x.out) && /Live check: REJECTED/.test(x.out) && /Live check: LIVE/.test(x.out), 'the live check asks the mock and reports: ' + calls.length);
  const dir = path.join(r.dir, '.niyamsutra/reports');
  const all = x.out + fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('') + (await ns('egress', 'list')).out;
  ok(![OLD, SHIPPED].some((k) => all.includes(k.slice(0, 5))), 'no report, ledger or output has more than 4 characters of a key');
  ok(/Secrets in git history \| FAIL/.test((await ns('security', '--fast')).out), 'security looks at history by default');
} finally { server.close(); r.remove(); }
docs('My key leaked, what now', '10-security-and-privacy');
done('leak-response');
