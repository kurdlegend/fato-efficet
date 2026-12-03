import type { HealSpot, NaturalnessSettings } from "@/types/studio";

/**
 * O(N) edge-replicated 2-pass box filter (horizontal + vertical sliding window).
 * Preserves border brightness cleanly with zero kernel-radius complexity.
 */
function boxFilter(
  src: Float32Array,
  dst: Float32Array,
  tmp: Float32Array,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(1, r | 0);
  const win = 2 * radius + 1;
  const invWin = 1 / win;

  for (let y = 0; y < h; y++) {
    const rowOffset = y * w;
    let acc = src[rowOffset] * (radius + 1);
    for (let k = 1; k <= radius; k++) {
      acc += src[rowOffset + (k < w ? k : w - 1)];
    }
    tmp[rowOffset] = acc * invWin;

    for (let x = 1; x < w; x++) {
      const addIdx = x + radius < w ? x + radius : w - 1;
      const subIdx = x - radius - 1 >= 0 ? x - radius - 1 : 0;
      acc += src[rowOffset + addIdx] - src[rowOffset + subIdx];
      tmp[rowOffset + x] = acc * invWin;
    }
  }

  for (let x = 0; x < w; x++) {
    let acc = tmp[x] * (radius + 1);
    for (let k = 1; k <= radius; k++) {
      const ky = k < h ? k : h - 1;
      acc += tmp[ky * w + x];
    }
    dst[x] = acc * invWin;

    for (let y = 1; y < h; y++) {
      const addY = y + radius < h ? y + radius : h - 1;
      const subY = y - radius - 1 >= 0 ? y - radius - 1 : 0;
      acc += tmp[addY * w + x] - tmp[subY * w + x];
      dst[y * w + x] = acc * invWin;
    }
  }
}

interface GlobalToneStats {
  shadowGain: number;
  highlightGain: number;
  midContrast: number;
  wbGainR: number;
  wbGainG: number;
  wbGainB: number;
}

function estimateGlobalToneStats(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  lightingBalance: number,
): GlobalToneStats {
  const totalPixels = w * h;
  const step = Math.max(1, Math.floor(totalPixels / 18000));
  const hist = new Uint32Array(256);

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;

  for (let i = 0; i < totalPixels; i += step) {
    const idx = i * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const luma = Math.min(255, Math.max(0, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)));
    hist[luma]++;

    if (luma > 18 && luma < 238) {
      sumR += r;
      sumG += g;
      sumB += b;
      count++;
    }
  }

  let totalSampled = 0;
  for (let k = 0; k < 256; k++) totalSampled += hist[k];

  const percentile = (p: number): number => {
    const target = totalSampled * p;
    let acc = 0;
    for (let k = 0; k < 256; k++) {
      acc += hist[k];
      if (acc >= target) return k / 255;
    }
    return 0.5;
  };

  const p05 = percentile(0.05);
  const p50 = percentile(0.5);
  const p95 = percentile(0.95);
  const strength = Math.max(0, Math.min(1, lightingBalance / 100));

  const shadowDeficit = Math.max(0, 0.43 - p50) * 1.35 + Math.max(0, 0.14 - p05) * 0.75;
  const shadowGain = Math.min(0.65, shadowDeficit * 1.45) * strength;

  const highlightExcess = Math.max(0, p95 - 0.87) * 2.2;
  const highlightGain = Math.min(0.45, highlightExcess) * strength;

  const spread = p95 - p05;
  const midContrast = Math.max(0, Math.min(0.22, (0.72 - spread) * 0.45)) * strength;

  let wbGainR = 1;
  let wbGainG = 1;
  let wbGainB = 1;
  if (count > 200) {
    const meanR = sumR / count;
    const meanG = sumG / count;
    const meanB = sumB / count;
    const meanGray = (meanR + meanG + meanB) / 3;
    const wbAmount = 0.22 * strength;
    const clampGain = (g: number) => Math.max(0.94, Math.min(1.06, g));
    wbGainR = clampGain(1 + (meanGray / Math.max(1, meanR) - 1) * wbAmount);
    wbGainG = clampGain(1 + (meanGray / Math.max(1, meanG) - 1) * wbAmount);
    wbGainB = clampGain(1 + (meanGray / Math.max(1, meanB) - 1) * wbAmount);
  }

  return { shadowGain, highlightGain, midContrast, wbGainR, wbGainG, wbGainB };
}

