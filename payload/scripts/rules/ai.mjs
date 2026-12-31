// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Checks for application code that calls AI models, mapped to the OWASP Top 10 for LLM applications (2025).
// shortcut: per-file, name-based data flow with no scopes; use a parser if it has to follow values across files.
import { match, skipper } from './pack.mjs';

export const NOTE = 'AI application checks are pattern checks: they can miss cases, and a clean result does not prove the app is safe.';

const JS = /\.([cm]?[jt]sx?|vue|svelte)$/i, PY = /\.py$/i, CODE = /\.([cm]?[jt]sx?|vue|svelte|py)$/i, ENV = /(^|\/)\.env[\w.-]*$/i;
const skipped = skipper(['node_modules', 'vendor', '.niyamsutra', 'dist', 'build', '.next', 'test', 'tests', '__tests__', 'fixtures'], ['.min.js']);
const USES = /(\bfrom\s*|\brequire\(\s*|\bimport\(?\s*)["'](openai|@anthropic-ai\/[\w-]+|@google\/(generative-ai|genai)|ai|@ai-sdk\/[\w-]+|@?langchain(\/[\w-]+)*|cohere-ai|@mistralai\/[\w-]+|ollama|groq-sdk|replicate|@aws-sdk\/client-bedrock-runtime)["']|^\s*(from|import)\s+(openai|anthropic|google\.generativeai|google\s+import\s+genai|langchain\w*|llama_index|litellm|cohere|mistralai|ollama|groq|replicate)\b|\binvoke_model\(/m;

const HOSTS = new Set(['api.openai.com', 'api.anthropic.com', 'api.mistral.ai', 'api.cohere.com', 'api.cohere.ai', 'api.groq.com', 'generativelanguage.googleapis.com']);
const usesModel = (t) => USES.test(t) || [...t.matchAll(/\/\/([\w.-]+)/g)].some((m) => HOSTS.has(m[1].toLowerCase()));

// where a model reply or user text enters a file
const MODEL = /\.(chat\.completions|completions|messages|responses)\.(create|stream|parse)\(|\b(generateText|streamText|generateObject)\(|\bgenerate_?[cC]ontent\(|\.choices\[0\]|\.output_text\b|\binvoke_model\(|\b(llm|model|chain|agent|chat)\.(a?invoke|predict|complete|generate)\(|\b(llm|model|ai|gpt|claude|assistant)_?(reply|response|output|answer|Reply|Response|Output|Answer)\b/;
const USER = /\breq(uest)?\.(body|query|params|args|form|json|GET|POST|values|get_json)\b|(?<![\w.])input\(|\bsys\.argv\b|\bprocess\.argv\b|\b(user_?(input|message|text|query|question|prompt|Input|Message|Text|Query|Question|Prompt))\b/;
const CLEAN = /\b(escapeHtml|escape_html|DOMPurify|sanitize\w*|sanitise\w*|shlex\.quote|html\.escape|bleach\.clean|secure_filename|basename|encodeURIComponent)\b/;

// blank out plain string contents, keep what is interpolated
const code = (s) => s.replace(/(\b[rR]?[fF][rR]?)?("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|`(?:\\.|[^`\\])*`/g, (m, f) =>
  m[0] === '`' ? (m.match(/\$\{[^}]*\}/g) || []).join(' ') : f ? (m.match(/\{[^}]*\}/g) || []).join(' ') : '""');
const uses = (expr, src, names) => { const c = code(expr); return !CLEAN.test(c) && (src.test(c) || [...names].some((n) => new RegExp(`(?<![\\w$.])${n.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}(?![\\w$])`).test(c))); };

const ASSIGN = /^[ \t]*(?:export\s+)?(?:(?:const|let|var)\s+)?(\{[^}=]*\}|\[[^\]=]*\]|[A-Za-z_$][\w$]*)[ \t]*(?::[ \t]*[\w.<>[\] |]+)?=(?![=>])[ \t]*\n?[ \t]*(.*)$/gm;
const LOOP = /\bfor\s*(?:await\s*)?\(?\s*(?:const\s+|let\s+)?([A-Za-z_$][\w$]*)\s+(?:of|in)\s+([^):\n]+)/g;
const memo = new Map();
function tainted(text, src) {
  const key = src.source + text;
  if (memo.has(key)) return memo.get(key);
  const names = new Set();
  const flows = [...text.matchAll(ASSIGN), ...text.matchAll(LOOP)];
  for (let pass = 0; pass < 3; pass++) for (const [, lhs, rhs] of flows) {
    if (!uses(rhs, src, names)) continue;
    for (const part of lhs.replace(/[{}[\]]/g, '').split(',')) { const n = part.split(':').pop().trim(); if (/^[A-Za-z_$][\w$]*$/.test(n)) names.add(n); }
  }
  if (memo.size > 50) memo.clear();
  memo.set(key, names);
  return names;
}

// the arguments from position i up to the closing bracket, split at top-level commas
function args(text, i) {
  const out = [];
  let depth = 0, from = i, q = '';
  const end = Math.min(text.length, i + 4000);
  let j = i;
  for (; j < end; j++) {
    const c = text[j];
    if (q) { if (c === '\\') j++; else if (c === q) q = ''; continue; }
    if (c === '"' || c === "'" || c === '`') q = c;
    else if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) { if (!depth) break; depth--; }
    else if (!depth && c === ',') { out.push(text.slice(from, j)); from = j + 1; }
    else if (!depth && (c === ';' || (c === '\n' && text.slice(from, j).trim() && !/[+(=]\s*$/.test(text.slice(from, j))))) break;
  }
  out.push(text.slice(from, j));
  return out;
}
const commented = (lines, line) => /^\s*(\/\/|#|\*)/.test(lines[line - 1]);
const after = (m) => m.index + m[0].length;
const fromModel = (expr, text) => uses(expr, MODEL, tainted(text, MODEL));
// which arguments of a sink must not come from the model
const sink = (pick) => (m, text, line, lines) => !commented(lines, line) && pick(args(text, after(m)), m, text).some((a) => fromModel(a, text));
const all = (a) => a;
const first = (a) => a.slice(0, 1);
// a fixed program with an argument list is not a shell
const command = (a) => (/shell\s*[:=]\s*[Tt]rue/.test(a.join(',')) ? a : /^\s*(\[\s*)?["'](?!(ba|z)?sh["']|cmd["'])/.test(a[0]) ? [] : a);
const database = (a, m, text) => (/sql|cursor|\bpg\b|postgres|mysql|sqlite|prisma|knex|sequelize|psycopg|\bdb\b|database/i.test(text) ? a.slice(0, 1) : []);

const WRITES = /\b(writeFile|appendFile|unlink|rmdir|rm|rename)(Sync)?\(|\b(exec|execSync|spawn)\(|\.(delete|destroy|insert|update|remove|send|sendMail|insertOne|deleteOne|deleteMany|updateOne)\(|\b(send_?[Ee]mail|sendMessage)\(|\b(DELETE\s+FROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DROP\s+TABLE)\b|\bos\.(remove|unlink|system)\(|\bshutil\.(rmtree|move)\(|\bsubprocess\.|\bopen\([^)\n]*,\s*["'][wa]|\b(requests|httpx|axios)\.(post|put|patch|delete)\(|method\s*:\s*["'](POST|PUT|PATCH|DELETE)/;
const CONFIRM = /confirm|approv|needsApproval|human_?in|require_?human|dry_?run|\binterrupt\(/i;
const unconfirmed = (body) => WRITES.test(body) && !CONFIRM.test(body);
// the indented block of the python function under a decorator
function pyBody(text, i) {
  const rest = text.slice(i).split('\n'), at = rest.findIndex((l) => /^\s*(async\s+)?def\s/.test(l));
  if (at < 0) return '';
  const pad = rest[at].search(/\S/);
  let end = at + 1;
  while (end < rest.length && !(/\S/.test(rest[end]) && rest[end].search(/\S/) <= pad && !/^\s*\)/.test(rest[end]))) end++;
  return rest.slice(0, end).join('\n');
}

const CLIENT = /(^|\/)(public|client|frontend|components)\//i;
const inBrowser = (file, text) => CLIENT.test(file) || /^\s*["']use client["']/m.test(text);
const PROVIDER = '(OPENAI|ANTHROPIC|CLAUDE|GEMINI|GOOGLE_AI|GOOGLE_GENERATIVE_AI|MISTRAL|COHERE|GROQ|REPLICATE|OPENROUTER)';

const LINK = 'https://genai.owasp.org/llm-top-10/';
const r = (id, owasp, severity, files, re, fix, when) => ({ id, engine: 'ai', owasp, severity, files, re, fix: `${fix} (OWASP ${owasp})`, link: LINK, when });
const EVAL = 'never run model output as code; parse it as data and pick from a fixed list of actions';
const SHELL = 'do not give model output to a shell; run a fixed program with checked arguments';
const SQLFIX = 'pass model output as a query parameter, never as SQL text';
const HTML = 'show model output as text, or sanitise it before it becomes HTML';
const PATH = 'reduce a model-chosen name with basename and keep it inside an allowed folder';
const SYSTEM = 'keep user text in a user message, not in the system prompt';
const TOOL = 'ask a person to confirm before a tool writes, sends or deletes';
const KEY = 'keep model API keys on the server and call the model from there';

export const RULES = [
  r('output-to-eval', 'LLM05', 'high', JS, /(?<![\w.$])(eval|Function)\s*\(|\bvm\.runIn\w+\(/, EVAL, sink(all)),
  r('output-to-eval', 'LLM05', 'high', PY, /(?<![\w.])(eval|exec)\(/, EVAL, sink(first)),
  r('output-to-shell', 'LLM05', 'high', JS, /(?:(?<![\w.$])|\b(?:cp|child_process)\.)(exec|execSync|spawn|spawnSync|execFile|execFileSync)\(/, SHELL, sink(command)),
  r('output-to-shell', 'LLM05', 'high', PY, /\bos\.(system|popen)\(|\bsubprocess\.(run|call|Popen|check_output|check_call|getoutput)\(/, SHELL, sink(command)),
  r('output-to-sql', 'LLM05', 'high', CODE, /\.(query|execute|executemany|executescript|raw|\$queryRawUnsafe|\$executeRawUnsafe)\(/, SQLFIX, sink(database)),
  r('output-to-html', 'LLM05', 'high', JS, /\.(inner|outer)HTML\s*\+?=(?!=)|\binsertAdjacentHTML\(|\bdocument\.write(ln)?\(|\b__html\s*:|\bv-html\s*=\s*["']|\{@html\s/, HTML, sink(all)),
  r('output-to-html', 'LLM05', 'high', PY, /(?<![\w.])(Markup|mark_safe|render_template_string|HTMLResponse)\(/, HTML, sink(first)),
  r('output-to-path', 'LLM05', 'high', JS, /\b(readFile|writeFile|appendFile|unlink|rm|rmdir|readdir|mkdir|createReadStream|createWriteStream)(Sync)?\(/, PATH, sink(first)),
  r('output-to-path', 'LLM05', 'high', PY, /(?<![\w.])(open|Path)\(|\bos\.(remove|unlink|rmdir|makedirs)\(|\bshutil\.rmtree\(/, PATH, sink(first)),
  r('user-input-in-system-prompt', 'LLM01', 'medium', CODE, /["']?\brole["']?\s*:\s*["']system["']\s*,\s*["']?content["']?\s*:|\bSystemMessage\(\s*(content\s*=)?|\bsystem\s*=(?!=)|\bsystem\s*:|\b(system_?(prompt|Prompt|message|Message|instructions?|Instructions?))\s*=(?!=)/, SYSTEM,
    (m, text, line, lines) => !commented(lines, line) && uses(args(text, after(m))[0], USER, tainted(text, USER))),
  r('write-tool-without-confirm', 'LLM06', 'high', JS, /\b(tool|registerTool|DynamicTool|DynamicStructuredTool)\s*\(/, TOOL,
    (m, text, line, lines) => !commented(lines, line) && unconfirmed(args(text, after(m)).join(','))),
  r('write-tool-without-confirm', 'LLM06', 'high', PY, /^[ \t]*@(\w+\.)?tool\b/m, TOOL, (m, text) => unconfirmed(pyBody(text, m.index))),
  r('client-side-model-key', 'LLM02', 'high', { test: (f) => CODE.test(f) || ENV.test(f) }, new RegExp(`\\b(NEXT_PUBLIC|VITE|REACT_APP|EXPO_PUBLIC|NUXT_PUBLIC)_\\w*${PROVIDER}\\w*(KEY|TOKEN|SECRET)\\b`), KEY, (m, t, line, lines) => !commented(lines, line)),
  r('client-side-model-key', 'LLM02', 'high', CODE, /\bdangerouslyAllowBrowser\s*:\s*true|anthropic-dangerous-direct-browser-access/, KEY, (m, t, line, lines) => !commented(lines, line)),
  r('client-side-model-key', 'LLM02', 'high', CODE, /["'`](sk-(ant-|proj-)?[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{35}|gsk_[A-Za-z0-9]{20,})["'`]/, KEY, null),
];
// a literal key is a client-side finding only in code that ships to the browser
const literal = RULES[RULES.length - 1];

// -> { applicable, findings, note }
export function aiScan(files, read) {
  const texts = files.filter((f) => !skipped(f) && (CODE.test(f) || ENV.test(f))).map((f) => [f, read(f)]).filter(([, t]) => t.length < 1 << 20);
  const applicable = texts.some(([f, t]) => CODE.test(f) && usesModel(t));
  const findings = [];
  if (applicable) for (const [f, t] of texts) {
    const rules = inBrowser(f, t) ? RULES : RULES.filter((x) => x !== literal);
    for (const x of rules) findings.push(...match([x], f, t).map((hit) => ({ ...hit, owasp: x.owasp })));
  }
  return { applicable, findings, note: NOTE };
}
