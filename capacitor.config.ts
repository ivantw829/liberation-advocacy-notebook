import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.selfdefense.app',
  appName: '解放倡議手帳',
  webDir: 'dist',
  version: '0.7.0',
  plugins: {
    // App 只有深色介面，狀態列與導覽列一律用淺色圖示，不跟隨系統的淺色模式
    SystemBars: { style: 'DARK' },
  },
};

export default config;
