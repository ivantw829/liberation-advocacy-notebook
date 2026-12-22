package com.selfdefense.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** 深鏈 scheme：供懸浮窗計時、計時通知、主畫面捷徑等本機入口拉起 App */
    private static final String DEEPLINK_SCHEME = "com.selfdefense.app";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(FileSavePlugin.class);
        registerPlugin(BackgroundKeepAlivePlugin.class);
        registerPlugin(FloatingTimerPlugin.class);
        registerPlugin(ScreenSecurityPlugin.class);
        super.onCreate(savedInstanceState);
        AppShortcuts.publish(this);
        // 冷啟動若由深鏈拉起（懸浮窗/通知），launch intent 裡帶 data
        handleDeepLinkIntent(getIntent());
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        // App 已在後台運行時，由懸浮窗/通知深鏈拉起會走這裡
        handleDeepLinkIntent(intent);
    }

    /**
     * 捕獲深鏈 intent，把完整 URL 注入 WebView 交給 JS 處理。
     * 深鏈形如：com.selfdefense.app://...（懸浮窗計時 / 計時通知等本機入口）
     */
    private void handleDeepLinkIntent(Intent intent) {
        if (intent == null) return;
        // 從「最近使用」重新開啟時，系統會重送最初的 intent；舊的捷徑或懸浮窗動作不應再執行一次
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        Uri uri = intent.getData();
        if (uri == null) return;
        if (!DEEPLINK_SCHEME.equals(uri.getScheme())) return;
        final String url = uri.toString();
        // 消耗掉這次深連結：否則之後每次 Activity 重建 / 回前景都會讀到同一個 intent 而重複觸發
        intent.setData(null);
        // 多次嘗試注入：覆蓋冷啟動時 WebView 頁面尚未加載完成的時序窗口
        // （JS 端會對短時間內重複的同一深連結去重）
        injectDeepLink(url);
        if (getWindow() != null && getWindow().getDecorView() != null) {
            for (long delay : new long[] {250, 700, 1500, 3000}) {
                getWindow().getDecorView().postDelayed(() -> injectDeepLink(url), delay);
            }
        }
    }

    private void injectDeepLink(String url) {
        try {
            if (getBridge() == null || getBridge().getWebView() == null) return;
            // JSONObject.quote 會產出帶雙引號的 JSON 字符串，避免 URL 中的特殊字符破壞 JS
            String safe = org.json.JSONObject.quote(url);
            String js = "(function(){try{window.__ZIWEIBA_DEEPLINK__=" + safe
                    + ";window.dispatchEvent(new CustomEvent('ziweiba-deeplink',{detail:"
                    + safe + "}));}catch(e){}})();";
            final WebView wv = getBridge().getWebView();
            wv.post(() -> wv.evaluateJavascript(js, null));
        } catch (Exception ignored) {
            // WebView 尚未就緒等情況，交給後續重試
        }
    }
}
