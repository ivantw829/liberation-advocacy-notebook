---
name: release-version
description: >-
  執行 LUVSIC 專案的版本升級、版本號同步與發版準備流程。當使用者要求發版、升級版本號（bump version）、更新 version.json 或準備 GitHub Release 時啟用此技能。
---

# LUVSIC 標準發版與版本同步流程

本專案自接手後從 `0.1.0` 重新計算版本號，且在 `CHANGELOG.md` 與 Git tags 中完整保留原作者 `v1.0.0` ～ `v1.2.6` 的過往紀錄。

## 執行步驟

1. **確認目標版本號與更新摘要**
   - 遵循語意化版本（例如 `0.1.1` 修復、`0.2.0` 新功能）。
   - 注意：舊版已有 Git tags `v1.0.1` ～ `v1.2.6`，若未來升級至 `1.x.x` 請先確認不與既有 legacy tags 衝突（在 `0.x.y` 階段完全無衝突）。

2. **執行單一來源版本同步腳本**
   - 嚴禁手動逐一修改各檔案版本號，請直接執行：
     ```bash
     export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
     npm run version:sync -- <新版本號> "<多行或單行更新摘要>"
     ```
   - 此腳本會自動同步以下 6 處，並在版本號變動時自動將 Android `versionCode` +1：
     - `package.json`
     - `package-lock.json`
     - `capacitor.config.ts`
     - `src/config/appVersion.ts`
     - `public/version.json`（供 App 內「檢查更新」與 GitHub Actions 建立 Release 讀取）
     - `android/app/build.gradle`（`versionName` 與 `versionCode`）

3. **更新 `CHANGELOG.md`**
   - 於 `CHANGELOG.md` 的 `## 新維護世代（New Stewardship）` 標題下方新增 `### [<新版本號>] - YYYY-MM-DD` 區塊。
   - **絕對不可**刪除或修改下方的 `## 過往開發歷史（Legacy Releases）` 章節。

4. **建置與靜態檢查驗證**
   ```bash
   export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
   npm run check && npm run lint && npm test && npm run build
   ```

5. **提交與觸發 CI/CD（依使用者指示決定是否 push）**
   - Commit 格式建議：`chore(release): v<新版本號>`
   - 推送至 `main` 分支後，`.github/workflows/deploy.yml` 會以 `public/version.json` 的版本與說明建立 `v<新版本號>` GitHub Release 並上傳 release 版 `liberate.apk`，成功後才部署 GitHub Pages。
   - 同一個版本號的 Release 已存在時只部署網頁，不會覆寫 APK。App 或原生層有改動時務必升版。
