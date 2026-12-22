# LUVSIC 專案工程規範 (Antigravity & Claude Code 共用準則)

本檔案為 **LUVSIC（解放倡議手帳）** 的單一事實來源（Single Source of Truth）。修改程式碼前請務必遵守以下架構原則與防呆紅線。

## 1. 專案定位與核心架構

- **產品型態**：注重隱私、**離線優先（Local-First）** 的個人節律記錄 Web PWA 與 Capacitor 8 Android 原生應用。**純本機運作，無帳號、雲端同步與社群功能**；唯一的連網行為是「檢查更新」（`src/config/appVersion.ts` 讀取 `version.json`，以及 PWA Service Worker 更新）；開發者公告也放在同一個 `version.json` 的 `announcement` 欄位，不另外連線。通知一律為本機排程通知（`@capacitor/local-notifications` / Web Notification），不經任何推播伺服器。
- **維護與版本脈絡**：自 `v0.1.0` 起由 `ivantw829` 接手維護；過往原作者時期 `v1.0.0` ～ `v1.2.6` 紀錄完整保存於 `CHANGELOG.md` 與既有 Git tags，**嚴禁刪除或覆寫舊版歷史紀錄與 legacy Git tags**。
- **溝通與文件語言**：與維護者對話、撰寫文件（`README.md`、`CHANGELOG.md`、註解、Commit 說明）預設使用**繁體中文（台灣慣用詞彙）**。

### 關鍵目錄導覽

- `src/pages/`：三大主視圖（`Overview`、`Record`、`Profile`）與子頁面（`Calendar`、`History`、`Insights`）。由 `useUIStore.view` 切換，無複雜 URL 路由依賴（以相對路徑載入，相容 GitHub Pages 與 Capacitor 本地協定）。
- `src/store/`：Zustand 狀態管理。核心紀錄與設定位於 `useRecordStore.ts`（`localStorage` key: `zwba_store`）。
- `src/lib/`：統計工具、資料處理（`normalize.ts` 驗證與遷移、`backupFormat.ts` 備份格式、`xlsx.ts`）、`appLock.ts` 自動上鎖、`deepLink.ts` 捷徑與深鏈，以及原生橋接封裝（`floatingOverlay.ts`、`keepAlive.ts`、`saveFile.ts`、`timerNotify.ts`）。單元測試在 `src/lib/__tests__/`。
- `src/locales/zh-TW.json`：介面文案字典（**僅繁體中文，無語言切換**），由 `src/lib/i18n.ts` 的 `t()` 讀取。
- `android/app/src/main/java/com/selfdefense/app/`：Android 原生層，包含 `MainActivity`（深鏈注入）、`AppShortcuts`（主畫面動態捷徑）及 4 個自訂 Capacitor Java Plugins（`FileSavePlugin`、`BackgroundKeepAlivePlugin`、`FloatingTimerPlugin` + `FloatingTimerService`、`ScreenSecurityPlugin`）。
- `scripts/`：`sync-version.mjs`（全專案 6 處版本同步）、`build-apk.sh`（macOS / Linux 一鍵打包 APK）、`prune-native-assets.mjs`（`cap sync` 後移除 APK 用不到的網站檔案）與 `generate-*.mjs`（圖示、分享圖、介紹頁截圖）。

---

## 2. 開發與驗證指令

> **macOS 環境提示**：若非互動式 Shell 找不到 `node` 或 `java`，請確保 `PATH` 包含 `/opt/homebrew/bin`，Android Gradle 編譯需指定 JDK 17（`/opt/homebrew/opt/openjdk@17` 或 Android Studio JBR，`scripts/build-apk.sh` 已自動處理）。

- **型別與字典檢查**：`npm run check`（`tsc -b --noEmit` + `npm run i18n:check` 檢查程式碼引用的字典 key 是否存在）
- **程式碼檢查**：`npm run lint`（`eslint .`）
- **單元測試**：`npm test`（Vitest，涵蓋統計、日期、資料遷移、備份、提醒排程、xlsx）
- **前端建置**：`npm run build`（產出至 `dist/`，並注入 CSP，只允許連到自己與 `version.json` 來源）
- **版本號同步**：`npm run version:sync -- <semver> "<notes>"`
- **Android 打包**：`npm run apk:build`（前端建置 + `cap sync` + Gradle `assembleRelease`，產出 `./liberate.apk`）；要用 `chrome://inspect` 除錯時改跑 `npm run apk:build -- debug`。發布一律用 release 版，debug 版可從已授權的電腦讀出紀錄

