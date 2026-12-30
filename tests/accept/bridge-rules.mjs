// Native bridge checks: each rule has a vulnerable and a safe fixture, read as text (no SDK).
import { ok, done, docs, planted } from './_lib.mjs';
import { bridgeScan, RULES } from '../../payload/scripts/rules/bridge.mjs';

// id: [file, vulnerable, safe]
const CASES = {
  'android-js-interface': ['app/Main.java', 'web.addJavascriptInterface(new Api(), "api");', 'WebViewCompat.addWebMessageListener(web, "api", Set.of("https://a.example"), l);'],
  'android-mixed-content': ['app/Main.kt', 'web.settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW', 'web.settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW // WebView from android.webkit'],
  'android-file-access': ['app/W.java', 'import android.webkit.WebView;\ns.setAllowUniversalAccessFromFileURLs(true);', 'import android.webkit.WebView;\ns.setAllowUniversalAccessFromFileURLs(false);'],
  'android-exported-component': ['app/src/main/AndroidManifest.xml',
    '<manifest>\n<service android:name=".S"\n  android:exported="true" />\n</manifest>',
    '<manifest>\n<service android:name=".S" android:exported="false" />\n<receiver android:name=".R" android:exported="true" android:permission="a.P" />\n<activity android:name=".M" android:exported="true">\n<intent-filter><category android:name="android.intent.category.LAUNCHER"/></intent-filter>\n</activity>\n</manifest>'],
  'ios-script-handler': ['ios/H.swift',
    'func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {\n  run(message.body)\n}',
    'func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {\n  guard message.frameInfo.securityOrigin.host == "a.example" else { return }\n  run(message.body)\n}'],
  'ios-open-url': ['ios/AppDelegate.swift',
    'func application(_ app: UIApplication, open url: URL, options: [K: Any]) -> Bool {\n  handle(url)\n}',
    'func application(_ app: UIApplication, open url: URL, options: [K: Any]) -> Bool {\n  guard url.scheme == "myapp", url.host == "pay" else { return false }\n  handle(url)\n}'],
  'hybrid-open-navigation': ['config.xml', '<widget>\n<allow-navigation href="*" />\n</widget>', '<widget>\n<allow-navigation href="https://a.example/*" />\n</widget>'],
  'electron-node-integration': ['main.js', 'new BrowserWindow({ webPreferences: { nodeIntegration: true } })', 'new BrowserWindow({ webPreferences: { nodeIntegration: false } })'],
  'electron-context-isolation': ['win.ts', 'new BrowserWindow({ webPreferences: { contextIsolation: false } })', 'new BrowserWindow({ webPreferences: { contextIsolation: true } })'],
  'electron-ipc-unchecked': ['ipc.js',
    "ipcMain.handle('read', (event, p) => fs.readFileSync(p));",
    "ipcMain.handle('read', (event, p) => {\n  if (event.senderFrame.url !== APP) return;\n  return fs.readFileSync(p);\n});"],
  'electron-ipc-exposed': ['preload.js', "contextBridge.exposeInMainWorld('api', { send: ipcRenderer.send });", "contextBridge.exposeInMainWorld('api', { save: (d) => ipcRenderer.invoke('save', d) });"],
  'rn-webview-any-origin': ['App.tsx', "<WebView originWhitelist={['*']} />", "<WebView originWhitelist={['https://a.example']} />"],
  'flutter-js-channel': ['lib/w.dart', "c.addJavaScriptChannel('Api', onMessageReceived: run);", "c.setNavigationDelegate(NavigationDelegate(onNavigationRequest: check));\nc.addJavaScriptChannel('Api', onMessageReceived: run);"],
  'postmessage-no-origin': ['web/a.js', "window.addEventListener('message', (e) => {\n  run(e.data);\n});", "window.addEventListener('message', (e) => {\n  if (e.origin !== APP) return;\n  run(e.data);\n});"],
  'postmessage-any-target': ['web/b.js', "parent.postMessage({ token }, '*');", "parent.postMessage({ token }, 'https://a.example');"],
  'jni-unsafe-copy': ['jni/a.c', 'const char *s = (*env)->GetStringUTFChars(env, j, 0);\nstrcpy(buf, s);\n(*env)->ReleaseStringUTFChars(env, j, s);', 'const char *s = (*env)->GetStringUTFChars(env, j, 0);\nsnprintf(buf, sizeof buf, "%s", s);\n(*env)->ReleaseStringUTFChars(env, j, s);'],
  'jni-string-release': ['jni/b.cpp', 'const char *s = env->GetStringUTFChars(j, nullptr);\nuse(s);', 'const char *s = env->GetStringUTFChars(j, nullptr);\nuse(s);\nenv->ReleaseStringUTFChars(j, s);'],
  'pinvoke-string': ['N.cs', '[DllImport("n.dll")]\nstatic extern int Open(string path);', '[DllImport("n.dll", CharSet = CharSet.Unicode)]\nstatic extern int Open(string path);\n[DllImport("n.dll")]\nstatic extern int Close(int h);\nvoid Log(string s) { }'],
};
ok(RULES.every((r) => CASES[r.id]) && Object.keys(CASES).every((id) => RULES.some((r) => r.id === id)), 'every rule has a vulnerable and a safe fixture');
for (const [id, [file, bad, safe]] of Object.entries(CASES)) {
  const scan = (text) => bridgeScan([file], () => text);
  for (const eol of ['\n', '\r\n']) { // Linux and Windows line endings
    const os = eol === '\n' ? 'LF' : 'CRLF';
    const src = planted && id === 'electron-node-integration' ? safe : bad;
    const f = scan(src.replaceAll('\n', eol)).findings.find((x) => x.rule === id);
    ok(f && f.file === file && f.line > 0 && f.engine && f.fix && /^https:/.test(f.link), `${id} ${os}: reported with file, line and the safe setting`);
    ok(!scan(safe.replaceAll('\n', eol)).findings.length, `${id} ${os}: the safe fixture is quiet`);
  }
  ok(!scan(bad.replace(/$/gm, ' // niyamsutra-allow-risk: reviewed by the team')).findings.some((x) => x.rule === id), `${id}: a written reason suppresses it`);
}
ok(bridgeScan(['main.js'], () => '// nodeIntegration: true\nnew BrowserWindow()').findings.length === 0, 'a commented-out setting is quiet');
ok(bridgeScan(['a.js'], () => "window.addEventListener('message', onMsg);\nfunction onMsg(e) {\n  if (e.origin !== APP) return;\n}").findings.length === 0, 'a named listener that checks origin is quiet');
ok(!bridgeScan(['src/a.js', 'README.md'], () => 'const x = 1;').applicable, 'no bridge code: not applicable');
docs('Native bridge checks', '10-security-and-privacy');
done('bridge-rules');
