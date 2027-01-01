import { useEffect, useState } from "react";
import { Check, Plus, Sparkles, X } from "lucide-react";
import type { RecordEntry, RecordKind } from "@/types";
import { useRecordStore } from "@/store/useRecordStore";
import { toast } from "@/store/useToastStore";
import { t } from "@/lib/i18n";
import {
  fromDatetimeLocalValue,
  isFuture,
  toDatetimeLocalValue,
} from "@/lib/date";
import { cn } from "@/lib/utils";
import KindSwitch from "@/components/KindSwitch";
import ChipPicker, { AddInline, EditToggle } from "@/components/ChipPicker";
import OrgasmStepper from "@/components/OrgasmStepper";

interface RecordFormProps {
  editing: RecordEntry | null;
  onDone: () => void;
  onCancel: () => void;
}

const QUICK_DURATIONS = [5, 10, 15, 20, 30, 45, 60];

export default function RecordForm({ editing, onDone, onCancel }: RecordFormProps) {
  const forms = useRecordStore((s) => s.settings.forms);
  const tools = useRecordStore((s) => s.settings.tools);
  const partners = useRecordStore((s) => s.settings.partners);
  const acts = useRecordStore((s) => s.settings.acts);
  const presets = useRecordStore((s) => s.settings.presets);
  const addForm = useRecordStore((s) => s.addForm);
  const addTool = useRecordStore((s) => s.addTool);
  const removeForm = useRecordStore((s) => s.removeForm);
  const removeTool = useRecordStore((s) => s.removeTool);
  const addPartner = useRecordStore((s) => s.addPartner);
  const removePartner = useRecordStore((s) => s.removePartner);
  const addAct = useRecordStore((s) => s.addAct);
  const removeAct = useRecordStore((s) => s.removeAct);
  const addPreset = useRecordStore((s) => s.addPreset);
  const removePreset = useRecordStore((s) => s.removePreset);

  const addRecord = useRecordStore((s) => s.addRecord);
  const updateRecord = useRecordStore((s) => s.updateRecord);

  const [kind, setKind] = useState<RecordKind>("solo");
  const [when, setWhen] = useState(() => toDatetimeLocalValue(Date.now()));
  const [duration, setDuration] = useState(15);
  const [selectedForms, setSelectedForms] = useState<string[]>([]);
  const [selectedTools, setSelectedTools] = useState<string[]>([]);
  const [selectedPartners, setSelectedPartners] = useState<string[]>([]);
  const [selectedActs, setSelectedActs] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [orgasms, setOrgasms] = useState(0);

  const [newForm, setNewForm] = useState("");
  const [newTool, setNewTool] = useState("");
  const [newPartner, setNewPartner] = useState("");
  const [newAct, setNewAct] = useState("");
  const [presetName, setPresetName] = useState("");
  const [showSavePreset, setShowSavePreset] = useState(false);
  const [editingPresets, setEditingPresets] = useState(false);

  useEffect(() => {
    if (editing) {
      setKind(editing.kind);
      setWhen(toDatetimeLocalValue(editing.timestamp));
      setDuration(editing.duration);
      setSelectedForms(editing.forms);
      setSelectedTools(editing.tools);
      setSelectedPartners(editing.partners);
      setSelectedActs(editing.acts);
      setNote(editing.note ?? "");
      setOrgasms(editing.orgasms ?? 0);
    } else {
      setKind("solo");
      setWhen(toDatetimeLocalValue(Date.now()));
      setDuration(15);
      setSelectedForms([]);
      setSelectedTools([]);
      setSelectedPartners([]);
      setSelectedActs([]);
      setNote("");
      setOrgasms(0);
    }
  }, [editing]);

  const toggleForm = (f: string) =>
    setSelectedForms((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]));

  const toggleTool = (tool: string) =>
    setSelectedTools((cur) => (cur.includes(tool) ? cur.filter((x) => x !== tool) : [...cur, tool]));

  const togglePartner = (p: string) =>
    setSelectedPartners((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));

  const toggleAct = (a: string) =>
    setSelectedActs((cur) => (cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a]));

  const applyPreset = (id: string) => {
    const p = presets.find((p) => p.id === id);
    if (!p) return;
    // 預設可能含已被移除的形式或道具，只套用仍在選項庫中的
    setSelectedForms((prev) => [...new Set([...prev, ...p.forms.filter((f) => forms.includes(f))])]);
    setSelectedTools((prev) => [...new Set([...prev, ...p.tools.filter((tool) => tools.includes(tool))])]);
    toast(t("timerStart.presetApplied", p.name), "success");
  };

  const handleAddForm = () => {
    const trimmed = newForm.trim();
    if (!trimmed) return;
    addForm(trimmed);
    setSelectedForms((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    setNewForm("");
  };

  const handleAddTool = () => {
    const trimmed = newTool.trim();
    if (!trimmed) return;
    addTool(trimmed);
    setSelectedTools((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    setNewTool("");
  };

  const handleAddPartner = () => {
    const trimmed = newPartner.trim();
    if (!trimmed) return;
    addPartner(trimmed);
    setSelectedPartners((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    setNewPartner("");
  };

  const handleRemoveForm = (f: string) => {
    removeForm(f);
    setSelectedForms((cur) => cur.filter((x) => x !== f));
    toast(t("record.formRemoved", f), "success");
  };

  const handleRemoveTool = (tool: string) => {
    removeTool(tool);
    setSelectedTools((cur) => cur.filter((x) => x !== tool));
    toast(t("record.toolRemoved", tool), "success");
  };

  /** 從對象庫移除（既有紀錄保留原本的名字），並取消這次的選取 */
  const handleRemovePartner = (p: string) => {
    removePartner(p);
    setSelectedPartners((cur) => cur.filter((x) => x !== p));
    toast(t("record.partnerRemoved", p), "success");
  };

  const handleRemoveAct = (a: string) => {
    removeAct(a);
    setSelectedActs((cur) => cur.filter((x) => x !== a));
    toast(t("record.actRemoved", a), "success");
  };

  const handleAddAct = () => {
    const trimmed = newAct.trim();
    if (!trimmed) return;
    addAct(trimmed);
    setSelectedActs((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    setNewAct("");
  };

  const handleSavePreset = () => {
    const name = presetName.trim();
    if (!name) return;
    if (selectedForms.length === 0 && selectedTools.length === 0) {
      toast(t("timerStart.needAtLeastOne"), "warn");
      return;
    }
    addPreset(name, selectedForms, selectedTools);
    toast(t("record.presetSaved", name), "success");
    setPresetName("");
    setShowSavePreset(false);
  };

  const handleSubmit = () => {
    const ts = fromDatetimeLocalValue(when);
    if (!ts || Number.isNaN(ts)) {
      toast(t("record.timeInvalid"), "warn");
      return;
    }
    if (isFuture(ts)) {
      toast(t("record.timeInFuture"), "warn");
      return;
    }
    const dur = Math.max(0, Math.round(duration * 60) / 60); // 保留到秒精度
    const isPartner = kind === "partner";
    // RecordForm = 手動補錄表單 → isTimerEntry 固定 false
    // 自慰紀錄不帶對象 / 行為；親熱紀錄不帶刺激形式（道具兩者共用）
    const payload = {
      timestamp: ts,
      kind,
      duration: dur,
      forms: isPartner ? [] : selectedForms,
      tools: selectedTools,
      partners: isPartner ? selectedPartners : [],
      acts: isPartner ? selectedActs : [],
      note: note.trim() || undefined,
      // 編輯舊紀錄（未記錄次數）且維持 0 時，保持「未記錄」
      orgasms: editing && editing.orgasms === undefined && orgasms === 0 ? undefined : orgasms,
      isTimerEntry: false,
    };
    if (editing) {
      // 編輯時不修改 isTimerEntry（保留原始來源標記）
      const { isTimerEntry: _keepSource, ...patch } = payload;
      updateRecord(editing.id, patch);
      toast(t("record.updated"), "success");
    } else {
      addRecord(payload);
      toast(t("record.manualSaved"), "success");
    }
    onDone();
  };

  const isPartner = kind === "partner";
  // 編輯舊紀錄時，已從選項庫移除的項目仍要顯示，才看得到也取消得掉
  const withSelected = (library: string[], selected: string[]) => [
    ...library,
    ...selected.filter((v) => !library.includes(v)),
  ];
  const partnerItems = withSelected(partners, selectedPartners);
  const formItems = withSelected(forms, selectedForms);
  const toolItems = withSelected(tools, selectedTools);
  const actItems = withSelected(acts, selectedActs);
  // 預設組合只適用於自慰紀錄（形式 + 道具）
  const hasSelection = !isPartner && (selectedForms.length > 0 || selectedTools.length > 0);

  return (
    <div className="surface animate-riseIn p-5">
      <div className="mb-5 flex items-center justify-between">
        <h3 className="font-display text-xl text-cream">{editing ? t("record.editEntry") : t("record.newEntry")}</h3>
        <button onClick={onCancel} className="btn-ghost -mr-2 py-1.5">
          {t("common.cancel")}
        </button>
      </div>

      {/* 類型 */}
      <Field label={t("recordKind.label")}>
        <KindSwitch value={kind} onChange={setKind} />
      </Field>

      {/* 時間 */}
      <Field label={t("record.time")} htmlFor="rf-when">
        <input
          id="rf-when"
          type="datetime-local"
          value={when}
          max={toDatetimeLocalValue(Date.now())}
          onChange={(e) => setWhen(e.target.value)}
          className="field-input [color-scheme:dark]"
        />
      </Field>

      {/* 時長 */}
      <Field label={t("record.duration")} htmlFor="rf-duration">
        <div className="mb-2.5 flex items-center gap-2">
          <input
            id="rf-duration"
            type="number"
            inputMode="decimal"
            min={0}
            step={0.1}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className="field-input w-28 text-center font-mono text-lg"
          />
          <span className="text-sm text-muted">{t("record.minutes")}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_DURATIONS.map((d) => (
            <button
              key={d}
              onClick={() => setDuration(d)}
              aria-pressed={duration === d}
              className={cn("chip px-3 py-1 text-xs", duration === d && "chip-active")}
            >
              {d}{t("record.minuteShort")}
            </button>
          ))}
        </div>
      </Field>

      {/* 高潮次數 */}
      <Field label={t("record.orgasms")}>
        <OrgasmStepper value={orgasms} onChange={setOrgasms} />
      </Field>

      {/* 親熱：對象與行為 */}
      {isPartner && (
        <>
          <Field label={t("record.partners")}>
            {partnerItems.length === 0 && (
              <p className="mb-2 text-xs text-muted">{t("record.partnersEmpty")}</p>
            )}
            <ChipPicker
              items={partnerItems}
              selected={selectedPartners}
              onToggle={togglePartner}
              onRemove={handleRemovePartner}
              removeLabel={(p) => t("record.removePartner", p)}
            />
            <AddInline
              value={newPartner}
              onChange={setNewPartner}
              onAdd={handleAddPartner}
              placeholder={t("record.addPartner")}
            />
          </Field>

          <Field label={t("record.acts")}>
            <ChipPicker
              items={actItems}
              selected={selectedActs}
              onToggle={toggleAct}
              onRemove={handleRemoveAct}
              removeLabel={(a) => t("record.removeAct", a)}
            />
            <AddInline
              value={newAct}
              onChange={setNewAct}
              onAdd={handleAddAct}
              placeholder={t("record.addAct")}
            />
          </Field>
        </>
      )}

      {/* 預設快捷欄 */}
      {!isPartner && presets.length > 0 && (
        <Field label={t("record.quickCombo")}>
          <div className="mb-2 flex flex-wrap gap-2">
            {presets.map((p) =>
              editingPresets ? (
                <button
                  key={p.id}
                  onClick={() => {
                    removePreset(p.id);
                    toast(t("record.presetDeleted", p.name), "success");
                    if (presets.length <= 1) setEditingPresets(false);
                  }}
                  className="flex items-center gap-1.5 rounded-full border border-red-400/40 py-1.5 pl-3 pr-2 text-xs text-red-200 transition-colors hover:border-red-400/70 hover:bg-red-500/15"
                  title={`${t("common.delete")} ${p.name}`}
                  aria-label={`${t("common.delete")} ${p.name}`}
                >
                  <Sparkles size={12} />
                  {p.name}
                  <X size={12} className="text-red-300" />
                </button>
              ) : (
                <button
                  key={p.id}
                  onClick={() => applyPreset(p.id)}
                  className="flex items-center gap-1.5 rounded-full border border-amber/30 bg-amber/[0.08] px-3 py-1.5 text-xs text-amber-glow transition-colors hover:bg-amber/[0.18]"
                >
                  <Sparkles size={12} />
                  {p.name}
                </button>
              ),
            )}
            <EditToggle editing={editingPresets} onChange={setEditingPresets} className="px-3 py-1.5 text-xs" />
          </div>
        </Field>
      )}

      {/* 刺激形式（僅自慰） */}
      {!isPartner && (
        <Field label={t("record.forms")}>
          <ChipPicker
            items={formItems}
            selected={selectedForms}
            onToggle={toggleForm}
            onRemove={handleRemoveForm}
            removeLabel={(f) => t("record.removeForm", f)}
          />
          <AddInline
            value={newForm}
            onChange={setNewForm}
            onAdd={handleAddForm}
            placeholder={t("record.addCustomForm")}
          />
        </Field>
      )}

      {/* 輔助道具 */}
      <Field label={t("record.tools")}>
        <ChipPicker
          items={toolItems}
          selected={selectedTools}
          onToggle={toggleTool}
          onRemove={handleRemoveTool}
          removeLabel={(tool) => t("record.removeTool", tool)}
        />
        <AddInline
          value={newTool}
          onChange={setNewTool}
          onAdd={handleAddTool}
          placeholder={t("record.addCustomTool")}
        />
      </Field>

      {/* 儲存目前選擇為預設 */}
      {hasSelection && (
        <div className="-mt-2 mb-5">
          {showSavePreset ? (
            <div className="flex items-center gap-2">
              <input
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder={t("record.presetName")}
                className="field-input flex-1 py-2"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSavePreset();
                  if (e.key === "Escape") setShowSavePreset(false);
                }}
                autoFocus
              />
              <button onClick={handleSavePreset} className="btn bg-amber px-4 py-2 text-ink-950">
                {t("common.save")}
              </button>
              <button
                onClick={() => {
                  setShowSavePreset(false);
                  setPresetName("");
                }}
                className="btn-ghost px-2"
              >
                {t("common.cancel")}
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowSavePreset(true)}
              className="flex items-center gap-1 text-xs text-amber-dim transition-colors hover:text-amber-glow"
            >
              <Plus size={12} />
              {t("record.savePreset")}
            </button>
          )}
        </div>
      )}

      {/* 備註 */}
      <Field label={t("record.note")} htmlFor="rf-note">
        <textarea
          id="rf-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder={t("record.notePlaceholder")}
          className="field-input resize-none"
        />
      </Field>

      <button onClick={handleSubmit} className="btn-primary mt-2 w-full text-base">
        {editing ? <Check size={18} strokeWidth={2.2} /> : <Plus size={18} strokeWidth={2.2} />}
        {editing ? t("record.saveChanges") : t("record.submit")}
      </button>
    </div>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <label htmlFor={htmlFor} className="label-eyebrow mb-2 block">{label}</label>
      {children}
    </div>
  );
}
