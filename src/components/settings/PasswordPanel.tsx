import { useState } from "react";
import { Capacitor } from "@capacitor/core";
import { X, Check, Lock, LockKeyhole, Pencil, Eye, EyeOff } from "lucide-react";
import { useRecordStore } from "@/store/useRecordStore";
import { toast } from "@/store/useToastStore";
import { cn, isValidPin, sha256Hex } from "@/lib/utils";
import { t } from "@/lib/i18n";
import { useUIStore } from "@/store/useUIStore";
import { AUTO_LOCK_OPTIONS } from "@/lib/normalize";
import Switch from "@/components/Switch";

/** 密碼鎖：設定、修改、停用 PIN（僅以 SHA-256 雜湊存於本機） */
type PinStage = "idle" | "create" | "change" | "disable";
export default function PasswordPanel() {
  const lock = useRecordStore((s) => s.settings.lock);
  const setLock = useRecordStore((s) => s.setLock);
  const setLockVerified = useUIStore((s) => s.setLockVerified);

  const [stage, setStage] = useState<PinStage>("idle");
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [newPin2, setNewPin2] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showNew2, setShowNew2] = useState(false);
  const [busy, setBusy] = useState(false);

  const hasPin = !!lock.passwordHash;
  const pending = stage !== "idle";

  const resetInputs = () => {
    setOldPin("");
    setNewPin("");
    setNewPin2("");
  };

  const toggleEnabled = () => {
    if (pending) {
      setStage("idle");
      resetInputs();
      return;
    }
    if (!lock.enabled) {
      if (!hasPin) {
        setStage("create");
        return;
      }
      setLockVerified(true);
      setLock({ enabled: true });
      toast(t("settings.passwordLock.enabledToast"), "success");
    } else {
      setStage("disable");
    }
  };

  const startChange = () => setStage("change");

  const commitCreate = async () => {
    if (busy) return;
    if (!isValidPin(newPin)) {
      toast(t("settings.passwordLock.setNewHint"), "warn");
      return;
    }
    if (newPin !== newPin2) {
      toast(t("settings.passwordLock.notMatch"), "warn");
      return;
    }
    setBusy(true);
    try {
      const hash = await sha256Hex(newPin);
      // 剛設定完密碼的人就在眼前，不必立刻要求解鎖
      setLockVerified(true);
      setLock({ passwordHash: hash, enabled: true });
      toast(t("common.done"), "success");
      setStage("idle");
      setNewPin("");
      setNewPin2("");
    } finally {
      setBusy(false);
    }
  };

  const commitChange = async () => {
    if (busy) return;
    if (!isValidPin(oldPin) || !isValidPin(newPin)) {
      toast(t("settings.passwordLock.setNewHint"), "warn");
      return;
    }
    if (newPin !== newPin2) {
      toast(t("settings.passwordLock.newNotMatch"), "warn");
      return;
    }
    setBusy(true);
    try {
      const oldHash = await sha256Hex(oldPin);
      if (oldHash !== lock.passwordHash) {
        toast(t("settings.passwordLock.oldPasswordWrong"), "warn");
        return;
      }
      const newHash = await sha256Hex(newPin);
      setLock({ passwordHash: newHash });
      toast(t("common.done"), "success");
      setStage("idle");
      setOldPin("");
      setNewPin("");
      setNewPin2("");
    } finally {
      setBusy(false);
    }
  };

  const commitDisable = async () => {
    if (busy) return;
    if (!isValidPin(oldPin)) {
      toast(t("settings.passwordLock.enterToDisable"), "warn");
      return;
    }
    setBusy(true);
    try {
      const hash = await sha256Hex(oldPin);
      if (hash !== lock.passwordHash) {
        toast(t("settings.passwordLock.passwordWrong"), "warn");
        return;
      }
      setLock({ enabled: false, passwordHash: undefined });
      toast(t("common.done"), "success");
      setStage("idle");
      setOldPin("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-full",
              lock.enabled ? "bg-amber/20 text-amber-glow" : "bg-ink-800 text-muted",
            )}
          >
            {lock.enabled ? <LockKeyhole size={18} /> : <Lock size={18} />}
          </div>
          <div>
            <div className="text-sm text-cream">{t("settings.passwordLock.title")}</div>
            <div className="text-xs text-muted">
              {lock.enabled ? t("settings.passwordLock.desc") : t("settings.passwordLock.notEnabled")}
            </div>
          </div>
        </div>
        <Switch checked={lock.enabled} pending={pending} onChange={toggleEnabled} label={t("settings.passwordLock.title")} />
      </div>

      {stage === "create" && (
        <div className="animate-fadeIn mt-4 space-y-3 rounded-xl border border-line bg-ink-900/60 p-4">
          <p className="text-xs text-muted">{t("settings.passwordLock.setNewHint")}</p>
          <PinRow label={t("settings.passwordLock.newPassword")} value={newPin} onChange={setNewPin} show={showNew} onToggle={() => setShowNew((v) => !v)} />
          <PinRow
            label={t("settings.passwordLock.confirmPassword")}
            value={newPin2}
            onChange={setNewPin2}
            show={showNew2}
            onToggle={() => setShowNew2((v) => !v)}
            mismatch={newPin2.length > 0 && newPin !== newPin2}
          />
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => { setStage("idle"); setNewPin(""); setNewPin2(""); }}
              className="flex-1 rounded-full border border-line px-4 py-2 text-sm text-mist hover:bg-ink-800"
            >
              {t("common.cancel")}
            </button>
            <button
              onClick={() => void commitCreate()}
              disabled={busy}
              className="flex-1 rounded-full bg-amber px-4 py-2 text-sm text-ink-950 hover:bg-amber-glow disabled:opacity-60"
            >
              {busy ? t("settings.passwordLock.setting") : t("settings.passwordLock.done")}
            </button>
          </div>
        </div>
      )}

      {stage === "change" && (
        <div className="animate-fadeIn mt-4 space-y-3 rounded-xl border border-line bg-ink-900/60 p-4">
          <PinRow label={t("settings.passwordLock.oldPassword")} value={oldPin} onChange={setOldPin} show={showOld} onToggle={() => setShowOld((v) => !v)} />
          <PinRow label={t("settings.passwordLock.newPassword2")} value={newPin} onChange={setNewPin} show={showNew} onToggle={() => setShowNew((v) => !v)} />
          <PinRow
            label={t("settings.passwordLock.confirmPassword")}
            value={newPin2}
            onChange={setNewPin2}
            show={showNew2}
            onToggle={() => setShowNew2((v) => !v)}
            mismatch={newPin2.length > 0 && newPin !== newPin2}
          />
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => { setStage("idle"); setOldPin(""); setNewPin(""); setNewPin2(""); }}
              className="flex-1 rounded-full border border-line px-4 py-2 text-sm text-mist hover:bg-ink-800"
            >
              {t("common.cancel")}
            </button>
            <button
              onClick={() => void commitChange()}
              disabled={busy}
              className="flex-1 rounded-full bg-amber px-4 py-2 text-sm text-ink-950 hover:bg-amber-glow disabled:opacity-60"
            >
              {busy ? t("settings.passwordLock.submitting") : t("settings.passwordLock.modify")}
            </button>
          </div>
        </div>
      )}

      {stage === "disable" && (
        <div className="animate-fadeIn mt-4 space-y-3 rounded-xl border border-line bg-ink-900/60 p-4">
          <p className="text-xs text-muted">{t("settings.passwordLock.enterToDisable")}</p>
          <PinRow label={t("settings.passwordLock.currentPassword")} value={oldPin} onChange={setOldPin} show={showOld} onToggle={() => setShowOld((v) => !v)} />
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => { setStage("idle"); setOldPin(""); }}
              className="flex-1 rounded-full border border-line px-4 py-2 text-sm text-mist hover:bg-ink-800"
            >
              {t("common.cancel")}
            </button>
            <button
              onClick={() => void commitDisable()}
              disabled={busy}
              className="flex-1 rounded-full border border-red-500/40 px-4 py-2 text-sm text-red-200 hover:bg-red-500/10 disabled:opacity-60"
            >
              {busy ? t("settings.passwordLock.verifying") : t("settings.passwordLock.confirmDisable")}
            </button>
          </div>
        </div>
      )}

      {stage === "idle" && lock.enabled && (
        <div className="mt-4 rounded-xl border border-line bg-ink-900/60 p-4">
          <p id="auto-lock-label" className="text-sm text-cream">{t("settings.passwordLock.autoLock")}</p>
          <p className="mt-0.5 text-xs text-muted">{t("settings.passwordLock.autoLockDesc")}</p>
          <div role="radiogroup" aria-labelledby="auto-lock-label" className="mt-3 grid grid-cols-2 gap-2">
            {AUTO_LOCK_OPTIONS.map((seconds) => {
              const active = lock.autoLockSeconds === seconds;
              return (
                <button
                  key={String(seconds)}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setLock({ autoLockSeconds: seconds })}
                  className={cn(
                    "rounded-lg border px-2 py-2 text-xs transition-colors",
                    active
                      ? "border-amber bg-amber/10 text-amber-glow"
                      : "border-line bg-ink-800 text-muted hover:border-amber/40",
                  )}
                >
                  {autoLockLabel(seconds)}
                </button>
              );
            })}
          </div>
          {Capacitor.isNativePlatform() && (
            <p className="mt-3 text-[11px] leading-relaxed text-muted">{t("settings.passwordLock.screenSecurity")}</p>
          )}
        </div>
      )}

      {stage === "idle" && hasPin && (
        <button
          onClick={startChange}
          className="mt-3 flex items-center gap-2 rounded-full border border-line px-4 py-2 text-xs text-mist hover:border-amber/40 hover:text-amber-glow"
        >
          <Pencil size={13} />
          {t("settings.passwordLock.modifyTitle")}
        </button>
      )}
    </section>
  );
}