每次完成功能或修復後，至少須通過 `npm run check && npm run lint && npm test && npm run build`。

---

## 3. 六大維護紅線與防呆規範（Must-Follow Invariants）

1. **隱私與離線優先紅線**
   - 所有紀錄、設定、個人資料一律只存於本機（`localStorage`），**嚴禁新增任何上傳使用者資料的連網功能**（雲端同步、帳號、社群、分析追蹤、遠端字型/CDN 資源等）。
   - 允許的連網行為僅限「檢查更新」（`VERSION_CHECK_URL` 的 `version.json` 與 PWA Service Worker 更新）；檢查失敗時必須靜默降級，不得影響本機功能。
   - **密碼鎖 PIN hash（`settings.lock.passwordHash`）僅能存於本機**。

2. **介面文案集中於繁體中文字典**
   - App 只提供繁體中文（臺灣），**不再提供語言切換**，請勿重新加入簡體中文、英文等語系檔或語言選單。
   - 新增或修改 UI 顯示字串時，寫入 `src/locales/zh-TW.json` 並以 `t("key")` 取用，不要在元件內寫死文案；`npm run i18n:check` 會檢查程式碼中以常值呼叫的 key 是否都存在。

3. **時間單位與紀錄來源規則**
   - 本地 `RecordEntry.duration` 單位為**分鐘（float）**。
   - `timestamp` 與 `createdAt` 皆為**毫秒時間戳（bigint）**。
   - `isTimerEntry: boolean`：`true` 代表由計時器真實計時產生，`false` 代表手動表單補錄。

4. **Zustand 本地儲存向下相容**
   - 修改 `useRecordStore.ts` 的持久化欄位結構時，必須遞增 `persist` 設定中的 `version`（目前為 `10`），並於 `src/lib/normalize.ts` 補齊舊版資料預設值與測試，確保既有使用者升級後不會遺失本地紀錄。
   - 備份檔不得包含密碼鎖（`settings.lock`），匯入時也必須保留裝置目前的設定。

5. **Web PWA 與 Android 原生雙端相容**
   - 呼叫 Capacitor 或自訂原生 Plugin 前，必須先以 `Capacitor.isNativePlatform()` 判斷並提供 Web 降級方案。
   - **切勿隨意更改** `applicationId` (`com.selfdefense.app`)、`AndroidManifest.xml` 中的三個 `activity-alias`（`.MushroomAlias`、`.AbaloneAlias`、`.DefaultAlias`）或固定簽章 `debug.keystore`，否則會導致已安裝用戶桌面圖示消失或無法覆蓋安裝升級。圖示切換功能已移除，三個 alias 僅為相容舊裝置而保留，名稱與預設 `enabled` 狀態不得更動，且皆指向同一組 `@mipmap/ic_launcher`。
   - 應用程式圖示（Web PWA、favicon、Android launcher 與 splash）一律由 `npm run icons:generate`（`scripts/generate-icons.mjs`）產生，修改圖示請改該腳本內的 `GLYPH` 後重新執行，勿手動替換個別 PNG。
   - 分享預覽圖 `public/og-image.jpg`（1200×630）由 `npm run og:generate`（`scripts/generate-og-image.mjs`，需本機 Google Chrome）依 `scripts/og/og.html` 產生；`index.html` 與 `public/intro/index.html` 的 `og:image` / `twitter:image` 必須是 `https://liberate.asdtw.org/` 開頭的絕對網址，社群平台不接受相對路徑。新增公開頁面時也要一併補上 meta 並加入 `public/sitemap.xml`。
   - Web 部署於 GitHub Pages，正式網址為自訂網域 `https://liberate.asdtw.org/`（`public/CNAME`），`vite.config.ts` 維持 `base: './'`。舊的 `github.io/LUVSIC/` 子路徑在 repo 改名後已失效，不再處理。
   - `@capacitor/local-notifications` 固定在 `~8.2`：8.3 起需要 JDK 21，與本專案的 JDK 17 建置環境不相容。提醒排程必須用 `schedule.on`，不可用 `at` 搭配 `repeats`，否則外掛會把「現在到首次觸發」當成重複間隔。
   - 介紹頁 `public/intro/index.html` 不使用 JavaScript，截圖由 `npm run screenshots:generate` 以示範資料產生，介面有明顯改動時要重跑。

6. **禁止手動散改版本號**
   - 發版時一律使用 `npm run version:sync -- <version> "<notes>"` 同步全部 6 個版本設定檔，並將更新內容寫入 `CHANGELOG.md` 的「新維護世代」區塊（詳見 `.agents/skills/release-version/SKILL.md`）。
