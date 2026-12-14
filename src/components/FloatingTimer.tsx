import { useEffect, useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import { useUIStore } from "@/store/useUIStore";
import { useRecordStore } from "@/store/useRecordStore";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useBackHandler } from "@/lib/backNav";
import { useElapsed, formatClock } from "@/hooks/useElapsed";

/* ============================================================================
 * App 內 FloatingTimer —— 可拖動計時按鈕
 * --------------------------------------------------------------------------
 * 職責單一：
 *   - 未計時：點擊彈出「選擇形式/道具」頁（TimerStartSheet），
 *             每次開始計時都可選擇/調整方式（預填上次選擇，確認後開始）。
 *   - 計時中：顯示紅色膠囊（脈動紅點 + MM:SS + 方停按鈕），
 *             方停按鈕點擊彈「繼續計時 / 結束並記錄」菜單（防誤觸）。
 *   - 計時狀態持久化在 useUIStore（localStorage），退出/殺死 App 後
 *     重開仍按牆鐘時間繼續計時。
 * ========================================================================== */

const POS_KEY = "ziweiba_float_pos";
// 位置以「右下角」對齊儲存的參考盒；閒置時為圓形按鈕，計時中展開為膠囊
const IDLE_SIZE = { w: 56, h: 56 };
const RUN_SIZE = { w: 172, h: 56 };
const DRAG_THRESHOLD = 6;
const NAV_INSET = 84;

type Size = { w: number; h: number };

/** pos 為按鈕「右下角」座標：閒置 ↔ 計時切換尺寸時，按鈕向左展開而不會超出螢幕 */
function clampAnchor(x: number, y: number, size: Size) {
  const minX = size.w + 8;
  const maxX = Math.max(minX, window.innerWidth - 8);
  const minY = size.h + 8;
  const maxY = Math.max(minY, window.innerHeight - NAV_INSET);
  return {
    x: Math.min(Math.max(minX, x), maxX),
    y: Math.min(Math.max(minY, y), maxY),
  };
}

function loadPos() {
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      // v2 格式：右下角錨點；舊格式（左上角、188×72 盒）換算成右下角
      if (p && p.v === 2 && typeof p.x === "number" && typeof p.y === "number") return { x: p.x, y: p.y };
      if (typeof p.x === "number" && typeof p.y === "number") return { x: p.x + 188, y: p.y + 72 };
    }
  } catch {
    /* ignore */
  }
  return { x: window.innerWidth - 16, y: window.innerHeight - NAV_INSET - 12 };
}

type DragState = {
  active: boolean;
  moved: boolean;
  sx: number;
  sy: number;
  ox: number;
  oy: number;
};

