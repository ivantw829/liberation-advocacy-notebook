#!/usr/bin/env node
/**
 * 移除 APK 用不到的網站檔案（介紹頁、Service Worker、搜尋引擎與分享預覽相關）。
 * 由 package.json 的 capacitor:copy:after 掛勾在每次 cap copy / cap sync 後自動執行。
 */
import { existsSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const assets = join(dirname(fileURLToPath(import.meta.url)), "../android/app/src/main/assets/public");
if (!existsSync(assets)) process.exit(0);

const WEB_ONLY = /^(intro|CNAME|404\.html|robots\.txt|sitemap\.xml|og-image\.jpg|version\.json|sw\.js.*|workbox-.*|registerSW\.js)$/;
const removed = readdirSync(assets).filter((name) => WEB_ONLY.test(name));
for (const name of removed) rmSync(join(assets, name), { recursive: true, force: true });
console.log(`已從 APK 資源移除：${removed.join("、") || "（無）"}`);
