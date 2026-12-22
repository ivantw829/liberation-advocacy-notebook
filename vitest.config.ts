import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

// 日期相關測試以臺灣時區為準，避免 CI（UTC）與本機結果不同
process.env.TZ = 'Asia/Taipei';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: { include: ['src/**/*.test.ts'] },
});
