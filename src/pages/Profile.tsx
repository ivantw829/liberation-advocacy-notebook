import { lazy, Suspense, useMemo, useRef, useState } from "react";
import {
  Check,
  Pencil,
  Lock,
  Heart,
  Info,
  ChevronRight,
  Bell,
  Palette,
  ShieldAlert,
  FileJson,
  ImagePlus,
  Camera,
} from "lucide-react";
import { useProfileStore, AVATAR_OPTIONS } from "@/store/useProfileStore";
import { useRecordStore } from "@/store/useRecordStore";
import { streakDays } from "@/lib/stats";
import { greeting } from "@/lib/date";
import { cn } from "@/lib/utils";
import { toast } from "@/store/useToastStore";
import Avatar from "@/components/Avatar";
import { buildTextAvatar, avatarKind } from "@/lib/avatar";
import { t } from "@/lib/i18n";
import type { SubPanel } from "@/components/OtherSettingsSheet";
import { fileToAvatarDataUrl, AvatarImageError } from "@/lib/avatarImage";

// 設定面板體積較大，首次開啟時才載入
const OtherSettingsSheet = lazy(() => import("@/components/OtherSettingsSheet"));

export default function Profile() {
  const name = useProfileStore((s) => s.name);
  const avatar = useProfileStore((s) => s.avatar);
  const setName = useProfileStore((s) => s.setName);
  const setAvatar = useProfileStore((s) => s.setAvatar);
  const records = useRecordStore((s) => s.records);
  const streak = useMemo(() => streakDays(records), [records]);
  const g = greeting();

  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(name);
  const [showAvatars, setShowAvatars] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 二級面板開關（無中間「設置列表」層，點設置項直接進對應子面板，返回/遮罩=直接關）
  const [openOtherSettings, setOpenOtherSettings] = useState(false);
  const [settingsPanel, setSettingsPanel] = useState<SubPanel>("password");
  const openPanel = (panel: SubPanel) => {
    setSettingsPanel(panel);
    setOpenOtherSettings(true);
  };
  const lockEnabled = useRecordStore((s) => s.settings.lock.enabled && !!s.settings.lock.passwordHash);
  const reminderEnabled = useRecordStore((s) => s.settings.reminder.enabled);

  const commitName = () => {
    const trimmed = nameInput.trim();
    if (trimmed && trimmed !== name) setName(trimmed);
    setEditingName(false);
  };

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // 清空 value，讓使用者重選同一張圖時仍會觸發 onChange
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await fileToAvatarDataUrl(file);
      setAvatar(dataUrl);
      setShowAvatars(false);
      toast(t("toast.photoAvatarSet"), "success");
    } catch (err) {
      const reason = err instanceof AvatarImageError ? err.reason : "decode";
      toast(t(`profile.uploadError.${reason}`), "warn");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="pt-safe">
    <div className="animate-fadeIn space-y-6 pt-7">
      <header>
        <h1 className="page-title">{t("profile.my")}</h1>
      </header>

      {/* 頭像與暱稱 */}
      <section className="surface p-5">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowAvatars((v) => !v)}
            className="relative shrink-0 rounded-full border border-amber/40 bg-amber/10 shadow-glow transition-transform hover:scale-105 active:scale-95"
            aria-label={t("profile.changeAvatar")}
            aria-expanded={showAvatars}
          >
            <Avatar value={avatar} size={64} emojiScale={0.5} ringClass="ring-0 border-0" />
            <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-ink-850 bg-amber text-ink-950">
              <Camera size={12} strokeWidth={2.4} />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            {editingName ? (
              <div className="flex items-center gap-2">
                <input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitName();
                    if (e.key === "Escape") setEditingName(false);
                  }}
                  autoFocus maxLength={12}
                  placeholder={t("profile.nicknamePlaceholder")}
                  className="field-input min-w-0 flex-1 py-2"
                />
                <button
                  onClick={commitName}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber text-ink-950 disabled:opacity-60"
                  aria-label={t("profile.confirm")}
                >
                  <Check size={15} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => { setNameInput(name); setEditingName(true); }}
                className="group -ml-1 flex max-w-full items-center gap-1.5 rounded-lg px-1 text-left"
                aria-label={t("profile.editNickname")}
              >
                <span className="truncate font-display text-2xl text-cream">{name}</span>
                <Pencil size={14} className="shrink-0 text-muted transition-colors group-hover:text-amber-glow" />
              </button>
            )}
            <p className="mt-0.5 text-xs text-muted">
              {t("profile.greeting", g.period, streak > 0 ? t("overview.streakDays", streak) : t("profile.greetingFresh"))}
            </p>
          </div>
        </div>
        {showAvatars && (
          <div className="mt-4 animate-riseIn rounded-xl border border-line bg-ink-900/70 p-3">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="text-[11px] text-muted">{t("profile.emojiAvatarCount", AVATAR_OPTIONS.length)}</div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-amber/15 px-2.5 py-1 text-[11px] text-amber ring-1 ring-amber/30 hover:bg-amber/25 disabled:opacity-60"
                >
                  <ImagePlus size={13} />
                  {uploading ? t("profile.processing") : t("profile.uploadPhoto")}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarFile}
                />
                <button
                  onClick={() => {
                    const textAva = buildTextAvatar(name || t("common.me"));
                    setAvatar(textAva);
                    setShowAvatars(false);
                    toast(t("toast.textAvatarSwitched"), "success");
                  }}
                  className="flex items-center gap-1 rounded-full bg-ink-800 px-2.5 py-1 text-[11px] text-mist ring-1 ring-line hover:text-cream"
                >
                  <Avatar value={buildTextAvatar(name || t("common.me"))} size={14} ringClass="ring-0" emojiScale={0.85} />
                  {t("profile.generateFromInitial")}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-8 gap-1 sm:grid-cols-9">
              {AVATAR_OPTIONS.map((a) => (
                <button
                  key={a}
                  onClick={() => { setAvatar(a); setShowAvatars(false); }}
                  aria-pressed={a === avatar}
                  className={cn(
                    "flex aspect-square w-full items-center justify-center rounded-lg text-xl transition-colors",
                    a === avatar ? "bg-amber/20 ring-1 ring-amber/60" : "hover:bg-ink-700",
                  )}
                >
                  {a}
                </button>
              ))}
              {avatarKind(avatar) === "image" && (
                <div title={t("common.current")} className="flex aspect-square w-full items-center justify-center rounded-lg bg-amber/20 ring-1 ring-amber/60">
                  <Avatar value={avatar} size={28} ringClass="ring-0" />
                </div>
              )}
              {avatarKind(avatar) === "text" && (
                <div title={t("common.current")} className="flex aspect-square w-full items-center justify-center rounded-lg bg-amber/20 ring-1 ring-amber/60">
                  <Avatar value={avatar} size={28} ringClass="ring-0" />
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 設定（分組列表 → 共用 OtherSettingsSheet 二級面板） */}
      <SettingsGroup label={t("profile.groupPrivacy")}>
        <Row
          icon={<Lock size={18} />}
          label={t("profile.passwordLock")}
          desc={t("profile.passwordLockDesc")}
          status={lockEnabled ? t("profile.statusOn") : t("profile.statusOff")}
          statusOn={lockEnabled}
          onClick={() => openPanel("password")}
        />
        <Row
          icon={<FileJson size={18} />}
          label={t("profile.dataExport")}
          desc={t("profile.dataExportDesc")}
          onClick={() => openPanel("backup")}
        />
      </SettingsGroup>

      <SettingsGroup label={t("profile.groupGeneral")}>
        <Row
          icon={<Bell size={18} />}
          label={t("profile.reminder")}
          desc={t("profile.reminderDesc")}
          status={reminderEnabled ? t("profile.statusOn") : t("profile.statusOff")}
          statusOn={reminderEnabled}
          onClick={() => openPanel("reminder")}
        />
        <Row
          icon={<Palette size={18} />}
          label={t("profile.appearanceTheme")}
          desc={t("profile.appearanceDesc")}
          onClick={() => openPanel("appearance")}
        />
        <Row
          icon={<ShieldAlert size={18} className="text-orange-300" />}
          iconBg="bg-orange-400/15"
          label={t("keepalive.title")}
          desc={t("keepalive.rowDesc")}
          onClick={() => openPanel("keepalive")}
        />
      </SettingsGroup>

      <SettingsGroup label={t("profile.groupAbout")}>
        <Row
          icon={<Heart size={18} className="text-amber-glow" />}
          iconBg="bg-amber/15"
          label={t("profile.supportAuthor")}
          desc={t("profile.supportAuthorDesc")}
          onClick={() => openPanel("support")}
        />
        <Row
          icon={<Info size={18} />}
          label={t("profile.about")}
          desc={t("profile.aboutDesc")}
          onClick={() => openPanel("about")}
        />
      </SettingsGroup>

      {/* 二級面板：OtherSettingsSheet（打開直接進對應子面板；返回/遮罩/ESC/X=直接關；無中間設置列表層） */}
      {openOtherSettings && (
        <Suspense fallback={null}>
          <OtherSettingsSheet
            open={openOtherSettings}
            onClose={() => setOpenOtherSettings(false)}
            panel={settingsPanel}
          />
        </Suspense>
      )}

      <div className="pb-4 text-center">
        <p className="font-display text-sm text-muted">{t("app.name")}</p>
        <p className="text-[11px] text-muted">{t("app.subtitle")}</p>
      </div>
    </div>
    </div>
  );
}

function SettingsGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="label-eyebrow mb-2.5 px-1">{label}</h2>
      <div className="surface divide-y divide-line/40 overflow-hidden">{children}</div>
    </section>
  );
}

function Row({
  icon,
  label,
  desc,
  onClick,
  status,
  statusOn,
  iconBg = "bg-ink-800",
}: {
  icon: React.ReactNode;
  label: string;
  desc: string;
  onClick: () => void;
  /** 右側狀態文字（例如「已開啟」） */
  status?: string;
  statusOn?: boolean;
  iconBg?: string;
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-ink-800/50 active:bg-ink-800/70"
    >
      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-mist", iconBg)}>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-cream">{label}</div>
        <div className="truncate text-xs text-muted">{desc}</div>
      </div>
      {status && (
        <span className={cn("shrink-0 text-xs", statusOn ? "text-amber-glow" : "text-muted")}>{status}</span>
      )}
      <ChevronRight size={16} className="shrink-0 text-muted" />
    </button>
  );
}
