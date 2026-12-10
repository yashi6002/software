import { describe, it, expect } from "vitest";
import { extractTagCounts, filterStockItems } from "./stockFilter";
import { ArtworkItem, ReferenceItem, StockItem } from "@/types/psd";

const SAMPLE_ITEMS: StockItem[] = [
  {
    id: "1",
    type: "reference",
    sourceKind: "image",
    title: "Sunset Sky Palette",
    notes: "夕焼けの逆光と暖色ハイライト",
    tags: ["背景", "夕景", "暖色"],
    createdAt: 1000,
    thumbnailUrl: "",
    width: 400,
    height: 300,
    colors: [],
  } satisfies ReferenceItem,
  {
    id: "2",
    type: "artwork",
    sourceKind: "psd",
    title: "キャラ肌塗りレシピ",
    notes: "乗算レイヤーで紫系の環境光を入れる",
    tags: ["キャラ", "乗算", "夕景"],
    createdAt: 2000,
    thumbnailUrl: "",
    width: 400,
    height: 300,
    colors: [],
  } satisfies ArtworkItem,
  {
    id: "3",
    type: "artwork",
    sourceKind: "psd",
    title: "ネオン背景ラフ",
    notes: "シアンとマゼンタの対比",
    tags: ["背景", "ネオン"],
    createdAt: 3000,
    thumbnailUrl: "",
    width: 400,
    height: 300,
    colors: [],
  } satisfies ArtworkItem,
];

describe("stockFilter", () => {
  describe("filterStockItems", () => {
    it("種別タブのみで正しく絞り込めること", () => {
      expect(
        filterStockItems(SAMPLE_ITEMS, { tab: "all", keyword: "", selectedTags: [] })
      ).toHaveLength(3);

      const refs = filterStockItems(SAMPLE_ITEMS, {
        tab: "reference",
        keyword: "",
        selectedTags: [],
      });
      expect(refs.map((i) => i.id)).toEqual(["1"]);

      const arts = filterStockItems(SAMPLE_ITEMS, {
        tab: "artwork",
        keyword: "",
        selectedTags: [],
      });
      expect(arts.map((i) => i.id)).toEqual(["2", "3"]);
    });

    it("タイトル・メモ・タグに対する大文字小文字無視の部分一致検索ができること", () => {
      // タイトル一致（大文字小文字無視）
      expect(
        filterStockItems(SAMPLE_ITEMS, {
          tab: "all",
          keyword: "sunset",
          selectedTags: [],
        }).map((i) => i.id)
      ).toEqual(["1"]);

      // メモ一致
      expect(
        filterStockItems(SAMPLE_ITEMS, {
          tab: "all",
          keyword: "環境光",
          selectedTags: [],
        }).map((i) => i.id)
      ).toEqual(["2"]);

      // タグ名一致
      expect(
        filterStockItems(SAMPLE_ITEMS, {
          tab: "all",
          keyword: "ネオン",
          selectedTags: [],
        }).map((i) => i.id)
      ).toEqual(["3"]);
    });

    it("スペース区切りの複数キーワードで AND 検索できること", () => {
      const matched = filterStockItems(SAMPLE_ITEMS, {
        tab: "all",
        keyword: "キャラ　紫系",
        selectedTags: [],
      });
      expect(matched.map((i) => i.id)).toEqual(["2"]);
    });

    it("種別タブ・選択タグチップ・検索キーワードの複合フィルタリングができること", () => {
      const matched = filterStockItems(SAMPLE_ITEMS, {
        tab: "artwork",
        keyword: "乗算",
        selectedTags: ["夕景", "キャラ"],
      });
      expect(matched.map((i) => i.id)).toEqual(["2"]);

      // 種別が合わない場合は除外される
      const noMatch = filterStockItems(SAMPLE_ITEMS, {
        tab: "reference",
        keyword: "乗算",
        selectedTags: ["夕景"],
      });
      expect(noMatch).toHaveLength(0);
    });
  });

  describe("extractTagCounts", () => {
    it("全アイテムのタグ件数を集計し、出現回数降順・同数時は辞書順で返すこと", () => {
      const tagCounts = extractTagCounts(SAMPLE_ITEMS);
      // 2回出現: 夕景, 背景（日本語ロケール辞書順）
      expect(tagCounts.slice(0, 2).map((t) => t.count)).toEqual([2, 2]);
      expect(new Set(tagCounts.slice(0, 2).map((t) => t.tag))).toEqual(
        new Set(["背景", "夕景"])
      );
      expect(tagCounts.find((t) => t.tag === "乗算")?.count).toBe(1);
      expect(tagCounts.find((t) => t.tag === "ネオン")?.count).toBe(1);
    });
  });
});
