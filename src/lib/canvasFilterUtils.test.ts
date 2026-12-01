import { describe, it, expect } from "vitest";
import {
  applyGrayscaleToPixels,
  applyColorHighlightToPixels,
} from "./canvasFilterUtils";

describe("canvasFilterUtils", () => {
  describe("applyGrayscaleToPixels", () => {
    it("純色（赤）が適切な輝度値のモノクロピクセルに変換されること", () => {
      // 赤 (255, 0, 0, 255) -> Y = round(0.299 * 255) = 76
      const src = new Uint8ClampedArray([255, 0, 0, 255]);
      const res = applyGrayscaleToPixels(src);

      expect(res[0]).toBe(76);
      expect(res[1]).toBe(76);
      expect(res[2]).toBe(76);
      expect(res[3]).toBe(255); // アルファは維持
    });

    it("白と黒が正確に維持されること", () => {
      // 白 (255, 255, 255, 255) & 黒 (0, 0, 0, 128)
      const src = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 128]);
      const res = applyGrayscaleToPixels(src);

      expect(res[0]).toBe(255);
      expect(res[1]).toBe(255);
      expect(res[2]).toBe(255);
      expect(res[3]).toBe(255);

      expect(res[4]).toBe(0);
      expect(res[5]).toBe(0);
      expect(res[6]).toBe(0);
      expect(res[7]).toBe(128);
    });
  });

  describe("applyColorHighlightToPixels", () => {
    it("ターゲット色に一致するピクセルが元の色を維持すること", () => {
      // ピクセル1: 赤 (255, 0, 0), ピクセル2: 青 (0, 0, 255)
      const src = new Uint8ClampedArray([
        255, 0, 0, 255,
        0, 0, 255, 255,
      ]);

      const targetRed = { r: 255, g: 0, b: 0 };
      const res = applyColorHighlightToPixels(src, targetRed, 10, 0.25);

      // ピクセル1（赤）は完全一致なので色そのまま
      expect(res[0]).toBe(255);
      expect(res[1]).toBe(0);
      expect(res[2]).toBe(0);
      expect(res[3]).toBe(255);

      // ピクセル2（青）は不一致なのでモノクロ化 & アルファ25%
      // 青の輝度: round(0.114 * 255) = 29, アルファ: round(255 * 0.25) = 64
      expect(res[4]).toBe(29);
      expect(res[5]).toBe(29);
      expect(res[6]).toBe(29);
      expect(res[7]).toBe(64);
    });

    it("透明ピクセル (A=0) に余分な着色が発生しないこと", () => {
      const src = new Uint8ClampedArray([0, 0, 0, 0]);
      const res = applyColorHighlightToPixels(src, { r: 255, g: 0, b: 0 });

      expect(res[3]).toBe(0);
    });
  });
});
