import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const here = path.dirname(new URL(import.meta.url).pathname);
function project() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'nat-'));
  fs.mkdirSync(path.join(d, 'scripts')); fs.copyFileSync(path.join(here, '../native/scripts/patch-native.js'), path.join(d, 'scripts/patch-native.js'));
  fs.mkdirSync(path.join(d, 'android/app'), { recursive: true }); fs.mkdirSync(path.join(d, 'ios/App/App'), { recursive: true });
  fs.writeFileSync(path.join(d, 'android/variables.gradle'), 'ext {\n    minSdkVersion = 24\n    compileSdkVersion = 36\n    targetSdkVersion = 36\n}\n');
  fs.writeFileSync(path.join(d, 'android/app/build.gradle'), "apply plugin: 'com.android.application'\nandroid {\n    namespace = 'ph.personal.healthapp'\n    defaultConfig {\n        versionCode 1\n        versionName \"1.0\"\n    }\n}\n");
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ version: '0.10.3' }));
  fs.mkdirSync(path.join(d, 'android/app/src/main'), { recursive: true });
  fs.writeFileSync(path.join(d, 'android/app/src/main/AndroidManifest.xml'), '<manifest>\n    <application></application>\n    <!-- Permissions -->\n    <uses-permission android:name="android.permission.INTERNET" />\n</manifest>\n');
  fs.writeFileSync(path.join(d, 'ios/App/App/Info.plist'), '<?xml version="1.0"?>\n<plist version="1.0">\n<dict>\n\t<key>CFBundleName</key>\n\t<string>Health</string>\n</dict>\n</plist>\n');
  return d;
}
const run = (d, w) => execFileSync('node', [path.join(d, 'scripts/patch-native.js'), w], { encoding: 'utf8' });
test('Android patch: minSdk 26 and env-based release signing', () => {
  const d = project(); run(d, 'android');
  assert.match(fs.readFileSync(path.join(d, 'android/variables.gradle'), 'utf8'), /minSdkVersion = 26/);
  const g = fs.readFileSync(path.join(d, 'android/app/build.gradle'), 'utf8');
  assert.match(g, /versionCode 1003/); assert.match(g, /versionName "0.10.3"/);
  assert.match(g, /if \(System.getenv\("KS_FILE"\)\)/); assert.match(g, /keyAlias "healthapp"/);
  const m = fs.readFileSync(path.join(d, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.match(m, /android.permission.CAMERA/); assert.match(m, /android.permission.POST_NOTIFICATIONS/); assert.match(m, /health.READ_WEIGHT/); assert.match(m, /health.READ_BODY_FAT/); assert.match(m, /health.READ_HEART_RATE"/); assert.match(m, /health.READ_RESTING_HEART_RATE/);
});
test('iOS patch: Health usage text added inside the plist dict', () => {
  const d = project(); run(d, 'ios');
  const p = fs.readFileSync(path.join(d, 'ios/App/App/Info.plist'), 'utf8');
  assert.match(p, /NSHealthShareUsageDescription<\/key>\n\t<string>Reads steps/); assert.match(p, /<\/string>\n<\/dict>\n<\/plist>/);
});
test('patch fails loudly if the template changed', () => {
  const d = project(); fs.writeFileSync(path.join(d, 'ios/App/App/Info.plist'), '<plist></plist>');
  assert.throws(() => run(d, 'ios'));
});
test('entitlements file asks for HealthKit only', () => {
  const e = fs.readFileSync(path.join(here, '../native/scripts/App.entitlements'), 'utf8');
  assert.match(e, /com\.apple\.developer\.healthkit<\/key>\s*<true\/>/); assert.doesNotMatch(e, /background-delivery|aps-environment/);
});
