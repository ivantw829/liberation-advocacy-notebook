#!/usr/bin/env node
/**
 * 單一來源版本同步工具 (Single-Source Version Synchronizer)
 *
 * 用法：
 *   1. 僅同步目前 package.json 的版本至所有目標檔案：
 *      npm run version:sync
 *
 *   2. 升級至新版本（版本變更時自動將 Android versionCode +1）：
 *      npm run version:sync -- 0.2.0 "v0.2.0 更新說明..."
 *
 *   3. 指定 Android versionCode：
 *      npm run version:sync -- 0.2.0 "更新說明" --code 5
 *
 * 同步目標（共 6 處）：
 *   - package.json (version)
 *   - package-lock.json (root version)
 *   - capacitor.config.ts (version)
 *   - src/config/appVersion.ts (APP_VERSION)
 *   - public/version.json (version, apkUrl, notes)
 *   - android/app/build.gradle (versionName, versionCode)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
let targetVersion = null;
let targetNotes = null;
let explicitCode = null;

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--code" && args[i + 1]) {
    explicitCode = Number(args[i + 1]);
    i++;
  } else if (!targetVersion) {
    targetVersion = args[i].replace(/^v/, "").trim();
  } else if (!targetNotes) {
    targetNotes = args[i];
  }
}

const pkgPath = path.join(rootDir, "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
const prevVersion = pkg.version;
const nextVersion = targetVersion || prevVersion;

if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(nextVersion)) {
  console.error(`❌ 無效的語意化版本號: "${nextVersion}"（範例: 0.1.0 或 0.2.0-beta.1）`);
  process.exit(1);
}

// 1. package.json
pkg.version = nextVersion;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");

// 2. package-lock.json（僅更新頂層與 packages[""] 版本，不改動依賴樹）
const lockPath = path.join(rootDir, "package-lock.json");
if (fs.existsSync(lockPath)) {
  let lockRaw = fs.readFileSync(lockPath, "utf8");
  lockRaw = lockRaw.replace(
    /^(\{\s*"name":\s*"[^"]+",\s*"version":\s*)"[^"]+"/,
    `$1"${nextVersion}"`
  );
  lockRaw = lockRaw.replace(
    /("packages":\s*\{\s*"":\s*\{\s*"name":\s*"[^"]+",\s*"version":\s*)"[^"]+"/,
    `$1"${nextVersion}"`
  );
  fs.writeFileSync(lockPath, lockRaw, "utf8");
}

// 3. capacitor.config.ts
const capPath = path.join(rootDir, "capacitor.config.ts");
if (fs.existsSync(capPath)) {
  const capRaw = fs.readFileSync(capPath, "utf8");
  const updatedCap = capRaw.replace(
    /version:\s*['"][^'"]+['"]/,
    `version: '${nextVersion}'`
  );
  fs.writeFileSync(capPath, updatedCap, "utf8");
}

// 4. src/config/appVersion.ts
const appVerPath = path.join(rootDir, "src/config/appVersion.ts");
if (fs.existsSync(appVerPath)) {
  const appVerRaw = fs.readFileSync(appVerPath, "utf8");
  const updatedAppVer = appVerRaw.replace(
    /export const APP_VERSION = "[^"]+";/,
    `export const APP_VERSION = "${nextVersion}";`
  );
  fs.writeFileSync(appVerPath, updatedAppVer, "utf8");
}

// 5. public/version.json
const verJsonPath = path.join(rootDir, "public/version.json");
let verJson = {
  version: nextVersion,
  apkUrl: `https://github.com/ivantw829/liberation-advocacy-notebook/releases/download/v${nextVersion}/liberate.apk`,
  notes: `v${nextVersion} 更新`,
};
if (fs.existsSync(verJsonPath)) {
  try {
    const existing = JSON.parse(fs.readFileSync(verJsonPath, "utf8"));
    verJson = {
      ...existing,
      version: nextVersion,
      apkUrl: `https://github.com/ivantw829/liberation-advocacy-notebook/releases/download/v${nextVersion}/liberate.apk`,
      notes: targetNotes ?? existing.notes ?? `v${nextVersion} 更新`,
    };
  } catch {
    // fallback to default object
  }
}
fs.writeFileSync(verJsonPath, JSON.stringify(verJson, null, 2) + "\n", "utf8");

// 6. android/app/build.gradle
const gradlePath = path.join(rootDir, "android/app/build.gradle");
let finalVersionCode = null;
if (fs.existsSync(gradlePath)) {
  let gradleRaw = fs.readFileSync(gradlePath, "utf8");
  const codeMatch = gradleRaw.match(/versionCode\s+(\d+)/);
  const currentCode = codeMatch ? Number(codeMatch[1]) : 1;
  const nameMatch = gradleRaw.match(/versionName\s+"([^"]+)"/);
  const currentGradleVer = nameMatch ? nameMatch[1] : prevVersion;

  if (explicitCode !== null && Number.isInteger(explicitCode) && explicitCode > 0) {
    finalVersionCode = explicitCode;
  } else if (currentGradleVer !== nextVersion || prevVersion !== nextVersion) {
    finalVersionCode = currentCode + 1;
  } else {
    finalVersionCode = currentCode;
  }

  gradleRaw = gradleRaw
    .replace(/versionCode\s+\d+/, `versionCode ${finalVersionCode}`)
    .replace(/versionName\s+"[^"]+"/, `versionName "${nextVersion}"`);
  fs.writeFileSync(gradlePath, gradleRaw, "utf8");
}

console.log(`✅ 版本同步完成: v${nextVersion} (Android versionCode=${finalVersionCode ?? "N/A"})`);
console.log(`   - package.json`);
console.log(`   - package-lock.json`);
console.log(`   - capacitor.config.ts`);
console.log(`   - src/config/appVersion.ts`);
console.log(`   - public/version.json`);
console.log(`   - android/app/build.gradle`);
