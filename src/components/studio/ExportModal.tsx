"use client";

import React, { useState } from "react";
import { Download, Layers, X } from "lucide-react";
import { formatMsg } from "@/lib/i18n";
import type { StudioMessages } from "@/lib/i18n/ckb";
import type { ExportFormat, StudioPhotoJob } from "@/types/studio";

interface ExportModalProps {
  t: StudioMessages;
  job: StudioPhotoJob;
  totalPhotos: number;
  onClose: () => void;
  onExportOne: (format: ExportFormat, quality: number) => Promise<void>;
  onExportAll: (format: ExportFormat, quality: number) => Promise<void>;
}

export function ExportModal({
  t,
  job,
  totalPhotos,
  onClose,
  onExportOne,
  onExportAll,
}: ExportModalProps) {
  const [format, setFormat] = useState<ExportFormat>("image/jpeg");
  const [quality, setQuality] = useState(95);
  const [exporting, setExporting] = useState(false);

  const runExport = async (all: boolean) => {
    setExporting(true);
    try {
      if (all) {
        await onExportAll(format, quality / 100);
      } else {
        await onExportOne(format, quality / 100);
      }
      onClose();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#10141c] border border-zinc-800 shadow-2xl p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-100">
            {t.actions.exportModalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200">
          {formatMsg(t.export.resolutionNote, { w: job.width, h: job.height })}
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-zinc-300 block">
            {t.export.format}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "image/jpeg", label: "JPEG" },
                { id: "image/png", label: "PNG (Lossless)" },
                { id: "image/webp", label: "WebP" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFormat(opt.id)}
                className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  format === opt.id
                    ? "bg-amber-400/15 border-amber-400 text-amber-200"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {format !== "image/png" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 font-medium">{t.export.quality}</span>
              <span dir="ltr" className="font-mono text-zinc-400">
                {quality}%
              </span>
            </div>
            <input
              type="range"
              min={65}
              max={100}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <button
            type="button"
            disabled={exporting}
            onClick={() => runExport(false)}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-zinc-950 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{exporting ? t.export.exporting : t.actions.downloadNow}</span>
          </button>

          {totalPhotos > 1 && (
            <button
              type="button"
              disabled={exporting}
              onClick={() => runExport(true)}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 disabled:opacity-60 text-zinc-100 border border-zinc-700 transition-colors cursor-pointer"
            >
              <Layers className="w-4 h-4" />
              <span>{t.actions.exportAll}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
