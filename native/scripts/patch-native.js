// Small, checked edits to the projects that `npx cap add` generates. Each edit fails loudly if the
// expected text isn't there, so a Capacitor template change shows up as a clear build error.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), which = process.argv[2];
const edit = (file, fn) => { const p = path.join(root, file); const before = fs.readFileSync(p, 'utf8'); const after = fn(before); if (after === before) throw new Error('No change made to ' + file); fs.writeFileSync(p, after); console.log('patched', file); };
const must = (s, needle, file) => { if (!s.includes(needle)) throw new Error(file + ': expected to find ' + JSON.stringify(needle)); };

if (which === 'android') {
  // Health Connect needs Android 8.0 (API 26) or newer.
  // v0.10.3: real version numbers (versionName from package.json; versionCode = major*10000 + minor*100 + patch), so
  // Android sees each build as a newer update of the same app.
  const ver = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).version, [M, m, pt] = ver.split('.').map(Number), code = M * 10000 + m * 100 + pt;
  edit('android/app/build.gradle', (s) => { if (!/versionCode\s+\d+/.test(s) || !/versionName\s+"[^"]*"/.test(s)) throw new Error('versionCode/versionName not found'); return s.replace(/versionCode\s+\d+/, 'versionCode ' + code).replace(/versionName\s+"[^"]*"/, 'versionName "' + ver + '"'); });
  edit('android/variables.gradle', (s) => { const m = s.match(/minSdkVersion\s*=\s*(\d+)/); if (!m) throw new Error('minSdkVersion not found'); return Number(m[1]) >= 26 ? s + '\n// minSdk already >= 26\n' : s.replace(m[0], 'minSdkVersion = 26'); });
  // Camera for the barcode scanner, notifications for reminders (Android 13+ asks the user).
  edit('android/app/src/main/AndroidManifest.xml', (s) => {
    must(s, '<uses-permission android:name="android.permission.INTERNET" />', 'AndroidManifest.xml');
    if (s.includes('android.permission.CAMERA')) return s + '\n';
    // Health Connect reads for the smart scale (weight and body fat, e.g. Eufy via Health Connect) and, since v0.10, heart rate for the stress score.
    return s.replace('<uses-permission android:name="android.permission.INTERNET" />', '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.CAMERA" />\n    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <uses-permission android:name="android.permission.health.READ_WEIGHT" />\n    <uses-permission android:name="android.permission.health.READ_BODY_FAT" />\n    <uses-permission android:name="android.permission.health.READ_HEART_RATE" />\n    <uses-permission android:name="android.permission.health.READ_RESTING_HEART_RATE" />');
  });
  // Release signing from the CI keystore (only when KS_FILE is set; otherwise a debug build is made).
  edit('android/app/build.gradle', (s) => s + `
// --- added by native/scripts/patch-native.js ---
if (System.getenv("KS_FILE")) {
    android {
        signingConfigs {
            healthRelease {
                storeFile file(System.getenv("KS_FILE"))
                storePassword System.getenv("KS_PASS")
                keyAlias "healthapp"
                keyPassword System.getenv("KS_PASS")
            }
        }
        buildTypes { release { signingConfig signingConfigs.healthRelease; minifyEnabled false } }
    }
}
`);
} else if (which === 'ios') {
  edit('ios/App/App/Info.plist', (s) => {
    if (!/<\/dict>\s*<\/plist>\s*$/.test(s)) throw new Error('Info.plist: expected it to end with </dict></plist>');
    if (s.includes('NSHealthShareUsageDescription')) return s + '\n';
    const add = `	<key>NSHealthShareUsageDescription</key>
	<string>Reads steps, distance, active energy, exercise minutes, sleep, heart rate, resting heart rate, weight and body fat from Apple Health so they show up in your tracker and give you sleep and stress scores.</string>
	<key>NSHealthUpdateUsageDescription</key>
	<string>This app does not write to Apple Health.</string>
`;
    const i = s.lastIndexOf('</dict>'); return s.slice(0, i) + add + s.slice(i);
  });
} else { console.error('usage: node patch-native.js android|ios'); process.exit(2); }