function applyToneCurve(y: number, stats: GlobalToneStats): number {
  let out = y;
  if (stats.shadowGain > 0.001) {
    const inv = 1 - out;
    out += stats.shadowGain * out * inv * inv * 1.65;
  }
  if (stats.highlightGain > 0.001) {
    out -= stats.highlightGain * out * out * (1 - out) * 1.7;
  }
  if (stats.midContrast > 0.001) {
    const s = out * out * (3 - 2 * out);
    out = out + (s - out) * stats.midContrast;
  }
  return out < 0 ? 0 : out > 1 ? 1 : out;
}

function guidedSmooth(
  src: Float32Array,
  outSmooth: Float32Array,
  outEdgeA: Float32Array,
  buf1: Float32Array,
  buf2: Float32Array,
  tmp: Float32Array,
  w: number,
  h: number,
  radius: number,
  eps: number,
): void {
  const n = w * h;
  boxFilter(src, buf1, tmp, w, h, radius);

  for (let i = 0; i < n; i++) {
    outSmooth[i] = src[i] * src[i];
  }
  boxFilter(outSmooth, buf2, tmp, w, h, radius);

  for (let i = 0; i < n; i++) {
    const meanI = buf1[i];
    const variance = Math.max(0, buf2[i] - meanI * meanI);
    const a = variance / (variance + eps);
    const b = (1 - a) * meanI;
    outSmooth[i] = a;
    buf2[i] = b;
  }

  boxFilter(outSmooth, outEdgeA, tmp, w, h, radius);
  boxFilter(buf2, buf1, tmp, w, h, radius);

  for (let i = 0; i < n; i++) {
    outSmooth[i] = outEdgeA[i] * src[i] + buf1[i];
  }
}

/**
 * Texture-preserving radial spot healing.
 * Blends surrounding skin tone from an outer sampling ring while transferring
 * subtle neighboring pore grain so healed blemishes never look blurry/plastic.
 */
export function applySpotHeal(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  spots: HealSpot[],
): void {
  if (spots.length === 0) return;
  const minDim = Math.min(w, h);
  const srcCopy = new Uint8ClampedArray(data);

  for (const spot of spots) {
    const cx = Math.round(spot.x * w);
    const cy = Math.round(spot.y * h);
    const r = Math.max(4, Math.round(spot.radius * minDim));
    const outerR = r + Math.max(4, Math.round(r * 0.65));

    // Estimate clean mean skin color from the surrounding outer ring
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let ringCount = 0;

    const ringMinY = Math.max(0, cy - outerR);
    const ringMaxY = Math.min(h - 1, cy + outerR);
    const ringMinX = Math.max(0, cx - outerR);
    const ringMaxX = Math.min(w - 1, cx + outerR);

    for (let y = ringMinY; y <= ringMaxY; y++) {
      const dy = y - cy;
      for (let x = ringMinX; x <= ringMaxX; x++) {
        const dx = x - cx;
        const d2 = dx * dx + dy * dy;
        if (d2 >= r * r && d2 <= outerR * outerR) {
          const idx = (y * w + x) * 4;
          sumR += srcCopy[idx];
          sumG += srcCopy[idx + 1];
          sumB += srcCopy[idx + 2];
          ringCount++;
        }
      }
    }

    if (ringCount === 0) continue;
    const meanR = sumR / ringCount;
    const meanG = sumG / ringCount;
    const meanB = sumB / ringCount;

    // Sample offset for borrowing natural skin pores from adjacent clean patch
    const texShiftX = cx + r + 3 < w ? r + 2 : -(r + 2);
    const texShiftY = cy + r + 3 < h ? Math.round(r * 0.45) : -Math.round(r * 0.45);

    const minY = Math.max(0, cy - r);
    const maxY = Math.min(h - 1, cy + r);
    const minX = Math.max(0, cx - r);
    const maxX = Math.min(w - 1, cx + r);

    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist >= r) continue;

        // Smooth raised-cosine blend (1 at center -> 0 at boundary)
        const alpha = 0.5 * (1 + Math.cos((Math.PI * dist) / r));
        const idx = (y * w + x) * 4;

        // Directional ring-interpolated base + gentle pore texture transfer
        const sx = Math.max(0, Math.min(w - 1, x + texShiftX));
        const sy = Math.max(0, Math.min(h - 1, y + texShiftY));
        const sIdx = (sy * w + sx) * 4;

        const texLuma =
          0.2126 * (srcCopy[sIdx] - meanR) +
          0.7152 * (srcCopy[sIdx + 1] - meanG) +
          0.0722 * (srcCopy[sIdx + 2] - meanB);
        const poreTransfer = Math.max(-14, Math.min(14, texLuma * 0.55));

        const targetR = meanR + poreTransfer;
        const targetG = meanG + poreTransfer;
        const targetB = meanB + poreTransfer;

        data[idx] = Math.max(
          0,
          Math.min(255, Math.round(data[idx] * (1 - alpha) + targetR * alpha)),
        );
        data[idx + 1] = Math.max(
          0,
          Math.min(255, Math.round(data[idx + 1] * (1 - alpha) + targetG * alpha)),
        );
        data[idx + 2] = Math.max(
          0,
          Math.min(255, Math.round(data[idx + 2] * (1 - alpha) + targetB * alpha)),
        );
      }
    }

    // Keep srcCopy in sync if overlapping multiple spots are clicked near each other
    srcCopy.set(data);
  }
}

