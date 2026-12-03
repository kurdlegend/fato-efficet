import type { TransformSettings } from "@/types/studio";

export function getRotatedDimensions(
  origW: number,
  origH: number,
  rotate90: 0 | 90 | 180 | 270,
): { width: number; height: number } {
  if (rotate90 === 90 || rotate90 === 270) {
    return { width: origH, height: origW };
  }
  return { width: origW, height: origH };
}

export function getCroppedOutputDimensions(
  origW: number,
  origH: number,
  transform: TransformSettings,
): { width: number; height: number } {
  const rot = getRotatedDimensions(origW, origH, transform.rotate90);
  return {
    width: Math.max(1, Math.round(transform.crop.w * rot.width)),
    height: Math.max(1, Math.round(transform.crop.h * rot.height)),
  };
}

/**
 * Draws an image with non-destructive rotate90, flipH, and optional crop
 * onto a target canvas capped at maxDim (pass Infinity for true full-resolution export).
 */
export function renderTransformedCanvas(
  img: HTMLImageElement,
  transform: TransformSettings,
  options?: { applyCrop?: boolean; maxDim?: number },
): HTMLCanvasElement {
  const origW = img.naturalWidth;
  const origH = img.naturalHeight;
  const applyCrop = options?.applyCrop ?? true;
  const maxDim = options?.maxDim ?? Infinity;

  const rot = getRotatedDimensions(origW, origH, transform.rotate90);
  const crop = applyCrop ? transform.crop : { x: 0, y: 0, w: 1, h: 1 };

  const rawOutW = Math.max(1, Math.round(crop.w * rot.width));
  const rawOutH = Math.max(1, Math.round(crop.h * rot.height));

  const scale = Number.isFinite(maxDim)
    ? Math.min(1, maxDim / Math.max(rawOutW, rawOutH))
    : 1;
  const targetW = Math.max(1, Math.round(rawOutW * scale));
  const targetH = Math.max(1, Math.round(rawOutH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.save();
  ctx.scale(targetW / rawOutW, targetH / rawOutH);
  ctx.translate(-crop.x * rot.width, -crop.y * rot.height);
  ctx.translate(rot.width / 2, rot.height / 2);
  if (transform.flipH) {
    ctx.scale(-1, 1);
  }
  ctx.rotate((transform.rotate90 * Math.PI) / 180);
  ctx.drawImage(img, -origW / 2, -origH / 2, origW, origH);
  ctx.restore();

  return canvas;
}
