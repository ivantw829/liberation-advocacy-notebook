package com.selfdefense.app;

import android.animation.ObjectAnimator;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.app.NotificationCompat;

/**
 * 全局懸浮計時窗（應用外可見）
 * ---------------------------------------------------------------------------
 * 設計要點（針對舊版 bug 的修正）：
 * 1. 時間由【原生服務自己按牆鐘計算】（startAt 一次性傳入），JS 不再每秒推送文本
 *    —— 解決 JS/Native 不同步、WebView 休眠後懸浮窗卡死不走的 bug。
 * 2. 前台服務 + specialUse 類型 —— 解決退出 App 後懸浮窗秒被系統殺掉的 bug；
 *    前台服務的常駐通知同時充當"計時中"兜底入口（點按 = 結束計時並回 App）。
 * 3. 所有交互只做一件事：拉起 MainActivity 並帶上 deep link
 *    （com.selfdefense.app://floating/open|stop），數據操作全部交回 JS 處理，
 *    原生層零業務邏輯，杜絕狀態不一致。
 * ---------------------------------------------------------------------------
 * 交互：
 *   - 拖動膠囊 → 移動位置（進程存活期內記憶位置）
 *   - 點膠囊本體 → 打開 App（floating/open）
 *   - 點右側方塊 → 結束計時：打開 App 並直接進入「記錄感受」頁（floating/stop）
 */
public class FloatingTimerService extends Service {

    public static final String ACTION_START = "com.selfdefense.app.FLOATING_TIMER_START";
    public static final String ACTION_STOP = "com.selfdefense.app.FLOATING_TIMER_STOP";
    public static final String EXTRA_START_AT = "startAt";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_BODY = "body";

    public static final String URI_OPEN = "com.selfdefense.app://floating/open";
    public static final String URI_STOP = "com.selfdefense.app://floating/stop";

    private static final String CHANNEL_ID = "ziweiba_timer_overlay";
    private static final int NOTIF_ID = 900002;

    /** 進程存活期內記憶的懸浮窗位置（退出 App 再進來不漂移） */
    private static int savedX = -1;
    private static int savedY = -1;

