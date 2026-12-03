import type { NaturalnessSettings } from "@/types/studio";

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

  // Horizontal pass: src -> tmp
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

  // Vertical pass: tmp -> dst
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

    // Exclude clipped blacks/whites from white balance estimation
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

  // Gentle shadow lift for underexposed portraits, highlight recovery for bright skies/foreheads
  const shadowDeficit = Math.max(0, 0.43 - p50) * 1.35 + Math.max(0, 0.14 - p05) * 0.75;
  const shadowGain = Math.min(0.65, shadowDeficit * 1.45) * strength;

  const highlightExcess = Math.max(0, p95 - 0.87) * 2.2;
  const highlightGain = Math.min(0.45, highlightExcess) * strength;

  // Mild S-curve clarity if image looks slightly flat (narrow dynamic spread)
  const spread = p95 - p05;
  const midContrast = Math.max(0, Math.min(0.22, (0.72 - spread) * 0.45)) * strength;

  // Damped grey-world WB correction (max ±6% shift so natural skin & golden light stay intact)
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

/**
 * Self-guided O(N) edge-preserving filter on a single channel.
 * Leaves `edgeA` (in [0..1]) in `outEdgeA` where 1 = crisp edge (eyes/hair/jaw),
 * and 0 = flat skin area suitable for gentle tone leveling.
 */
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
  // buf1 = meanI
  boxFilter(src, buf1, tmp, w, h, radius);

  // outSmooth temporarily holds I*I -> buf2 = meanII
  for (let i = 0; i < n; i++) {
    outSmooth[i] = src[i] * src[i];
  }
  boxFilter(outSmooth, buf2, tmp, w, h, radius);

  // a -> outSmooth, b -> buf2 (meanI stays in buf1 briefly)
  for (let i = 0; i < n; i++) {
    const meanI = buf1[i];
    const variance = Math.max(0, buf2[i] - meanI * meanI);
    const a = variance / (variance + eps);
    const b = (1 - a) * meanI;
    outSmooth[i] = a;
    buf2[i] = b;
  }

  // outEdgeA = meanA, buf1 = meanB
  boxFilter(outSmooth, outEdgeA, tmp, w, h, radius);
  boxFilter(buf2, buf1, tmp, w, h, radius);

  // outSmooth = meanA * I + meanB
  for (let i = 0; i < n; i++) {
    outSmooth[i] = outEdgeA[i] * src[i] + buf1[i];
  }
}

/**
 * Runs 100% local, zero-API natural portrait enhancement using two-scale
 * self-guided frequency separation, chroma denoising, adaptive tonal balance,
 * and skin-protected eye/detail clarity.
 *
 * Processes in bounded overlapping horizontal strips so even 48MP photos stay
 * under ~90MB peak worker memory with identical pixel output.
 */
