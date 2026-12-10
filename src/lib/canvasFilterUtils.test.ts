import { describe, it, expect } from "vitest";
import {
  applyGrayscaleToPixels,
  applyColorHighlightToPixels,
  parseTagsInput,
} from "./canvasFilterUtils";

describe("canvasFilterUtils", () => {
  describe("applyGrayscaleToPixels", () => {
    it("純色（赤・緑・青）がRec.601輝度式に基づきモノクロ変換され、アルファ値が維持されること", () => {
      // 赤: round(0.299 * 255) = 76
      // 緑: round(0.587 * 255) = 150
      // 青: round(0.114 * 255) = 29
      const src = new Uint8ClampedArray([
        255, 0, 0, 255,
        0, 255, 0, 200,
        0, 0, 255, 100,
      ]);
      const res = applyGrayscaleToPixels(src);

      expect(Array.from(res.slice(0, 4))).toEqual([76, 76, 76, 255]);
      expect(Array.from(res.slice(4, 8))).toEqual([150, 150, 150, 200]);
      expect(Array.from(res.slice(8, 12))).toEqual([29, 29, 29, 100]);
    });

    it("白と黒が正確に維持され、元の配列を変更しないこと（イミュータブル）", () => {
      const src = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 128]);
      const snapshot = new Uint8ClampedArray(src);
      const res = applyGrayscaleToPixels(src);

      expect(Array.from(res)).toEqual([255, 255, 255, 255, 0, 0, 0, 128]);
      expect(Array.from(src)).toEqual(Array.from(snapshot));
      expect(res).not.toBe(src);
    });
  });

  describe("applyColorHighlightToPixels", () => {
    it("ターゲット色と近いピクセルは元の色を維持し、遠いピクセルは半透明モノクロに落ちること", () => {
      // ピクセル1: 赤 (255, 0, 0) -> 距離 0 (一致)
      // ピクセル2: 青 (0, 0, 255) -> 距離 360.6 (不一致)
      const src = new Uint8ClampedArray([
        255, 0, 0, 255,
        0, 0, 255, 255,
      ]);

      const targetRed = { r: 255, g: 0, b: 0 };
      const res = applyColorHighlightToPixels(src, targetRed, 10, 0.25);

      expect(Array.from(res.slice(0, 4))).toEqual([255, 0, 0, 255]);
      // 青の輝度: round(0.114 * 255) = 29, アルファ: round(255 * 0.25) = 64
      expect(Array.from(res.slice(4, 8))).toEqual([29, 29, 29, 64]);
    });

    it("色距離がしきい値ちょうどの境界値（dist === tolerance）を一致として維持すること", () => {
      // (100, 100, 100) vs (103, 104, 100) -> 距離ちょうど 5
      // (100, 100, 100) vs (106, 100, 100) -> 距離 6 (しきい値超過)
      const src = new Uint8ClampedArray([
        103, 104, 100, 255,
        106, 100, 100, 255,
      ]);
      const target = { r: 100, g: 100, b: 100 };
      const res = applyColorHighlightToPixels(src, target, 5, 0.25);

      expect(Array.from(res.slice(0, 4))).toEqual([103, 104, 100, 255]);
      expect(res[7]).toBe(64);
    });

    it("完全透明ピクセル (A=0) に余分な着色が発生せず、元配列も変更されないこと", () => {
      const src = new Uint8ClampedArray([255, 0, 0, 0]);
      const snapshot = new Uint8ClampedArray(src);
      const res = applyColorHighlightToPixels(src, { r: 255, g: 0, b: 0 });

      expect(Array.from(res)).toEqual([0, 0, 0, 0]);
      expect(Array.from(src)).toEqual(Array.from(snapshot));
    });
  });

  describe("parseTagsInput", () => {
    it("カンマ・読点・空白・先頭#を正規化し、重複を除去すること", () => {
      expect(parseTagsInput("肌塗り, #影色、 乗算  肌塗り, ##ハイライト")).toEqual([
        "肌塗り",
        "影色",
        "乗算",
        "ハイライト",
      ]);
    });

    it("空文字や区切り文字のみの場合は空配列を返すこと", () => {
      expect(parseTagsInput(" , 、  ")).toEqual([]);
    });
  });
});
