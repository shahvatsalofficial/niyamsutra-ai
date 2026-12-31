// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// redact: find personal data and secrets BEFORE they are committed or sent to an outside service.
//   redact [--staged | --base | --all | <path>...] [--block]
//   default: staged files, else changed files. Exit 1 when something is found (the check), 0 when clean.
// Files of any size are read, committed build output included. Skipped (and listed): node_modules, tests/fixtures, binary media, the kit's own folders, redact.ignore.
// A guardrail, not airtight: patterns miss things and sometimes flag test data. Put known-fake data under tests/fixtures or add a regex to
// config redact.ignore (paths). Findings show the first characters only, never the whole value.
import fs from 'node:fs';
import path from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import { ROOT, config, git, die } from './lib.mjs';
import { SECRETS } from './gate.mjs';

const luhn = (d) => { let s = 0, alt = false; for (let i = d.length - 1; i >= 0; i--) { let n = +d[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } s += n; alt = !alt; } return s % 10 === 0; };
const iban = (v) => { const r = (v.slice(4) + v.slice(0, 4)).replace(/[A-Z]/g, (c) => c.charCodeAt(0) - 55); let m = 0; for (const c of r) m = (m * 10 + +c) % 97; return m === 1; };
const FAKE_MAIL = /@(example\.(com|org|net)|test|invalid|localhost|users\.noreply\.github\.com|noreply\.\S+)$|^(noreply|no-reply|test|user|name|you|me|someone|john\.?doe|jane\.?doe)@/i;
export const PII = [
  ['Email address', /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, (m) => !FAKE_MAIL.test(m[0])],
  ['Phone number (international)', /(?<![\w.])\+\d{1,3}(?:[ .-]?\(?\d{1,5}\)?){2,5}(?!\d)/g, (m) => { const n = m[0].replace(/\D/g, '').length; return n >= 9 && n <= 15; }],
  ['Payment card number', /\b(?:\d[ -]?){13,19}\b/g, (m) => { const d = m[0].replace(/\D/g, ''); return d.length >= 13 && d.length <= 19 && luhn(d) && !/^(\d)\1+$/.test(d); }],
  ['US social security number', /\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g],
  ['Phone number (US)', /(?<![\d.-])\(?[2-9]\d{2}\)?[ .-]\d{3}[ .-]\d{4}(?![\d-])/g],
  ['Indian Aadhaar number', /(?<!\d[ -]?)\b[2-9]\d{3} \d{4} \d{4}\b(?![ -]?\d)/g],
  ['Indian PAN', /\b[A-Z]{5}\d{4}[A-Z]\b/g],
  ['IBAN', /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g, (m) => m[0].length >= 15 && iban(m[0])],
];
const mask = (v) => (v.length <= 4 ? '****' : v.slice(0, 2) + '*'.repeat(Math.min(8, v.length - 2)));
// never read: dependencies, git, the kit's own folders, declared fake data and binary media. Committed build output IS read.
const DEFAULT_IGNORE = /(^|\/)\.niyamsutra\/\.kit-manifest\.json$|(^|\/)(node_modules|\.git|\.niyamsutra\/(data|reports|exports|scripts|src|docs|ci|githooks)|tests?\/fixtures?)\/|\.(png|jpe?g|gif|ico|pdf|zip|gz|woff2?|ttf|mp4)$/i;
const LOCK = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|[^/]*\.lock|go\.sum)$/i; // secrets only: hashes look like personal data
export function scanText(text, name = '') {
  const out = [];
  const lines = String(text).split(/\r?\n/);
  lines.forEach((line, i) => {
    // long lines (minified code, data blobs) are scanned in overlapping windows, never skipped
    const wins = line.length > 4000 ? Array.from({ length: Math.ceil(line.length / 3800) }, (_, k) => line.slice(k * 3800, k * 3800 + 4200)) : [line];
    for (const w of wins) {
      for (const [kind, re, ok] of PII) {
        re.lastIndex = 0;
        for (const m of w.matchAll(re)) if (!ok || ok(m)) out.push({ file: name, line: i + 1, kind, sample: mask(m[0]) });
      }
      for (const [kind, re, v] of SECRETS) { const m = re.exec(w); if (m && (!v || v(m, w))) out.push({ file: name, line: i + 1, kind: 'Secret: ' + kind, sample: mask(m[0]) }); }
    }
  });
  return out;
}
// read a file of any size in chunks; returns { findings, skipped: null | { reason, matters } }
const CHUNK = 1 << 20, OVERLAP = 8192;
export function scanFile(abs, name) {
  let fd;
  const findings = [], seen = new Set();
  const skip = (reason, matters) => ({ findings, skipped: { file: name, reason, matters } });
  try {
    fd = fs.openSync(abs, 'r'); // open first, then ask about the file, so it cannot change in between
    if (fs.lstatSync(abs).isSymbolicLink()) return skip('symbolic link', false);
    if (!fs.fstatSync(fd).isFile()) return skip('not a readable file', true);
    const buf = Buffer.alloc(CHUNK);
    let decoder, carry = '', line = 0;
    const take = (text) => {
      for (const f of scanText(text, name)) { const at = f.line + line, key = at + f.kind + f.sample; if (seen.has(key) || (LOCK.test(name) && !/^Secret:/.test(f.kind))) continue; seen.add(key); findings.push({ ...f, line: at }); }
    };
    for (let n; (n = fs.readSync(fd, buf, 0, CHUNK, null)) > 0;) {
      const part = buf.subarray(0, n);
      if (!decoder) {
        const utf16 = part[0] === 0xff && part[1] === 0xfe;
        if (!utf16 && part.includes(0)) return skip('binary', false);
        decoder = new StringDecoder(utf16 ? 'utf16le' : 'utf8');
      }
      const text = carry + decoder.write(part);
      const nl = text.lastIndexOf('\n');
      // cut at a line end; a huge single line keeps an overlap so a key on the boundary is still seen whole
      const cut = nl >= 0 && text.length - nl <= OVERLAP ? nl + 1 : Math.max(0, text.length - OVERLAP);
      take(nl >= 0 && cut === nl + 1 ? text.slice(0, cut) : text);
      carry = text.slice(cut);
      line += (text.slice(0, cut).match(/\n/g) || []).length;
    }
    if (carry) take(carry);
    return { findings, skipped: null };
  } catch (e) {
    return e.code === 'ENOENT' ? skip('deleted from the working tree', false) : skip(`cannot be read (${e.code || e.message})`, true);
  } finally { if (fd !== undefined) fs.closeSync(fd); }
}
function targets(a) {
  let files;
  if (a._.length) files = a._;
  else if (a.all) files = git(['ls-files']).split('\n');
  else if (a.base) { const b = config().branches?.protected?.[0] || 'main'; if (!git(['rev-parse', '--verify', '--quiet', b])) die(`base branch "${b}" does not exist here, so the branch cannot be checked. Set branches.protected in the config, or use --all / --staged.`); files = git(['diff', '--name-only', `${b}...HEAD`]).split('\n'); }
  else { files = git(['diff', '--cached', '--name-only']).split('\n'); if (!files.filter(Boolean).length) files = [...git(['diff', '--name-only']).split('\n'), ...git(['ls-files', '--others', '--exclude-standard']).split('\n')]; }
  const extra = (config().redact?.ignore || []).map((s) => { try { return new RegExp(s); } catch { return null; } }).filter(Boolean);
  const all = [...new Set(files.map((f) => f.trim().replace(/\\/g, '/')).filter(Boolean))];
  const ignored = (f) => DEFAULT_IGNORE.test(f) || extra.some((r) => r.test(f));
  return { read: all.filter((f) => !ignored(f)), ignored: all.filter(ignored) };
}
export function scan(list) {
  const findings = [], skipped = [];
  let scanned = 0;
  for (const f of list) {
    const r = scanFile(path.resolve(ROOT, f), f);
    findings.push(...r.findings);
    if (r.skipped) skipped.push(r.skipped); else scanned++;
  }
  return { findings, skipped, scanned };
}
export function check(a = { _: [] }) {
  return scan(targets(a).read).findings;
}
export async function run(a) {
  const { read, ignored } = targets(a);
  const { findings: f, skipped, scanned } = scan(read);
  const notRead = skipped.filter((x) => x.matters);
  const report = () => {
    console.log(`redact: ${scanned} file(s) read, ${skipped.length + ignored.length} skipped`);
    for (const x of skipped.slice(0, 50)) console.log(`  skipped ${x.file}: ${x.reason}`);
    for (const x of ignored.slice(0, 50)) console.log(`  skipped ${x}: ignored path`);
    if (notRead.length) { console.log(`redact: NOT_SCANNED, ${notRead.length} file(s) could not be read`); if (a.strict || config().strict) process.exitCode = 1; }
  };
  report();
  if (!f.length) { if (!notRead.length) console.log('redact: nothing found in the checked files.'); return; }
  console.log(`redact: ${f.length} possible personal-data / secret finding(s) (values are masked):`);
  for (const x of f.slice(0, 50)) console.log(`  ${x.file}:${x.line}  ${x.kind}  ${x.sample}`);
  if (f.length > 50) console.log(`  ... and ${f.length - 50} more`);
  console.log('Remove it, or if it is fake test data move it under tests/fixtures or add the path to redact.ignore in the config.');
  process.exitCode = 1;
}
