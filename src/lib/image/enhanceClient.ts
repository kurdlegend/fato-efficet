import { enhancePortraitLocally } from "./portraitEnhancer";
import type { EnhanceWorkerRequest, EnhanceWorkerResponse } from "@/workers/enhance.worker";
import type { HealSpot, NaturalnessSettings } from "@/types/studio";

export function naturalnessConfigKey(
  settings: NaturalnessSettings,
  healSpots: HealSpot[] = [],
): string {
  const spotsKey = healSpots
    .map((s) => `${s.x.toFixed(4)},${s.y.toFixed(4)},${s.radius.toFixed(4)}`)
    .join(";");
  return `${settings.enabled ? 1 : 0}:${settings.naturalness}:${settings.lightingBalance}:${settings.clarity}|${spotsKey}`;
}

async function decodeImageDataFromUrl(url: string): Promise<ImageData> {
  const img = new Image();
  img.decoding = "async";
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Failed to decode image"));
    img.src = url;
  });

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("2D canvas context unavailable");
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

async function encodeImageDataToObjectUrl(imageData: ImageData): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  ctx.putImageData(imageData, 0, 0);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to encode enhanced image"))),
      "image/png",
    );
  });
  return URL.createObjectURL(blob);
}

let sharedWorker: Worker | null = null;

function getEnhanceWorker(): Worker | null {
  if (typeof Worker === "undefined") return null;
  if (!sharedWorker) {
    try {
      sharedWorker = new Worker(new URL("../../workers/enhance.worker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      return null;
    }
  }
  return sharedWorker;
}

export interface RunEnhanceResult {
  objectUrl: string;
  processingMs: number;
}

export async function runLocalEnhancement(
  originalUrl: string,
  settings: NaturalnessSettings,
  healSpots: HealSpot[],
  onProgress?: (progress: number) => void,
  signal?: AbortSignal,
): Promise<RunEnhanceResult> {
  if (!settings.enabled && healSpots.length === 0) {
    return { objectUrl: originalUrl, processingMs: 0 };
  }

  const startedAt = performance.now();
  const imageData = await decodeImageDataFromUrl(originalUrl);
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");

  const worker = getEnhanceWorker();
  if (!worker) {
    const out = enhancePortraitLocally(imageData, settings, onProgress, healSpots);
    const objectUrl = await encodeImageDataToObjectUrl(out);
    return { objectUrl, processingMs: Math.round(performance.now() - startedAt) };
  }

  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const copyBuffer = imageData.data.buffer.slice(0);

  const enhancedImageData = await new Promise<ImageData>((resolve, reject) => {
    const cleanup = () => {
      worker.removeEventListener("message", onMessage);
      worker.removeEventListener("error", onError);
      signal?.removeEventListener("abort", onAbort);
    };

    const onAbort = () => {
      cleanup();
      reject(new DOMException("Aborted", "AbortError"));
    };

    const onError = (ev: ErrorEvent) => {
      cleanup();
      reject(new Error(ev.message || "Worker error"));
    };

    const onMessage = (ev: MessageEvent<EnhanceWorkerResponse>) => {
      const msg = ev.data;
      if (msg.requestId !== requestId) return;

      if (msg.type === "progress") {
        onProgress?.(msg.progress);
      } else if (msg.type === "done") {
        cleanup();
        resolve(new ImageData(new Uint8ClampedArray(msg.buffer), msg.width, msg.height));
      } else if (msg.type === "error") {
        cleanup();
        reject(new Error(msg.message));
      }
    };

    signal?.addEventListener("abort", onAbort, { once: true });
    worker.addEventListener("message", onMessage);
    worker.addEventListener("error", onError);

    const payload: EnhanceWorkerRequest = {
      requestId,
      width: imageData.width,
      height: imageData.height,
      buffer: copyBuffer,
      settings,
      healSpots,
    };
    worker.postMessage(payload, [copyBuffer]);
  });

  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");

  const objectUrl = await encodeImageDataToObjectUrl(enhancedImageData);
  return {
    objectUrl,
    processingMs: Math.round(performance.now() - startedAt),
  };
}
