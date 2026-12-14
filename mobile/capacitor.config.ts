import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The Android app loads the ANLM NEXUS server directly so sessions, uploads and
 * API calls all share one origin. Point ANLM_SERVER_URL at the deployed server
 * before running `npm run sync` (or `npx cap sync android`) to rebuild the APK.
 */
const serverUrl = process.env.ANLM_SERVER_URL ?? 'http://10.11.106.31:5000';

const config: CapacitorConfig = {
  appId: 'rw.anlm.nexus',
  appName: 'ANLM NEXUS',
  webDir: 'www',
  backgroundColor: '#4A0F13',
  server: {
    url: serverUrl,
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#F7F4F3',
  },
};

export default config;
