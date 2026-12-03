export const ckbMessages = {
  brand: {
    name: "ستۆدیۆی فۆتۆ",
    tagline: "باشترکردنی سروشتی پۆرترەیت",
  },
  privacy: {
    badge: "١٠٠٪ خۆڕایی • بێ API • لەسەر ئامێرەکەت",
    tooltipTitle: "پاراستنی تەواوی نهێنی و کوالێتی ڕەسەن",
    tooltipBody:
      "هەموو پرۆسێسکردنەکان ڕاستەوخۆ لە ناو براوزەری خۆتدا ئەنجام دەدرێن. وێنەکانت هەرگیز نانێردرێن بۆ هیچ سیرڤەرێک یان APIـیەک و دوای داخستن خۆکارانە لە یادگە دەسڕێنەوە.",
  },
  actions: {
    addPhotos: "زیادکردنی وێنە",
    exportCurrent: "داگرتن",
    exportAll: "داگرتنی هەموویان",
    exportModalTitle: "داگرتن بە کوالێتی ڕەسەن",
    downloadNow: "داگرتنی وێنە",
    cancel: "پاشگەزبوونەوە",
    resetAll: "گەڕانەوە بۆ بنەڕەتی",
    enhanceAll: "باشترکردنی هەموویان",
    applyGradeToAll: "ڕەنگ بۆ هەموویان",
    clearMemory: "سڕینەوەی یادگە",
    removePhoto: "لابردنی وێنە",
    switchLang: "English",
  },
  dropzone: {
    title: "وێنەی پۆرترەیت بخەرە ئێرە یان کلیک بکە",
    subtitle:
      "شێوەی ڕەسەنی دەموچاو و کونیلەکانی پێست بێ کاریگەری «پلاستیکی» دەپارێزێت — دەتوانیت چەند وێنەیەک پێکەوە هەڵبژێریت.",
    formats: "JPG • PNG • WebP • کوالێتی تەواو لەسەر ئامێری خۆت",
    pasteHint: "یان وێنە بە Ctrl+V بلکێنە",
  },
  viewport: {
    before: "پێش",
    after: "پاش",
    splitMode: "بەراوردی دابەشکراو",
    afterOnly: "تەنها ئەنجام",
    holdToPeek: "ڕابگرە بۆ وێنەی ڕەسەن",
    fit: "گونجاندن",
    zoomOut: "بچووککردنەوە",
    zoomIn: "گەورەکردن",
    processing: "خەریکە وردەکاری سروشتی و ڕووناکی ڕێکدەخات...",
    readyMs: "ئامادەیە لە {ms}ms",
    originalRes: "ڕێزۆلوشنی ڕەسەن: {w} × {h}",
    zoomHint: "سکڕۆڵ یان دوو کلیک بۆ Zoom • Space بۆ بینینی وێنەی ڕەسەن",
  },
  controls: {
    naturalTab: "سروشتیبوون و پێست",
    colorTab: "ڕەنگ و پریسێت",
    enableNaturalEnhance: "باشترکردنی سروشتی پۆرترەیت",
    naturalEnhanceDesc:
      "خاڵ و ژاوەژاوی ورد کەم دەکاتەوە بێ گۆڕینی شێوەی چاو، لووت، لێو یان تێکدانی تێکسچەری پێست.",
    naturalnessLabel: "سروشتیبوون / ڕەسەنایەتی (Fidelity)",
    naturalnessLow: "پاکتر و نەرمتر",
    naturalnessHigh: "پێستی ڕەسەن (پێشنیارکراو)",
    lightingBalanceLabel: "هاوسەنگی ڕووناکی و سێبەر",
    clarityLabel: "ڕوونی چاو و وردەکاری",
    presetsHeading: "پریسێتە یەک-کلیکییەکان",
    fineTuneHeading: "ڕێکخستنی وردی ڕەنگ",
    exposure: "ڕووناکی گشتی (Exposure)",
    contrast: "کۆنتراست (Contrast)",
    warmth: "گەرمی ڕەنگ (Warmth)",
    saturation: "تێربوونی ڕەنگ (Saturation)",
    sharpness: "تیژی ورد (Sharpness)",
    shadows: "کردنەوەی سێبەر (Shadows)",
    highlights: "پاراستنی ڕووناکی زۆر (Highlights)",
    doubleClickReset: "دوو کلیک بۆ گەڕانەوە بۆ ٠",
  },
  presets: {
    original: "ڕەسەن",
    natural_daylight: "ڕووناکی ڕۆژ",
    clean_editorial: "ئیدیتۆریاڵ",
    cinematic_warm: "سینەمایی گەرم",
    moody_cold: "سارد و قووڵ",
    classic_mono: "ڕەش و سپی",
  },
  queue: {
    heading: "لیستی ستۆدیۆ (Batch)",
    count: "{n} وێنە",
    statusIdle: "چاوەڕێ",
    statusEnhancing: "پرۆسێس...",
    statusReady: "ئامادە",
    statusError: "هەڵە",
  },
  export: {
    format: "فۆرمات",
    quality: "کوالێتی",
    resolutionNote: "بە هەمان قەبارەی ڕەسەنی خۆی ({w} × {h}px) دادەگیرێت.",
    exporting: "خەریکە فایلەکە ئامادە دەکات...",
  },
} as const;

type DeepStringify<T> = {
  [K in keyof T]: T[K] extends string ? string : DeepStringify<T[K]>;
};

export type StudioMessages = DeepStringify<typeof ckbMessages>;
