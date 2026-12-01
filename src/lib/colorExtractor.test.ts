import { describe, it, expect } from "vitest";
import {
  extractDominantColors,
  rgbToHex,
  rgbToHsv,
  formatHsv,
  calculateColorDistance,
} from "./colorExtractor";

describe("colorExtractor", () => {
  describe("rgbToHex", () => {
    it("正確にHEX形式へ変換できること", () => {
      expect(rgbToHex(255, 0, 0)).toBe("#FF0000");
      expect(rgbToHex(0, 255, 0)).toBe("#00FF00");
      expect(rgbToHex(0, 0, 255)).toBe("#0000FF");
      expect(rgbToHex(255, 255, 255)).toBe("#FFFFFF");
      expect(rgbToHex(0, 0, 0)).toBe("#000000");
    });
  });

  describe("rgbToHsv & formatHsv", () => {
    it("純色（赤、緑、青）を正確にHSVへ変換できること", () => {
      // 赤 (255, 0, 0) -> H: 0, S: 100%, V: 100%
      expect(rgbToHsv(255, 0, 0)).toEqual({ h: 0, s: 100, v: 100 });
      // 緑 (0, 255, 0) -> H: 120, S: 100%, V: 100%
      expect(rgbToHsv(0, 255, 0)).toEqual({ h: 120, s: 100, v: 100 });
      // 青 (0, 0, 255) -> H: 240, S: 100%, V: 100%
      expect(rgbToHsv(0, 0, 255)).toEqual({ h: 240, s: 100, v: 100 });
      // 黒 (0, 0, 0) -> H: 0, S: 0%, V: 0%
      expect(rgbToHsv(0, 0, 0)).toEqual({ h: 0, s: 0, v: 0 });
    });

    it("formatHsvで分かりやすい文字列が出力されること", () => {
      expect(formatHsv({ h: 210, s: 65, v: 90 })).toBe("H:210° S:65% V:90%");
    });
  });

  describe("calculateColorDistance", () => {
    it("同色の距離は0であること", () => {
      expect(
        calculateColorDistance({ r: 100, g: 100, b: 100 }, { r: 100, g: 100, b: 100 })
      ).toBe(0);
    });

    it("異なる色の距離を正確に計算できること", () => {
      const dist = calculateColorDistance({ r: 0, g: 0, b: 0 }, { r: 3, g: 4, b: 0 });
      expect(dist).toBe(5);
    });
  });

  describe("extractDominantColors", () => {
    it("単一色（赤）のRGBA配列から正しく代表色とHSVが抽出されること", () => {
      const data = new Uint8ClampedArray(100 * 4);
      for (let i = 0; i < data.length; i += 4) {
        data[i] = 255;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 255;
      }

      const result = extractDominantColors(data);
      expect(result).toHaveLength(1);
      expect(result[0].hex).toBe("#FF0000");
      expect(result[0].hsv).toEqual({ h: 0, s: 100, v: 100 });
      expect(result[0].percentage).toBe(100);
      expect(result[0].pixelCount).toBe(100);
    });

    it("透明ピクセル（アルファ値が閾値未満）が除外されること", () => {
      const data = new Uint8ClampedArray(100 * 4);
      for (let i = 0; i < 50 * 4; i += 4) {
        data[i] = 255;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 255;
      }
      for (let i = 50 * 4; i < 100 * 4; i += 4) {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 255;
        data[i + 3] = 0;
      }

      const result = extractDominantColors(data, { alphaThreshold: 128 });
      expect(result).toHaveLength(1);
      expect(result[0].hex).toBe("#FF0000");
      expect(result[0].pixelCount).toBe(50);
      expect(result[0].percentage).toBe(100);
    });

    it("類似色がマージされ、分散しないこと", () => {
      const data = new Uint8ClampedArray(100 * 4);
      for (let i = 0; i < 70 * 4; i += 4) {
        data[i] = 255;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 255;
      }
      for (let i = 70 * 4; i < 100 * 4; i += 4) {
        data[i] = 254;
        data[i + 1] = 2;
        data[i + 2] = 1;
        data[i + 3] = 255;
      }

      const result = extractDominantColors(data, {
        maxColors: 5,
        colorDistanceThreshold: 25,
      });

      expect(result).toHaveLength(1);
      expect(result[0].pixelCount).toBe(100);
      expect(result[0].percentage).toBe(100);
    });

    it("明確に異なる複数色が上位順に抽出されること", () => {
      const data = new Uint8ClampedArray(100 * 4);
      for (let i = 0; i < 60 * 4; i += 4) {
        data[i] = 255;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 255;
      }
      for (let i = 60 * 4; i < 90 * 4; i += 4) {
        data[i] = 0;
        data[i + 1] = 255;
        data[i + 2] = 0;
        data[i + 3] = 255;
      }
      for (let i = 90 * 4; i < 100 * 4; i += 4) {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 255;
        data[i + 3] = 255;
      }

      const result = extractDominantColors(data, { maxColors: 3 });
      expect(result).toHaveLength(3);
      expect(result[0].hex).toBe("#FF0000");
      expect(result[0].percentage).toBe(60);
      expect(result[1].hex).toBe("#00FF00");
      expect(result[1].percentage).toBe(30);
      expect(result[2].hex).toBe("#0000FF");
      expect(result[2].percentage).toBe(10);
    });

    it("空または全透明データで例外を起こさず空配列を返すこと", () => {
      const emptyData = new Uint8ClampedArray(0);
      expect(extractDominantColors(emptyData)).toEqual([]);

      const allTransparent = new Uint8ClampedArray(16);
      expect(extractDominantColors(allTransparent)).toEqual([]);
    });
  });
});
