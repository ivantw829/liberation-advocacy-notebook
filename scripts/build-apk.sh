#!/usr/bin/env bash
# ==============================================================================
# macOS / Linux 一鍵建置 Android APK 腳本
# 用法：npm run apk:build                正式版（關閉 WebView 偵錯，與 GitHub Release 相同）
#       npm run apk:build -- debug       偵錯版（可用 chrome://inspect 除錯）
# 兩者使用同一組簽章，可以互相覆蓋安裝。
# ==============================================================================

set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

case "${1:-release}" in
  release) VARIANT="release"; VARIANT_TASK="Release" ;;
  debug) VARIANT="debug"; VARIANT_TASK="Debug" ;;
  *) echo "❌ 未知的版本類型：$1（可用 release 或 debug）"; exit 1 ;;
esac

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

# 1. 自動偵測 JAVA_HOME（優先使用 JDK 17，符合 Capacitor 8 / Android Gradle 設定）
if [ -z "${JAVA_HOME:-}" ]; then
  if [ -d "/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home" ]; then
    export JAVA_HOME="/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"
  elif [ -d "/opt/homebrew/opt/openjdk@17" ]; then
    export JAVA_HOME="/opt/homebrew/opt/openjdk@17"
  elif [ -d "/Applications/Android Studio.app/Contents/jbr/Contents/Home" ]; then
    export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
  fi
fi

if [ -n "${JAVA_HOME:-}" ]; then
  export PATH="$JAVA_HOME/bin:$PATH"
fi

if ! command -v java >/dev/null 2>&1; then
  echo "❌ 找不到 Java Runtime (建議安裝 JDK 17: brew install openjdk@17)"
  exit 1
fi

# 2. 自動偵測 ANDROID_HOME
if [ -z "${ANDROID_HOME:-}" ]; then
  if [ -d "$HOME/Library/Android/sdk" ]; then
    export ANDROID_HOME="$HOME/Library/Android/sdk"
  elif [ -d "$HOME/Android/Sdk" ]; then
    export ANDROID_HOME="$HOME/Android/Sdk"
  fi
fi

if [ -z "${ANDROID_HOME:-}" ] || [ ! -d "$ANDROID_HOME" ]; then
  echo "❌ 找不到 Android SDK，請設定 ANDROID_HOME（macOS 預設為 ~/Library/Android/sdk）"
  exit 1
fi
export ANDROID_SDK_ROOT="$ANDROID_HOME"

echo "=== 環境檢查 ==="
echo "Node        : $(node -v)"
echo "JAVA_HOME   : ${JAVA_HOME:-system default}"
echo "ANDROID_HOME: $ANDROID_HOME"

echo ""
echo "=== [1/4] 建置前端 PWA (npm run build) ==="
npm run build

echo ""
echo "=== [2/4] 同步至 Capacitor Android (npx cap sync android) ==="
npx cap sync android

echo ""
echo "=== [3/4] 寫入 android/local.properties 並編譯 APK ==="
printf "sdk.dir=%s\n" "$ANDROID_HOME" > "$PROJECT_ROOT/android/local.properties"
chmod +x "$PROJECT_ROOT/android/gradlew"
(
  cd "$PROJECT_ROOT/android"
  ./gradlew "assemble$VARIANT_TASK" --no-daemon
)

echo ""
echo "=== [4/4] 複製輸出產物至專案根目錄 ==="
APK_SRC="$PROJECT_ROOT/android/app/build/outputs/apk/$VARIANT/app-$VARIANT.apk"
APK_DST="$PROJECT_ROOT/liberate.apk"
cp "$APK_SRC" "$APK_DST"

APK_SIZE="$(du -h "$APK_DST" | cut -f1)"
echo "✅ APK 建置成功: $APK_DST ($APK_SIZE)"
