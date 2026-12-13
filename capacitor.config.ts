import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dressigner.ia',
  appName: 'DressignerIA',
  webDir: 'dist',
  ios: {
    contentInset: 'always',
    allowsLinkPreview: false,
  },
};

export default config;
