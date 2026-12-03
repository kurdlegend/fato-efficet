"use client";

import React from "react";
import { Crop, Layers, Palette, SlidersHorizontal, Sparkles } from "lucide-react";
import type { StudioMessages } from "@/lib/i18n/ckb";
import type { StudioToolTab } from "@/types/studio";

interface StudioRailProps {
  t: StudioMessages;
  activeTab: StudioToolTab;
  onSelectTab: (tab: StudioToolTab) => void;
}

const RAIL_ITEMS: { id: StudioToolTab; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "enhance", icon: Sparkles },
  { id: "presets", icon: Palette },
  { id: "adjust", icon: SlidersHorizontal },
  { id: "crop", icon: Crop },
  { id: "batch", icon: Layers },
];

export function StudioRail({ t, activeTab, onSelectTab }: StudioRailProps) {
  return (
    <nav
      aria-label="Studio tools"
      className="order-3 lg:order-none shrink-0 bg-[#0b0e14] border-t lg:border-t-0 lg:border-e border-white/[0.07] flex lg:flex-col items-center justify-around lg:justify-start gap-1 lg:gap-2 px-2 py-1.5 lg:py-3 lg:w-[74px] z-20"
    >
      {RAIL_ITEMS.map(({ id, icon: Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectTab(id)}
            className={`group relative flex flex-col items-center justify-center gap-1 rounded-xl px-2.5 py-2 lg:w-[60px] lg:py-2.5 transition-all cursor-pointer ${
              isActive
                ? "bg-gradient-to-b from-amber-400/20 to-amber-500/5 text-amber-200 border border-amber-400/40 shadow-sm"
                : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent"
            }`}
          >
            {isActive && (
              <span className="hidden lg:block absolute start-0 top-2.5 bottom-2.5 w-0.5 rounded-full bg-amber-400" />
            )}
            <Icon
              className={`w-4 h-4 transition-transform ${
                isActive ? "text-amber-300 scale-105" : "group-hover:scale-105"
              }`}
            />
            <span className="text-[10px] font-medium leading-tight text-center line-clamp-1 max-w-[64px]">
              {t.rail[id]}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
