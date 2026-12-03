"use client";

import React from "react";

interface StudioSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  step?: number;
  unit?: string;
  hintLeft?: string;
  hintRight?: string;
  resetTitle?: string;
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
}

export function StudioSlider({
  label,
  value,
  min,
  max,
  defaultValue = 0,
  step = 1,
  unit = "",
  hintLeft,
  hintRight,
  resetTitle,
  onChange,
  onCommit,
}: StudioSliderProps) {
  const pct = ((value - min) / Math.max(1, max - min)) * 100;
  const zeroPct = ((defaultValue - min) / Math.max(1, max - min)) * 100;
  const isBipolar = min < 0 && max > 0;
  const fillStart = isBipolar ? Math.min(pct, zeroPct) : 0;
  const fillWidth = isBipolar ? Math.abs(pct - zeroPct) : pct;

  return (
    <div className="space-y-1.5 select-none">
      <div className="flex items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onDoubleClick={() => {
            onChange(defaultValue);
            onCommit?.(defaultValue);
          }}
          title={resetTitle}
          className="text-zinc-200 hover:text-amber-300 transition-colors text-start font-medium cursor-pointer"
        >
          {label}
        </button>
        <span
          dir="ltr"
          className="font-mono text-[11px] tabular-nums text-zinc-400 bg-zinc-900/90 px-1.5 py-0.5 rounded border border-zinc-800/80"
        >
          {value > 0 && isBipolar ? `+${value}` : value}
          {unit}
        </span>
      </div>

      <div className="relative flex items-center h-5" dir="ltr">
        <div className="w-full h-1.5 rounded-full bg-zinc-800/90 overflow-hidden relative">
          <div
            className="absolute top-0 bottom-0 bg-gradient-to-r from-amber-500 to-amber-300 rounded-full"
            style={{ left: `${fillStart}%`, width: `${fillWidth}%` }}
          />
        </div>
        {isBipolar && (
          <div
            className="absolute w-0.5 h-3 bg-zinc-500/70 pointer-events-none rounded-full"
            style={{ left: `${zeroPct}%`, transform: "translateX(-50%)" }}
          />
        )}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          onMouseUp={(e) => onCommit?.(Number((e.target as HTMLInputElement).value))}
          onTouchEnd={(e) => onCommit?.(Number((e.target as HTMLInputElement).value))}
          onKeyUp={(e) => onCommit?.(Number((e.target as HTMLInputElement).value))}
          onDoubleClick={() => {
            onChange(defaultValue);
            onCommit?.(defaultValue);
          }}
          className="studio-range absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          aria-label={label}
        />
        <div
          className="pointer-events-none absolute w-3.5 h-3.5 rounded-full bg-zinc-100 border-2 border-amber-400 shadow-md transition-transform"
          style={{ left: `${pct}%`, transform: "translateX(-50%)" }}
        />
      </div>

      {(hintLeft || hintRight) && (
        <div className="flex items-center justify-between text-[10px] text-zinc-500">
          <span>{hintLeft}</span>
          <span>{hintRight}</span>
        </div>
      )}
    </div>
  );
}
