import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LockKeyhole, Eye, EyeOff, Delete } from "lucide-react";
import { useRecordStore } from "@/store/useRecordStore";
import { useUIStore } from "@/store/useUIStore";
import { cn, isValidPin, sha256Hex } from "@/lib/utils";
import { t } from "@/lib/i18n";
import { useBackHandler } from "@/lib/backNav";

export default function LockGate() {
  const lock = useRecordStore((s) => s.settings.lock);
  const verified = useUIStore((s) => s.lockVerified);
  const setVerified = useUIStore((s) => s.setLockVerified);

  const [pin, setPin] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const autoSubmitTimer = useRef<ReturnType<typeof setTimeout>>();

  // 卸載時清掉尚未觸發的自動驗證
  useEffect(() => () => clearTimeout(autoSubmitTimer.current), []);

  const required = lock.enabled && !!lock.passwordHash && !verified;
  const gateRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [wrong, setWrong] = useState(false);

  // 鎖定畫面時返回不切換後方頁面，直接交給系統（App 退到背景）
  useBackHandler(required, () => false, 200);

  useEffect(() => {
    if (required) return;
    setPin("");
    setShow(false);
    setWrong(false);
  }, [required]);

  // 後方的頁面與所有彈窗都設為 inert：不能點、不能用鍵盤聚焦，也不會被螢幕閱讀器讀出
  useEffect(() => {
    if (!required) return;
    const blocked = new Set<Element>();
    const block = () => {
      for (const el of document.body.children) {
        if (el === gateRef.current || el.hasAttribute("inert")) continue;
        el.setAttribute("inert", "");
        blocked.add(el);
      }
      if (!gateRef.current?.contains(document.activeElement)) inputRef.current?.focus({ preventScroll: true });
    };
    block();
    // 鎖定期間才開啟的彈窗（例如由主畫面捷徑進來）也要擋住
    const observer = new MutationObserver(block);
    observer.observe(document.body, { childList: true });
    return () => {
      observer.disconnect();
      for (const el of blocked) el.removeAttribute("inert");
    };
  }, [required]);

  /** 驗證 PIN；value 明確傳入，避免計時器呼叫時讀到舊閉包的 pin */
  const submit = async (value: string = pin) => {
    if (busy || !isValidPin(value)) return;
    setBusy(true);
    try {
      const hash = await sha256Hex(value);
      if (hash === lock.passwordHash) {
        setVerified(true);
        setPin("");
      } else {
        setWrong(true);
        setPin("");
        setShake(true);
        setTimeout(() => setShake(false), 420);
      }
    } finally {
      setBusy(false);
    }
  };

  /** 輸入達 4 位後每按一次就靜默比對：正確即解鎖，錯誤不打擾（長度未知，不能判定為錯） */
  const trySilent = async (value: string) => {
    if (!isValidPin(value)) return;
    const hash = await sha256Hex(value);
    if (hash === lock.passwordHash) {
      setVerified(true);
      setPin("");
    }
  };

  const press = (k: string) => {
    clearTimeout(autoSubmitTimer.current);
    setWrong(false);
    if (k === "back") {
      setPin((p) => p.slice(0, -1));
      return;
    }
    if (pin.length >= 8) return;
    const next = pin + k;
    setPin(next);
    if (next.length === 8) {
      // 輸滿 8 位時稍作延遲後正式驗證（讓最後一格先顯示出來）
      autoSubmitTimer.current = setTimeout(() => void submit(next), 250);
    } else {
      void trySilent(next);
    }
  };

  if (!required) return null;

  // 顯示的圓點數：至少 4 個，隨輸入增加到最多 8 個
  const slots = new Array(Math.min(8, Math.max(4, pin.length + (pin.length >= 4 && pin.length < 8 ? 1 : 0)))).fill(0);

  // 掛到 body 且疊層最高：蓋住所有彈窗
  return createPortal(
    <div
      ref={gateRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lock-gate-title"
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center overflow-y-auto bg-ink-950"
    >
      {/* 背景光暈 */}
      <div
        className="pointer-events-none absolute h-[28rem] w-[28rem] rounded-full opacity-25 blur-3xl"
        style={{ backgroundColor: "rgb(var(--accent) / 0.6)" }}
      />

      <div
        className={cn(
          "relative z-10 flex w-[88%] max-w-sm flex-col items-center gap-8 p-6",
          shake && "animate-[splashShake_0.42s_ease-in-out]",
        )}
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-full border border-amber/50 bg-amber/10 text-amber-glow shadow-glow">
          <LockKeyhole size={28} />
        </div>

        <div className="text-center">
          <h2 id="lock-gate-title" className="font-display text-3xl text-cream">{t("lockGate.enterPassword")}</h2>
          <p role="status" className={cn("mt-2 text-sm", wrong ? "text-red-300" : "text-muted")}>
            {wrong ? t("settings.passwordLock.passwordWrong") : t("lockGate.lockedHint")}
          </p>
        </div>

        {/* 輸入圓點 + 實際輸入 */}
        <div className="w-full space-y-4">
          <div className="flex h-12 items-center justify-center gap-3" aria-hidden>
            {slots.map((_, i) => {
              const filled = i < pin.length;
              return show && filled ? (
                <span key={i} className="w-4 text-center font-mono text-2xl text-amber-glow">{pin[i]}</span>
              ) : (
                <span
                  key={i}
                  className={cn(
                    "h-3.5 w-3.5 rounded-full border transition-all duration-150",
                    filled ? "scale-110 border-amber bg-amber" : "border-muted/60 bg-transparent",
                  )}
                />
              );
            })}
          </div>

          <input
            ref={inputRef}
            type={show ? "tel" : "password"}
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(0, 8);
              setPin(v);
              setWrong(false);
              if (v.length >= 4 && v.length < 8) void trySilent(v);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") void submit();
            }}
            className="sr-only"
            aria-label={t("lockGate.enterPassword")}
            id="lock-pin-input"
          />
          <div className="flex justify-center">
            <button
              onClick={() => setShow((v) => !v)}
              className="btn-ghost py-1.5 text-xs"
              aria-pressed={show}
            >
              {show ? <EyeOff size={14} /> : <Eye size={14} />}
              {show ? t("lockGate.hidePassword") : t("lockGate.showPassword")}
            </button>
          </div>
        </div>

        {/* 數字鍵盤（移動端友好） */}
        <div className="grid w-full grid-cols-3 gap-3">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"].map((k, i) => {
            if (k === "") return <div key={i} />;
            const isBack = k === "back";
            return (
              <button
                key={i}
                onClick={() => press(k)}
                aria-label={isBack ? t("lockGate.backspaceLabel") : k}
                className={cn(
                  "flex h-16 items-center justify-center rounded-full text-2xl font-medium transition-colors active:scale-95",
                  isBack
                    ? "text-muted hover:text-cream"
                    : "border border-line/70 bg-ink-800/70 text-cream hover:border-amber/40 active:bg-amber/20",
                )}
              >
                {isBack ? <Delete size={24} /> : k}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => void submit()}
          disabled={pin.length < 4 || busy}
          className="btn-primary w-full text-base"
        >
          {busy ? t("lockGate.verifying") : t("lockGate.unlock")}
        </button>
      </div>
    </div>,
    document.body,
  );
}
