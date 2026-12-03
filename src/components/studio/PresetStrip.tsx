"use client";

import React, { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { createGradeFromPreset, PRESET_LIST } from "@/lib/image/presets";
import { renderGradeFallback2D, WebGLGradeRenderer } from "@/lib/image/webglGrade";
import type { StudioMessages } from "@/lib/i18n/ckb";
import type { GradePresetId } from "@/types/studio";

interface PresetStripProps {
  t: StudioMessages;
  sourceUrl: string;
  activePreset: GradePresetId;
  onSelectPreset: (presetId: GradePresetId) => void;
}

export function PresetStrip({
  t,
  sourceUrl,
  activePreset,
  onSelectPreset,
}: PresetStripProps) {
  const [thumbs, setThumbs] = useState<Partial<Record<GradePresetId, string>>>({});

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (cancelled) return;
      const scale = Math.min(1, 144 / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(48, Math.round(img.naturalWidth * scale));
      const h = Math.max(48, Math.round(img.naturalHeight * scale));

      const small = document.createElement("canvas");
      small.width = w;
      small.height = h;
      const sctx = small.getContext("2d");
      sctx?.drawImage(img, 0, 0, w, h);

      const off = document.createElement("canvas");
      const renderer = new WebGLGradeRenderer(off);
      const useWebgl = renderer.isSupported();
      if (useWebgl) {
        renderer.setSource(small, w, h);
      }

      const generated: Partial<Record<GradePresetId, string>> = {};
      for (const preset of PRESET_LIST) {
        const grade = createGradeFromPreset(preset.id);
        if (useWebgl) {
          renderer.render(grade);
        } else {
          renderGradeFallback2D(off, small, grade);
        }
        generated[preset.id] = off.toDataURL("image/jpeg", 0.78);
      }
      renderer.dispose();

      if (!cancelled) {
        setThumbs(generated);
      }
    };
    img.src = sourceUrl;

    return () => {
      cancelled = true;
    };
  }, [sourceUrl]);

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {PRESET_LIST.map((preset) => {
        const isActive = preset.id === activePreset;
        const preview = thumbs[preset.id];
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelectPreset(preset.id)}
            className={`group relative rounded-xl overflow-hidden text-start border transition-all cursor-pointer bg-[#0a0d13] ${
              isActive
                ? "border-amber-400 ring-2 ring-amber-400/25 shadow-lg shadow-amber-500/10"
                : "border-white/[0.08] hover:border-white/25"
            }`}
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-900">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={preview}
                  alt={t.presets[preset.id]}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div
                  className="w-full h-full"
                  style={{ background: preset.swatchGradient }}
                />
              )}

              {isActive && (
                <div className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-amber-400 text-zinc-950 flex items-center justify-center shadow">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
              )}
            </div>

            <div className="px-2.5 py-2 flex items-center justify-between gap-1.5">
              <span
                className={`text-[11px] font-medium truncate ${
                  isActive ? "text-amber-200" : "text-zinc-300 group-hover:text-white"
                }`}
              >
                {t.presets[preset.id]}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
