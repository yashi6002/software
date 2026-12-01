import { ColorExtractionOptions, ExtractedColor, HSVColor, RGBColor } from "@/types/psd";

interface ColorBucket {
  count: number;
  sumR: number;
  sumG: number;
  sumB: number;
}

/**
 * RGB値をHEXカラーコード (#RRGGBB) に変換する
 */
export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * RGB値をHSV色空間 (H: 0-360, S: 0-100%, V: 0-100%) に変換する
 */
export function rgbToHsv(r: number, g: number, b: number): HSVColor {
  const rNorm = r / 255;
  const gNorm = g / 255;
  const bNorm = b / 255;

  const max = Math.max(rNorm, gNorm, bNorm);
  const min = Math.min(rNorm, gNorm, bNorm);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === rNorm) {
      h = ((gNorm - bNorm) / delta) % 6;
    } else if (max === gNorm) {
      h = (bNorm - rNorm) / delta + 2;
    } else {
      h = (rNorm - gNorm) / delta + 4;
    }
    h = Math.round(h * 60);
    if (h < 0) {
      h += 360;
    }
  }

  const s = max === 0 ? 0 : Math.round((delta / max) * 100);
  const v = Math.round(max * 100);

  return { h, s, v };
}

/**
 * HSV数値をフォーマット文字列にする
 */
export function formatHsv(hsv: HSVColor): string {
  return `H:${hsv.h}° S:${hsv.s}% V:${hsv.v}%`;
}

/**
 * 2つのRGB色間のユークリッド距離（色差）を計算する
 */
export function calculateColorDistance(c1: RGBColor, c2: RGBColor): number {
  const dr = c1.r - c2.r;
  const dg = c1.g - c2.g;
  const db = c1.b - c2.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * RGBAピクセル配列（Uint8ClampedArrayまたはUint8Array）から代表色を抽出する純粋関数
 */
export function extractDominantColors(
  pixelData: Uint8ClampedArray | Uint8Array,
  options: ColorExtractionOptions = {}
): ExtractedColor[] {
  const maxColors = options.maxColors ?? 5;
  const alphaThreshold = options.alphaThreshold ?? 128;
  const colorDistanceThreshold = options.colorDistanceThreshold ?? 25;

  if (!pixelData || pixelData.length < 4) {
    return [];
  }

  const buckets = new Map<number, ColorBucket>();
  let totalOpaquePixels = 0;

  // 1. ピクセル走査と5-bit量子化バケットへの集約
  const len = pixelData.length;
  for (let i = 0; i < len; i += 4) {
    const a = pixelData[i + 3];
    if (a < alphaThreshold) {
      continue;
    }

    const r = pixelData[i];
    const g = pixelData[i + 1];
    const b = pixelData[i + 2];

    totalOpaquePixels++;

    // 5-bit量子化 (各チャネル 0-31、計32,768色)
    const qr = r >> 3;
    const qg = g >> 3;
    const qb = b >> 3;
    const key = (qr << 10) | (qg << 5) | qb;

    const existing = buckets.get(key);
    if (existing) {
      existing.count++;
      existing.sumR += r;
      existing.sumG += g;
      existing.sumB += b;
    } else {
      buckets.set(key, {
        count: 1,
        sumR: r,
        sumG: g,
        sumB: b,
      });
    }
  }

  if (totalOpaquePixels === 0 || buckets.size === 0) {
    return [];
  }

  // 2. 各バケットの平均RGBを計算し、出現頻度順にソート
  const candidates: { rgb: RGBColor; count: number }[] = [];
  for (const bucket of buckets.values()) {
    candidates.push({
      rgb: {
        r: Math.round(bucket.sumR / bucket.count),
        g: Math.round(bucket.sumG / bucket.count),
        b: Math.round(bucket.sumB / bucket.count),
      },
      count: bucket.count,
    });
  }

  candidates.sort((a, b) => b.count - a.count);

  // 3. 類似色統合と代表色の選定
  const selected: { rgb: RGBColor; count: number }[] = [];

  for (const candidate of candidates) {
    let matchedIndex = -1;
    for (let i = 0; i < selected.length; i++) {
      const distance = calculateColorDistance(candidate.rgb, selected[i].rgb);
      if (distance < colorDistanceThreshold) {
        matchedIndex = i;
        break;
      }
    }

    if (matchedIndex >= 0) {
      selected[matchedIndex].count += candidate.count;
    } else {
      selected.push({
        rgb: candidate.rgb,
        count: candidate.count,
      });

      if (selected.length >= maxColors) {
        break;
      }
    }
  }

  // 4. 結果の整形（割合、HEXコード、HSVの付与）
  return selected.map((item) => ({
    hex: rgbToHex(item.rgb.r, item.rgb.g, item.rgb.b),
    rgb: item.rgb,
    hsv: rgbToHsv(item.rgb.r, item.rgb.g, item.rgb.b),
    pixelCount: item.count,
    percentage: Math.round((item.count / totalOpaquePixels) * 1000) / 10,
  }));
}
