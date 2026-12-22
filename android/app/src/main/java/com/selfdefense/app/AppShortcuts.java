package com.selfdefense.app;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;

import androidx.core.content.pm.ShortcutInfoCompat;
import androidx.core.content.pm.ShortcutManagerCompat;
import androidx.core.graphics.drawable.IconCompat;

import java.util.Arrays;

/**
 * 長按桌面圖示的捷徑。
 *
 * 用動態捷徑而不是 res/xml/shortcuts.xml：靜態捷徑必須宣告在帶有 LAUNCHER 的元件上，
 * 也就是三個 activity-alias；那三個 alias 不可更動（見 AGENTS.md 紅線 5）。
 * 動態捷徑由系統掛在目前啟用的桌面入口，不論使用者的裝置啟用的是哪一個 alias 都有效。
 */
final class AppShortcuts {

    private AppShortcuts() {}

    static void publish(Context context) {
        try {
            ShortcutManagerCompat.setDynamicShortcuts(context, Arrays.asList(
                    build(context, "timer", R.string.shortcut_timer, R.drawable.ic_shortcut_timer, 0),
                    build(context, "record", R.string.shortcut_record, R.drawable.ic_shortcut_record, 1)));
        } catch (Exception ignored) {
            // 部分廠牌的桌面不支援捷徑，不影響 App 使用
        }
    }

    private static ShortcutInfoCompat build(Context context, String id, int label, int icon, int rank) {
        // 對應 src/lib/deepLink.ts 的 NATIVE_LINKS
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("com.selfdefense.app://shortcut/" + id),
                context, MainActivity.class);
        return new ShortcutInfoCompat.Builder(context, id)
                .setShortLabel(context.getString(label))
                .setIcon(IconCompat.createWithResource(context, icon))
                .setIntent(intent)
                .setRank(rank)
                .build();
    }
}
