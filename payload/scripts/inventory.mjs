// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// What the project depends on, from its lock files. Files we cannot read are listed, never skipped quietly.
const each = (text, re, f) => [...String(text).matchAll(re)].map(f).filter(Boolean);
const lines = (t) => String(t).replace(/\r/g, '').split('\n');
const json = (t) => JSON.parse(String(t).replace(/^\uFEFF/, ''));
const c = (eco, name, version, dev = false) => ({ eco, name, version: String(version), dev });
// [[package]] blocks of Cargo.lock, poetry.lock and uv.lock
const tomlPackages = (t, eco) => String(t).replace(/\r/g, '').split(/^\[\[package\]\]$/m).slice(1).map((b) => { const n = /^name\s*=\s*"([^"]+)"/m.exec(b), v = /^version\s*=\s*"([^"]+)"/m.exec(b); return n && v ? c(eco, n[1], v[1]) : null; }).filter(Boolean);

export const PARSERS = [
  { file: /(^|\/)package-lock\.json$/, parse: (t) => Object.entries(json(t).packages || {}).map(([k, v]) => (k && v?.version ? { ...c('npm', v.name || k.replace(/^.*node_modules\//, ''), v.version, !!v.dev), integrity: v.integrity, license: v.license } : null)).filter(Boolean) },
  { file: /(^|\/)pnpm-lock\.yaml$/, parse: (t) => { const body = /^packages:\n([\s\S]*?)(?=^\S|$(?![\s\S]))/m.exec(t.replace(/\r/g, '')); return each(body?.[1], /^ {2}'?\/?((?:@[^/\s'@]+\/)?[^@\s'/(][^@\s'(]*)[@/](\d[^\s:'()_]*)/gm, (m) => c('npm', m[1], m[2])); } },
  { file: /(^|\/)yarn\.lock$/, parse: (t) => { const out = []; let name = ''; for (const l of lines(t)) { if (l && !/^\s/.test(l)) { name = /^"?((?:@[^@/"\s]+\/)?[^@"\s#]+)@/.exec(l)?.[1] || ''; continue; } const v = name && /^[ \t]+version:? "?([^"\s]+)/.exec(l); if (v) { if (name !== '__metadata' && !v[1].startsWith('0.0.0-use')) out.push(c('npm', name, v[1])); name = ''; } } return out; } },
  { file: /(^|\/)requirements[^/]*\.txt$/, parse: (t) => lines(t).map((l) => /^([A-Za-z0-9_.-]+)(\[[^\]]*\])?\s*==\s*([\w.+!-]+)/.exec(l.trim())).filter(Boolean).map((m) => c('pypi', m[1], m[3])) },
  { file: /(^|\/)(poetry|uv)\.lock$/, parse: (t) => tomlPackages(t, 'pypi') },
  { file: /(^|\/)Pipfile\.lock$/, parse: (t) => { const j = json(t); return ['default', 'develop'].flatMap((s) => Object.entries(j[s] || {}).filter(([, v]) => v.version).map(([n, v]) => c('pypi', n, v.version.replace(/^==/, ''), s === 'develop'))); } },
  { file: /(^|\/)pom\.xml$/, partial: 'only versions written in this pom; parent, BOM and transitive dependencies are not resolved', parse: (t) => { const props = Object.fromEntries(each(t, /<([\w.-]+)>([^<$]+)<\/\1>/g, (m) => [m[1], m[2].trim()])); return each(t, /<dependency>([\s\S]*?)<\/dependency>/g, (m) => { const x = (k) => new RegExp(`<${k}>\\s*([^<]+?)\\s*</${k}>`).exec(m[1])?.[1]; const v = x('version')?.replace(/^\$\{(.+)\}$/, (all, k) => props[k] || all); return x('groupId') && x('artifactId') && v && !v.includes('${') ? c('maven', `${x('groupId')}:${x('artifactId')}`, v, x('scope') === 'test') : null; }); } },
  { file: /(^|\/)(gradle\.lockfile|buildscript-gradle\.lockfile)$/, parse: (t) => each(t.replace(/\r/g, ''), /^([^#=:\s]+):([^=:\s]+):([^=:\s]+)=/gm, (m) => c('maven', `${m[1]}:${m[2]}`, m[3])) },
  { file: /(^|\/)packages\.lock\.json$/, parse: (t) => Object.values(json(t).dependencies || {}).flatMap((fw) => Object.entries(fw).filter(([, v]) => v.resolved).map(([n, v]) => c('nuget', n, v.resolved))) },
  { file: /(^|\/)composer\.lock$/, parse: (t) => { const j = json(t); return ['packages', 'packages-dev'].flatMap((s) => (j[s] || []).map((p) => c('composer', p.name, p.version.replace(/^v/, ''), s === 'packages-dev'))); } },
  { file: /(^|\/)Gemfile\.lock$/, parse: (t) => each(t.replace(/\r/g, ''), /^ {4}([A-Za-z0-9_.-]+) \((\d[\w.]*)(?:-[\w-]+)?\)$/gm, (m) => c('gem', m[1], m[2])) },
  { file: /(^|\/)Cargo\.lock$/, parse: (t) => tomlPackages(t, 'cargo') },
  { file: /(^|\/)pubspec\.lock$/, parse: (t) => each(t.replace(/\r/g, ''), /^ {2}([\w]+):\n(?: {4,}[^\n]*\n)*? {4}version: "([^"]+)"/gm, (m) => c('pub', m[1], m[2])) },
  { file: /(^|\/)Package\.resolved$/, parse: (t) => { const j = json(t); return (j.pins || j.object?.pins || []).filter((p) => p.state?.version).map((p) => c('swift', (p.location || p.repositoryURL || p.identity).replace(/^https?:\/\/|\.git$/g, ''), p.state.version)); } },
  { file: /(^|\/)Podfile\.lock$/, parse: (t) => each(t.replace(/\r/g, '').split(/^DEPENDENCIES:/m)[0], /^ {2}- "?([^\s("]+) \(([^)\s]+)\)/gm, (m) => c('cocoapods', m[1], m[2])) },
  { file: /(^|\/)go\.sum$/, parse: (t) => [...new Map(each(t.replace(/\r/g, ''), /^(\S+) (v[^\s/]+) h1:/gm, (m) => [m[1] + m[2], c('golang', m[1], m[2])])).values()] },
  { file: /(^|\/)(Dockerfile(\.[\w.-]+)?|[\w.-]+\.dockerfile)$/i, parse: (t) => { const stages = new Set(); return each(t, /^\s*FROM\s+(?:--\S+\s+)*(\S+)(?:\s+AS\s+(\S+))?/gim, (m) => { const own = stages.has(m[1].toLowerCase()); if (m[2]) stages.add(m[2].toLowerCase()); if (own || m[1] === 'scratch' || m[1].includes('$')) return null; const [ref, digest] = m[1].split('@'), tag = /:([^/:]+)$/.exec(ref)?.[1]; return c('docker', ref.replace(/:[^/:]+$/, ''), digest || tag || 'latest'); }); } },
];

// a manifest, and the lock files (same folder or above) that would cover it
const MANIFESTS = [
  [/(^|\/)package\.json$/, ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock']], [/(^|\/)pyproject\.toml$/, ['poetry.lock', 'uv.lock']], [/(^|\/)Pipfile$/, ['Pipfile.lock']], [/(^|\/)build\.gradle(\.kts)?$/, ['gradle.lockfile']],
  [/\.(cs|fs|vb)proj$/, ['packages.lock.json']], [/(^|\/)composer\.json$/, ['composer.lock']], [/(^|\/)Gemfile$/, ['Gemfile.lock']], [/(^|\/)Cargo\.toml$/, ['Cargo.lock']], [/(^|\/)pubspec\.yaml$/, ['pubspec.lock']],
  [/(^|\/)Package\.swift$/, ['Package.resolved']], [/(^|\/)Podfile$/, ['Podfile.lock']], [/(^|\/)go\.mod$/, ['go.sum']],
  [/(^|\/)(setup\.py|setup\.cfg|environment\.ya?ml|mix\.exs|conanfile\.(txt|py)|vcpkg\.json|build\.sbt|packages\.config|deno\.json|bun\.lockb?|project\.clj|DESCRIPTION|cpanfile)$/, []],
];
const BRIDGE_PKG = /^(react-native-|@react-native|@capacitor\/|cordova-|@ionic-native\/|@nativescript\/|expo-|electron$|@tauri-apps\/)|^(react-native|electron|node-gyp|node-addon-api|bindings|ffi-napi|koffi)$/;
const BRIDGE_CODE = [[/\.(java|kt)$/, /\bSystem\.load(Library)?\s*\(|\bnative\s+[\w<>\[\]]+\s+\w+\s*\(|\bexternal\s+fun\b/, 'JNI'], [/\.cs$/, /\[(DllImport|LibraryImport)\b/, 'P/Invoke'], [/\.py$/, /\bctypes\.(CDLL|WinDLL|cdll|windll)\b/, 'ctypes'], [/\.dart$/, /\bdart:ffi\b|\bMethodChannel\s*\(/, 'Dart FFI / platform channel'], [/\.(js|jsx|ts|tsx)$/, /\bnativeModules\b|\bNativeModules\.|addJavascriptInterface|\bregisterPlugin\s*\(/, 'JavaScript bridge']];

export function inventory(tracked, read) {
  const files = tracked.filter((f) => !/(^|\/)(node_modules|vendor|\.niyamsutra|tests?\/fixtures)\//.test(f));
  const have = new Set(files), components = [], notCovered = [], bridges = [], seen = new Set();
  for (const f of files) {
    const p = PARSERS.find((x) => x.file.test(f));
    if (p) {
      try {
        const found = p.parse(read(f));
        for (const x of found) { const k = `${x.eco}:${x.name}@${x.version}`; if (!seen.has(k)) { seen.add(k); components.push({ ...x, file: f }); } }
        if (p.partial) notCovered.push({ file: f, why: p.partial });
        else if (!found.length && /lock|\.sum$|resolved$/i.test(f) && read(f).trim().length > 200) notCovered.push({ file: f, why: 'no package could be read from it' });
      } catch (e) { notCovered.push({ file: f, why: 'could not be parsed: ' + String(e.message).split('\n')[0] }); }
      continue;
    }
    const m = MANIFESTS.find(([re]) => re.test(f));
    if (m) {
      const dirs = f.split('/').slice(0, -1).map((_, i, a) => a.slice(0, a.length - i).join('/') + '/').concat('');
      if (!m[1].some((lock) => dirs.some((d) => have.has(d + lock)))) notCovered.push({ file: f, why: m[1].length ? 'no lock file (' + m[1].join(' or ') + ')' : 'this manifest format is not read' });
    }
  }
  for (const f of files) {
    if (/(^|\/)package\.json$/.test(f)) { try { const j = json(read(f)); for (const n of Object.keys({ ...j.dependencies, ...j.devDependencies })) if (BRIDGE_PKG.test(n)) bridges.push({ file: f, what: n }); } catch { /* listed above if it matters */ } continue; }
    const b = BRIDGE_CODE.find(([ext]) => ext.test(f));
    if (b) { let t = ''; try { t = read(f); } catch { continue; } if (t.length < 512 * 1024 && b[1].test(t)) bridges.push({ file: f, what: b[2] }); }
  }
  return { components, notCovered, bridges };
}

const PURL = { npm: 'npm', pypi: 'pypi', maven: 'maven', nuget: 'nuget', composer: 'composer', gem: 'gem', cargo: 'cargo', pub: 'pub', swift: 'swift', cocoapods: 'cocoapods', golang: 'golang', docker: 'docker' };
export function purl(x) {
  let name = x.eco === 'maven' ? x.name.replace(':', '/') : x.eco === 'pypi' ? x.name.toLowerCase().replace(/[_.]+/g, '-') : x.name;
  name = name.split('/').map(encodeURIComponent).join('/');
  return `pkg:${PURL[x.eco]}/${name}@${encodeURIComponent(x.version)}`;
}
export const cyclonedx = (inv, app, now) => ({ bomFormat: 'CycloneDX', specVersion: '1.6', version: 1, metadata: { timestamp: now, tools: { components: [{ type: 'application', name: 'niyamsutra security' }] }, component: { type: 'application', name: app } }, components: inv.components.map((x) => ({ type: x.eco === 'docker' ? 'container' : 'library', 'bom-ref': purl(x), name: x.name, version: x.version, purl: purl(x), scope: x.dev ? 'excluded' : 'required', ...(x.integrity ? { hashes: [{ alg: x.integrity.startsWith('sha512') ? 'SHA-512' : 'SHA-1', content: Buffer.from(x.integrity.replace(/^sha\d+-/, ''), 'base64').toString('hex') }] } : {}), ...(x.license ? { licenses: [{ license: { id: String(x.license).slice(0, 60) } }] } : {}) })) });
export function spdx(inv, app, now) {
  const pk = inv.components.map((x, i) => ({ SPDXID: `SPDXRef-Package-${i + 1}`, name: x.name, versionInfo: x.version, downloadLocation: 'NOASSERTION', filesAnalyzed: false, externalRefs: [{ referenceCategory: 'PACKAGE-MANAGER', referenceType: 'purl', referenceLocator: purl(x) }] }));
  return { spdxVersion: 'SPDX-2.3', dataLicense: 'CC0-1.0', SPDXID: 'SPDXRef-DOCUMENT', name: app, documentNamespace: `https://spdx.org/spdxdocs/${encodeURIComponent(app)}-${Date.parse(now)}`, creationInfo: { created: now.replace(/\.\d+Z$/, 'Z'), creators: ['Tool: niyamsutra-security'] }, packages: pk, relationships: pk.map((p) => ({ spdxElementId: 'SPDXRef-DOCUMENT', relationshipType: 'DESCRIBES', relatedSpdxElement: p.SPDXID })) };
}