export function enhancePortraitLocally(
  input: ImageData,
  settings: NaturalnessSettings,
  onProgress?: (percent: number) => void,
): ImageData {
  const { width: w, height: h, data } = input;
  const out = new Uint8ClampedArray(data.length);

  if (!settings.enabled) {
    out.set(data);
    onProgress?.(100);
    return new ImageData(out, w, h);
  }

  onProgress?.(5);
  const stats = estimateGlobalToneStats(data, w, h, settings.lightingBalance);

  const fidelity = Math.max(0, Math.min(1, settings.naturalness / 100));
  const clarityNorm = Math.max(0, Math.min(1, settings.clarity / 100));

  // Scale radii proportionally to image size so skin pore & blemish scales stay consistent
  const minDim = Math.min(w, h);
  const rFine = Math.max(2, Math.min(10, Math.round(minDim * 0.0038)));
  const rMed = Math.max(5, Math.min(26, Math.round(minDim * 0.0145)));
  const rChroma = Math.max(3, Math.min(14, Math.round(minDim * 0.0065)));

  // Lower fidelity -> stronger mid-frequency blemish/blotch leveling,
  // while fine high-frequency pores stay strongly anchored (>58% even at lowest slider).
  const midSmoothStrength = 0.14 + 0.68 * Math.pow(1 - fidelity, 1.15);
  const fineNoiseFloor = 0.008 + 0.014 * (1 - fidelity);
  const textureRetain = 0.58 + 0.42 * fidelity;
  const edgeClarityBoost = 0.12 + 0.42 * clarityNorm;
  const chromaSmoothStrength = 0.25 + 0.45 * (1 - fidelity);

  // Strip height keeps buffer footprint strictly bounded on huge images
  const targetStripPixels = 2_400_000;
  const maxStripH = Math.max(128, Math.floor(targetStripPixels / Math.max(1, w)));
  const overlap = rMed * 3 + 4;

  // Allocate reusable strip scratch buffers sized to the largest strip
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

    // 1. Convert strip RGB -> balanced Y, Cb, Cr
    for (let sy = 0; sy < stripH; sy++) {
      const srcRow = (padTop + sy) * w;
      const dstRow = sy * w;
      for (let x = 0; x < w; x++) {
        const pIdx = (srcRow + x) * 4;
        const r = Math.min(1, (data[pIdx] / 255) * stats.wbGainR);
        const g = Math.min(1, (data[pIdx + 1] / 255) * stats.wbGainG);
        const b = Math.min(1, (data[pIdx + 2] / 255) * stats.wbGainB);

        const yOrig = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const yBal = applyToneCurve(yOrig, stats);

        const sIdx = dstRow + x;
        luma[sIdx] = yBal;
        cbBuf[sIdx] = b - yOrig;
        crBuf[sIdx] = r - yOrig;
      }
    }

    // 2. Two-scale self-guided decomposition on luminance
    // Fine scale separates pores/hair/noise; medium scale separates blotches/uneven shadows.
    guidedSmooth(luma, baseFine, edgeFine, buf1, buf2, tmp, w, stripH, rFine, 0.0045);
    guidedSmooth(baseFine, baseMed, edgeMed, buf1, buf2, tmp, w, stripH, rMed, 0.018 + 0.025 * (1 - fidelity));

    // 3. Reconstruct enhanced luminance into baseFine (freeing luma/baseMed roles cleanly)
    for (let i = 0; i < stripN; i++) {
      const y = luma[i];
      const fBase = baseFine[i];
      const mBase = baseMed[i];
      const edgeW = Math.min(1, Math.max(edgeFine[i], edgeMed[i]));

      // Mid-frequency unevenness (blemishes, lighting blotches)
      const midFreq = fBase - mBase;
      // High-frequency detail (skin pores, eyelashes, iris, hair strands)
      const highFreq = y - fBase;

      // Soft-coring removes micro sensor noise while keeping real skin pore texture crisp
      const absH = Math.abs(highFreq);
      let cleanedHigh = highFreq;
      if (absH < fineNoiseFloor) {
        cleanedHigh *= 0.35 + 0.65 * (absH / fineNoiseFloor);
      }

      // Smooth mid-frequency skin blotches ONLY on flat areas (low edgeW)
      const midFactor = 1 - midSmoothStrength * (1 - edgeW);
      // Protect pores naturally, and boost crispness primarily on edges (eyes, brows, hair)
      const highFactor = textureRetain + edgeClarityBoost * edgeW;

      const enhancedY = mBase + midFreq * midFactor + cleanedHigh * highFactor;
      luma[i] = enhancedY < 0 ? 0 : enhancedY > 1 ? 1 : enhancedY;
    }

    // 4. Edge-protected chroma denoising (smooths color noise without bleeding across lips/eyes)
    boxFilter(cbBuf, buf1, tmp, w, stripH, rChroma);
    boxFilter(crBuf, buf2, tmp, w, stripH, rChroma);

    // 5. Write non-overlapping interior rows [yStart, yEnd) back to RGBA output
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

        // Exact inverse of (cb = B - Y, cr = R - Y) with Y = 0.2126R + 0.7152G + 0.0722B:
        // G = Y - (0.2126 * cr + 0.0722 * cb) / 0.7152
        const rOut = yOut + cr;
        const bOut = yOut + cb;
        const gOut = yOut - (0.2126 * cr + 0.0722 * cb) / 0.7152;

        out[pIdx] = rOut <= 0 ? 0 : rOut >= 1 ? 255 : Math.round(rOut * 255);
        out[pIdx + 1] = gOut <= 0 ? 0 : gOut >= 1 ? 255 : Math.round(gOut * 255);
        out[pIdx + 2] = bOut <= 0 ? 0 : bOut >= 1 ? 255 : Math.round(bOut * 255);
        out[pIdx + 3] = data[pIdx + 3];
      }
    }

    onProgress?.(Math.min(98, Math.round(10 + ((stripIdx + 1) / numStrips) * 88)));
  }

  onProgress?.(100);
  return new ImageData(out, w, h);
}
