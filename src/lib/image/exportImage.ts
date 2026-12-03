import { renderTransformedCanvas } from "./transformCanvas";
import { renderGradeFallback2D, WebGLGradeRenderer } from "./webglGrade";
import type { ExportFormat, StudioPhotoJob } from "@/types/studio";

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load source image for export"));
    img.src = url;
  });
}

function buildDownloadName(originalName: string, format: ExportFormat): string {
  const stem = originalName.replace(/\.[^.]+$/, "") || "portrait";
  const ext = format === "image/png" ? "png" : format === "image/webp" ? "webp" : "jpg";
  return `${stem}_fato_studio.${ext}`;
}

export async function exportStudioPhoto(
  job: StudioPhotoJob,
  format: ExportFormat,
  quality: number,
): Promise<void> {
  const useEnhanced =
    (job.naturalnessConfig.enabled || job.healSpots.length > 0) && Boolean(job.enhancedUrl);
  const sourceUrl = useEnhanced && job.enhancedUrl ? job.enhancedUrl : job.originalUrl;

  const img = await loadImage(sourceUrl);
  const transformed = renderTransformedCanvas(img, job.transform, { applyCrop: true });
  const w = transformed.width;
  const h = transformed.height;

  const canvas = document.createElement("canvas");
  const renderer = new WebGLGradeRenderer(canvas);

  if (renderer.isSupported() && w <= renderer.maxTextureSize && h <= renderer.maxTextureSize) {
    renderer.setSource(transformed, w, h);
    renderer.render(job.grade);
  } else {
    renderGradeFallback2D(canvas, transformed, job.grade);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to encode exported photo"))),
      format,
      format === "image/png" ? undefined : Math.max(0.5, Math.min(1, quality)),
    );
  });

  renderer.dispose();

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = buildDownloadName(job.fileName, format);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