export default function FloatingTimer() {
  const timer = useUIStore((s) => s.timer);
  const openTimerStart = useUIStore((s) => s.openTimerStart);
  const finishTimer = useUIStore((s) => s.finishTimer);
  const showLauncher = useRecordStore((s) => s.settings.showFloatingTimer);
  // 記錄頁「記錄」分頁本身就有大的開始按鈕，閒置時不再重複顯示（也避免擋住補錄表單）
  const onRecordPage = useUIStore((s) => s.view === "record" && s.recordTab === "new" && !s.editingId);

  const elapsed = useElapsed(timer.running ? timer.startTime : null);
  const [pos, setPos] = useState<{ x: number; y: number }>(loadPos);
  const [dragging, setDragging] = useState(false);
  const [showStopMenu, setShowStopMenu] = useState(false);
  // 視窗尺寸變動時觸發重繪，讓錨點重新夾回可視範圍
  const [, setViewportTick] = useState(0);

  const dragRef = useRef<DragState | null>(null);
  const stopMenuBackdropPressed = useRef(false);
  useEffect(() => {
    if (showStopMenu) stopMenuBackdropPressed.current = false;
  }, [showStopMenu]);

  // 返回鍵關閉「繼續 / 結束」選單
  useBackHandler(showStopMenu, () => setShowStopMenu(false), 40);
  const size = timer.running ? RUN_SIZE : IDLE_SIZE;
  const anchor = clampAnchor(pos.x, pos.y, size);
  const left = anchor.x - size.w;
  const top = anchor.y - size.h;

  // 計時停止時收起停止菜單
  useEffect(() => {
    if (!timer.running) setShowStopMenu(false);
  }, [timer.running]);

  // 視窗尺寸改變（旋轉螢幕、分割視窗）時把按鈕夾回可視範圍內
  useEffect(() => {
    const onResize = () => setViewportTick((n) => n + 1);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  /* ---------------- 點擊 / 拖動 ---------------- */
  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      active: true,
      moved: false,
      sx: e.clientX,
      sy: e.clientY,
      ox: anchor.x,
      oy: anchor.y,
    };
    setDragging(false);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || !d.active) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
      d.moved = true;
      setDragging(true);
      setShowStopMenu(false);
    }
    if (d.moved) setPos(clampAnchor(d.ox + dx, d.oy + dy, size));
  };

  const onPointerUp = () => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    if (d.moved) {
      setDragging(false);
      setPos((p) => {
        try {
          localStorage.setItem(POS_KEY, JSON.stringify({ v: 2, x: p.x, y: p.y }));
        } catch {
          /* ignore */
        }
        return p;
      });
    } else if (timer.running) {
      // 計時態：點膠囊 → 彈「繼續 / 結束」菜單（防誤觸）
      // （背板/遮罩層已改用 pointerDown 關閉，此處同步打開不會被同一次
      //   點按的 trailing click 閃關）
      setShowStopMenu((v) => !v);
    } else {
      openTimerStart();
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (timer.running) setShowStopMenu((v) => !v);
      else openTimerStart();
    }
  };

  /* ---------------- 計時中菜單回調 ---------------- */
  const continueTiming = () => setShowStopMenu(false);

  const finishTiming = () => {
    setShowStopMenu(false);
    // 用實時 startTime 計算準確時長
    finishTimer();
  };

  /* ===================== 渲染 ===================== */
  // 計時段：即使入口開關關閉，計時中也保留（用戶關閉入口仍能看到計時）
  if (timer.running) {
    return (
      <>
        {showStopMenu && (
          <div
            className="fixed inset-0 z-40"
            // 按下與放開都在遮罩上才關閉：只看 pointerDown 會讓放開後的 click
            // 穿透到後方按鈕；只看 click 則開啟選單那次點按的 trailing click 會讓選單閃關
            onPointerDown={() => {
              stopMenuBackdropPressed.current = true;
            }}
            onClick={() => {
              const fromBackdrop = stopMenuBackdropPressed.current;
              stopMenuBackdropPressed.current = false;
              if (fromBackdrop) setShowStopMenu(false);
            }}
            aria-hidden
          />
        )}
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onKeyDown={onKeyDown}
          style={{ left, top, width: size.w, height: size.h, touchAction: "none" }}
          className={cn(
            "fixed z-40 flex select-none items-center gap-3 rounded-full border pl-4 pr-1.5 shadow-card backdrop-blur-md animate-riseIn transition-colors",
            dragging ? "cursor-grabbing" : "cursor-grab",
            showStopMenu
              ? "border-red-300/70 bg-red-950/80"
              : "border-red-400/50 bg-red-950/70 hover:bg-red-900/70",
          )}
          title={t("floatingTimer.tapToStop")}
          aria-label={t("floatingTimer.tapToStop")}
          aria-haspopup="menu"
          aria-expanded={showStopMenu}
          role="button"
          tabIndex={0}
        >
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-300 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-400" />
          </span>
          <span className="stat-number flex-1 text-lg tabular-nums text-red-50" aria-live="off">
            {formatClock(elapsed)}
          </span>
          <button
            onPointerDown={(ev) => ev.stopPropagation()}
            onPointerUp={(ev) => {
              // 阻止冒泡到膠囊容器的 onPointerUp，避免"彈開又立刻關上"的雙重切換
              ev.stopPropagation();
              setShowStopMenu((v) => !v);
            }}
            onClick={(ev) => ev.stopPropagation()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-400 text-red-950 shadow-sm transition hover:bg-red-300 active:scale-95"
            aria-label={t("floatingTimer.stop")}
          >
            <Square size={14} fill="currentColor" />
          </button>
        </div>

        {showStopMenu && (
          <div
            className="fixed z-50 w-48 animate-riseIn rounded-2xl border border-line bg-ink-900/95 p-1.5 shadow-card backdrop-blur-md"
            style={popoverStyle(left, top, size)}
            role="menu"
          >
            <button
              onClick={continueTiming}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-3 text-left text-sm text-cream transition-colors hover:bg-ink-800"
              role="menuitem"
            >
              <Play size={15} className="text-amber-glow" />
              {t("floatingTimer.continue")}
            </button>
            <button
              onClick={finishTiming}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-3 text-left text-sm font-medium text-red-100 transition-colors hover:bg-red-500/20"
              role="menuitem"
            >
              <Square size={15} fill="currentColor" className="text-red-300" />
              {t("floatingTimer.finishRecord")}
            </button>
          </div>
        )}
      </>
    );
  }

  // 未計時 + 入口開關關閉：什麼都不渲染
  if (!showLauncher || onRecordPage) return null;

  // 未計時：可拖動的圓形「開始計時」按鈕（只佔一個指尖大小，不遮擋內容）
  return (
    <button
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onKeyDown={onKeyDown}
      style={{ left, top, width: size.w, height: size.h, touchAction: "none" }}
      className={cn(
        "fixed z-40 flex select-none items-center justify-center rounded-full bg-amber text-ink-950 shadow-glow ring-4 ring-ink-950/60 animate-riseIn transition-transform",
        dragging ? "scale-105 cursor-grabbing" : "cursor-grab hover:bg-amber-glow active:scale-95",
      )}
      title={`${t("floatingTimer.start")} · ${t("floatingTimer.idleHint")}`}
      aria-label={t("floatingTimer.start")}
    >
      <Play size={22} strokeWidth={2.4} fill="currentColor" className="ml-0.5" />
    </button>
  );
}

function popoverStyle(left: number, top: number, size: Size) {
  const w = 192;
  const h = 112;
  const gap = 10;
  const x = Math.min(Math.max(8, left + size.w - w), Math.max(8, window.innerWidth - w - 8));
  const y = top - h - gap > 8 ? top - h - gap : top + size.h + gap;
  return { left: x, top: y };
}
