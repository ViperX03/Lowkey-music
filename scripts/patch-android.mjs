import fs from 'node:fs';
import path from 'node:path';

const manifestPath = path.resolve('android/app/src/main/AndroidManifest.xml');
const stylesPath = path.resolve('android/app/src/main/res/values/styles.xml');

if (!fs.existsSync(manifestPath)) {
  console.log('[LOWKEY] android/ folder not found yet — skipping manifest patch.');
  process.exit(0);
}

let manifest = fs.readFileSync(manifestPath, 'utf8');

const permissions = [
  '<uses-permission android:name="android.permission.INTERNET" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />',
  '<uses-permission android:name="android.permission.WAKE_LOCK" />',
  '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
  '<uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />',
  '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
  '<uses-permission android:name="android.permission.VIBRATE" />',
];

for (const perm of permissions) {
  const match = perm.match(/android:name="([^"]+)"/);
  if (match && !manifest.includes(match[1])) {
    manifest = manifest.replace('</manifest>', `    ${perm}\n</manifest>`);
  }
}

// Allow cleartext HTTP radio streams on Android
if (!manifest.includes('android:usesCleartextTraffic')) {
  manifest = manifest.replace('<application', '<application android:usesCleartextTraffic="true"');
}

fs.writeFileSync(manifestPath, manifest, 'utf8');
console.log('[LOWKEY] Patched AndroidManifest.xml with background audio, radio & haptics permissions.');

if (fs.existsSync(stylesPath)) {
  let styles = fs.readFileSync(stylesPath, 'utf8');
  if (!styles.includes('#0E0E0D')) {
    const patch = [
      '        <item name="android:windowBackground">#0E0E0D</item>',
      '        <item name="android:statusBarColor">#0E0E0D</item>',
      '        <item name="android:navigationBarColor">#0E0E0D</item>',
      '    </style>',
    ].join('\n');
    styles = styles.replace('</style>', patch);
    fs.writeFileSync(stylesPath, styles, 'utf8');
    console.log('[LOWKEY] Patched styles.xml with Midnight brutalist launch surface.');
  }
}