export function enhancePortraitLocally(
  input: ImageData,
  settings: NaturalnessSettings,
  onProgress?: (percent: number) => void,
  healSpots: HealSpot[] = [],
): ImageData {
  const { width: w, height: h, data } = input;
  const out = new Uint8ClampedArray(data.length);

  if (!settings.enabled) {
    out.set(data);
    if (healSpots.length > 0) {
      applySpotHeal(out, w, h, healSpots);
    }
    onProgress?.(100);
    return new ImageData(out, w, h);
  }

  // Apply manual spot healing before frequency separation so pores integrate naturally
  const workingInput = healSpots.length > 0 ? new Uint8ClampedArray(data) : data;
  if (healSpots.length > 0) {
    applySpotHeal(workingInput, w, h, healSpots);
  }

  onProgress?.(5);
  const stats = estimateGlobalToneStats(workingInput, w, h, settings.lightingBalance);

  const fidelity = Math.max(0, Math.min(1, settings.naturalness / 100));
  const clarityNorm = Math.max(0, Math.min(1, settings.clarity / 100));

  const minDim = Math.min(w, h);
  const rFine = Math.max(2, Math.min(10, Math.round(minDim * 0.0038)));
  const rMed = Math.max(5, Math.min(26, Math.round(minDim * 0.0145)));
  const rChroma = Math.max(3, Math.min(14, Math.round(minDim * 0.0065)));

  const midSmoothStrength = 0.14 + 0.68 * Math.pow(1 - fidelity, 1.15);
  const fineNoiseFloor = 0.008 + 0.014 * (1 - fidelity);
  const textureRetain = 0.58 + 0.42 * fidelity;
  const edgeClarityBoost = 0.12 + 0.42 * clarityNorm;
  const chromaSmoothStrength = 0.25 + 0.45 * (1 - fidelity);

  const targetStripPixels = 2_400_000;
  const maxStripH = Math.max(128, Math.floor(targetStripPixels / Math.max(1, w)));
  const overlap = rMed * 3 + 4;

  const allocH = Math.min(h, maxStripH + overlap * 2);
  const maxN = w * allocH;

  const luma = new Float32Array(maxN);
  const baseFine = new Float32Array(maxN);
  const baseMed = new Float32Array(maxN);
  const edgeFine = new Float32Array(maxN);
  const edgeMed = new Float32Array(maxN);
  const buf1 = new Float32Array(maxN);
  const buf2 = new Float32Array(maxN);
  const tmp = new Float32Array(maxN);
  const cbBuf = new Float32Array(maxN);
  const crBuf = new Float32Array(maxN);

  const numStrips = Math.ceil(h / maxStripH);

  for (let stripIdx = 0; stripIdx < numStrips; stripIdx++) {
    const yStart = stripIdx * maxStripH;
    const yEnd = Math.min(h, yStart + maxStripH);
    const padTop = Math.max(0, yStart - overlap);
    const padBot = Math.min(h, yEnd + overlap);
    const stripH = padBot - padTop;
    const stripN = w * stripH;

    for (let sy = 0; sy < stripH; sy++) {
      const srcRow = (padTop + sy) * w;
      const dstRow = sy * w;
      for (let x = 0; x < w; x++) {
        const pIdx = (srcRow + x) * 4;
        const r = Math.min(1, (workingInput[pIdx] / 255) * stats.wbGainR);
        const g = Math.min(1, (workingInput[pIdx + 1] / 255) * stats.wbGainG);
        const b = Math.min(1, (workingInput[pIdx + 2] / 255) * stats.wbGainB);

        const yOrig = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const yBal = applyToneCurve(yOrig, stats);

        const sIdx = dstRow + x;
        luma[sIdx] = yBal;
        cbBuf[sIdx] = b - yOrig;
        crBuf[sIdx] = r - yOrig;
      }
    }

    guidedSmooth(luma, baseFine, edgeFine, buf1, buf2, tmp, w, stripH, rFine, 0.0045);
    guidedSmooth(
      baseFine,
      baseMed,
      edgeMed,
      buf1,
      buf2,
      tmp,
      w,
      stripH,
      rMed,
      0.018 + 0.025 * (1 - fidelity),
    );

    for (let i = 0; i < stripN; i++) {
      const y = luma[i];
      const fBase = baseFine[i];
      const mBase = baseMed[i];
      const edgeW = Math.min(1, Math.max(edgeFine[i], edgeMed[i]));

      const midFreq = fBase - mBase;
      const highFreq = y - fBase;

      const absH = Math.abs(highFreq);
      let cleanedHigh = highFreq;
      if (absH < fineNoiseFloor) {
        cleanedHigh *= 0.35 + 0.65 * (absH / fineNoiseFloor);
      }

      const midFactor = 1 - midSmoothStrength * (1 - edgeW);
      const highFactor = textureRetain + edgeClarityBoost * edgeW;

      const enhancedY = mBase + midFreq * midFactor + cleanedHigh * highFactor;
      luma[i] = enhancedY < 0 ? 0 : enhancedY > 1 ? 1 : enhancedY;
    }

    boxFilter(cbBuf, buf1, tmp, w, stripH, rChroma);
    boxFilter(crBuf, buf2, tmp, w, stripH, rChroma);

    const writeStartSy = yStart - padTop;
    const writeEndSy = yEnd - padTop;

    for (let sy = writeStartSy; sy < writeEndSy; sy++) {
      const dstGlobalRow = (padTop + sy) * w;
      const stripRow = sy * w;
      for (let x = 0; x < w; x++) {
        const sIdx = stripRow + x;
        const pIdx = (dstGlobalRow + x) * 4;

        const edgeW = Math.min(1, edgeFine[sIdx] * 1.15);
        const cMix = chromaSmoothStrength * (1 - edgeW);

        const yOut = luma[sIdx];
        const cb = cbBuf[sIdx] * (1 - cMix) + buf1[sIdx] * cMix;
        const cr = crBuf[sIdx] * (1 - cMix) + buf2[sIdx] * cMix;

        const rOut = yOut + cr;
        const bOut = yOut + cb;
        const gOut = yOut - (0.2126 * cr + 0.0722 * cb) / 0.7152;

        out[pIdx] = rOut <= 0 ? 0 : rOut >= 1 ? 255 : Math.round(rOut * 255);
        out[pIdx + 1] = gOut <= 0 ? 0 : gOut >= 1 ? 255 : Math.round(gOut * 255);
        out[pIdx + 2] = bOut <= 0 ? 0 : bOut >= 1 ? 255 : Math.round(bOut * 255);
        out[pIdx + 3] = workingInput[pIdx + 3];
      }
    }

    onProgress?.(Math.min(98, Math.round(10 + ((stripIdx + 1) / numStrips) * 88)));
  }

  onProgress?.(100);
  return new ImageData(out, w, h);
}
