import { describe, it, expect } from "vitest";
import { getBlendModeLabel, collectFallbackColorsFromLayers } from "./psdReader";
import { ParsedLayer } from "@/types/psd";

describe("psdReader pure helpers", () => {
  describe("getBlendModeLabel", () => {
    it("代表的な合成モードを日本語表記に変換できること", () => {
      expect(getBlendModeLabel("normal")).toBe("通常");
      expect(getBlendModeLabel("multiply")).toBe("乗算");
      expect(getBlendModeLabel("screen")).toBe("スクリーン");
      expect(getBlendModeLabel("overlay")).toBe("オーバーレイ");
      expect(getBlendModeLabel("linear dodge")).toBe("覆い焼き(発光)");
      expect(getBlendModeLabel("MULTIPLY")).toBe("乗算");
    });

    it("未指定は通常、未知のモードはそのまま返すこと", () => {
      expect(getBlendModeLabel(undefined)).toBe("通常");
      expect(getBlendModeLabel("custom mode")).toBe("custom mode");
    });
  });

  describe("collectFallbackColorsFromLayers", () => {
    it("フォルダ配下の可視レイヤーからピクセル数上位の色を重複排除して収集すること", () => {
      const layers: ParsedLayer[] = [
        {
          id: "folder_1",
          name: "キャラ",
          visible: true,
          opacity: 1,
          blendMode: "pass through",
          blendModeLabel: "通過",
          isFolder: true,
          isEmpty: false,
          width: 100,
          height: 100,
          left: 0,
          top: 0,
          colors: [],
          totalOpaquePixels: 0,
          children: [
            {
              id: "skin",
              name: "肌塗り",
              visible: true,
              opacity: 1,
              blendMode: "normal",
              blendModeLabel: "通常",
              isFolder: false,
              isEmpty: false,
              width: 100,
              height: 100,
              left: 0,
              top: 0,
              totalOpaquePixels: 500,
              colors: [
                {
                  hex: "#FFE0C8",
                  rgb: { r: 255, g: 224, b: 200 },
                  hsv: { h: 26, s: 22, v: 100 },
                  percentage: 100,
                  pixelCount: 500,
                },
              ],
            },
            {
              id: "hidden_layer",
              name: "非表示ラフ",
              visible: false,
              opacity: 1,
              blendMode: "normal",
              blendModeLabel: "通常",
              isFolder: false,
              isEmpty: false,
              width: 100,
              height: 100,
              left: 0,
              top: 0,
              totalOpaquePixels: 900,
              colors: [
                {
                  hex: "#00FF00",
                  rgb: { r: 0, g: 255, b: 0 },
                  hsv: { h: 120, s: 100, v: 100 },
                  percentage: 100,
                  pixelCount: 900,
                },
              ],
            },
          ],
        },
        {
          id: "hair",
          name: "髪塗り",
          visible: true,
          opacity: 1,
          blendMode: "normal",
          blendModeLabel: "通常",
          isFolder: false,
          isEmpty: false,
          width: 100,
          height: 100,
          left: 0,
          top: 0,
          totalOpaquePixels: 800,
          colors: [
            {
              hex: "#2B3A67",
              rgb: { r: 43, g: 58, b: 103 },
              hsv: { h: 225, s: 58, v: 40 },
              percentage: 100,
              pixelCount: 800,
            },
          ],
        },
      ];

      const collected = collectFallbackColorsFromLayers(layers, 5);
      expect(collected.map((c) => c.hex)).toEqual(["#2B3A67", "#FFE0C8"]);
    });
  });
});
