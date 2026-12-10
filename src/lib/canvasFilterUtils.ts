import { RGBColor } from "@/types/psd";
import { calculateColorDistance } from "./colorExtractor";

/**
 * ピクセル配列（RGBA）を人間の視覚感度（ITU-R BT.601）に基づき
 * グレースケール（明度）変換する純粋関数。元配列は変更しない。
 */
export function applyGrayscaleToPixels(pixels: Uint8ClampedArray): Uint8ClampedArray {
  const result = new Uint8ClampedArray(pixels.length);
  const len = pixels.length;

  for (let i = 0; i < len; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const a = pixels[i + 3];

    // 輝度（Luminance）の算出: Y = round(0.299R + 0.587G + 0.114B)
    const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);

    result[i] = y;
    result[i + 1] = y;
    result[i + 2] = y;
    result[i + 3] = a; // アルファ値は維持
  }

  return result;
}

/**
 * ピクセル配列（RGBA）から指定色とRGB色距離が近いピクセルのみを元の色で維持し、
 * それ以外のピクセルを半透明のグレースケールへ変換する純粋関数。元配列は変更しない。
 */
export function applyColorHighlightToPixels(
  pixels: Uint8ClampedArray,
  targetColor: RGBColor,
  tolerance: number = 35,
  fadeOpacityRatio: number = 0.25
): Uint8ClampedArray {
  const result = new Uint8ClampedArray(pixels.length);
  const clampedRatio = Math.max(0, Math.min(1, fadeOpacityRatio));
  const len = pixels.length;

  for (let i = 0; i < len; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const a = pixels[i + 3];

    if (a === 0) {
      result[i] = 0;
      result[i + 1] = 0;
      result[i + 2] = 0;
      result[i + 3] = 0;
      continue;
    }

    const dist = calculateColorDistance({ r, g, b }, targetColor);

    if (dist <= tolerance) {
      // ターゲット色と色距離が近い: 元の色と透明度をそのまま維持
      result[i] = r;
      result[i + 1] = g;
      result[i + 2] = b;
      result[i + 3] = a;
    } else {
      // それ以外: 半透明のモノクロへ落とす
      const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      result[i] = y;
      result[i + 1] = y;
      result[i + 2] = y;
      result[i + 3] = Math.round(a * clampedRatio);
    }
  }

  return result;
}

/**
 * カンマ・読点・空白区切りのタグ入力文字列を正規化し、重複を排除したタグ配列を返す純粋関数
 */
export function parseTagsInput(rawInput: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const token of rawInput.split(/[,、\s]+/)) {
    const cleaned = token.trim().replace(/^#+/, "");
    if (cleaned.length > 0 && !seen.has(cleaned)) {
      seen.add(cleaned);
      tags.push(cleaned);
    }
  }

  return tags;
}
