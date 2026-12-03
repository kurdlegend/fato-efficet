export type Locale = "ckb" | "en";

export type StudioToolTab = "enhance" | "presets" | "adjust" | "crop" | "batch";

export type CompareViewMode = "split" | "side_by_side" | "after";

export type GradePresetId =
  | "original"
  | "natural_daylight"
  | "clean_editorial"
  | "cinematic_warm"
  | "moody_cold"
  | "golden_portrait"
  | "studio_velvet"
  | "classic_mono";

export interface GradeSettings {
  preset: GradePresetId;
  /** Exposure offset in [-100, 100] */
  exposure: number;
  /** Contrast offset in [-100, 100] */
  contrast: number;
  /** White balance warmth in [-100, 100] */
  warmth: number;
  /** Green <-> Magenta tint in [-100, 100] */
  tint: number;
  /** Color saturation offset in [-100, 100] */
  saturation: number;
  /** Smart skin-preserving vibrance in [-100, 100] */
  vibrance: number;
  /** Luminance sharpening amount in [0, 100] */
  sharpness: number;
  /** Shadow lift / crush in [-100, 100] */
  shadows: number;
  /** Highlight recovery / boost in [-100, 100] */
  highlights: number;
  /** Matte blacks lift in [0, 100] */
  fade: number;
  /** Optical vignette darkening in [0, 100] */
  vignette: number;
  /** Organic film grain in [0, 100] */
  grain: number;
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

export interface HealSpot {
  id: string;
  /** Normalized image X coordinate [0..1] on original frame */
  x: number;
  /** Normalized image Y coordinate [0..1] on original frame */
  y: number;
  /** Normalized radius relative to min(width, height) */
  radius: number;
}

export type CropAspectId = "free" | "1:1" | "4:5" | "3:4" | "9:16" | "16:9";

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TransformSettings {
  aspect: CropAspectId;
  crop: CropRect;
  rotate90: 0 | 90 | 180 | 270;
  flipH: boolean;
}

export interface EditSnapshot {
  naturalnessConfig: NaturalnessSettings;
  grade: GradeSettings;
  transform: TransformSettings;
  healSpots: HealSpot[];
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
  /** Fingerprint of NaturalnessSettings + healSpots last rendered into enhancedUrl. */
  enhancedConfigKey: string | null;
  naturalnessConfig: NaturalnessSettings;
  grade: GradeSettings;
  transform: TransformSettings;
  healSpots: HealSpot[];
  undoStack: EditSnapshot[];
  redoStack: EditSnapshot[];
  status: JobStatus;
  progress: number;
  processingMs: number | null;
  error: string | null;
}

export interface PresetDefinition {
  id: GradePresetId;
  swatchGradient: string;
  defaults: Omit<GradeSettings, "preset">;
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
