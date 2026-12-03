"use client";

import React, { useRef } from "react";
import { CROP_ASPECT_RATIOS } from "@/lib/image/presets";
import type { CropAspectId, CropRect } from "@/types/studio";

interface CropOverlayProps {
  fitW: number;
  fitH: number;
  rotW: number;
  rotH: number;
  crop: CropRect;
  aspect: CropAspectId;
  onChangeCrop: (next: CropRect) => void;
}

type DragMode = "move" | "nw" | "ne" | "sw" | "se";

export function CropOverlay({
  fitW,
  fitH,
  rotW,
  rotH,
  crop,
  aspect,
  onChangeCrop,
}: CropOverlayProps) {
  const dragRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    startCrop: CropRect;
  } | null>(null);

  const minSize = 0.08;
  const targetRatio = CROP_ASPECT_RATIOS[aspect];
  const rotAspect = rotW / Math.max(1, rotH);
  const normRatio = targetRatio ? targetRatio / rotAspect : null;

  const beginDrag = (mode: DragMode, e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
    };
  };

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (!state) return;

    const dx = (e.clientX - state.startX) / Math.max(1, fitW);
    const dy = (e.clientY - state.startY) / Math.max(1, fitH);
    const s = state.startCrop;

    if (state.mode === "move") {
      onChangeCrop({
        x: Math.max(0, Math.min(1 - s.w, s.x + dx)),
        y: Math.max(0, Math.min(1 - s.h, s.y + dy)),
        w: s.w,
        h: s.h,
      });
      return;
    }

    let left = s.x;
    let right = s.x + s.w;
    let top = s.y;
    let bottom = s.y + s.h;

    if (state.mode === "nw" || state.mode === "sw") {
      left = Math.max(0, Math.min(right - minSize, s.x + dx));
    }
    if (state.mode === "ne" || state.mode === "se") {
      right = Math.min(1, Math.max(left + minSize, s.x + s.w + dx));
    }
    if (state.mode === "nw" || state.mode === "ne") {
      top = Math.max(0, Math.min(bottom - minSize, s.y + dy));
    }
    if (state.mode === "sw" || state.mode === "se") {
      bottom = Math.min(1, Math.max(top + minSize, s.y + s.h + dy));
    }

    let w = right - left;
    let h = bottom - top;

    if (normRatio) {
      // Anchor opposite corner and enforce normalized aspect ratio (w / h = normRatio)
      h = w / normRatio;
      if (state.mode === "nw" || state.mode === "ne") {
        top = bottom - h;
        if (top < 0) {
          top = 0;
          h = bottom;
          w = h * normRatio;
          if (state.mode === "nw") left = right - w;
        }
      } else {
        bottom = top + h;
        if (bottom > 1) {
          bottom = 1;
          h = 1 - top;
          w = h * normRatio;
          if (state.mode === "sw") left = right - w;
        }
      }
      if (left < 0) {
        left = 0;
        w = right;
        h = w / normRatio;
        if (state.mode === "nw" || state.mode === "ne") top = bottom - h;
      }
      if (left + w > 1) {
        w = 1 - left;
        h = w / normRatio;
        if (state.mode === "nw" || state.mode === "ne") top = bottom - h;
      }
    }

    onChangeCrop({
      x: Math.max(0, left),
      y: Math.max(0, top),
      w: Math.max(minSize, Math.min(1 - Math.max(0, left), w)),
      h: Math.max(minSize, Math.min(1 - Math.max(0, top), h)),
    });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  return (
    <div
      style={{ width: `${fitW}px`, height: `${fitH}px` }}
      className="relative select-none"
      onPointerMove={handleMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {/* Dimmed Scrim Outside Crop Box */}
      <div
        className="absolute bg-black/60 pointer-events-none"
        style={{ top: 0, left: 0, right: 0, height: `${crop.y * 100}%` }}
      />
      <div
        className="absolute bg-black/60 pointer-events-none"
        style={{
          bottom: 0,
          left: 0,
          right: 0,
          height: `${(1 - crop.y - crop.h) * 100}%`,
        }}
      />
      <div
        className="absolute bg-black/60 pointer-events-none"
        style={{
          top: `${crop.y * 100}%`,
          height: `${crop.h * 100}%`,
          left: 0,
          width: `${crop.x * 100}%`,
        }}
      />
      <div
        className="absolute bg-black/60 pointer-events-none"
        style={{
          top: `${crop.y * 100}%`,
          height: `${crop.h * 100}%`,
          right: 0,
          width: `${(1 - crop.x - crop.w) * 100}%`,
        }}
      />

      {/* Active Crop Box */}
      <div
        onPointerDown={(e) => beginDrag("move", e)}
        style={{
          left: `${crop.x * 100}%`,
          top: `${crop.y * 100}%`,
          width: `${crop.w * 100}%`,
          height: `${crop.h * 100}%`,
        }}
        className="absolute border-2 border-amber-300 shadow-[0_0_0_1px_rgba(0,0,0,0.6)] cursor-move"
      >
        {/* Rule-of-thirds grid */}
        <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div key={idx} className="border border-white/20" />
          ))}
        </div>

        {/* 4 Corner Handles */}
        {(["nw", "ne", "sw", "se"] as const).map((corner) => {
          const posClass =
            corner === "nw"
              ? "-top-2 -left-2 cursor-nwse-resize"
              : corner === "ne"
                ? "-top-2 -right-2 cursor-nesw-resize"
                : corner === "sw"
                  ? "-bottom-2 -left-2 cursor-nesw-resize"
                  : "-bottom-2 -right-2 cursor-nwse-resize";
          return (
            <div
              key={corner}
              onPointerDown={(e) => beginDrag(corner, e)}
              className={`absolute w-4 h-4 rounded-full bg-amber-300 border-2 border-zinc-950 shadow-md ${posClass}`}
            />
          );
        })}
      </div>
    </div>
  );
}