    private WindowManager wm;
    private View overlayRoot;
    private TextView timeText;
    private WindowManager.LayoutParams params;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private long startAt = 0L;
    private ObjectAnimator pulseAnim;
    private String notifTitle = "解放倡議手帳 · 計時中";
    private String notifBody = "點擊結束計時並記錄感受";
    private boolean overlayAdded = false;

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            long elapsed = System.currentTimeMillis() - startAt;
            if (elapsed < 0) elapsed = 0;
            if (timeText != null) {
                long totalSec = elapsed / 1000;
                timeText.setText(formatClock(totalSec));
            }
            // 對齊到下一個整秒再更新：顯示只到秒，避免多餘的重繪與喚醒
            handler.postDelayed(this, 1000 - (elapsed % 1000));
        }
    };

    /** 與 App 內一致：MM:SS，超過一小時為 H:MM:SS */
    private static String formatClock(long totalSec) {
        long h = totalSec / 3600;
        long m = (totalSec % 3600) / 60;
        long s = totalSec % 60;
        return h > 0
                ? String.format(java.util.Locale.US, "%d:%02d:%02d", h, m, s)
                : String.format(java.util.Locale.US, "%02d:%02d", m, s);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        wm = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_STOP.equals(action)) {
            teardown();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (intent != null) {
            long sa = intent.getLongExtra(EXTRA_START_AT, 0L);
            if (sa > 0) startAt = sa;
            String t = intent.getStringExtra(EXTRA_TITLE);
            if (t != null && !t.isEmpty()) notifTitle = t;
            String b = intent.getStringExtra(EXTRA_BODY);
            if (b != null && !b.isEmpty()) notifBody = b;
        }

        // 未授權懸浮窗 → 直接退出，不 crash
        if (!Settings.canDrawOverlays(this)) {
            stopSelf();
            return START_NOT_STICKY;
        }

        // 1. 先升級為前台服務（5 秒內必須調用，否則 ANR/崩潰）
        startAsForeground();

        // 2. 再添加/更新懸浮窗
        try {
            if (overlayRoot == null) {
                buildOverlay();
                wm.addView(overlayRoot, params);
                overlayAdded = true;
            }
        } catch (Exception e) {
            // WindowManager 異常（極端 ROM 情況）→ 退化為純前台服務（只剩通知入口）
            overlayRoot = null;
            overlayAdded = false;
        }

        handler.removeCallbacks(tick);
        handler.post(tick);
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        teardown();
        super.onDestroy();
    }

    private void teardown() {
        handler.removeCallbacks(tick);
        if (pulseAnim != null) {
            pulseAnim.cancel();
            pulseAnim = null;
        }
        if (overlayRoot != null && overlayAdded) {
            try {
                wm.removeView(overlayRoot);
            } catch (Exception ignored) {
            }
        }
        overlayRoot = null;
        overlayAdded = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
    }

    /* ------------------------- 前台通知 ------------------------- */

    private void startAsForeground() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID, getString(R.string.timer_overlay_channel), NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        Notification n = buildNotification();
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(NOTIF_ID, n);
        }
    }

    private Notification buildNotification() {
        Intent i = new Intent(this, MainActivity.class);
        i.setData(Uri.parse(URI_STOP));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flag = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(this, NOTIF_ID, i, flag);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(getApplicationInfo().icon)
                .setContentTitle(notifTitle)
                .setContentText(notifBody)
                .setOngoing(true)
                .setSilent(true)
                .setContentIntent(pi)
                .setOnlyAlertOnce(true)
                .build();
    }

    private void openApp(String uri) {
        try {
            Intent i = new Intent(this, MainActivity.class);
            i.setData(Uri.parse(uri));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            startActivity(i);
        } catch (Exception ignored) {
        }
    }

    /* ------------------------- 懸浮窗 UI ------------------------- */

    private int dp(int v) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, v,
                getResources().getDisplayMetrics()));
    }

    private void buildOverlay() {
        Context ctx = this;

        // ---- 膠囊容器 ----
        LinearLayout capsule = new LinearLayout(ctx);
        capsule.setOrientation(LinearLayout.HORIZONTAL);
        int pad = dp(14);
        capsule.setPadding(pad, dp(9), dp(9), dp(9));
        capsule.setGravity(Gravity.CENTER_VERTICAL);

        GradientDrawable bg = new GradientDrawable();
        bg.setColor(0xE6261214);            // 暗紅底
        bg.setStroke(Math.max(1, dp(1)), 0x80F87171); // 紅描邊
        bg.setCornerRadius(dp(36));
        capsule.setBackground(bg);

        // ---- 脈動紅點 ----
        View dot = new View(ctx);
        int dotSize = dp(10);
        LinearLayout.LayoutParams dotLp = new LinearLayout.LayoutParams(dotSize, dotSize);
        dotLp.rightMargin = dp(10);
        dot.setLayoutParams(dotLp);
        GradientDrawable dotBg = new GradientDrawable();
        dotBg.setShape(GradientDrawable.OVAL);
        dotBg.setColor(0xFFF87171);
        dot.setBackground(dotBg);
        pulseAnim = ObjectAnimator.ofFloat(dot, View.ALPHA, 1f, 0.25f, 1f);
        pulseAnim.setDuration(1400);
        pulseAnim.setRepeatCount(ObjectAnimator.INFINITE);
        pulseAnim.start();

        // ---- 時間文本 ----
        timeText = new TextView(ctx);
        timeText.setText("00:00");
        timeText.setTextColor(Color.WHITE);
        timeText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        timeText.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        timeText.setLetterSpacing(0.05f);
        LinearLayout.LayoutParams textLp = new LinearLayout.LayoutParams(0,
                LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        textLp.rightMargin = dp(10);
        timeText.setLayoutParams(textLp);

        // ---- 方形停止按鈕 ----
        TextView square = new TextView(ctx);
        square.setText("■");
        square.setTextColor(0xFF450A0A);
        square.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        int sq = dp(34);
        LinearLayout.LayoutParams sqLp = new LinearLayout.LayoutParams(sq, sq);
        square.setLayoutParams(sqLp);
        square.setGravity(Gravity.CENTER);
        GradientDrawable sqBg = new GradientDrawable();
        sqBg.setColor(0xCCFECACA);
        sqBg.setCornerRadius(dp(9));
        square.setBackground(sqBg);

        capsule.addView(dot);
        capsule.addView(timeText);
        capsule.addView(square);

        // ---- WindowManager 參數 ----
        int overlayType = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;
        params = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                overlayType,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
                PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.TOP | Gravity.START;

        Point size = new Point();
        wm.getDefaultDisplay().getSize(size);
        if (savedX < 0 || savedY < 0) {
            // 初始位置：屏幕右側偏上
            savedX = Math.max(0, size.x - dp(170));
            savedY = dp(110);
        }
        params.x = savedX;
        params.y = savedY;

        // ---- 膠囊拖動 / 點按 ----
        final int[] downRaw = new int[2];
        final int[] downPos = new int[2];
        final boolean[] moved = {false};
        capsule.setOnTouchListener((v, ev) -> {
            switch (ev.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    downRaw[0] = (int) ev.getRawX();
                    downRaw[1] = (int) ev.getRawY();
                    downPos[0] = params.x;
                    downPos[1] = params.y;
                    moved[0] = false;
                    return true;
                case MotionEvent.ACTION_MOVE: {
                    int dx = (int) ev.getRawX() - downRaw[0];
                    int dy = (int) ev.getRawY() - downRaw[1];
                    if (!moved[0] && Math.abs(dx) + Math.abs(dy) > dp(8)) moved[0] = true;
                    if (moved[0]) {
                        params.x = downPos[0] + dx;
                        params.y = downPos[1] + dy;
                        try {
                            wm.updateViewLayout(overlayRoot, params);
                        } catch (Exception ignored) {
                        }
                    }
                    return true;
                }
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    if (moved[0]) {
                        savedX = params.x;
                        savedY = params.y;
                    } else if (ev.getActionMasked() == MotionEvent.ACTION_UP) {
                        openApp(URI_OPEN);
                    }
                    return true;
                default:
                    return false;
            }
        });

        // ---- 方塊按鈕：結束計時 → 回 App 打開記錄感受頁 ----
        square.setOnTouchListener((v, ev) -> {
            if (ev.getActionMasked() == MotionEvent.ACTION_UP) {
                // 鬆手位置仍在按鈕內才算點擊（避免拖動誤觸）
                int[] loc = new int[2];
                v.getLocationOnScreen(loc);
                if (ev.getRawX() >= loc[0] && ev.getRawX() <= loc[0] + v.getWidth()
                        && ev.getRawY() >= loc[1] && ev.getRawY() <= loc[1] + v.getHeight()) {
                    openApp(URI_STOP);
                }
            }
            return true;
        });

        overlayRoot = capsule;
    }
}
