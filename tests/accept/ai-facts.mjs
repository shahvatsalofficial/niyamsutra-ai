// OSC-1928: facts.json, llms.txt, README and the home page give the source's numbers; every llms.txt link is a file of
// the built site; no summary stops mid-sentence; pages have a Markdown copy. --planted-bad changes the tool count.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, planted, root } from './_lib.mjs';
import { DOCS, SITE, pages } from './_site.mjs';
import { grouped } from '../../tools/skill-groups.mjs';

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const { TOOL_ORDER } = await import('../../payload/scripts/toolcalls.mjs');
const facts = JSON.parse(read('documents/facts.json'));
if (planted) facts.aiToolsBuiltIn += 1;
const version = read('payload/VERSION').trim();
const llms = read('documents/llms.txt'), home = read('documents/index.html'), readme = read('README.md');

ok(facts.version === version, `facts.json version is ${version}`);
ok(facts.aiToolsBuiltIn === TOOL_ORDER.length, `facts.json tool count is ${TOOL_ORDER.length}`);
ok(facts.skills === grouped().reduce((n, [, s]) => n + s.length, 0), 'facts.json skill count');
ok(facts.agentRoles === fs.readdirSync(path.join(root, 'payload/src/agents')).length, 'facts.json role count');
ok(facts.npmDependencies === Object.keys(JSON.parse(read('package.json')).dependencies || {}).length, 'facts.json dependency count');
ok(facts.licence === JSON.parse(read('package.json')).license, 'facts.json licence');
ok(llms.includes(`for ${facts.aiToolsBuiltIn} tools`) && llms.includes(`Version ${version}.`) && llms.includes(`\`${facts.installCommand}\``), 'llms.txt has the same tool count, version and install command');
ok(readme.includes(`Version ${version}`) && readme.includes(`${facts.aiToolsBuiltIn} built in`) && readme.includes(facts.installCommand), 'README.md has the same version, tool count and install command');
ok(home.includes(`<strong>${facts.aiToolsBuiltIn}</strong><span>AI tools built in`) && home.includes(`<strong>${facts.skills}</strong><span>skills`), 'the home page has the same counts');

const links = [...llms.matchAll(new RegExp(SITE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '[^\\s)]*', 'g'))].map((m) => m[0]);
ok(links.length > 20, 'llms.txt has links');
for (const url of links) {
  const [rel, hash] = url.slice(SITE.length).split('#');
  const file = path.join(DOCS, rel.replace(/(^|\/)$/, '$1index.html'));
  ok(fs.existsSync(file) && (!hash || fs.readFileSync(file, 'utf8').includes(`id="${hash}"`)), `llms.txt link resolves: ${url}`);
}
for (const line of llms.split('\n').filter((l) => /^- \[[^\]]+\]\(/.test(l))) ok(/\): .*[.!?]$/.test(line), `summary is a whole sentence: ${line}`);
// the shipped guides and sample reports have no Markdown source
for (const f of pages.filter((p) => p !== '404.html' && !p.startsWith('guides/') && !p.startsWith('samples/sample-'))) ok(fs.existsSync(path.join(DOCS, f.replace(/\.html$/, '.md'))), `${f} has a Markdown copy`);
done('ai-facts');
