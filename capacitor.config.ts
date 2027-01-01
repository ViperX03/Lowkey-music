import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.lowkey.audio',
  appName: 'LOWKEY',
  webDir: 'dist',
  android: {
    backgroundColor: '#0E0E0D',
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0E0E0D',
    },
    MediaSession: {
      foregroundService: 'always',
    },
  },
};

export default config;
