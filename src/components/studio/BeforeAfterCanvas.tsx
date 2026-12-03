"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Columns2,
  Eye,
  LayoutGrid,
  MoveHorizontal,
  Scan,
  Square,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { CropOverlay } from "./CropOverlay";
import {
  getCroppedOutputDimensions,
  getRotatedDimensions,
  renderTransformedCanvas,
} from "@/lib/image/transformCanvas";
import { renderGradeFallback2D, WebGLGradeRenderer } from "@/lib/image/webglGrade";
import { formatMsg } from "@/lib/i18n";
import type { StudioMessages } from "@/lib/i18n/ckb";
import type {
  CompareViewMode,
  CropRect,
  StudioPhotoJob,
  StudioToolTab,
} from "@/types/studio";

interface BeforeAfterCanvasProps {
  t: StudioMessages;
  job: StudioPhotoJob;
  activeTab: StudioToolTab;
  healToolActive: boolean;
  healBrushSize: number;
  onAddHealSpot: (origX: number, origY: number, normRadius: number) => void;
  onChangeCrop: (next: CropRect) => void;
}

export function BeforeAfterCanvas({
  t,
  job,
  activeTab,
  healToolActive,
  healBrushSize,
  onAddHealSpot,
  onChangeCrop,
}: BeforeAfterCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const beforeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const afterCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<WebGLGradeRenderer | null>(null);
  const webglReadyRef = useRef(false);
  const activeTransformedRef = useRef<HTMLCanvasElement | null>(null);
  const latestGradeRef = useRef(job.grade);
  latestGradeRef.current = job.grade;

  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 });
  const [viewMode, setViewMode] = useState<CompareViewMode>("split");
  const [splitPct, setSplitPct] = useState(50);
  const [peekingOriginal, setPeekingOriginal] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0, moved: false });

  const isCropMode = activeTab === "crop";
  const effectiveViewMode: CompareViewMode = isCropMode ? "after" : viewMode;
  const useEnhancedSource =
    (job.naturalnessConfig.enabled || job.healSpots.length > 0) &&
    Boolean(job.enhancedUrl);
  const afterSourceUrl =
    useEnhancedSource && job.enhancedUrl ? job.enhancedUrl : job.originalUrl;

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [job.id]);

  useEffect(() => {
    if (isCropMode) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
  }, [isCropMode]);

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

  useEffect(() => {
    const canvas = afterCanvasRef.current;
    if (!canvas) return;
    const renderer = new WebGLGradeRenderer(canvas);
    rendererRef.current = renderer;
    webglReadyRef.current = renderer.isSupported();

    return () => {
      renderer.dispose();
      rendererRef.current = null;
    };
  }, []);

  // Draw BEFORE transformed original onto beforeCanvasRef
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (cancelled) return;
      const beforeCanvas = beforeCanvasRef.current;
      if (!beforeCanvas) return;
      const rendered = renderTransformedCanvas(img, job.transform, {
        applyCrop: !isCropMode,
        maxDim: 2400,
      });
      if (
        beforeCanvas.width !== rendered.width ||
        beforeCanvas.height !== rendered.height
      ) {
        beforeCanvas.width = rendered.width;
        beforeCanvas.height = rendered.height;
      }
      const bctx = beforeCanvas.getContext("2d");
      bctx?.drawImage(rendered, 0, 0);
    };
    img.src = job.originalUrl;

    return () => {
      cancelled = true;
    };
  }, [job.originalUrl, job.transform, isCropMode]);

  // Upload AFTER transformed source to WebGL2 whenever source or transform changes
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (cancelled) return;
      const renderer = rendererRef.current;
      const afterCanvas = afterCanvasRef.current;
      if (!afterCanvas) return;

      const maxDim =
        renderer && webglReadyRef.current
          ? Math.min(renderer.maxTextureSize, 3072)
          : 2400;

      const transformed = renderTransformedCanvas(img, job.transform, {
        applyCrop: !isCropMode,
        maxDim,
      });
      activeTransformedRef.current = transformed;

      if (renderer && webglReadyRef.current) {
        renderer.setSource(transformed, transformed.width, transformed.height);
        renderer.render(latestGradeRef.current);
      } else {
        renderGradeFallback2D(afterCanvas, transformed, latestGradeRef.current);
      }
    };
    img.src = afterSourceUrl;

    return () => {
      cancelled = true;
    };
  }, [afterSourceUrl, job.transform, isCropMode]);

  // Real-time 60fps grade updates
  useEffect(() => {
    const renderer = rendererRef.current;
    const afterCanvas = afterCanvasRef.current;
    if (!afterCanvas) return;

    if (renderer && webglReadyRef.current) {
      renderer.render(job.grade);
    } else if (activeTransformedRef.current) {
      renderGradeFallback2D(afterCanvas, activeTransformedRef.current, job.grade);
    }
  }, [job.grade]);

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
      if (e.code === "Space") setPeekingOriginal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  const rotDims = getRotatedDimensions(job.width, job.height, job.transform.rotate90);
  const displayDims = isCropMode
    ? rotDims
    : getCroppedOutputDimensions(job.width, job.height, job.transform);

  const isSideBySide = effectiveViewMode === "side_by_side";
  const pad = 28;
  const panelAvailW = isSideBySide
    ? Math.max(100, (containerSize.width - pad * 3) / 2)
    : Math.max(120, containerSize.width - pad * 2);
  const panelAvailH = Math.max(120, containerSize.height - pad * 2);

  const aspect = displayDims.width / Math.max(1, displayDims.height);
  let fitW = panelAvailW;
  let fitH = fitW / aspect;
  if (fitH > panelAvailH) {
    fitH = panelAvailH;
    fitW = fitH * aspect;
  }

  const clampPan = useCallback(
    (nx: number, ny: number, targetZoom: number) => {
      if (targetZoom <= 1) return { x: 0, y: 0 };
      const maxX = Math.max(0, (fitW * targetZoom - panelAvailW * 0.65) / 2);
      const maxY = Math.max(0, (fitH * targetZoom - panelAvailH * 0.65) / 2);
      return {
        x: Math.max(-maxX, Math.min(maxX, nx)),
        y: Math.max(-maxY, Math.min(maxY, ny)),
      };
    },
    [fitW, fitH, panelAvailW, panelAvailH],
  );

  const applyZoom = useCallback(
    (nextZoom: number) => {
      if (isCropMode) return;
      const clamped = Math.max(1, Math.min(4, Number(nextZoom.toFixed(2))));
      setZoom(clamped);
      setPan((prev) => clampPan(prev.x, prev.y, clamped));
    },
    [clampPan, isCropMode],
  );

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (isCropMode) return;
    e.preventDefault();
    applyZoom(zoom * (e.deltaY < 0 ? 1.15 : 0.87));
  };

  const updateSplitFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    setSplitPct(Math.max(2, Math.min(98, pct)));
  };

  const tryPlaceHealSpot = (clientX: number, clientY: number) => {
    if (!healToolActive || isCropMode || !afterCanvasRef.current) return;
    const rect = afterCanvasRef.current.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return;
    }

    const nx = (clientX - rect.left) / Math.max(1, rect.width);
    const ny = (clientY - rect.top) / Math.max(1, rect.height);

    // Invert crop, flipH, and rotate90 back to original uncropped frame [0..1]
    const { crop, flipH, rotate90 } = job.transform;
    let rx = crop.x + nx * crop.w;
    const ry = crop.y + ny * crop.h;
    if (flipH) rx = 1 - rx;

    let origX = rx;
    let origY = ry;
    if (rotate90 === 90) {
      origX = ry;
      origY = 1 - rx;
    } else if (rotate90 === 180) {
      origX = 1 - rx;
      origY = 1 - ry;
    } else if (rotate90 === 270) {
      origX = 1 - ry;
      origY = rx;
    }

    const minRenderedDim = Math.min(rect.width, rect.height);
    const normRadius = Math.max(
      0.005,
      Math.min(0.08, (healBrushSize / 2 / Math.max(1, minRenderedDim)) * Math.min(crop.w, crop.h)),
    );
    onAddHealSpot(
      Math.max(0, Math.min(1, origX)),
      Math.max(0, Math.min(1, origY)),
      normRadius,
    );
  };

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isCropMode) return;
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
    if (zoom > 1) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsPanning(true);
    }
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (healToolActive && !isCropMode) {
      const el = containerRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        setCursorPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }
    }

    if (isDraggingSplit) {
      updateSplitFromClientX(e.clientX);
      return;
    }
    if (isPanning) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        panStartRef.current.moved = true;
      }
      setPan(clampPan(panStartRef.current.panX + dx, panStartRef.current.panY + dy, zoom));
    }
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSplit && !panStartRef.current.moved && healToolActive && !isCropMode) {
      tryPlaceHealSpot(e.clientX, e.clientY);
    }
    setIsDraggingSplit(false);
    setIsPanning(false);
  };

  const imageTransformStyle: React.CSSProperties = {
    width: `${fitW}px`,
    height: `${fitH}px`,
    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
    transformOrigin: "center center",
  };

  const effectiveClipPct = peekingOriginal
    ? 100
    : effectiveViewMode === "split"
      ? splitPct
      : 0;

  return (
    <div className="relative flex-1 flex flex-col min-h-0 bg-[#07090d] select-none overflow-hidden">
      {/* Stage Canvas Area */}
      <div
        ref={containerRef}
        dir="ltr"
        onWheel={handleWheel}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        onPointerCancel={handleViewportPointerUp}
        onPointerLeave={() => {
          setCursorPos(null);
          setIsPanning(false);
          setIsDraggingSplit(false);
        }}
        onDoubleClick={() => {
          if (!healToolActive && !isCropMode) applyZoom(zoom > 1.05 ? 1 : 2);
        }}
        className={`relative flex-1 min-h-0 overflow-hidden touch-none ${
          healToolActive && !isCropMode
            ? "cursor-crosshair"
            : zoom > 1
              ? isPanning
                ? "cursor-grabbing"
                : "cursor-grab"
              : "cursor-default"
        }`}
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 45%, rgba(245, 158, 11, 0.04), transparent 65%), radial-gradient(circle at 1px 1px, rgba(255,255,255,0.035) 1px, transparent 0)",
          backgroundSize: "100% 100%, 24px 24px",
        }}
      >
        {isSideBySide ? (
          <div className="absolute inset-0 flex items-center justify-center gap-4 px-4">
            {/* Left Side-by-Side: BEFORE */}
            <div className="relative flex-1 h-full flex items-center justify-center overflow-hidden rounded-xl border border-white/[0.06] bg-black/25">
              <canvas
                ref={beforeCanvasRef}
                style={imageTransformStyle}
                className="rounded-sm shadow-2xl pointer-events-none"
              />
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/10 text-[11px] font-medium text-zinc-200 pointer-events-none">
                {t.viewport.before}
              </div>
            </div>

            {/* Right Side-by-Side: AFTER */}
            <div className="relative flex-1 h-full flex items-center justify-center overflow-hidden rounded-xl border border-amber-400/20 bg-black/25">
              <canvas
                ref={afterCanvasRef}
                style={imageTransformStyle}
                className="rounded-sm shadow-2xl pointer-events-none"
              />
              <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-amber-400/35 text-[11px] font-medium text-amber-200 pointer-events-none">
                {t.viewport.after}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* AFTER Layer */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <canvas
                ref={afterCanvasRef}
                style={imageTransformStyle}
                className="rounded-sm shadow-[0_24px_70px_rgba(0,0,0,0.75)]"
              />
            </div>

            {/* BEFORE Layer (clipped cleanly at splitPct) */}
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
              style={{
                clipPath: `inset(0 ${100 - effectiveClipPct}% 0 0)`,
                visibility: effectiveClipPct > 0 ? "visible" : "hidden",
              }}
            >
              <canvas
                ref={beforeCanvasRef}
                style={imageTransformStyle}
                className="rounded-sm"
              />
            </div>

            {/* Crop Overlay when Crop Tab Active */}
            {isCropMode && (
              <div className="absolute inset-0 flex items-center justify-center z-20">
                <CropOverlay
                  fitW={fitW}
                  fitH={fitH}
                  rotW={rotDims.width}
                  rotH={rotDims.height}
                  crop={job.transform.crop}
                  aspect={job.transform.aspect}
                  onChangeCrop={onChangeCrop}
                />
              </div>
            )}

            {/* Corner Badges */}
            {!isCropMode && (effectiveViewMode === "split" || peekingOriginal) && (
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/10 text-[11px] font-medium text-zinc-200 pointer-events-none">
                {t.viewport.before}
              </div>
            )}
            {!isCropMode && !peekingOriginal && (
              <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-amber-400/35 text-[11px] font-medium text-amber-200 pointer-events-none">
                {t.viewport.after}
              </div>
            )}

            {/* Draggable Split Handle */}
            {!isCropMode && effectiveViewMode === "split" && !peekingOriginal && (
              <div
                role="slider"
                tabIndex={0}
                aria-label="Before and after split slider"
                aria-valuemin={2}
                aria-valuemax={98}
                aria-valuenow={Math.round(splitPct)}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setIsDraggingSplit(true);
                  updateSplitFromClientX(e.clientX);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft") setSplitPct((p) => Math.max(2, p - 2));
                  if (e.key === "ArrowRight") setSplitPct((p) => Math.min(98, p + 2));
                }}
                style={{ left: `${splitPct}%` }}
                className="absolute top-0 bottom-0 -translate-x-1/2 w-8 flex items-center justify-center cursor-ew-resize z-10 group"
              >
                <div className="w-0.5 h-full bg-white/80 shadow-[0_0_12px_rgba(0,0,0,0.85)] group-hover:bg-amber-300 transition-colors" />
                <div className="absolute w-9 h-9 rounded-full bg-zinc-950/90 border-2 border-white/90 group-hover:border-amber-300 shadow-xl flex items-center justify-center transition-transform group-hover:scale-110">
                  <MoveHorizontal className="w-4 h-4 text-zinc-100" />
                </div>
              </div>
            )}
          </>
        )}

        {/* Spot Heal Brush Cursor Ring */}
        {healToolActive && !isCropMode && cursorPos && (
          <div
            className="pointer-events-none absolute rounded-full border-2 border-amber-300 bg-amber-300/15 shadow-[0_0_8px_rgba(0,0,0,0.6)] z-30"
            style={{
              left: `${cursorPos.x}px`,
              top: `${cursorPos.y}px`,
              width: `${healBrushSize}px`,
              height: `${healBrushSize}px`,
              transform: "translate(-50%, -50%)",
            }}
          />
        )}

        {/* Top Center Active Tool / Status Floating Pill */}
        {(job.status === "enhancing" || healToolActive) && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-zinc-950/85 backdrop-blur-md border border-amber-400/35 text-[11px] font-medium text-amber-200 flex items-center gap-2 z-20 pointer-events-none shadow-lg">
            {job.status === "enhancing" ? (
              <>
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                <span>
                  {t.viewport.processing} ({job.progress}%)
                </span>
              </>
            ) : (
              <span>{t.viewport.healActiveHint}</span>
            )}
          </div>
        )}

        {/* Canva-Style Floating Bottom Canvas Controls Pill */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 rounded-2xl bg-[#0e121a]/90 backdrop-blur-xl border border-white/[0.1] shadow-2xl max-w-[96%]"
        >
          {/* Compare Mode Switcher */}
          {!isCropMode && (
            <div className="flex items-center gap-0.5 bg-black/40 p-0.5 rounded-xl border border-white/[0.06]">
              <button
                type="button"
                onClick={() => setViewMode("split")}
                title={t.viewport.splitMode}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  effectiveViewMode === "split"
                    ? "bg-amber-400/20 text-amber-200"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t.viewport.splitMode}</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("side_by_side")}
                title={t.viewport.sideBySide}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  effectiveViewMode === "side_by_side"
                    ? "bg-amber-400/20 text-amber-200"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t.viewport.sideBySide}</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("after")}
                title={t.viewport.afterOnly}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  effectiveViewMode === "after"
                    ? "bg-amber-400/20 text-amber-200"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Square className="w-3 h-3" />
                <span className="hidden md:inline">{t.viewport.afterOnly}</span>
              </button>
            </div>
          )}

          {/* Hold to Peek */}
          {!isCropMode && effectiveViewMode !== "side_by_side" && (
            <button
              type="button"
              onPointerDown={() => setPeekingOriginal(true)}
              onPointerUp={() => setPeekingOriginal(false)}
              onPointerLeave={() => setPeekingOriginal(false)}
              onPointerCancel={() => setPeekingOriginal(false)}
              className={`flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer ${
                peekingOriginal
                  ? "bg-sky-400/20 border-sky-400/60 text-sky-200"
                  : "bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:bg-white/[0.08]"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.viewport.holdToPeek}</span>
            </button>
          )}

          {/* Zoom Controls */}
          {!isCropMode && (
            <div className="flex items-center gap-1 ps-1 border-s border-white/[0.08]">
              <button
                type="button"
                onClick={() => applyZoom(zoom - 0.5)}
                disabled={zoom <= 1}
                aria-label={t.viewport.zoomOut}
                className="p-1 rounded-lg text-zinc-300 hover:bg-white/[0.08] disabled:opacity-35 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyZoom(1)}
                className="px-2 py-0.5 rounded-lg text-[11px] font-mono text-zinc-200 hover:bg-white/[0.08] cursor-pointer"
              >
                {zoom === 1 ? t.viewport.fit : `${Math.round(zoom * 100)}%`}
              </button>
              <button
                type="button"
                onClick={() => applyZoom(zoom + 0.5)}
                disabled={zoom >= 4}
                aria-label={t.viewport.zoomIn}
                className="p-1 rounded-lg text-zinc-300 hover:bg-white/[0.08] disabled:opacity-35 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Resolution / Processing Time Badge */}
          <div className="hidden xl:flex items-center gap-2 ps-2 border-s border-white/[0.08] text-[10px] font-mono text-zinc-400">
            <Scan className="w-3 h-3 text-zinc-500" />
            <span>
              {formatMsg(t.viewport.originalRes, {
                w: displayDims.width,
                h: displayDims.height,
              })}
            </span>
            {job.processingMs !== null && job.status === "ready" && (
              <span className="text-emerald-300/90">
                • {formatMsg(t.viewport.readyMs, { ms: job.processingMs })}
              </span>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        {job.status === "enhancing" && (
          <div className="absolute top-0 inset-x-0 h-1 bg-zinc-900/80 z-30">
            <div
              className="h-full bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-400 transition-all duration-150"
              style={{ width: `${job.progress}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
