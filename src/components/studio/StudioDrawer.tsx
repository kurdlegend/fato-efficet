"use client";

import React from "react";
import {
  Eraser,
  FlipHorizontal,
  Layers,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
  Wand2,
} from "lucide-react";
import { HistogramWidget } from "./HistogramWidget";
import { PresetStrip } from "./PresetStrip";
import { StudioSlider } from "@/components/ui/StudioSlider";
import {
  CROP_ASPECT_RATIOS,
  DEFAULT_TRANSFORM,
} from "@/lib/image/presets";
import {
  getCroppedOutputDimensions,
  getRotatedDimensions,
} from "@/lib/image/transformCanvas";
import type { StudioMessages } from "@/lib/i18n/ckb";
import type {
  CropAspectId,
  GradePresetId,
  GradeSettings,
  NaturalnessSettings,
  StudioPhotoJob,
  StudioToolTab,
  TransformSettings,
} from "@/types/studio";

interface StudioDrawerProps {
  t: StudioMessages;
  activeTab: StudioToolTab;
  job: StudioPhotoJob;
  totalPhotos: number;
  healToolActive: boolean;
  healBrushSize: number;
  onToggleHealTool: () => void;
  onChangeHealBrushSize: (px: number) => void;
  onUndoHealSpot: () => void;
  onClearHealSpots: () => void;
  onChangeNaturalness: (next: NaturalnessSettings, triggerReprocess: boolean) => void;
  onChangeGrade: (next: GradeSettings, recordHistory?: boolean) => void;
  onSelectPreset: (presetId: GradePresetId) => void;
  onChangeTransform: (next: TransformSettings) => void;
  onResetCurrent: () => void;
  onApplyGradeToAll: () => void;
  onEnhanceAll: () => void;
}

