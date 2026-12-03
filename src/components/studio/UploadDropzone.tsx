"use client";

import React, { useState } from "react";
import { ImagePlus, ShieldCheck, Sparkles } from "lucide-react";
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
    <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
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
        className={`w-full max-w-2xl rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center transition-all cursor-pointer ${
          dragging
            ? "border-amber-400 bg-amber-400/10 scale-[1.01]"
            : "border-zinc-800 bg-[#0d1016]/80 hover:border-zinc-700 hover:bg-[#10141c]"
        }`}
      >
        <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400/20 to-zinc-800/40 border border-amber-400/30 flex items-center justify-center mb-5">
          <ImagePlus className="w-7 h-7 text-amber-300" />
        </div>

        <h1 className="text-lg sm:text-xl font-semibold text-zinc-100 mb-2">
          {t.dropzone.title}
        </h1>
        <p className="text-sm text-zinc-400 max-w-lg mx-auto leading-relaxed mb-6">
          {t.dropzone.subtitle}
        </p>

        <div className="inline-flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-400 bg-zinc-900/90 border border-zinc-800 px-4 py-2 rounded-full mb-4">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>{t.dropzone.formats}</span>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-emerald-300/90">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{t.dropzone.pasteHint}</span>
        </div>
      </div>
    </div>
  );
}
