<p align="center">
  <img src="./public/icon-source.svg" width="128" height="128" alt="解放倡議手帳圖示" />
</p>

<h1 align="center">解放倡議手帳</h1>

<p align="center">
  私密、離線優先的個人節律紀錄 App，資料只存在你的裝置上。
</p>

<p align="center">
  <a href="https://github.com/ivantw829/liberation-advocacy-notebook/releases/latest"><img src="https://img.shields.io/github/v/release/ivantw829/liberation-advocacy-notebook?label=%E6%9C%80%E6%96%B0%E7%89%88%E6%9C%AC&color=D9956A" alt="最新版本" /></a>
  <img src="https://img.shields.io/badge/Web-PWA-241F2D" alt="Web PWA" />
  <img src="https://img.shields.io/badge/Android-Capacitor%208-241F2D?logo=android&logoColor=F2C9A8" alt="Android" />
  <img src="https://img.shields.io/badge/%E5%B8%B3%E8%99%9F-%E4%B8%8D%E9%9C%80%E8%A6%81-F2C9A8" alt="不需要帳號" />
</p>

<p align="center">
  <a href="https://liberate.asdtw.org/"><b>線上使用</b></a>
  ・
  <a href="https://github.com/ivantw829/liberation-advocacy-notebook/releases/latest"><b>下載 Android APK</b></a>
  ・
  <a href="https://liberate.asdtw.org/intro/">專案介紹頁</a>
  ・
  <a href="./CHANGELOG.md">更新紀錄</a>
</p>

---

解放倡議手帳（專案代號 LUVSIC）可以在瀏覽器裡當 PWA 使用，也有 Android 原生 App。紀錄、設定與個人資料全部存在裝置本機，不需要註冊帳號，沒有雲端同步，也不做任何分析追蹤，App 只有在檢查更新與讀取開發者公告時會連網，而且只下載、不上傳。

