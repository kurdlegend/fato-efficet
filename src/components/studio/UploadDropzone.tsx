"use client";

import React, { useState } from "react";
import { ImagePlus, Layers, Palette, ShieldCheck, Sparkles, Upload } from "lucide-react";
import type { StudioMessages } from "@/lib/i18n/ckb";

interface UploadDropzoneProps {
  t: StudioMessages;
  onSelectFiles: (files: FileList | File[]) => void;
  onBrowseClick: () => void;
}

export function UploadDropzone({
  t,
  onSelectFiles,
  onBrowseClick,
}: UploadDropzoneProps) {
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onSelectFiles(e.dataTransfer.files);
    }
  };

  return (
    <div
      className="relative flex-1 overflow-y-auto flex items-center justify-center p-4 sm:p-8"
      style={{
        backgroundImage:
          "radial-gradient(ellipse at top, rgba(245, 158, 11, 0.08), transparent 55%), radial-gradient(circle at 1px 1px, rgba(255,255,255,0.035) 1px, transparent 0)",
        backgroundSize: "100% 100%, 26px 26px",
      }}
    >
      <div className="w-full max-w-4xl space-y-6 my-auto">
        {/* Hero Dropzone Card */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={onBrowseClick}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") onBrowseClick();
          }}
          className={`relative rounded-3xl border-2 border-dashed p-7 sm:p-12 text-center transition-all cursor-pointer backdrop-blur-xl ${
            dragging
              ? "border-amber-400 bg-amber-400/10 scale-[1.01] shadow-2xl shadow-amber-500/10"
              : "border-white/[0.1] bg-[#0e121a]/90 hover:border-amber-400/50 hover:bg-[#111621]"
          }`}
        >
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-400/25 text-emerald-300 mb-5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t.dropzone.badge}</span>
          </div>

          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-300/20 via-amber-500/10 to-transparent border border-amber-400/35 flex items-center justify-center mb-5 shadow-lg shadow-amber-500/10">
            <ImagePlus className="w-8 h-8 text-amber-300" />
          </div>

          <h1 className="text-xl sm:text-2xl font-bold text-zinc-50 mb-3 tracking-tight">
            {t.dropzone.title}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-xl mx-auto leading-relaxed mb-7">
            {t.dropzone.subtitle}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-5">
            <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-300 to-amber-500 text-zinc-950 shadow-lg shadow-amber-500/20">
              <Upload className="w-4 h-4 stroke-[2.3]" />
              <span>{t.dropzone.browseBtn}</span>
            </span>
            <span className="text-xs text-zinc-400 bg-white/[0.04] border border-white/[0.08] px-3.5 py-2.5 rounded-xl">
              {t.dropzone.pasteHint}
            </span>
          </div>

          <div className="text-[11px] text-zinc-500">{t.dropzone.formats}</div>
        </div>

        {/* Pro Feature Trio */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#0e121a]/85 border border-white/[0.07] p-4 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-amber-400/10 border border-amber-400/25 flex items-center justify-center mb-2">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </div>
            <div className="text-xs font-semibold text-zinc-100">
              {t.dropzone.feat1Title}
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              {t.dropzone.feat1Desc}
            </p>
          </div>

          <div className="rounded-2xl bg-[#0e121a]/85 border border-white/[0.07] p-4 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-sky-400/10 border border-sky-400/25 flex items-center justify-center mb-2">
              <Palette className="w-4 h-4 text-sky-300" />
            </div>
            <div className="text-xs font-semibold text-zinc-100">
              {t.dropzone.feat2Title}
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              {t.dropzone.feat2Desc}
            </p>
          </div>

          <div className="rounded-2xl bg-[#0e121a]/85 border border-white/[0.07] p-4 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-400/10 border border-emerald-400/25 flex items-center justify-center mb-2">
              <Layers className="w-4 h-4 text-emerald-300" />
            </div>
            <div className="text-xs font-semibold text-zinc-100">
              {t.dropzone.feat3Title}
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              {t.dropzone.feat3Desc}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
