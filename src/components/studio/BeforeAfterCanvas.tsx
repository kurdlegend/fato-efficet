"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Columns2,
  Eye,
  MoveHorizontal,
  Scan,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { renderGradeFallback2D, WebGLGradeRenderer } from "@/lib/image/webglGrade";
import { formatMsg } from "@/lib/i18n";
import type { StudioMessages } from "@/lib/i18n/ckb";
import type { StudioPhotoJob } from "@/types/studio";

interface BeforeAfterCanvasProps {
  t: StudioMessages;
  job: StudioPhotoJob;
}

export function BeforeAfterCanvas({ t, job }: BeforeAfterCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<WebGLGradeRenderer | null>(null);
  const activeImgRef = useRef<HTMLImageElement | null>(null);
  const webglReadyRef = useRef(false);
  const latestGradeRef = useRef(job.grade);
  latestGradeRef.current = job.grade;

  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 });
  const [splitPct, setSplitPct] = useState(50);
  const [splitMode, setSplitMode] = useState(true);
  const [peekingOriginal, setPeekingOriginal] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const afterSourceUrl =
    job.naturalnessConfig.enabled && job.enhancedUrl ? job.enhancedUrl : job.originalUrl;

  // Reset zoom/pan when switching active photo
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [job.id]);

  // Measure viewport container
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setContainerSize({
        width: Math.max(200, Math.floor(rect.width)),
        height: Math.max(200, Math.floor(rect.height)),
      });
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Initialize WebGL2 renderer once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new WebGLGradeRenderer(canvas);
    rendererRef.current = renderer;
    webglReadyRef.current = renderer.isSupported();

    return () => {
      renderer.dispose();
      rendererRef.current = null;
    };
  }, []);

  // Upload active enhanced/original source texture to GPU whenever source image updates
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (cancelled) return;
      activeImgRef.current = img;

      const renderer = rendererRef.current;
      const canvas = canvasRef.current;
      if (!canvas) return;

      if (renderer && webglReadyRef.current) {
        const maxTex = Math.min(renderer.maxTextureSize, 3072);
        const scale = Math.min(1, maxTex / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));

        if (scale < 1) {
          const tmp = document.createElement("canvas");
          tmp.width = w;
          tmp.height = h;
          const tctx = tmp.getContext("2d");
          tctx?.drawImage(img, 0, 0, w, h);
          renderer.setSource(tmp, w, h);
        } else {
          renderer.setSource(img, w, h);
        }
        renderer.render(latestGradeRef.current);
      } else {
        renderGradeFallback2D(canvas, img, latestGradeRef.current);
      }
    };
    img.src = afterSourceUrl;

    return () => {
      cancelled = true;
    };
    // Intentionally re-upload texture only when source image changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [afterSourceUrl]);

  // Re-render color grade at 60fps when sliders/presets change
  useEffect(() => {
    const renderer = rendererRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (renderer && webglReadyRef.current) {
      renderer.render(job.grade);
    } else if (activeImgRef.current) {
      renderGradeFallback2D(canvas, activeImgRef.current, job.grade);
    }
  }, [job.grade]);

  // Keyboard hold Space to peek original
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        setPeekingOriginal(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setPeekingOriginal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // Compute fitted display box preserving aspect ratio
  const pad = 28;
  const availW = Math.max(120, containerSize.width - pad * 2);
  const availH = Math.max(120, containerSize.height - pad * 2);
  const aspect = job.width / Math.max(1, job.height);
  let fitW = availW;
  let fitH = fitW / aspect;
  if (fitH > availH) {
    fitH = availH;
    fitW = fitH * aspect;
  }

  const clampPan = useCallback(
    (nx: number, ny: number, targetZoom: number) => {
      if (targetZoom <= 1) return { x: 0, y: 0 };
      const maxX = Math.max(0, (fitW * targetZoom - containerSize.width * 0.65) / 2);
      const maxY = Math.max(0, (fitH * targetZoom - containerSize.height * 0.65) / 2);
      return {
        x: Math.max(-maxX, Math.min(maxX, nx)),
        y: Math.max(-maxY, Math.min(maxY, ny)),
      };
    },
    [fitW, fitH, containerSize.width, containerSize.height],
  );

  const applyZoom = useCallback(
    (nextZoom: number) => {
      const clamped = Math.max(1, Math.min(4, Number(nextZoom.toFixed(2))));
      setZoom(clamped);
      setPan((prev) => clampPan(prev.x, prev.y, clamped));
    },
    [clampPan],
  );

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    applyZoom(zoom * factor);
  };

  const updateSplitFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    setSplitPct(Math.max(2, Math.min(98, pct)));
  };

  const handleSplitPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingSplit(true);
    updateSplitFromClientX(e.clientX);
  };

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingSplit) {
      updateSplitFromClientX(e.clientX);
      return;
    }
    if (isPanning) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setPan(clampPan(panStartRef.current.panX + dx, panStartRef.current.panY + dy, zoom));
    }
  };

  const handleViewportPointerUp = () => {
    setIsDraggingSplit(false);
    setIsPanning(false);
  };

  const imageTransformStyle: React.CSSProperties = {
    width: `${fitW}px`,
    height: `${fitH}px`,
    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
    transformOrigin: "center center",
  };

  const effectiveClipPct = peekingOriginal ? 100 : splitMode ? splitPct : 0;

  return (
    <div className="relative flex-1 flex flex-col min-h-0 bg-[#07090d] select-none overflow-hidden">
      {/* Top Canvas Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 border-b border-zinc-800/70 bg-[#0c0f15]/90 text-xs z-20">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSplitMode((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
              splitMode
                ? "bg-amber-400/15 border-amber-400/50 text-amber-200"
                : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800"
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>{splitMode ? t.viewport.splitMode : t.viewport.afterOnly}</span>
          </button>

          <button
            type="button"
            onPointerDown={() => setPeekingOriginal(true)}
            onPointerUp={() => setPeekingOriginal(false)}
            onPointerLeave={() => setPeekingOriginal(false)}
            onPointerCancel={() => setPeekingOriginal(false)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
              peekingOriginal
                ? "bg-sky-400/20 border-sky-400/60 text-sky-200"
                : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.viewport.holdToPeek}</span>
          </button>
        </div>

        {/* Status / Original Resolution */}
        <div className="flex items-center gap-3 text-[11px] text-zinc-400">
          {job.status === "enhancing" ? (
            <span className="flex items-center gap-2 text-amber-300 font-medium">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
              {t.viewport.processing} ({job.progress}%)
            </span>
          ) : job.processingMs !== null && job.naturalnessConfig.enabled ? (
            <span className="text-emerald-300/90 hidden sm:inline">
              {formatMsg(t.viewport.readyMs, { ms: job.processingMs })}
            </span>
          ) : null}

          <span dir="ltr" className="font-mono text-zinc-500 hidden lg:inline">
            {formatMsg(t.viewport.originalRes, { w: job.width, h: job.height })}
          </span>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1" dir="ltr">
          <button
            type="button"
            onClick={() => applyZoom(zoom - 0.5)}
            disabled={zoom <= 1}
            aria-label={t.viewport.zoomOut}
            className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyZoom(1)}
            className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 font-mono text-[11px] cursor-pointer"
          >
            {zoom === 1 ? t.viewport.fit : `${Math.round(zoom * 100)}%`}
          </button>
          <button
            type="button"
            onClick={() => applyZoom(2)}
            className="hidden sm:inline-flex px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 font-mono text-[11px] cursor-pointer"
          >
            200%
          </button>
          <button
            type="button"
            onClick={() => applyZoom(zoom + 0.5)}
            disabled={zoom >= 4}
            aria-label={t.viewport.zoomIn}
            className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Split-Screen Viewport (strictly LTR geometry for split alignment) */}
      <div
        ref={containerRef}
        dir="ltr"
        onWheel={handleWheel}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        onPointerCancel={handleViewportPointerUp}
        onDoubleClick={() => applyZoom(zoom > 1.05 ? 1 : 2)}
        className={`relative flex-1 min-h-0 overflow-hidden touch-none ${
          zoom > 1 ? (isPanning ? "cursor-grabbing" : "cursor-grab") : "cursor-default"
        }`}
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0)",
          backgroundSize: "24px 24px",
        }}
      >
        {/* AFTER Layer: WebGL2-graded Enhanced Result */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <canvas
            ref={canvasRef}
            style={imageTransformStyle}
            className="rounded-sm shadow-2xl transition-[box-shadow]"
          />
        </div>

        {/* BEFORE Layer: Original Unedited Photo clipped cleanly at splitPct */}
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          style={{
            clipPath: `inset(0 ${100 - effectiveClipPct}% 0 0)`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={job.originalUrl}
            alt={job.fileName}
            draggable={false}
            style={imageTransformStyle}
            className="rounded-sm object-contain select-none"
          />
        </div>

        {/* Corner Before / After Badges */}
        {(splitMode || peekingOriginal) && (
          <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/10 text-[11px] font-medium text-zinc-200 pointer-events-none">
            {t.viewport.before}
          </div>
        )}
        {!peekingOriginal && (
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-amber-400/35 text-[11px] font-medium text-amber-200 pointer-events-none">
            {t.viewport.after}
          </div>
        )}

        {/* Draggable Split Handle */}
        {splitMode && !peekingOriginal && (
          <div
            role="slider"
            tabIndex={0}
            aria-label="Before and after split slider"
            aria-valuemin={2}
            aria-valuemax={98}
            aria-valuenow={Math.round(splitPct)}
            onPointerDown={handleSplitPointerDown}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") setSplitPct((p) => Math.max(2, p - 2));
              if (e.key === "ArrowRight") setSplitPct((p) => Math.min(98, p + 2));
            }}
            style={{ left: `${splitPct}%` }}
            className="absolute top-0 bottom-0 -translate-x-1/2 w-8 flex items-center justify-center cursor-ew-resize z-10 group"
          >
            <div className="w-0.5 h-full bg-white/85 shadow-[0_0_10px_rgba(0,0,0,0.8)] group-hover:bg-amber-300 transition-colors" />
            <div className="absolute w-9 h-9 rounded-full bg-zinc-950/90 border-2 border-white/90 group-hover:border-amber-300 shadow-xl flex items-center justify-center transition-transform group-hover:scale-110">
              <MoveHorizontal className="w-4 h-4 text-zinc-100" />
            </div>
          </div>
        )}

        {/* Subtle zoom hint */}
        {zoom === 1 && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/55 border border-white/10 text-[10px] text-zinc-400 pointer-events-none">
            <Scan className="w-3 h-3" />
            <span>{t.viewport.zoomHint}</span>
          </div>
        )}

        {/* Enhancement progress bar overlay */}
        {job.status === "enhancing" && (
          <div className="absolute bottom-0 inset-x-0 h-1 bg-zinc-900/80 z-20">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-150"
              style={{ width: `${job.progress}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
