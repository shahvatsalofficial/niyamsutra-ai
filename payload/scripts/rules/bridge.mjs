// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Native bridge checks: Android, iOS and hybrid, Electron, React Native, Flutter, postMessage, JNI, P/Invoke. Text only, no SDK.
import { match } from './pack.mjs';

const JVM = /\.(java|kt)$/i, IOS = /\.(swift|mm?)$/i, JS = /\.([cm]?[jt]sx?|vue|svelte|html?)$/i, DART = /\.dart$/i;
const NATIVE = /\.(c|cc|cpp|cxx|mm?)$/i, CS = /\.cs$/i, MANIFEST = /(^|\/)AndroidManifest\.xml$/i;
const HYBRID = /(^|\/)(config\.xml|capacitor\.config\.(json|[cm]?[jt]s))$/i;
const ANDROID = 'https://developer.android.com/privacy-and-security/risks';
const APPLE = 'https://developer.apple.com/documentation/webkit/wkscriptmessagehandler';
const ELECTRON = 'https://www.electronjs.org/docs/latest/tutorial/security';
const WEB = 'https://developer.mozilla.org/docs/Web/API/Window/postMessage';
const r = (id, engine, severity, files, re, fix, link, when) => ({ id, engine, severity, files, re, fix, link, when });
const after = (lines, line, n) => lines.slice(line - 1, line - 1 + n).join('\n');

