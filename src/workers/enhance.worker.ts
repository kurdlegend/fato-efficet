/// <reference lib="webworker" />

import { enhancePortraitLocally } from "@/lib/image/portraitEnhancer";
import type { NaturalnessSettings } from "@/types/studio";

export interface EnhanceWorkerRequest {
  requestId: string;
  width: number;
  height: number;
  buffer: ArrayBuffer;
  settings: NaturalnessSettings;
}

export type EnhanceWorkerResponse =
  | {
      type: "progress";
      requestId: string;
      progress: number;
    }
  | {
      type: "done";
      requestId: string;
      width: number;
      height: number;
      buffer: ArrayBuffer;
      processingMs: number;
    }
  | {
      type: "error";
      requestId: string;
      message: string;
    };

self.onmessage = (event: MessageEvent<EnhanceWorkerRequest>) => {
  const { requestId, width, height, buffer, settings } = event.data;
  const startedAt = performance.now();

  try {
    const input = new ImageData(new Uint8ClampedArray(buffer), width, height);
    const result = enhancePortraitLocally(input, settings, (progress) => {
      const msg: EnhanceWorkerResponse = { type: "progress", requestId, progress };
      self.postMessage(msg);
    });

    const outBuffer = result.data.buffer as ArrayBuffer;
    const doneMsg: EnhanceWorkerResponse = {
      type: "done",
      requestId,
      width: result.width,
      height: result.height,
      buffer: outBuffer,
      processingMs: Math.round(performance.now() - startedAt),
    };
    self.postMessage(doneMsg, [outBuffer]);
  } catch (err) {
    const errMsg: EnhanceWorkerResponse = {
      type: "error",
      requestId,
      message: err instanceof Error ? err.message : "Enhancement failed",
    };
    self.postMessage(errMsg);
  }
};
