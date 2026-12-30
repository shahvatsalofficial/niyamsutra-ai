// First-time-reader docs: "In short" and a real example on every guide, glossary links, runnable blocks run, no broken link.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, docs, planted, root, fixtureRepo } from './_lib.mjs';
import { tool } from './_fixture.mjs';
import { EXAMPLE, GLOSSARY, GUIDES, problems, read } from '../../tools/check-docs.mjs';

// the checker itself: a clean page passes, each kind of bad page is reported
const glossary = '# G\n\n**In short:** x.\n\n```bash runnable\ngit --version\n```\n\n```text output\nv\n```\n\n## Glossary\n\n| Term | Meaning |\n|---|---|\n| Gate | checks |\n';
const good = '# P\n\n**In short:** x.\n\nThe [gate](16-limits-and-glossary.md#glossary) runs, then the gate stops.\n\n```bash runnable\ngit --version\n```\n\nYou will see:\n\n```text output\nv\n```\n';
const found = (md) => problems({ [GLOSSARY]: glossary, 'p.md': md }).join('; ');
ok(!found(good), 'a good page passes: ' + found(good));
ok(/In short/.test(found(good.replace('**In short:** x.\n\n', ''))), 'a page without In short fails');
ok(/3 lines/.test(found(good.replace('x.', 'a\nb\nc\nd'))), 'a long In short fails');
ok(/example/.test(found(good.split('```bash')[0])), 'a page without an example fails');
ok(/first use/.test(found(good.replace('[gate](16-limits-and-glossary.md#glossary)', 'gate'))), 'an unlinked term fails');

const pages = read(GUIDES);
if (planted) pages['00-start-here.md'] = pages['00-start-here.md'].replace('**In short:**', '').replace('NOTE: kit not installed', 'NOTE: kit is installed');
for (const p of problems(pages)) ok(false, p);

// every runnable block runs in a throwaway project; each documented output line must really be printed
const base = fixtureRepo(); // installed with --light --tools=claude
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-docs-'));
try {
  let ran = 0;
  for (const [name, md] of Object.entries(pages)) {
    for (const [, flags, block, output] of md.matchAll(EXAMPLE)) {
      // one installed project for every page (a copy per block is too slow on Windows); the removal page sorts last
      const bare = /\bbare\b/.test(flags), dir = bare ? path.join(work, String(ran)) : base.dir;
      ran++;
      const run = (cmd, args) => spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', timeout: 60000, maxBuffer: 64 << 20, env: { ...process.env, NIYAMSUTRA_OFFLINE: '1' } });
      if (bare) {
        fs.mkdirSync(dir);
        fs.writeFileSync(path.join(dir, 'app.js'), 'export const add = (a, b) => a + b;\n');
        run('git', ['init', '-q', '-b', 'main']);
      } else {
        run('git', ['config', 'core.hooksPath', '.githooks']);
      }
      const commands = block.trim().split('\n');
      const want = Number(/exit=(\d+)/.exec(flags)?.[1] || 0);
      let printed = '';
      commands.forEach((line, i) => {
        let args = (line.match(/"[^"]*"|\S+/g) || []).map((a) => a.replace(/^"|"$/g, ''));
        let cmd = args.shift();
        if (cmd === 'npx' && args[0] === 'niyamsutra') { cmd = process.execPath; args = [path.join(root, 'bin/niyamsutra.mjs'), ...args.slice(1)]; }
        else if (cmd !== 'git') return ok(false, `${name}: runnable blocks may only use git and npx niyamsutra: ${line}`);
        const r = run(cmd, args);
        printed += r.stdout + r.stderr;
        const expect = i === commands.length - 1 ? want : 0;
        ok(r.status === expect, `${name}: "${line}" exits ${expect}, got ${r.status}: ${(r.stdout + r.stderr).slice(0, 300)}`);
      });
      const lines = new Set(printed.split(/\r?\n/).map((l) => l.trimEnd()));
      for (const l of output.split('\n').filter((x) => x.trim())) ok(lines.has(l.trimEnd()), `${name}: documented output not printed: ${l}`);
    }
  }
  ok(ran >= 10, 'runnable examples found: ' + ran);
} finally {
  base.remove();
  fs.rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}

const links = tool('check-links.mjs');
ok(links.status === 0, 'no broken internal link or anchor: ' + links.stdout.slice(-600));
docs('New here?', '00-start-here');
for (const f of ['.github/CODEOWNERS', '.github/pull_request_template.md']) ok(fs.readFileSync(path.join(root, f), 'utf8').includes('@vatsalshah-ai'), `${f} names @vatsalshah-ai`);
done('plain-docs');
