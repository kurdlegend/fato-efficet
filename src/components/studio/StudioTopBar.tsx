"use client";

import React, { useState } from "react";
import {
  Download,
  Globe,
  ImagePlus,
  Redo2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
} from "lucide-react";
import type { StudioMessages } from "@/lib/i18n/ckb";
import type { Locale } from "@/types/studio";

interface StudioTopBarProps {
  t: StudioMessages;
  locale: Locale;
  hasPhotos: boolean;
  photoName?: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onToggleLocale: () => void;
  onAddPhotosClick: () => void;
  onOpenExport: () => void;
  onClearAll: () => void;
}

export function StudioTopBar({
  t,
  locale,
  hasPhotos,
  photoName,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onToggleLocale,
  onAddPhotosClick,
  onOpenExport,
  onClearAll,
}: StudioTopBarProps) {
  const [showPrivacyInfo, setShowPrivacyInfo] = useState(false);

  return (
    <header className="relative z-30 border-b border-white/[0.07] bg-[#0b0e14]/95 backdrop-blur-xl">
      <div className="px-3 sm:px-4 h-13.5 flex items-center justify-between gap-2.5">
        {/* Brand + Active Document Pill */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 flex items-center justify-center shrink-0 shadow-md shadow-amber-500/15">
              <Sparkles className="w-4 h-4 text-zinc-950 stroke-[2.4]" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-zinc-100 truncate tracking-tight">
                {t.brand.name}
              </div>
              <div className="text-[10px] text-zinc-400 truncate hidden sm:block">
                {photoName || t.brand.tagline}
              </div>
            </div>
          </div>

          {hasPhotos && (
            <div className="hidden sm:flex items-center gap-1 ps-2 border-s border-white/[0.08]">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                title={t.actions.undo}
                className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                title={t.actions.redo}
                className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Center Privacy Trust Pill */}
        <div className="relative hidden lg:flex items-center">
          <button
            type="button"
            onClick={() => setShowPrivacyInfo((v) => !v)}
            className="flex items-center gap-1.5 text-[11px] font-medium px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/25 text-emerald-300 hover:bg-emerald-500/15 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{t.privacy.badge}</span>
          </button>

          {showPrivacyInfo && (
            <div className="absolute top-11 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 w-80 p-3.5 rounded-xl bg-[#121722] border border-white/[0.1] shadow-2xl text-xs text-zinc-300 space-y-1.5 z-50">
              <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                {t.privacy.tooltipTitle}
              </div>
              <p className="leading-relaxed text-zinc-400">{t.privacy.tooltipBody}</p>
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {hasPhotos && (
            <div className="flex sm:hidden items-center gap-0.5">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                aria-label={t.actions.undo}
                className="p-1.5 rounded-lg text-zinc-300 disabled:opacity-30"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                aria-label={t.actions.redo}
                className="p-1.5 rounded-lg text-zinc-300 disabled:opacity-30"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleLocale}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/[0.04] hover:bg-white/[0.08] text-zinc-200 border border-white/[0.08] transition-colors cursor-pointer"
            title={locale === "ckb" ? "Switch to English" : "گۆڕین بۆ کوردی سۆرانی"}
          >
            <Globe className="w-3.5 h-3.5 text-zinc-400" />
            <span>{t.actions.switchLang}</span>
          </button>

          <button
            type="button"
            onClick={onAddPhotosClick}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.1] text-zinc-100 border border-white/[0.1] transition-colors cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">{t.actions.addPhotos}</span>
          </button>

          {hasPhotos && (
            <>
              <button
                type="button"
                onClick={onClearAll}
                title={t.actions.clearMemory}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onOpenExport}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-zinc-950 transition-all cursor-pointer shadow-md shadow-amber-500/15"
              >
                <Download className="w-3.5 h-3.5 stroke-[2.4]" />
                <span>{t.actions.exportCurrent}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
