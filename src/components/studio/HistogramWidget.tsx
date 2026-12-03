"use client";

import React, { useEffect, useRef } from "react";
import { renderTransformedCanvas } from "@/lib/image/transformCanvas";
import { renderGradeFallback2D, WebGLGradeRenderer } from "@/lib/image/webglGrade";
import type { GradeSettings, TransformSettings } from "@/types/studio";

interface HistogramWidgetProps {
  title: string;
  sourceUrl: string;
  grade: GradeSettings;
  transform: TransformSettings;
}

export function HistogramWidget({
  title,
  sourceUrl,
  grade,
  transform,
}: HistogramWidgetProps) {
  const histCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (cancelled) return;
        const small = renderTransformedCanvas(img, transform, {
          applyCrop: true,
          maxDim: 180,
        });

        const off = document.createElement("canvas");
        const renderer = new WebGLGradeRenderer(off);
        if (renderer.isSupported()) {
          renderer.setSource(small, small.width, small.height);
          renderer.render(grade);
        } else {
          renderGradeFallback2D(off, small, grade);
        }

        // Read back rendered pixels via 2D draw onto small scratch canvas
        const readCanvas = document.createElement("canvas");
        readCanvas.width = off.width;
        readCanvas.height = off.height;
        const rctx = readCanvas.getContext("2d", { willReadFrequently: true });
        if (!rctx) {
          renderer.dispose();
          return;
        }
        rctx.drawImage(off, 0, 0);
        const { data } = rctx.getImageData(0, 0, off.width, off.height);
        renderer.dispose();

        const bins = 64;
        const rH = new Float32Array(bins);
        const gH = new Float32Array(bins);
        const bH = new Float32Array(bins);
        const lH = new Float32Array(bins);

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const l = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
          rH[r >> 2]++;
          gH[g >> 2]++;
          bH[b >> 2]++;
          lH[Math.min(63, l >> 2)]++;
        }

        let maxVal = 1;
        for (let k = 1; k < bins - 1; k++) {
          maxVal = Math.max(maxVal, rH[k], gH[k], bH[k], lH[k]);
        }

        const outCanvas = histCanvasRef.current;
        if (!outCanvas) return;
        const ctx = outCanvas.getContext("2d");
        if (!ctx) return;

        const w = outCanvas.width;
        const h = outCanvas.height;
        ctx.clearRect(0, 0, w, h);

        // Subtle grid
        ctx.strokeStyle = "rgba(255,255,255,0.06)";
        ctx.lineWidth = 1;
        for (let x = 1; x < 4; x++) {
          ctx.beginPath();
          ctx.moveTo((w * x) / 4, 0);
          ctx.lineTo((w * x) / 4, h);
          ctx.stroke();
        }

        const drawChannel = (arr: Float32Array, fill: string, stroke: string) => {
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let k = 0; k < bins; k++) {
            const x = (k / (bins - 1)) * w;
            const norm = Math.min(1, arr[k] / maxVal);
            const y = h - norm * (h - 6);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        };

        drawChannel(rH, "rgba(244, 63, 94, 0.22)", "rgba(244, 63, 94, 0.7)");
        drawChannel(gH, "rgba(16, 185, 129, 0.22)", "rgba(16, 185, 129, 0.7)");
        drawChannel(bH, "rgba(59, 130, 246, 0.22)", "rgba(59, 130, 246, 0.7)");
        drawChannel(lH, "rgba(255, 255, 255, 0.10)", "rgba(255, 255, 255, 0.65)");
      };
      img.src = sourceUrl;
    }, 65);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sourceUrl, grade, transform]);

  return (
    <div className="rounded-xl bg-[#0a0d13] border border-white/[0.07] p-3 space-y-2">
      <div className="flex items-center justify-between text-[11px] text-zinc-400">
        <span className="font-medium text-zinc-300">{title}</span>
        <span dir="ltr" className="font-mono text-[10px] text-zinc-500">
          RGB / Luma
        </span>
      </div>
      <canvas
        ref={histCanvasRef}
        width={280}
        height={84}
        className="w-full h-21 rounded-lg bg-black/40 border border-white/[0.04]"
      />
    </div>
  );
}
