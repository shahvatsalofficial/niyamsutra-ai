// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Every copy of the FAQ is rendered here from documents/faq.json. build-site.mjs writes them; tests/accept/faq.mjs compares them.
import fs from 'node:fs';

export const FAQ = JSON.parse(fs.readFileSync(new URL('../documents/faq.json', import.meta.url), 'utf8'));
const BLOCK = /<!-- faq:start -->[\s\S]*<!-- faq:end -->/;
const wrap = (body) => `<!-- faq:start -->\n${body}\n<!-- faq:end -->`;
export const block = (text) => BLOCK.exec(text.replace(/\r\n/g, '\n'))?.[0];
export const setBlock = (text, next) => {
  if (!BLOCK.test(text)) throw new Error('faq:start / faq:end markers are missing');
  return text.replace(BLOCK, () => next);
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const href = (link, dir, ext) => dir + link.replace(/(#|$)/, `.${ext}$1`);
const groups = (faq) => [...new Set(faq.map((f) => f.group))].map((g) => [g, faq.filter((f) => f.group === g)]);
const top = (faq) => faq.filter((f) => f.top);

export const ld = (faq) => ({ '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })) });

export const readme = (faq = FAQ) => wrap(`${top(faq).map((f) => `**${f.question}** ${f.answer} [More](${href(f.link, 'documents/niyamsutra/', 'md')})`).join('\n\n')}

[All ${faq.length} questions](documents/niyamsutra/15-troubleshooting-faq.md#questions).

### Add a question

Add one entry to \`documents/faq.json\`: \`id\`, \`group\`, \`question\`, \`answer\` (40 words or fewer), \`link\` (chapter and #section) and \`lastReviewed\`. Add \`"top": true\` to show it here and on the home page. Then run \`node tools/build-site.mjs\` and \`node tests/accept/faq.mjs\`.`);

export const chapter = (faq = FAQ) => wrap(groups(faq).map(([g, items]) => `### ${g}\n\n${items.map((f) => `**${f.question}**\n\n${f.answer} [More](${href(f.link, '', 'md')})`).join('\n\n')}`).join('\n\n'));

export const llms = (faq, site) => `## Questions and answers\n\n${faq.map((f) => `- ${f.question} ${f.answer} ${href(f.link, site + 'niyamsutra/html/', 'html')}`).join('\n')}\n`;

const item = (f, dir) => `<details class="faq-item" id="q-${f.id}"><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p><p><a href="${href(f.link, dir, 'html')}">Read more<span class="faq-sr"> about: ${esc(f.question)}</span></a> &middot; <a href="#q-${f.id}">Link to this question</a></p></details>`;
const STYLE = '<style>.faq-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.faq-item p a{display:inline-block;padding:.25rem 0}.faq-group>summary{font-size:1.2rem}.faq-search input{display:block;width:100%;max-width:30rem;min-height:44px;padding:0 .8rem;border:1px solid var(--ink-soft);border-radius:10px;background:var(--card);color:var(--ink);font:inherit}</style>';
// a link to one question opens it and its group
const OPEN = `const show=()=>{const t=location.hash&&document.getElementById(location.hash.slice(1));if(!t||!t.matches('.faq-item,.faq-group'))return;for(let d=t;d;d=d.parentElement.closest('details'))d.open=true;t.scrollIntoView()};addEventListener('hashchange',show);show();`;
const SEARCH = `const box=document.querySelector('.faq-search'),q=box.querySelector('input'),n=box.querySelector('[role=status]');box.hidden=false;q.addEventListener('input',()=>{const words=q.value.toLowerCase().split(' ').filter(Boolean);let found=0;for(const g of document.querySelectorAll('.faq-group')){let any=false;for(const i of g.querySelectorAll('.faq-item')){const text=i.textContent.toLowerCase();i.hidden=!words.every(w=>text.includes(w));if(!i.hidden){any=true;found++}}g.hidden=!any;if(any&&words.length)g.open=true}n.textContent=words.length?found+' questions found':''});`;

export const home = (faq = FAQ) => `<div>${top(faq).map((f) => item(f, 'niyamsutra/html/')).join('\n')}
<p><a href="niyamsutra/html/15-troubleshooting-faq.html#questions">All ${faq.length} questions</a></p></div>${STYLE}<script>${OPEN}</script>`;

export const page = (faq = FAQ) => `${STYLE}
<div class="faq-search" hidden><label for="faq-q">Search the questions</label><input id="faq-q" type="search" autocomplete="off"><p role="status"></p></div>
${groups(faq).map(([g, items]) => `<details class="faq-group" id="group-${slug(g)}" open><summary>${esc(g)}</summary>\n${items.map((f) => item(f, '')).join('\n')}\n</details>`).join('\n')}
<script>${OPEN}${SEARCH}</script>`;
