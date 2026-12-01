import { RGBColor } from "@/types/psd";
import { calculateColorDistance } from "./colorExtractor";

/**
 * ピクセル配列（RGBA）を人間の視覚感度（Rec. 601）に基づきグレースケール化する純粋関数
 */
export function applyGrayscaleToPixels(pixels: Uint8ClampedArray): Uint8ClampedArray {
  const result = new Uint8ClampedArray(pixels.length);
  const len = pixels.length;

  for (let i = 0; i < len; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const a = pixels[i + 3];

    // 輝度（Luminance）の算出
    const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);

    result[i] = y;
    result[i + 1] = y;
    result[i + 2] = y;
    result[i + 3] = a; // アルファ値は維持
  }

  return result;
}

/**
 * ピクセル配列（RGBA）から指定色に近いピクセルのみを元の色で維持し、
 * それ以外のピクセルを半透明のグレースケールにフェードアウトさせる純粋関数
 */
export function applyColorHighlightToPixels(
  pixels: Uint8ClampedArray,
  targetColor: RGBColor,
  tolerance: number = 35,
  fadeOpacityRatio: number = 0.25
): Uint8ClampedArray {
  const result = new Uint8ClampedArray(pixels.length);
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
      // ターゲット色にマッチ: そのまま維持
      result[i] = r;
      result[i + 1] = g;
      result[i + 2] = b;
      result[i + 3] = a;
    } else {
      // マッチしない: 半透明モノクロへフェード
      const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      result[i] = y;
      result[i + 1] = y;
      result[i + 2] = y;
      result[i + 3] = Math.round(a * fadeOpacityRatio);
    }
  }

  return result;
}
