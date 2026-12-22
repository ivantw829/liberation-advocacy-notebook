#!/usr/bin/env node
/**
 * 產生介紹頁的 App 截圖 public/intro/*.webp。
 *
 * 內容全部是這個檔案裡寫死的示範資料，日期固定，重跑結果相同，不含任何真實紀錄。
 * 介面有改動時重新執行（會先建置 dist/）：
 *   npm run screenshots:generate
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { FIND_HELPER, launchChrome, serve, sleep } from "./lib/chrome.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/intro");
const NOW = new Date(2026, 11, 20, 21, 10).getTime();
const DAY = 86_400_000;

/* ------------------------------ 示範資料 ------------------------------ */

const solo = (forms, tools, note) => ({ kind: "solo", forms, tools, partners: [], acts: [], note });
const partner = (acts, note) => ({ kind: "partner", forms: [], tools: [], partners: ["小月"], acts, note });
// [幾天前, 時, 分, 分鐘數, 高潮次數, 內容]
const DEMO = [
  [0, 8, 20, 12.5, 1, solo(["想像"], ["手"], "睡得很好，慢慢醒來。")],
  [1, 22, 40, 34, 2, partner(["親吻", "愛撫"], "先聊了很久，很放鬆。")],
  [3, 23, 5, 18.2, 1, solo(["音訊"], ["玩具"])],
  [5, 22, 15, 14, 1, solo(["影片"], ["手"])],
  [6, 21, 50, 41, 1, partner(["親吻", "愛撫", "戴套"])],
  [8, 23, 20, 9.5, 0, solo(["文字"], ["手"], "有點累，沒有勉強自己。")],
  [10, 22, 30, 21, 1, solo(["想像"], ["玩具"])],
  [12, 22, 10, 28, 2, partner(["親吻", "愛撫"])],
  [13, 8, 45, 11, 1, solo(["想像"], ["手"])],
  [15, 23, 0, 16, 1, solo(["音訊"], ["手"])],
  [17, 22, 25, 19.5, 1, solo(["影片"], ["玩具"])],
  [19, 21, 40, 37, 1, partner(["親吻", "愛撫", "戴套"])],
  [22, 22, 50, 13, 1, solo(["文字"], ["手"])],
  [24, 23, 10, 17, 1, solo(["音訊"], ["玩具"])],
  [27, 22, 5, 15, 1, solo(["想像"], ["手"])],
];
const records = DEMO.map(([ago, h, m, duration, orgasms, rest], i) => {
  const d = new Date(NOW - ago * DAY);
  d.setHours(h, m, 0, 0);
  return { id: `demo-${i}`, timestamp: d.getTime(), createdAt: d.getTime(), duration, orgasms, isTimerEntry: i % 3 !== 2, ...rest };
});

const seed = {
  zwba_store: { state: { records, settings: { partners: ["小月"] } }, version: 0 },
  zwba_profile: { state: { name: "我", avatar: "🌙" }, version: 0 },
  zwba_backup_meta: { state: { lastBackupAt: NOW - 3 * DAY, dismissedAt: null }, version: 0 },
};
const INIT = `
  (() => {
    const RealDate = Date, offset = ${NOW} - RealDate.now();
    window.Date = class extends RealDate {
      constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + offset); }
      static now() { return RealDate.now() + offset; }
    };
    localStorage.clear();
    const seed = ${JSON.stringify(seed)};
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v));
    localStorage.setItem("zwba_update_checked_at", String(Date.now()));
  })();
  ${FIND_HELPER}
`;

/* ------------------------------ 截圖 ------------------------------ */

const SHOTS = {
  overview: async () => undefined,
  timer: async (page) => {
    await page.evaluate(`[...document.querySelectorAll('main button')].find((b) => b.textContent.includes('時長自動記錄')).click()`);
    await page.click("親熱");
    await page.click("小月");
    await page.click("親吻");
  },
  detail: async (page) => {
    await page.click("記錄");
    await page.click("歷史");
    await page.evaluate(`[...document.querySelectorAll('button,[role=button]')].find((b) => b.textContent.includes('先聊了很久'))?.click()`);
  },
  calendar: async (page) => {
    await page.click("日曆");
    await page.click("月");
  },
  insights: async (page) => {
    await page.click("洞察");
    await page.waitFor("document.querySelector('svg[role=img]')");
  },
};

execFileSync("npm", ["run", "build"], { cwd: ROOT, stdio: "inherit" });
mkdirSync(OUT, { recursive: true });
const site = await serve(join(ROOT, "dist"));
const chrome = await launchChrome();
try {
  for (const [name, steps] of Object.entries(SHOTS)) {
    const page = await chrome.newPage({ context: await chrome.newContext() });
    await page.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    await page.call("Emulation.setTimezoneOverride", { timezoneId: "Asia/Taipei" });
    await page.init(INIT);
    await page.goto(`${site.url}/`);
    await page.waitFor("document.querySelector('main h1')");
    await steps(page);
    await sleep(500);
    const file = join(OUT, `${name}.webp`);
    await sharp(await page.screenshot()).webp({ quality: 82 }).toFile(file);
    console.log(`已輸出 public/intro/${name}.webp（${(statSync(file).size / 1024).toFixed(0)} KB）`);
    if (page.logs.length) console.warn(page.logs.join("\n"));
    await page.close();
  }
} finally {
  await chrome.close();
  site.close();
}
