"use client";

import React, { useState } from "react";
import { Layers, Palette, RotateCcw, Sparkles, Wand2 } from "lucide-react";
import { PresetStrip } from "./PresetStrip";
import { StudioSlider } from "@/components/ui/StudioSlider";
import type { StudioMessages } from "@/lib/i18n/ckb";
import type {
  GradePresetId,
  GradeSettings,
  NaturalnessSettings,
  StudioPhotoJob,
} from "@/types/studio";

interface ControlPanelProps {
  t: StudioMessages;
  job: StudioPhotoJob;
  totalPhotos: number;
  onChangeNaturalness: (next: NaturalnessSettings, triggerReprocess: boolean) => void;
  onChangeGrade: (next: GradeSettings) => void;
  onSelectPreset: (presetId: GradePresetId) => void;
  onResetCurrent: () => void;
  onApplyGradeToAll: () => void;
  onEnhanceAll: () => void;
}

export function ControlPanel({
  t,
  job,
  totalPhotos,
  onChangeNaturalness,
  onChangeGrade,
  onSelectPreset,
  onResetCurrent,
  onApplyGradeToAll,
  onEnhanceAll,
}: ControlPanelProps) {
  const [activeTab, setActiveTab] = useState<"natural" | "color">("natural");
  const { naturalnessConfig: nat, grade } = job;

  const updateGradeField = <K extends keyof GradeSettings>(
    key: K,
    value: GradeSettings[K],
  ) => {
    onChangeGrade({
      ...grade,
      [key]: value,
    });
  };

  return (
    <aside className="w-full lg:w-88 xl:w-96 shrink-0 border-t lg:border-t-0 lg:border-s border-zinc-800/80 bg-[#0d1016] flex flex-col max-h-[46vh] lg:max-h-none">
      {/* Mode Tabs */}
      <div className="p-2.5 border-b border-zinc-800/80 grid grid-cols-2 gap-1.5 bg-[#0b0d12]">
        <button
          type="button"
          onClick={() => setActiveTab("natural")}
          className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "natural"
              ? "bg-zinc-800/95 text-amber-200 border border-amber-400/30 shadow-sm"
              : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{t.controls.naturalTab}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("color")}
          className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "color"
              ? "bg-zinc-800/95 text-amber-200 border border-amber-400/30 shadow-sm"
              : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>{t.controls.colorTab}</span>
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {activeTab === "natural" ? (
          <>
            {/* Master Natural Portrait Toggle */}
            <div className="p-3.5 rounded-xl bg-zinc-900/75 border border-zinc-800/90 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-zinc-100">
                  {t.controls.enableNaturalEnhance}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={nat.enabled}
                  onClick={() =>
                    onChangeNaturalness({ ...nat, enabled: !nat.enabled }, true)
                  }
                  className={`relative w-10 h-5.5 rounded-full transition-colors cursor-pointer shrink-0 ${
                    nat.enabled ? "bg-amber-400" : "bg-zinc-700"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-4.5 h-4.5 rounded-full bg-zinc-950 transition-transform ${
                      nat.enabled
                        ? "ltr:translate-x-4.5 rtl:-translate-x-4.5 start-0.5"
                        : "start-0.5"
                    }`}
                  />
                </button>
              </div>
              <p className="text-[11px] leading-relaxed text-zinc-400">
                {t.controls.naturalEnhanceDesc}
              </p>
            </div>

            <div
              className={`space-y-5 transition-opacity ${
                nat.enabled ? "opacity-100" : "opacity-45 pointer-events-none"
              }`}
            >
              <StudioSlider
                label={t.controls.naturalnessLabel}
                value={nat.naturalness}
                min={0}
                max={100}
                defaultValue={82}
                unit="%"
                hintLeft={t.controls.naturalnessLow}
                hintRight={t.controls.naturalnessHigh}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) =>
                  onChangeNaturalness({ ...nat, naturalness: v }, false)
                }
                onCommit={(v) =>
                  onChangeNaturalness({ ...nat, naturalness: v }, true)
                }
              />

              <StudioSlider
                label={t.controls.lightingBalanceLabel}
                value={nat.lightingBalance}
                min={0}
                max={100}
                defaultValue={42}
                unit="%"
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) =>
                  onChangeNaturalness({ ...nat, lightingBalance: v }, false)
                }
                onCommit={(v) =>
                  onChangeNaturalness({ ...nat, lightingBalance: v }, true)
                }
              />

              <StudioSlider
                label={t.controls.clarityLabel}
                value={nat.clarity}
                min={0}
                max={100}
                defaultValue={34}
                unit="%"
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) =>
                  onChangeNaturalness({ ...nat, clarity: v }, false)
                }
                onCommit={(v) =>
                  onChangeNaturalness({ ...nat, clarity: v }, true)
                }
              />
            </div>
          </>
        ) : (
          <>
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-zinc-300">
                {t.controls.presetsHeading}
              </div>
              <PresetStrip
                t={t}
                activePreset={grade.preset}
                onSelectPreset={onSelectPreset}
              />
            </div>

            <div className="border-t border-zinc-800/80 pt-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-300">
                  {t.controls.fineTuneHeading}
                </span>
                <span className="text-[10px] text-zinc-500">
                  {t.controls.doubleClickReset}
                </span>
              </div>

              <StudioSlider
                label={t.controls.exposure}
                value={grade.exposure}
                min={-100}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGradeField("exposure", v)}
              />
              <StudioSlider
                label={t.controls.contrast}
                value={grade.contrast}
                min={-100}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGradeField("contrast", v)}
              />
              <StudioSlider
                label={t.controls.warmth}
                value={grade.warmth}
                min={-100}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGradeField("warmth", v)}
              />
              <StudioSlider
                label={t.controls.saturation}
                value={grade.saturation}
                min={-100}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGradeField("saturation", v)}
              />
              <StudioSlider
                label={t.controls.shadows}
                value={grade.shadows}
                min={-100}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGradeField("shadows", v)}
              />
              <StudioSlider
                label={t.controls.highlights}
                value={grade.highlights}
                min={-100}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGradeField("highlights", v)}
              />
              <StudioSlider
                label={t.controls.sharpness}
                value={grade.sharpness}
                min={0}
                max={100}
                defaultValue={12}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGradeField("sharpness", v)}
              />
            </div>
          </>
        )}
      </div>

      {/* Footer Batch & Reset Actions */}
      <div className="p-3 border-t border-zinc-800/80 bg-[#0b0d12] space-y-2">
        {totalPhotos > 1 && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onEnhanceAll}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-[11px] font-medium bg-zinc-900 hover:bg-zinc-800 text-amber-200 border border-amber-400/25 transition-colors cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span className="truncate">{t.actions.enhanceAll}</span>
            </button>
            <button
              type="button"
              onClick={onApplyGradeToAll}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-[11px] font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 transition-colors cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="truncate">{t.actions.applyGradeToAll}</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onResetCurrent}
          className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 bg-zinc-900/70 hover:bg-zinc-900 border border-zinc-800/80 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t.actions.resetAll}</span>
        </button>
      </div>
    </aside>
  );
}
