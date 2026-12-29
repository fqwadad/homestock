import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.william.homestock',
  appName: '家里还有吗',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
