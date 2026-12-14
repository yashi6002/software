import { describe, it, expect } from "vitest";
import {
  applyUpdatedMetadataToItem,
  formatTagsForInput,
  replaceStockItemInList,
  validateAndBuildUpdatePayload,
} from "./stockEditor";
import { ArtworkItem, ReferenceItem, StockItem } from "@/types/psd";

const BASE_ARTWORK: ArtworkItem = {
  id: "art-1",
  type: "artwork",
  sourceKind: "psd",
  title: "元タイトル",
  referenceUrl: undefined,
  notes: "元メモ",
  tags: ["キャラ", "乗算"],
  createdAt: 1700000000000,
  thumbnailUrl: "https://example.supabase.co/storage/v1/object/public/thumbnails/items/a.png",
  thumbnailPath: "items/a.png",
  width: 800,
  height: 600,
  colors: [
    {
      hex: "#FAD6BE",
      rgb: { r: 250, g: 214, b: 190 },
      hsv: { h: 24, s: 24, v: 98 },
      percentage: 100,
      pixelCount: 1000,
    },
  ],
  isSample: false,
  psdData: {
    fileName: "sample.psd",
    fileSize: 1024,
    width: 800,
    height: 600,
    layers: [],
    dominantColors: [],
  },
};

const BASE_REFERENCE: ReferenceItem = {
  id: "ref-2",
  type: "reference",
  sourceKind: "image",
  title: "夕景資料",
  referenceUrl: "https://example.com/ref",
  notes: "暖色系",
  tags: ["背景", "夕景"],
  createdAt: 1700000001000,
  thumbnailUrl: "https://example.supabase.co/storage/v1/object/public/thumbnails/items/b.png",
  thumbnailPath: "items/b.png",
  width: 400,
  height: 300,
  colors: [],
  isSample: false,
};

describe("stockEditor", () => {
  describe("validateAndBuildUpdatePayload", () => {
    it("正常な入力をトリム・タグ正規化して更新ペイロードを生成できること", () => {
      const result = validateAndBuildUpdatePayload({
        type: "reference",
        title: "  更新後タイトル  ",
        referenceUrl: "  https://example.com/palette?id=1  ",
        notes: "  影は紫寄りの乗算  ",
        tagsInput: " #肌塗り, 影色、 乗算  肌塗り ",
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.payload).toEqual({
          type: "reference",
          title: "更新後タイトル",
          reference_url: "https://example.com/palette?id=1",
          memo: "影は紫寄りの乗算",
          tags: ["肌塗り", "影色", "乗算"],
        });
      }
    });

    it("参照URLが空または空白のみの場合は reference_url を null にすること", () => {
      const result = validateAndBuildUpdatePayload({
        type: "artwork",
        title: "タイトル",
        referenceUrl: "   ",
        notes: "",
        tagsInput: "",
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.payload.reference_url).toBeNull();
        expect(result.payload.tags).toEqual([]);
      }
    });

    it("タイトルが空文字または空白のみの場合にバリデーションエラーを返すこと", () => {
      const result = validateAndBuildUpdatePayload({
        type: "artwork",
        title: "   ",
        referenceUrl: "",
        notes: "メモ",
        tagsInput: "tag",
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors).toContain("タイトルを入力してください。");
      }
    });

    it("不正なURLや http/https 以外のスキームを拒否すること", () => {
      const invalidFormat = validateAndBuildUpdatePayload({
        type: "reference",
        title: "テスト",
        referenceUrl: "not-a-valid-url",
        notes: "",
        tagsInput: "",
      });
      expect(invalidFormat.ok).toBe(false);

      const jsScheme = validateAndBuildUpdatePayload({
        type: "reference",
        title: "テスト",
        referenceUrl: "javascript:alert(1)",
        notes: "",
        tagsInput: "",
      });
      expect(jsScheme.ok).toBe(false);
      if (!jsScheme.ok) {
        expect(jsScheme.errors[0]).toContain("http:// または https://");
      }
    });
  });

  describe("applyUpdatedMetadataToItem", () => {
    it("artwork から reference へ種別変更しても psdData やサムネイル・代表色を保持できること", () => {
      const updated = applyUpdatedMetadataToItem(BASE_ARTWORK, {
        type: "reference",
        title: "参考資料へ変更",
        reference_url: "https://example.com/new",
        memo: "新しいメモ",
        tags: ["参考", "配色"],
      });

      expect(updated.type).toBe("reference");
      expect(updated.id).toBe(BASE_ARTWORK.id);
      expect(updated.title).toBe("参考資料へ変更");
      expect(updated.referenceUrl).toBe("https://example.com/new");
      expect(updated.notes).toBe("新しいメモ");
      expect(updated.tags).toEqual(["参考", "配色"]);
      expect(updated.psdData).toBe(BASE_ARTWORK.psdData);
      expect(updated.thumbnailUrl).toBe(BASE_ARTWORK.thumbnailUrl);
      expect(updated.colors).toBe(BASE_ARTWORK.colors);
    });

    it("reference から artwork へ種別変更し、reference_url: null で URL を解除できること", () => {
      const updated = applyUpdatedMetadataToItem(BASE_REFERENCE, {
        type: "artwork",
        title: "自作へ変更",
        reference_url: null,
        memo: "",
        tags: [],
      });

      expect(updated.type).toBe("artwork");
      expect(updated.referenceUrl).toBeUndefined();
      expect(updated.sourceKind).toBe("image");
    });
  });

  describe("replaceStockItemInList", () => {
    it("対象IDの要素のみを差し替え、元配列を変更せず他要素の順序を保つこと", () => {
      const list: StockItem[] = [BASE_ARTWORK, BASE_REFERENCE];
      const updatedFirst = applyUpdatedMetadataToItem(BASE_ARTWORK, {
        type: "artwork",
        title: "差し替え後タイトル",
        reference_url: null,
        memo: "更新メモ",
        tags: ["更新済"],
      });

      const nextList = replaceStockItemInList(list, updatedFirst);

      expect(nextList).not.toBe(list);
      expect(nextList).toHaveLength(2);
      expect(nextList[0].title).toBe("差し替え後タイトル");
      expect(nextList[1]).toBe(BASE_REFERENCE);
      // 元配列は非破壊であること
      expect(list[0].title).toBe("元タイトル");
    });

    it("該当IDが存在しない場合は元の要素のまま新しい配列を返すこと", () => {
      const list: StockItem[] = [BASE_REFERENCE];
      const nextList = replaceStockItemInList(list, BASE_ARTWORK);
      expect(nextList).toEqual([BASE_REFERENCE]);
    });
  });

  describe("formatTagsForInput", () => {
    it("タグ配列をカンマ区切り文字列へ整形できること", () => {
      expect(formatTagsForInput(["肌塗り", "影色", "乗算"])).toBe("肌塗り, 影色, 乗算");
      expect(formatTagsForInput([])).toBe("");
    });
  });
});