function autoLockLabel(seconds: number | null): string {
  if (seconds === null) return t("settings.passwordLock.autoLockRestart");
  if (seconds === 0) return t("settings.passwordLock.autoLockNow");
  return t("settings.passwordLock.autoLockMinutes", seconds / 60);
}

interface PinRowProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggle: () => void;
  mismatch?: boolean;
}
function PinRow({ label, value, onChange, show, onToggle, mismatch }: PinRowProps) {
  return (
    <div className="shrink-0">
      <label className="flex items-center gap-3 py-1">
        <span className="w-16 shrink-0 text-xs leading-5 text-muted">{label}</span>
        <div className="relative flex-1">
          <input
            type={show ? "tel" : "password"}
            inputMode="numeric"
            value={value}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(0, 8);
              onChange(v);
            }}
            maxLength={8}
            placeholder={t("settings.passwordLock.pinPlaceholder")}
            className={cn(
              // h-9 固定高度 + leading-6 + text-sm → 中文下延不會被切；min-h-0 min-w-0 防 flex 擠壓
              "h-9 w-full rounded-lg border bg-ink-800 px-3 pr-9 font-mono text-sm leading-6 text-amber-glow outline-none transition-colors min-h-0 min-w-0",
              mismatch
                ? "border-red-500/70 focus:border-red-400"
                : "border-line focus:border-amber/50",
            )}
          />
          <button
            type="button"
            onClick={onToggle}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-amber-glow"
            aria-label={show ? t("lockGate.hidePassword") : t("lockGate.showPassword")}
          >
            {show ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
        {mismatch ? (
          <X size={15} className="h-4 w-4 shrink-0 text-red-400" />
        ) : (
          <Check size={15} className={cn("h-4 w-4 shrink-0", value.length >= 4 ? "text-amber-glow" : "text-transparent")} />
        )}
      </label>
      {mismatch && (
        <p className="ml-[4.75rem] mt-1 text-[11px] text-red-300/90">{t("settings.passwordLock.notMatch")}</p>
      )}
    </div>
  );
}
