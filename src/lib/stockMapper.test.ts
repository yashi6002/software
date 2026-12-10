import { describe, it, expect } from "vitest";
import {
  buildStockItemInsertPayload,
  extractStoragePathFromUrl,
  flattenLayersForDb,
  mapRowToStockItem,
  parseExtractedColors,
} from "./stockMapper";
import { PsdLayerRow, StockItemRow } from "@/types/database";
import { ParsedLayer } from "@/types/psd";

describe("stockMapper", () => {
  describe("parseExtractedColors", () => {
    it("正常なJSONB配列を ExtractedColor[] へ変換できること", () => {
      const raw: unknown = [
        {
          hex: "#ff0000",
          rgb: { r: 255, g: 0, b: 0 },
          hsv: { h: 0, s: 100, v: 100 },
          percentage: 62.5,
          pixelCount: 1200,
        },
      ];

      const result = parseExtractedColors(raw);
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        hex: "#FF0000",
        rgb: { r: 255, g: 0, b: 0 },
        hsv: { h: 0, s: 100, v: 100 },
        percentage: 62.5,
        pixelCount: 1200,
      });
    });

    it("hsv や hex が欠損していても rgb から安全に補完し、不正エントリを除外すること", () => {
      const raw: unknown = [
        {
          rgb: { r: 0, g: 255, b: 0 },
          percentage: 50,
          pixelCount: 500,
        },
        null,
        { invalid: true },
        { rgb: { r: "bad", g: 0, b: 0 } },
      ];

      const result = parseExtractedColors(raw);
      expect(result).toHaveLength(1);
      expect(result[0].hex).toBe("#00FF00");
      expect(result[0].hsv).toEqual({ h: 120, s: 100, v: 100 });
    });

    it("配列以外の入力に対して空配列を返すこと", () => {
      expect(parseExtractedColors(null)).toEqual([]);
      expect(parseExtractedColors("invalid")).toEqual([]);
    });
  });

  describe("mapRowToStockItem", () => {
    it("artwork レコードと psd_layers を layer_order 昇順で StockItem へ変換できること", () => {
      const row: StockItemRow = {
        id: "11111111-1111-1111-1111-111111111111",
        type: "artwork",
        source_kind: "psd",
        title: "キャラ立ち絵",
        reference_url: null,
        memo: "影は乗算65%",
        tags: ["キャラ", "乗算"],
        thumbnail_url: "https://example.supabase.co/storage/v1/object/public/thumbnails/items/a.png",
        thumbnail_path: "items/a.png",
        width: 1200,
        height: 1600,
        dominant_colors: [
          {
            hex: "#FAD6BE",
            rgb: { r: 250, g: 214, b: 190 },
            hsv: { h: 24, s: 24, v: 98 },
            percentage: 40,
            pixelCount: 4000,
          },
        ],
        created_at: "2026-12-10T10:00:00.000Z",
      };

      const layerRows: PsdLayerRow[] = [
        {
          id: "layer-2",
          stock_item_id: row.id,
          layer_name: "影塗り",
          blend_mode: "multiply",
          opacity: 0.65,
          visible: true,
          is_empty: false,
          dominant_colors: [],
          layer_order: 1,
        },
        {
          id: "layer-1",
          stock_item_id: row.id,
          layer_name: "線画",
          blend_mode: "normal",
          opacity: 1,
          visible: true,
          is_empty: false,
          dominant_colors: [],
          layer_order: 0,
        },
      ];

      const item = mapRowToStockItem(row, layerRows);
      expect(item.type).toBe("artwork");
      expect(item.title).toBe("キャラ立ち絵");
      expect(item.notes).toBe("影は乗算65%");
      expect(item.thumbnailPath).toBe("items/a.png");
      expect(item.isSample).toBe(false);
      expect(item.psdData?.layers.map((l) => l.name)).toEqual(["線画", "影塗り"]);
      expect(item.psdData?.layers[1].blendModeLabel).toBe("乗算");
      expect(item.psdData?.layers[1].opacity).toBe(0.65);
    });

    it("reference レコードを ReferenceItem として変換できること", () => {
      const row: StockItemRow = {
        id: "22222222-2222-2222-2222-222222222222",
        type: "reference",
        source_kind: "image",
        title: "夕景資料",
        reference_url: "https://example.com/ref",
        memo: "暖色系",
        tags: ["背景", "夕景"],
        thumbnail_url: "https://example.supabase.co/storage/v1/object/public/thumbnails/items/b.png",
        thumbnail_path: "items/b.png",
        width: 800,
        height: 600,
        dominant_colors: [],
        created_at: "2026-12-10T11:00:00.000Z",
      };

      const item = mapRowToStockItem(row, []);
      expect(item.type).toBe("reference");
      expect(item.referenceUrl).toBe("https://example.com/ref");
      expect(item.psdData).toBeUndefined();
    });
  });

  describe("flattenLayersForDb", () => {
    it("フォルダ階層をスラッシュ連結名に展開し、連番 layer_order を付与すること", () => {
      const layers: ParsedLayer[] = [
        {
          id: "f1",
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
              id: "l1",
              name: "肌影",
              visible: true,
              opacity: 0.7,
              blendMode: "multiply",
              blendModeLabel: "乗算",
              isFolder: false,
              isEmpty: false,
              width: 100,
              height: 100,
              left: 0,
              top: 0,
              colors: [],
              totalOpaquePixels: 100,
            },
          ],
        },
        {
          id: "l2",
          name: "背景",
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
          colors: [],
          totalOpaquePixels: 200,
        },
      ];

      const flattened = flattenLayersForDb(layers);
      expect(flattened).toHaveLength(2);
      expect(flattened[0].layer_name).toBe("キャラ / 肌影");
      expect(flattened[0].layer_order).toBe(0);
      expect(flattened[0].blend_mode).toBe("multiply");
      expect(flattened[1].layer_name).toBe("背景");
      expect(flattened[1].layer_order).toBe(1);
    });
  });

  describe("buildStockItemInsertPayload & extractStoragePathFromUrl", () => {
    it("INSERT ペイロードで空URLを null へ正規化すること", () => {
      const payload = buildStockItemInsertPayload({
        type: "reference",
        sourceKind: "image",
        title: "  テスト  ",
        referenceUrl: "   ",
        notes: "  メモ  ",
        tags: ["tag1"],
        thumbnailUrl: "https://example.com/a.png",
        thumbnailPath: "items/a.png",
        width: 400.4,
        height: 300.6,
        colors: [],
      });

      expect(payload.title).toBe("テスト");
      expect(payload.reference_url).toBeNull();
      expect(payload.memo).toBe("メモ");
      expect(payload.width).toBe(400);
      expect(payload.height).toBe(301);
    });

    it("Supabase Storage の公開URLからオブジェクトパスを正しく抽出できること", () => {
      const url =
        "https://abc.supabase.co/storage/v1/object/public/thumbnails/items/test-123.png?t=1234";
      expect(extractStoragePathFromUrl(url, "thumbnails")).toBe("items/test-123.png");
      expect(extractStoragePathFromUrl("data:image/png;base64,AAA", "thumbnails")).toBeNull();
    });
  });
});
