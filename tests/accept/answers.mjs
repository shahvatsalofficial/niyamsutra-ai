// OSC-1927: every question has its section, the first answer is at most 60 words, the JSON-LD text is the visible text,
// and every command marked with an exit code runs in a throwaway project. --planted-bad adds a question with no section.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, planted, root } from './_lib.mjs';
import { DOCS, SITE } from './_site.mjs';
import { QUESTIONS, answersLd } from '../../tools/site/extra.mjs';

const read = (f) => fs.readFileSync(path.join(DOCS, f), 'utf8');
const questions = QUESTIONS();
if (planted) questions.push({ ...questions[0], id: 'not-built', question: 'Where is my page?' });
const html = read('answers.html');
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const graph = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(html)[1])['@graph'];

ok(questions.length >= 5, 'at least five questions');
for (const q of questions) {
  const section = new RegExp(`<section><h2 id="${q.id}">([^<]*)</h2>\\s*<p>([^<]*)</p>([\\s\\S]*?)</section>`).exec(html);
  ok(section, `${q.id}: has its section`);
  const words = q.answer.split(/\s+/).length;
  ok(words <= 60, `${q.id}: first answer is ${words} words, limit 60`);
  const sentences = q.answer.match(/[.?!](\s|$)/g)?.length;
  ok(sentences >= 2 && sentences <= 3, `${q.id}: 2 or 3 sentences (${sentences})`);
  ok(q.steps.length && q.proof.length, `${q.id}: has steps and proof`);
  if (!section) continue;
  ok(unesc(section[1]) === q.question && unesc(section[2]) === q.answer, `${q.id}: visible question and answer`);
  const faq = graph.find((j) => j['@type'] === 'FAQPage').mainEntity.find((e) => e.name === q.question);
  ok(faq?.acceptedAnswer.text === unesc(section[2]), `${q.id}: FAQPage text equals visible text`);
  const visible = unesc(section[3].split('Check it:')[0].replace(/<button[\s\S]*?<\/button>/g, ' ').replace(/<[^<>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
  const howTo = graph.find((j) => j['@type'] === 'HowTo' && j.name === q.question);
  ok(howTo?.step.map((s) => s.text).join(' ') === visible, `${q.id}: HowTo text equals visible steps`);
}
ok(JSON.stringify(graph.slice(0, -2)) === JSON.stringify(answersLd(QUESTIONS())), 'the JSON-LD is built from questions.json');
for (const f of ['llms.txt', 'sitemap.xml']) ok(read(f).includes(SITE + 'answers.html'), `answers.html is in ${f}`);

// runnable commands: one throwaway project per question
if (!planted) {
  for (const q of questions) {
    const runnable = q.steps.filter((s) => Number.isInteger(s.exit));
    if (!runnable.length) continue;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-ans-'));
    const run = (cmd, args) => spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', timeout: 60000, maxBuffer: 64 << 20, env: { ...process.env, NIYAMSUTRA_OFFLINE: '1', NIYAMSUTRA_INSTALL_NO_TERMINAL: '1' } });
    try {
      fs.writeFileSync(path.join(dir, 'app.js'), 'export const add = (a, b) => a + b;\n');
      run('git', ['init', '-q', '-b', 'main']);
      for (const s of runnable) {
        let args = s.command.split(' ');
        let cmd = args.shift();
        if (cmd === 'npx' && args[0] === 'niyamsutra') { cmd = process.execPath; args = [path.join(root, 'bin/niyamsutra.mjs'), ...args.slice(1)]; }
        const r = run(cmd, args);
        ok(r.status === s.exit, `${q.id}: "${s.command}" exits ${s.exit}, got ${r.status}: ${(r.stdout + r.stderr).slice(-300)}`);
      }
    } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
  }
}
done('answers');