> 本專案改編自 [sillyrun2luv/LUVSIC](https://github.com/sillyrun2luv/LUVSIC)，自 `v0.1.0` 起由 `ivantw829` 接手維護，原作者時期 `v1.0.0` ～ `v1.2.6` 的更新紀錄完整保留在 [CHANGELOG.md](./CHANGELOG.md)。

## 目錄

- [功能](#功能)
- [安裝與使用](#安裝與使用)
- [隱私設計](#隱私設計)
- [圖示設計](#圖示設計)
- [技術架構](#技術架構)
- [本地開發](#本地開發)
- [部署與發版](#部署與發版)
- [發布開發者公告](#發布開發者公告)
- [AI 輔助維護](#ai-輔助維護)
- [授權](#授權)

## 功能

### 紀錄與計時

- 可以用表單補錄，也可以開啟計時器即時記錄實際時長。
- 計時中，App 內會顯示懸浮計時膠囊。
- Android 版退到背景後，會改用系統層級的懸浮窗與常駐通知繼續計時，點通知就能回到記錄畫面。
- 自慰與親熱分開記錄，可填高潮次數、對象、行為、形式、道具與感受。
- 形式、道具與常用組合都能自訂，並可設定每天、每週或每隔幾小時的本機提醒。
- 長按 Android 桌面圖示（或已安裝的 PWA），可以直接開始計時或補錄。

### 統計與資料

- 總覽、日曆（週／月／年）、時段熱力圖、週長條圖、趨勢折線圖與節律評分環。
- 可匯出與匯入 JSON 備份，內容包含紀錄與設定，匯入時可選擇合併或取代。超過 30 天沒有備份時，總覽會提醒。
- 可匯出 Excel（.xlsx）。Android 版會把檔案直接存進系統的「下載」資料夾。

### 個人化

- 內建多款主題配色，介面為繁體中文（臺灣）。
- 可開啟 PIN 密碼鎖，離開 App 一段時間後自動上鎖。Android 版在密碼鎖開啟時，會隱藏最近使用畫面的內容並禁止截圖。

## 安裝與使用

| 平台 | 方式 |
| :--- | :--- |
| 瀏覽器 | 開啟 <https://liberate.asdtw.org/> 即可使用，可從瀏覽器選單「加到主畫面」安裝成 PWA，離線也能開啟。 |
| Android | 到 [Releases](https://github.com/ivantw829/liberation-advocacy-notebook/releases/latest) 下載 APK 安裝。新版本可以直接覆蓋安裝，紀錄不會消失。 |

Android App 開啟時會自動檢查更新，也可以從「我的 → 關於 → 檢查更新」手動檢查。

## 隱私設計

- 所有紀錄只存在裝置本機的 `localStorage`，沒有帳號、雲端同步、社群功能或分析追蹤。
- 不載入線上字型或 CDN 資源，通知也都是裝置本機排程，不經過推播伺服器。
- 會連網的只有三件事：檢查新版本、讀取開發者公告（和版本資訊放在同一個 `version.json`），以及 PWA Service Worker 更新。連線失敗時不會影響任何本機功能。
- 網頁內建連線限制（CSP），瀏覽器會擋下連往其他網域的請求。
- 密碼鎖只擋住畫面，密碼以 SHA-256 雜湊存在本機，紀錄本身沒有加密。匯出的備份與 Excel 檔同樣沒有加密，請妥善保存。
- 桌面圖示採用簡約的線條設計，放在主畫面上不顯眼。

## 圖示設計

<img src="./public/icon-source.svg" width="72" height="72" alt="解放倡議手帳圖示" align="right" />

圖示是一本附書籤緞帶的手帳，外框在右上角留了一個開口，頁面上的節律線一路向上，從開口穿出框外，末端是一顆光點。開啟 App 時的動畫也依照同樣的順序呈現：先描出手帳外框，書籤落下，接著畫出節律線，最後光點亮起。

所有尺寸的圖示（Web PWA、favicon、Android 桌面圖示與啟動畫面）都由 [`scripts/generate-icons.mjs`](./scripts/generate-icons.mjs) 產生。要修改圖示，請調整腳本裡的 `GLYPH` 後執行 `npm run icons:generate`，不要手動替換個別 PNG。

## 技術架構

| 層級 | 技術 |
| :--- | :--- |
| 前端框架 | React 18、TypeScript 5.8、Vite 6 |
| 狀態管理 | Zustand 5（`localStorage` 持久化，以 `migrate` 處理版本升級） |
| 樣式與圖示 | Tailwind CSS 3.4、Lucide React |
| 離線支援 | `vite-plugin-pwa`（Workbox 預先快取靜態資源） |
| Android 原生層 | Capacitor 8，加上 4 個自訂 Java Plugin（檔案儲存、背景保活、懸浮計時窗、螢幕保護） |

```text
src/
├── pages/        總覽、記錄、我的，以及日曆、歷史、洞察子頁面
├── components/   共用元件與設定面板
├── store/        Zustand 狀態（核心紀錄在 useRecordStore.ts）
├── lib/          統計工具與原生功能的橋接
└── locales/      介面文案字典 zh-TW.json
android/          Capacitor Android 專案與自訂 Plugin
scripts/          版本同步、圖示產生、APK 打包
```

## 本地開發

需要 Node.js 20 以上（建議 22）。要打包 Android APK 的話，另外需要 JDK 17（macOS 可用 `brew install openjdk@17` 安裝）與 Android SDK（Platform 36、Build-Tools 36.0.0）。

```bash
npm install          # 安裝相依套件
cp .env.example .env # 選用：只能覆寫版本檢查網址
npm run dev          # 啟動開發伺服器
```

| 指令 | 說明 |
| :--- | :--- |
| `npm run dev` | 啟動 Vite 開發伺服器 |
| `npm run check` | TypeScript 型別檢查，並確認程式碼用到的字典 key 都存在 |
| `npm run lint` | ESLint 程式碼檢查 |
| `npm test` | 執行單元測試（Vitest） |
| `npm run build` | 打包 PWA 到 `dist/` |
| `npm run icons:generate` | 重新產生所有平台的 App 圖示 |
| `npm run og:generate` | 依 `scripts/og/og.html` 重新產生分享預覽圖 `public/og-image.jpg`（需要 Google Chrome） |
| `npm run screenshots:generate` | 以示範資料重新產生介紹頁截圖（需要 Google Chrome 與 Node.js 22 以上） |
| `npm run version:sync -- <ver> [notes]` | 同步全專案 6 處版本號與更新說明 |
| `npm run cap:sync` | 把 `dist/` 同步到 Capacitor Android 專案 |
| `npm run apk:build` | 在 macOS／Linux 一鍵建置前端並打包 `liberate.apk`，加上 `-- debug` 可產生能除錯的版本 |

送出變更前，至少要通過 `npm run check && npm run lint && npm test && npm run build`，PR 也會自動執行同樣的檢查。

## 部署與發版

每次推送到 `main`，[deploy.yml](./.github/workflows/deploy.yml) 會讀取 `public/version.json` 的版本號。如果這個版本還沒發布過，就編譯固定簽章的 Android APK（`liberate.apk`）並建立 `v<version>` GitHub Release，成功後才把 PWA 部署到 GitHub Pages。已發布過的版本只更新網頁，不會覆寫 APK。

正式網址是 <https://liberate.asdtw.org/>。

## 發布開發者公告

App 沒有推播伺服器，要對使用者發布消息時，在 `public/version.json` 加上 `announcement` 欄位後推送到 `main`：

```json
"announcement": {
  "id": "2026-12-maintenance",
  "title": "服務公告",
  "text": "公告內容，可用 \n 換行"
}
```

- App 與網頁版在啟動或從背景回來時讀取，一天最多一次，所以使用者最晚約一天後、下次開啟時才會看到。
- 同一個 `id` 只顯示一次。發新公告要換新的 `id`，撤下公告就刪掉整個欄位。
- `title` 可以省略，預設顯示「開發者公告」。內容以純文字顯示，不支援連結或 HTML，最長 2000 字。
- 有新版本時，Android App 會先顯示更新提示，關閉後才顯示公告。
- `npm run version:sync` 會保留這個欄位，發版時記得確認公告是否還要留著。

## AI 輔助維護

本專案替 Google Antigravity 與 Claude Code 準備了共用的規範與工作流程。核心規範寫在 [AGENTS.md](./AGENTS.md)，[CLAUDE.md](./CLAUDE.md) 會引用它。

| 工作 | 規範 | Claude Code 指令 |
| :--- | :--- | :--- |
| 發版與版本號同步 | [`.agents/skills/release-version/SKILL.md`](./.agents/skills/release-version/SKILL.md) | `/release` |
| Android 原生層與 APK 打包 | [`.agents/skills/android-capacitor/SKILL.md`](./.agents/skills/android-capacitor/SKILL.md) | `/android-build` |

## 授權

本專案以 [MIT 授權條款](./LICENSE) 釋出。原始專案 [sillyrun2luv/LUVSIC](https://github.com/sillyrun2luv/LUVSIC) 的著作權屬於原作者 sillyrun2luv，`v0.1.0` 之後的修改由 ivantw829 維護。散布或修改本專案時，請保留 `LICENSE` 中的著作權聲明與授權條款。