const ASPECT_OPTIONS: CropAspectId[] = ["free", "1:1", "4:5", "3:4", "9:16", "16:9"];

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function StudioDrawer({
  t,
  activeTab,
  job,
  totalPhotos,
  healToolActive,
  healBrushSize,
  onToggleHealTool,
  onChangeHealBrushSize,
  onUndoHealSpot,
  onClearHealSpots,
  onChangeNaturalness,
  onChangeGrade,
  onSelectPreset,
  onChangeTransform,
  onResetCurrent,
  onApplyGradeToAll,
  onEnhanceAll,
}: StudioDrawerProps) {
  const { naturalnessConfig: nat, grade, transform, healSpots } = job;
  const activeSourceUrl =
    (nat.enabled || healSpots.length > 0) && job.enhancedUrl
      ? job.enhancedUrl
      : job.originalUrl;

  const updateGrade = <K extends keyof GradeSettings>(
    key: K,
    value: GradeSettings[K],
    recordHistory = false,
  ) => {
    onChangeGrade({ ...grade, [key]: value }, recordHistory);
  };

  const handleAspectSelect = (aspect: CropAspectId) => {
    const targetRatio = CROP_ASPECT_RATIOS[aspect];
    if (!targetRatio) {
      onChangeTransform({ ...transform, aspect: "free" });
      return;
    }
    const rot = getRotatedDimensions(job.width, job.height, transform.rotate90);
    const rotAspect = rot.width / Math.max(1, rot.height);
    const ratioNorm = targetRatio / rotAspect;

    let w = 1;
    let h = 1;
    if (ratioNorm >= 1) {
      w = 1;
      h = Math.min(1, 1 / ratioNorm);
    } else {
      h = 1;
      w = Math.min(1, ratioNorm);
    }
    onChangeTransform({
      ...transform,
      aspect,
      crop: {
        x: (1 - w) / 2,
        y: (1 - h) / 2,
        w,
        h,
      },
    });
  };

  const handleRotate90 = () => {
    const nextRot = ((transform.rotate90 + 90) % 360) as 0 | 90 | 180 | 270;
    onChangeTransform({
      ...transform,
      rotate90: nextRot,
      aspect: "free",
      crop: { x: 0, y: 0, w: 1, h: 1 },
    });
  };

  const outputDims = getCroppedOutputDimensions(job.width, job.height, transform);
  const megapixels = ((outputDims.width * outputDims.height) / 1_000_000).toFixed(1);

  return (
    <aside className="order-2 lg:order-none w-full lg:w-[328px] xl:w-[344px] shrink-0 bg-[#0e1219] border-t lg:border-t-0 lg:border-e border-white/[0.07] flex flex-col max-h-[38vh] lg:max-h-none z-10">
      {/* Drawer Header */}
      <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between bg-[#0b0e14]/70">
        <h2 className="text-xs font-semibold tracking-wide text-zinc-100">
          {t.rail[activeTab]}
        </h2>
        <button
          type="button"
          onClick={onResetCurrent}
          className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-amber-300 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{t.actions.resetAll}</span>
        </button>
      </div>

      {/* Scrollable Contextual Controls */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {activeTab === "enhance" && (
          <>
            <div className="p-3.5 rounded-xl bg-[#090c11] border border-white/[0.07] space-y-2.5">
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
              className={`space-y-4 transition-opacity ${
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

            {/* Interactive Spot Heal Blemish Tool */}
            <div className="border-t border-white/[0.07] pt-4 space-y-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Eraser className="w-3.5 h-3.5 text-amber-300" />
                  <span>{t.controls.spotHealTitle}</span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  {t.controls.spotHealDesc}
                </p>
              </div>

              <button
                type="button"
                onClick={onToggleHealTool}
                className={`w-full py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  healToolActive
                    ? "bg-amber-400 text-zinc-950 border-amber-300 shadow-lg shadow-amber-500/15"
                    : "bg-[#090c11] hover:bg-zinc-900 text-zinc-200 border-white/[0.08]"
                }`}
              >
                {healToolActive
                  ? t.controls.spotHealActive
                  : t.controls.spotHealEnable}
              </button>

              <StudioSlider
                label={t.controls.spotHealRadius}
                value={healBrushSize}
                min={10}
                max={56}
                defaultValue={22}
                unit="px"
                onChange={onChangeHealBrushSize}
              />

              {healSpots.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onUndoHealSpot}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[11px] bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-white/[0.08] cursor-pointer"
                  >
                    <Undo2 className="w-3 h-3" />
                    <span>{t.controls.spotHealUndo}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClearHealSpots}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[11px] bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 border border-rose-500/25 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>
                      {t.controls.spotHealClear.replace("{n}", String(healSpots.length))}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === "presets" && (
          <div className="space-y-3">
            <div>
              <div className="text-xs font-semibold text-zinc-200">
                {t.controls.presetsHeading}
              </div>
              <p className="text-[11px] text-zinc-500 mt-0.5">{t.controls.presetsSub}</p>
            </div>
            <PresetStrip
              t={t}
              sourceUrl={activeSourceUrl}
              activePreset={grade.preset}
              onSelectPreset={onSelectPreset}
            />
          </div>
        )}

        {activeTab === "adjust" && (
          <div className="space-y-5">
            <div className="space-y-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/80">
                {t.controls.lightGroup}
              </div>
              <StudioSlider
                label={t.controls.exposure}
                value={grade.exposure}
                min={-100}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGrade("exposure", v, false)}
                onCommit={(v) => updateGrade("exposure", v, true)}
              />
              <StudioSlider
                label={t.controls.contrast}
                value={grade.contrast}
                min={-100}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGrade("contrast", v, false)}
                onCommit={(v) => updateGrade("contrast", v, true)}
              />
              <StudioSlider
                label={t.controls.shadows}
                value={grade.shadows}
                min={-100}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGrade("shadows", v, false)}
                onCommit={(v) => updateGrade("shadows", v, true)}
              />
              <StudioSlider
                label={t.controls.highlights}
                value={grade.highlights}
                min={-100}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGrade("highlights", v, false)}
                onCommit={(v) => updateGrade("highlights", v, true)}
              />
              <StudioSlider
                label={t.controls.fade}
                value={grade.fade}
                min={0}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGrade("fade", v, false)}
                onCommit={(v) => updateGrade("fade", v, true)}
              />
            </div>

            <div className="border-t border-white/[0.07] pt-4 space-y-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/80">
                {t.controls.colorGroup}
              </div>
              <StudioSlider
                label={t.controls.warmth}
                value={grade.warmth}
                min={-100}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGrade("warmth", v, false)}
                onCommit={(v) => updateGrade("warmth", v, true)}
              />
              <StudioSlider
                label={t.controls.tint}
                value={grade.tint}
                min={-100}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGrade("tint", v, false)}
                onCommit={(v) => updateGrade("tint", v, true)}
              />
              <StudioSlider
                label={t.controls.vibrance}
                value={grade.vibrance}
                min={-100}
                max={100}
                defaultValue={8}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGrade("vibrance", v, false)}
                onCommit={(v) => updateGrade("vibrance", v, true)}
              />
              <StudioSlider
                label={t.controls.saturation}
                value={grade.saturation}
                min={-100}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGrade("saturation", v, false)}
                onCommit={(v) => updateGrade("saturation", v, true)}
              />
            </div>

            <div className="border-t border-white/[0.07] pt-4 space-y-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/80">
                {t.controls.opticsGroup}
              </div>
              <StudioSlider
                label={t.controls.sharpness}
                value={grade.sharpness}
                min={0}
                max={100}
                defaultValue={12}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGrade("sharpness", v, false)}
                onCommit={(v) => updateGrade("sharpness", v, true)}
              />
              <StudioSlider
                label={t.controls.vignette}
                value={grade.vignette}
                min={0}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGrade("vignette", v, false)}
                onCommit={(v) => updateGrade("vignette", v, true)}
              />
              <StudioSlider
                label={t.controls.grain}
                value={grade.grain}
                min={0}
                max={100}
                defaultValue={0}
                resetTitle={t.controls.doubleClickReset}
                onChange={(v) => updateGrade("grain", v, false)}
                onCommit={(v) => updateGrade("grain", v, true)}
              />
            </div>
          </div>
        )}

        {activeTab === "crop" && (
          <div className="space-y-4">
            <div className="text-xs font-semibold text-zinc-200">{t.crop.heading}</div>
            <div className="grid grid-cols-3 gap-2">
              {ASPECT_OPTIONS.map((aspect) => {
                const isActive = transform.aspect === aspect;
                return (
                  <button
                    key={aspect}
                    type="button"
                    onClick={() => handleAspectSelect(aspect)}
                    className={`py-2 px-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                      isActive
                        ? "bg-amber-400/15 border-amber-400 text-amber-200"
                        : "bg-[#090c11] border-white/[0.08] text-zinc-300 hover:border-white/25"
                    }`}
                  >
                    {aspect === "free" ? t.crop.aspectFree : aspect}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handleRotate90}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-medium bg-[#090c11] hover:bg-zinc-900 text-zinc-200 border border-white/[0.08] cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5 text-amber-300" />
                <span>{t.crop.rotate90}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onChangeTransform({ ...transform, flipH: !transform.flipH })
                }
                className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                  transform.flipH
                    ? "bg-amber-400/15 border-amber-400 text-amber-200"
                    : "bg-[#090c11] hover:bg-zinc-900 text-zinc-200 border-white/[0.08]"
                }`}
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
                <span>{t.crop.flipH}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => onChangeTransform({ ...DEFAULT_TRANSFORM })}
              className="w-full py-2 px-3 rounded-xl text-xs text-zinc-400 hover:text-zinc-100 bg-zinc-900/60 hover:bg-zinc-900 border border-white/[0.06] cursor-pointer"
            >
              {t.crop.resetCrop}
            </button>

            <p className="text-[11px] text-zinc-400 leading-relaxed bg-[#090c11] p-3 rounded-xl border border-white/[0.06]">
              {t.crop.guideHint}
            </p>
          </div>
        )}

        {activeTab === "batch" && (
          <div className="space-y-4">
            <HistogramWidget
              title={t.batchInfo.histogramTitle}
              sourceUrl={activeSourceUrl}
              grade={grade}
              transform={transform}
            />

            <div className="rounded-xl bg-[#090c11] border border-white/[0.07] p-3.5 space-y-2.5 text-xs">
              <div className="font-semibold text-zinc-200">{t.batchInfo.fileMetaTitle}</div>
              <div className="flex items-center justify-between text-zinc-400">
                <span>{t.batchInfo.dimensions}</span>
                <span dir="ltr" className="font-mono text-zinc-200">
                  {outputDims.width} × {outputDims.height} px
                </span>
              </div>
              <div className="flex items-center justify-between text-zinc-400">
                <span>{t.batchInfo.megapixels}</span>
                <span dir="ltr" className="font-mono text-zinc-200">
                  {megapixels} MP
                </span>
              </div>
              <div className="flex items-center justify-between text-zinc-400">
                <span>{t.batchInfo.fileSize}</span>
                <span dir="ltr" className="font-mono text-zinc-200">
                  {formatFileSize(job.fileSize)}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[#090c11] border border-white/[0.07] p-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-zinc-200">
                {t.batchInfo.batchActionsTitle}
              </div>

              {totalPhotos > 1 ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={onEnhanceAll}
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-medium bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 border border-amber-400/35 cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>{t.actions.enhanceAll}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onApplyGradeToAll}
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-white/[0.08] cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>{t.actions.applyGradeToAll}</span>
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  {t.batchInfo.batchOnlyHint}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
