// Shared by tests/accept/*.mjs. Exit 0 = accepted, 1 = not. --planted-bad breaks the product on purpose, so the script must exit 1.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const planted = process.argv.includes('--planted-bad');
const fails = [];
let n = 0;
export const ok = (cond, label) => { n++; if (!cond) fails.push(label); };
const text = (f) => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return ''; } };
// visible text of a built page (for looking words up, not for sanitising)
export const plain = (html) => html.split('<').map((p, i) => (i ? p.slice(p.indexOf('>') + 1) : p)).join('');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// the new section must be in README.md, its documents/ page and the built website page, and every local link there must resolve
export function docs(heading, page) {
  const html = `documents/niyamsutra/html/${page}.html`;
  ok(text('README.md').includes(heading), `README.md has "${heading}"`);
  ok(text(`documents/niyamsutra/${page}.md`).includes(heading), `documents page ${page}.md has "${heading}"`);
  ok(plain(text(html)).includes(esc(heading)), `built ${page}.html has "${heading}" (run the site builder)`);
  for (const [, href] of text(html).matchAll(/href="([^"#?]+)[^"]*"/g)) {
    if (/^[a-z]+:|^\/\//i.test(href)) continue;
    ok(fs.existsSync(path.resolve(root, path.dirname(html), href)), `link ${href} in ${page}.html resolves`);
  }
}
export function done(name) {
  for (const f of fails.slice(0, 30)) console.log('FAIL ' + f);
  console.log(`${name}: ${n - fails.length}/${n} passed`);
  process.exit(fails.length ? 1 : 0);
}

// like the self-tests: a throwaway fixture is driven as a person would; a test that needs an agent shell sets CLAUDECODE itself
for (const k of ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'NIYAMSUTRA_AI', 'CURSOR_AGENT', 'GEMINI_CLI', 'KIRO_AGENT', 'CODEX_AGENT']) delete process.env[k];
for (const k of ['CODEX_SANDBOX', 'CODEX_THREAD_ID', 'OPENCODE', 'CLINE_ACTIVE', 'AI_AGENT']) delete process.env[k];
process.env.NIYAMSUTRA_HUMAN = '1'; // the tests play the person; pipes are not a terminal

// a fresh project with the kit installed, committed on main; returns helpers
// a CI runner's own event must not change what the fixture's gate looks at
for (const k of Object.keys(process.env)) if (/^(GITHUB_|RUNNER_)/.test(k)) delete process.env[k];

export function fixtureRepo(extra = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-acc-'));
  const run = (cmd, args, env = {}) => spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', maxBuffer: 64 << 20, env: { ...process.env, CLAUDECODE: '', CI: '', NIYAMSUTRA_INSTALL_NO_TERMINAL: '1', ...env } });
  const git = (...a) => run('git', ['-c', 'user.name=Pat Person', '-c', 'user.email=pat@example.com', '-c', 'core.hooksPath=none', ...a]);
  const ns = (...a) => run(process.execPath, ['.niyamsutra/scripts/niyamsutra.mjs', ...a]);
  const put = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  git('init', '-q', '-b', 'main');
  run(process.execPath, [path.join(root, 'install.mjs'), dir, '--tools=claude', '--light', '--no-git-config', '--quiet', ...extra]);
  git('add', '-A'); git('commit', '-qm', 'chore: install the kit');
  return { dir, run, git, ns, put, remove: () => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }) };
}
