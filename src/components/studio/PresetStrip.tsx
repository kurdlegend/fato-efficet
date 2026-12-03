"use client";

import React from "react";
import { PRESET_LIST } from "@/lib/image/presets";
import type { StudioMessages } from "@/lib/i18n/ckb";
import type { GradePresetId } from "@/types/studio";

interface PresetStripProps {
  t: StudioMessages;
  activePreset: GradePresetId;
  onSelectPreset: (presetId: GradePresetId) => void;
}

export function PresetStrip({ t, activePreset, onSelectPreset }: PresetStripProps) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {PRESET_LIST.map((preset) => {
        const isActive = preset.id === activePreset;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelectPreset(preset.id)}
            className={`group rounded-xl p-2 text-start border transition-all cursor-pointer ${
              isActive
                ? "bg-amber-400/12 border-amber-400/70 shadow-sm"
                : "bg-zinc-900/70 border-zinc-800/80 hover:border-zinc-700 hover:bg-zinc-900"
            }`}
          >
            <div
              className="w-full h-7 rounded-lg mb-1.5 border border-white/10"
              style={{ background: preset.swatchGradient }}
            />
            <div
              className={`text-[11px] font-medium truncate ${
                isActive ? "text-amber-200" : "text-zinc-300 group-hover:text-zinc-100"
              }`}
            >
              {t.presets[preset.id]}
            </div>
          </button>
        );
      })}
    </div>
  );
}
