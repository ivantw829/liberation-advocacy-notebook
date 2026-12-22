import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';
import { VitePWA } from 'vite-plugin-pwa';

const DEFAULT_VERSION_URL = 'https://liberate.asdtw.org/version.json';

/**
 * 正式版加入 CSP：只允許連到自己與 version.json 的來源，由瀏覽器擋下其他連線。
 * 只在 build 時加入，開發伺服器的熱更新需要 inline script。
 */
function contentSecurityPolicy(versionUrl: string): Plugin {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    // React 的 style 屬性不受限制，但保留給瀏覽器內建與動態樣式
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    `connect-src 'self' ${new URL(versionUrl).origin}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
    ],
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    rollupOptions: {
      output: {
        // React 執行環境獨立成 vendor chunk：App 版本更新時檔名 hash 不變，
        // PWA / Service Worker 更新只需重新下載變動的應用程式碼
        manualChunks: {
          react: ['react', 'react-dom', 'scheduler'],
        },
      },
    },
  },
  plugins: [
    react(),
    tsconfigPaths(),
    contentSecurityPolicy(loadEnv(mode, process.cwd()).VITE_VERSION_CHECK_URL || DEFAULT_VERSION_URL),
    VitePWA({
      // prompt：有新版時由 PWAUpdatePrompt 詢問使用者，避免填寫紀錄時被自動重新整理
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'icon-source.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: '解放倡議手帳',
        short_name: '解放倡議手帳',
        description: '一本私密的節律日記。記錄、覺察、與自己的身體好好相處。',
        theme_color: '#15131A',
        background_color: '#15131A',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        lang: 'zh-TW',
        categories: ['health', 'lifestyle'],
        // 長按主畫面圖示的捷徑，由 src/lib/deepLink.ts 處理
        shortcuts: [
          {
            name: '開始計時',
            url: './?action=timer',
            icons: [{ src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: '補錄一筆',
            url: './?action=record',
            icons: [{ src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'maskable-icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // 預快取所有靜態資源，離線也能用（排除獨立介紹頁 /intro/）
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff,woff2,ttf}'],
        globIgnores: ['intro/**', '404.html'],
        navigateFallbackDenylist: [/\/intro(\/|$)/],
      },
      devOptions: {
        enabled: true,
        type: 'module',
      },
    }),
  ],
}));
