// Every shipped CI template: actions pinned to a commit, images to a digest, downloads checked.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, docs, planted, root, fixtureRepo } from './_lib.mjs';

const check = (name, text) => {
  for (const [, ref] of text.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)) ok(ref.startsWith('./') || /@[0-9a-f]{40}$/.test(ref) || /^docker:\/\/.*@sha256:[0-9a-f]{64}$/.test(ref), `${name}: ${ref} is pinned to a commit`);
  const images = [...text.matchAll(/^\s*image:\s*(?:\{\s*name:\s*)?"?([^\s"{},]+)/gm), ...text.matchAll(/container:\s*\{\s*image:\s*"?([^\s"},]+)/g), ...text.matchAll(/docker run [^\n]*?((?:[\w./-]+):[\w.-]+(?:@sha256:\S+)?) semgrep/g)];
  for (const [, img] of images) ok(/@sha256:[0-9a-f]{64}$/.test(img), `${name}: image ${img} has a digest`);
  const downloads = (text.match(/curl [^\n]*-o [^\n]+/g) || []).length;
  ok(downloads === (text.match(/[0-9a-f]{64}  [\w.-]+" \| sha256sum -c/g) || []).length, `${name}: each of ${downloads} download(s) has a checksum check`);
  ok(!/semgrep scan --config auto/.test(text), `${name}: semgrep does not use --config auto`);
};
const ci = path.join(root, 'payload/ci');
for (const f of fs.readdirSync(ci).filter((x) => x.endsWith('.yml'))) check(f, fs.readFileSync(path.join(ci, f), 'utf8') + (planted ? '\n      - uses: actions/checkout@v4\n' : ''));

// a project that pulls in every toolchain step, then the kit's own security check on it
const r = fixtureRepo();
try {
  for (const [f, c] of [['package.json', '{"name":"a","scripts":{"test":"node --test"}}'], ['requirements.txt', ''], ['go.mod', 'module a\n'], ['pom.xml', '<project/>'], ['a.csproj', '<Project/>'], ['Gemfile', ''], ['composer.json', '{}'], ['Cargo.toml', '[package]'], ['pubspec.yaml', 'name: a'], ['deno.json', '{}'], ['mix.exs', ''], ['main.tf', '']]) r.put(f, c);
  fs.rmSync(path.join(r.dir, '.github/workflows'), { recursive: true, force: true });
  r.run(process.execPath, [path.join(root, 'install.mjs'), r.dir, '--tools=claude', '--no-git-config', '--quiet', '--force']);
  check('generated workflow', fs.readFileSync(path.join(r.dir, '.github/workflows/niyamsutra.yml'), 'utf8'));
  r.git('add', '-A'); r.git('commit', '-qm', 'chore: add stack');
  const out = r.ns('security', '--fast').stdout;
  ok(/\| Workflow: actions pinned to a commit \| PASS/.test(out), 'fresh install: no unpinned action');
  ok(!/\| Workflow[^|]*\| (WARN|FAIL)/.test(out), 'fresh install: zero workflow warnings');
} finally { r.remove(); }
docs('CI templates', '13-ci-cd-and-releases');
done('ci-hardening');
