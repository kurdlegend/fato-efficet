"use client";

import React, { useState } from "react";
import { Download, Globe, ImagePlus, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import type { StudioMessages } from "@/lib/i18n/ckb";
import type { Locale } from "@/types/studio";

interface StudioTopBarProps {
  t: StudioMessages;
  locale: Locale;
  hasPhotos: boolean;
  photoCount: number;
  onToggleLocale: () => void;
  onAddPhotosClick: () => void;
  onOpenExport: () => void;
  onClearAll: () => void;
}

export function StudioTopBar({
  t,
  locale,
  hasPhotos,
  photoCount,
  onToggleLocale,
  onAddPhotosClick,
  onOpenExport,
  onClearAll,
}: StudioTopBarProps) {
  const [showPrivacyInfo, setShowPrivacyInfo] = useState(false);

  return (
    <header className="relative z-30 border-b border-zinc-800/80 bg-[#0d1016]/95 backdrop-blur-md">
      <div className="px-3 sm:px-5 h-14 flex items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400/25 to-amber-600/10 border border-amber-400/40 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-zinc-100 truncate">
              {t.brand.name}
            </div>
            <div className="text-[11px] text-zinc-400 truncate hidden sm:block">
              {t.brand.tagline}
            </div>
          </div>
        </div>

        {/* Privacy & Free Badge */}
        <div className="relative hidden md:flex items-center">
          <button
            type="button"
            onClick={() => setShowPrivacyInfo((v) => !v)}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/15 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{t.privacy.badge}</span>
          </button>

          {showPrivacyInfo && (
            <div className="absolute top-11 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 w-80 p-3.5 rounded-xl bg-zinc-900 border border-zinc-700/80 shadow-2xl text-xs text-zinc-300 space-y-1.5 z-50">
              <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                {t.privacy.tooltipTitle}
              </div>
              <p className="leading-relaxed text-zinc-400">{t.privacy.tooltipBody}</p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLocale}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 transition-colors cursor-pointer"
            title={locale === "ckb" ? "Switch to English" : "گۆڕین بۆ کوردی سۆرانی"}
          >
            <Globe className="w-3.5 h-3.5 text-zinc-400" />
            <span>{t.actions.switchLang}</span>
          </button>

          <button
            type="button"
            onClick={onAddPhotosClick}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-100 border border-zinc-700/80 transition-colors cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">{t.actions.addPhotos}</span>
          </button>

          {hasPhotos && (
            <>
              {photoCount > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  title={t.actions.clearMemory}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={onOpenExport}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-zinc-950 transition-colors cursor-pointer shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.actions.exportCurrent}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mobile privacy ribbon */}
      <div className="md:hidden px-3 py-1 bg-emerald-500/10 border-t border-emerald-500/20 flex items-center justify-center gap-1.5 text-[11px] text-emerald-300">
        <ShieldCheck className="w-3 h-3 shrink-0" />
        <span>{t.privacy.badge}</span>
      </div>
    </header>
  );
}
