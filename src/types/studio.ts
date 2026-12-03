export type Locale = "ckb" | "en";

export type GradePresetId =
  | "original"
  | "natural_daylight"
  | "clean_editorial"
  | "cinematic_warm"
  | "moody_cold"
  | "classic_mono";

export interface GradeSettings {
  preset: GradePresetId;
  /** Exposure offset in [-100, 100] */
  exposure: number;
  /** Contrast offset in [-100, 100] */
  contrast: number;
  /** White balance warmth in [-100, 100] */
  warmth: number;
  /** Color saturation offset in [-100, 100] */
  saturation: number;
  /** Luminance sharpening amount in [0, 100] */
  sharpness: number;
  /** Shadow lift / crush in [-100, 100] */
  shadows: number;
  /** Highlight recovery / boost in [-100, 100] */
  highlights: number;
}

export interface NaturalnessSettings {
  enabled: boolean;
  /**
   * Controls strict identity & skin pore preservation [0..100].
   * Defaults to 82 (high texture & identity fidelity).
   */
  naturalness: number;
  /** Adaptive shadow/highlight & subtle white-balance leveling [0..100]. */
  lightingBalance: number;
  /** Edge-protected eye, eyebrow, and hair micro-clarity [0..100]. */
  clarity: number;
}

export type JobStatus = "idle" | "enhancing" | "ready" | "error";

export type ExportFormat = "image/jpeg" | "image/png" | "image/webp";

export interface StudioPhotoJob {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  width: number;
  height: number;
  /** Original full-res Object URL kept strictly in browser memory. */
  originalUrl: string;
  /** Locally enhanced full-res Object URL (no server/API involved). */
  enhancedUrl: string | null;
  /** Fingerprint of NaturalnessSettings last rendered into enhancedUrl. */
  enhancedConfigKey: string | null;
  naturalnessConfig: NaturalnessSettings;
  grade: GradeSettings;
  status: JobStatus;
  progress: number;
  processingMs: number | null;
  error: string | null;
}

export interface PresetDefinition {
  id: GradePresetId;
  swatchGradient: string;
  /** Base tone adjustments layered cleanly on top of user's fine-tuning */
  defaults: Omit<GradeSettings, "preset">;
  /** Matrix/split-tone parameters consumed by the WebGL2 shader */
  shader: {
    shadowTint: [number, number, number];
    highlightTint: [number, number, number];
    splitStrength: number;
    tealOrangeMix: number;
    skinProtect: number;
    monochrome: number;
    fadeBlacks: number;
  };
}