function openComponent(m, text) {
  if (/android:permission\s*=/.test(m[0])) return false;
  const end = m[0].endsWith('/>') ? -1 : text.indexOf(`</${m[1]}>`, m.index);
  const block = end < 0 ? m[0] : text.slice(m.index, end);
  return !/android\.intent\.category\.(LAUNCHER|BROWSABLE)/.test(block); // launchers and deep links must be exported
}
// the handler's own lines, cut at the next handler so a neighbour's check does not count
function unsafeIpc(m, text, line, lines) {
  const body = after(lines, line, 15).split(/(?<=[\s\S])ipcMain\.(?:on|handle)/)[0];
  return /\b(exec|execSync|execFile|spawn|eval|openExternal|openPath|loadURL|loadFile|readFile(Sync)?|writeFile(Sync)?|unlink(Sync)?|rm(Sync)?)\s*\(/.test(body)
    && !/senderFrame|\.sender\b|validat|allow|\.includes\(|\.has\(|startsWith/i.test(body);
}
// a named listener may be defined anywhere in the file
function noOrigin(m, text, line, lines) {
  if (/(^|[\s;])(self\.)?importScripts\(|ServiceWorkerGlobalScope|workerData/.test(text)) return false;
  const named = /^\s*,\s*[A-Za-z_$][\w$.]*\s*[,)]/.test(text.slice(m.index + m[0].length));
  return !/\.origin\b|\{[^}]*\borigin\b[^}]*\}|\.source\s*[!=]==?/.test(named ? text : after(lines, line, 20));
}

export const RULES = [
  r('android-js-interface', 'android', 'high', JVM, /\baddJavascriptInterface\s*\(/, 'use WebViewCompat.addWebMessageListener with an allowedOriginRules list, or limit pages with WebViewAssetLoader', ANDROID,
    (m, t) => !/WebViewAssetLoader|shouldOverrideUrlLoading/.test(t)),
  r('android-mixed-content', 'android', 'high', JVM, /\bMIXED_CONTENT_ALWAYS_ALLOW\b|\bsetMixedContentMode\s*\(\s*0\s*\)/, 'set mixedContentMode to WebSettings.MIXED_CONTENT_NEVER_ALLOW', ANDROID),
  r('android-file-access', 'android', 'high', JVM, /\bsetAllow(FileAccess|FileAccessFromFileURLs|UniversalAccessFromFileURLs)\s*\(\s*true\s*\)|\ballow(FileAccess|FileAccessFromFileURLs|UniversalAccessFromFileURLs)\s*=\s*true/, 'set allowFileAccess, allowFileAccessFromFileURLs and allowUniversalAccessFromFileURLs to false', ANDROID),
  r('android-exported-component', 'android', 'high', MANIFEST, /<(activity|activity-alias|service|receiver|provider)\b[^<>]*?android:exported\s*=\s*"true"[^<>]*>/, 'set android:exported="false", or require an android:permission', ANDROID, openComponent),
  r('ios-script-handler', 'ios', 'high', IOS, /\bdidReceive(\s+\w+)?\s*:\s*WKScriptMessage\b|\bdidReceiveScriptMessage\s*:/, 'check message.frameInfo.securityOrigin and isMainFrame before acting on the message', APPLE,
    (m, t) => !/securityOrigin|frameInfo/.test(t)),
  r('ios-open-url', 'ios', 'medium', IOS, /\bopen\s+url\s*:\s*URL\b|\bopenURLContexts\s+\w+\s*:|\bopenURL\s*:\s*\(NSURL\s*\*\)/, 'allow only the expected url.scheme, url.host and path before acting', 'https://developer.apple.com/documentation/xcode/defining-a-custom-url-scheme-for-your-app',
    (m, t, line, lines) => !/\.scheme\b|\.host\b/.test(t) && !/RCTLinkingManager|super\.application|\[super |GIDSignIn|Auth\.auth/.test(after(lines, line, 8))),
  r('hybrid-open-navigation', 'hybrid', 'high', HYBRID, /<(access\s+origin|allow-navigation\s+href|allow-intent\s+href)\s*=\s*"\*"|\ballowNavigation["']?\s*:\s*\[\s*["']\*["']/, 'list your own https hosts in allowNavigation / allow-navigation, not "*"', 'https://capacitorjs.com/docs/config'),
  r('electron-node-integration', 'electron', 'high', JS, /\bnodeIntegration(InWorker|InSubFrames)?["']?\s*:\s*true\b/, 'set nodeIntegration: false and use a preload with contextBridge', ELECTRON),
  r('electron-context-isolation', 'electron', 'high', JS, /\bcontextIsolation["']?\s*:\s*false\b/, 'set contextIsolation: true', ELECTRON),
  r('electron-ipc-unchecked', 'electron', 'medium', JS, /\bipcMain\.(on|handle|once|handleOnce)\s*\(/, 'check event.senderFrame.url and validate every argument before using it', ELECTRON, unsafeIpc),
  r('electron-ipc-exposed', 'electron', 'high', JS, /\bexposeInMainWorld\s*\(\s*["'][^"']*["']\s*,\s*(ipcRenderer\b(?!\.)|\{[^}]*(?::\s*ipcRenderer(\.\w+)?\s*[,}]|[{,]\s*ipcRenderer\s*[,}]))/, 'expose one function per channel through contextBridge, never ipcRenderer itself', ELECTRON),
  r('rn-webview-any-origin', 'react-native', 'high', JS, /\boriginWhitelist\s*=\s*\{\s*\[\s*["']\*["']/, "set originWhitelist={['https://your.host']}", 'https://github.com/react-native-webview/react-native-webview/blob/master/docs/Reference.md#originwhitelist'),
  r('flutter-js-channel', 'flutter', 'medium', DART, /\baddJavaScriptChannel\s*\(|\bJavascriptChannel\s*\(/, 'set a NavigationDelegate with onNavigationRequest that allows only your origin', 'https://pub.dev/packages/webview_flutter',
    (m, t) => !/onNavigationRequest|navigationDelegate\s*:/.test(t)),
  r('postmessage-no-origin', 'web', 'high', JS, /(?:\bwindow\.|(?<![.\w]))addEventListener\s*\(\s*["']message["']|\bwindow\.onmessage\s*=/, 'compare event.origin with your allowed origin before using event.data', WEB, noOrigin),
  r('postmessage-any-target', 'web', 'medium', JS, /\.postMessage\s*\([^;\n]*,\s*["']\*["']\s*\)/, "pass the exact target origin to postMessage instead of '*'", WEB),
  r('jni-unsafe-copy', 'jni', 'high', NATIVE, /\b(strcpy|strcat|sprintf)\s*\(/, 'use snprintf or strlcpy with the buffer size, after checking GetStringUTFLength', 'https://developer.android.com/training/articles/perf-jni',
    (m, t) => /\bGetString(UTF)?Chars\b/.test(t)),
  r('jni-string-release', 'jni', 'medium', NATIVE, /\bGetStringUTFChars\s*\(/, 'check the result for NULL and call ReleaseStringUTFChars', 'https://developer.android.com/training/articles/perf-jni',
    (m, t) => !/ReleaseStringUTFChars|ScopedUtfChars/.test(t)),
  r('pinvoke-string', 'dotnet', 'medium', CS, /\[\s*(DllImport|LibraryImport)\b[^\]]*\](\s*\[[^\]]*\])*[^;{[]*\([^;{]*\b(string|StringBuilder)\b[^;{]*;/, 'set CharSet = CharSet.Unicode, StringMarshalling, or [MarshalAs] on each string', 'https://learn.microsoft.com/dotnet/standard/native-interop/best-practices',
    (m) => !/CharSet\s*=|MarshalAs|StringMarshalling/.test(m[0])),
];

const SKIP_DIRS = new Set(['node_modules', 'vendor', 'pods', '.niyamsutra', 'dist', 'build', 'test', 'tests', '__tests__', 'fixtures', '.github']);
const skipped = (f) => f.toLowerCase().endsWith('.min.js') || f.toLowerCase().split('/').slice(0, -1).some((d) => SKIP_DIRS.has(d));
const BRIDGE = /addJavascriptInterface|android\.webkit|MIXED_CONTENT|MixedContentMode|[aA]llow(File|UniversalAccess)|WebSettings|<manifest\b|WKScriptMessage|openURL|open url:|allowNavigation|<widget\b|BrowserWindow|ipcMain|ipcRenderer|WebView|addJavaScriptChannel|JavascriptChannel|postMessage|addEventListener\s*\(\s*["']message|onmessage|GetString(UTF)?Chars|DllImport|LibraryImport/;
// -> { applicable, findings }
export function bridgeScan(files, read) {
  const findings = [];
  let applicable = false;
  for (const f of files) {
    if (skipped(f) || !RULES.some((x) => x.files.test(f))) continue;
    const text = read(f);
    // shortcut: files over 1 MiB (generated bundles) are skipped; report them as NOT_RUN if real sources ever get that big
    if (text.length > 1 << 20 || !BRIDGE.test(text)) continue;
    applicable = true;
    const lines = text.split('\n');
    findings.push(...match(RULES, f, text).filter((x) => !/^\s*(\/\/|\/\*|\*|<!--)/.test(lines[x.line - 1])));
  }
  return { applicable, findings };
}
