import type { GradePresetId, GradeSettings, NaturalnessSettings, PresetDefinition } from "@/types/studio";

export const DEFAULT_NATURALNESS: NaturalnessSettings = {
  enabled: true,
  naturalness: 82,
  lightingBalance: 42,
  clarity: 34,
};

export const DEFAULT_GRADE: GradeSettings = {
  preset: "original",
  exposure: 0,
  contrast: 0,
  warmth: 0,
  saturation: 0,
  sharpness: 12,
  shadows: 0,
  highlights: 0,
};

export const GRADE_PRESETS: Record<GradePresetId, PresetDefinition> = {
  original: {
    id: "original",
    swatchGradient: "linear-gradient(135deg, #2b303b 0%, #4b5563 100%)",
    defaults: {
      exposure: 0,
      contrast: 0,
      warmth: 0,
      saturation: 0,
      sharpness: 12,
      shadows: 0,
      highlights: 0,
    },
    shader: {
      shadowTint: [0, 0, 0],
      highlightTint: [0, 0, 0],
      splitStrength: 0,
      tealOrangeMix: 0,
      skinProtect: 0.7,
      monochrome: 0,
      fadeBlacks: 0,
    },
  },
  natural_daylight: {
    id: "natural_daylight",
    swatchGradient: "linear-gradient(135deg, #8ec5fc 0%, #f7d9a8 100%)",
    defaults: {
      exposure: 8,
      contrast: 6,
      warmth: 10,
      saturation: 6,
      sharpness: 16,
      shadows: 18,
      highlights: -10,
    },
    shader: {
      shadowTint: [0.02, 0.04, 0.07],
      highlightTint: [1.0, 0.96, 0.88],
      splitStrength: 0.12,
      tealOrangeMix: 0.05,
      skinProtect: 0.85,
      monochrome: 0,
      fadeBlacks: 0.02,
    },
  },
  clean_editorial: {
    id: "clean_editorial",
    swatchGradient: "linear-gradient(135deg, #d7dde8 0%, #757f9a 100%)",
    defaults: {
      exposure: 4,
      contrast: 16,
      warmth: -4,
      saturation: -8,
      sharpness: 22,
      shadows: 8,
      highlights: -14,
    },
    shader: {
      shadowTint: [0.05, 0.06, 0.09],
      highlightTint: [0.98, 0.98, 1.0],
      splitStrength: 0.14,
      tealOrangeMix: 0,
      skinProtect: 0.9,
      monochrome: 0,
      fadeBlacks: 0.01,
    },
  },
  cinematic_warm: {
    id: "cinematic_warm",
    swatchGradient: "linear-gradient(135deg, #1e3a4c 0%, #d98a4e 100%)",
    defaults: {
      exposure: 2,
      contrast: 18,
      warmth: 18,
      saturation: 4,
      sharpness: 18,
      shadows: -6,
      highlights: -16,
    },
    shader: {
      shadowTint: [0.04, 0.14, 0.18],
      highlightTint: [1.0, 0.86, 0.68],
      splitStrength: 0.28,
      tealOrangeMix: 0.24,
      skinProtect: 0.88,
      monochrome: 0,
      fadeBlacks: 0.035,
    },
  },
  moody_cold: {
    id: "moody_cold",
    swatchGradient: "linear-gradient(135deg, #141e30 0%, #3b5978 100%)",
    defaults: {
      exposure: -6,
      contrast: 22,
      warmth: -22,
      saturation: -16,
      sharpness: 18,
      shadows: -12,
      highlights: -18,
    },
    shader: {
      shadowTint: [0.04, 0.09, 0.18],
      highlightTint: [0.85, 0.92, 1.0],
      splitStrength: 0.32,
      tealOrangeMix: 0.12,
      skinProtect: 0.85,
      monochrome: 0,
      fadeBlacks: 0.045,
    },
  },
  classic_mono: {
    id: "classic_mono",
    swatchGradient: "linear-gradient(135deg, #161616 0%, #b5b5b5 100%)",
    defaults: {
      exposure: 4,
      contrast: 26,
      warmth: 0,
      saturation: -100,
      sharpness: 24,
      shadows: 6,
      highlights: -12,
    },
    shader: {
      shadowTint: [0.03, 0.03, 0.04],
      highlightTint: [0.99, 0.98, 0.96],
      splitStrength: 0.1,
      tealOrangeMix: 0,
      skinProtect: 0.5,
      monochrome: 1,
      fadeBlacks: 0.03,
    },
  },
};

export const PRESET_LIST: PresetDefinition[] = Object.values(GRADE_PRESETS);

export function createGradeFromPreset(presetId: GradePresetId): GradeSettings {
  const def = GRADE_PRESETS[presetId];
  return {
    preset: presetId,
    ...def.defaults,
  };
}
