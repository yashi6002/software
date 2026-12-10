import { StockFilterTab, StockItem } from "@/types/psd";

export interface StockFilterCriteria {
  readonly tab: StockFilterTab;
  readonly keyword: string;
  readonly selectedTags: readonly string[];
}

export interface TagCount {
  readonly tag: string;
  readonly count: number;
}

/**
 * 種別タブ・選択タグチップ・検索キーワード（タイトル/メモ/タグへの部分一致）を
 * 組み合わせて StockItem 配列を絞り込む純粋関数
 */
export function filterStockItems(
  items: readonly StockItem[],
  criteria: StockFilterCriteria
): StockItem[] {
  const { tab, keyword, selectedTags } = criteria;

  // 全角・半角スペースで分割し、小文字化した検索語句配列を作成（複数語 AND 検索）
  const normalizedKeywords = keyword
    .trim()
    .toLowerCase()
    .split(/[\s\u3000]+/)
    .filter((token) => token.length > 0);

  const normalizedSelectedTags = selectedTags
    .map((tag) => tag.trim().toLowerCase())
    .filter((tag) => tag.length > 0);

  return items.filter((item) => {
    // 1. 種別タブ絞り込み
    if (tab !== "all" && item.type !== tab) {
      return false;
    }

    // 2. タグチップ絞り込み（選択されたタグをすべて持つアイテムのみ通過）
    if (normalizedSelectedTags.length > 0) {
      const itemTagSet = new Set(item.tags.map((t) => t.toLowerCase()));
      const hasAllTags = normalizedSelectedTags.every((tag) => itemTagSet.has(tag));
      if (!hasAllTags) {
        return false;
      }
    }

    // 3. キーワード部分一致検索（タイトル・メモ・タグ名のいずれかに全語句が含まれるか）
    if (normalizedKeywords.length > 0) {
      const titleLower = item.title.toLowerCase();
      const notesLower = item.notes.toLowerCase();
      const tagsLower = item.tags.map((t) => t.toLowerCase());

      const matchesAllTerms = normalizedKeywords.every(
        (term) =>
          titleLower.includes(term) ||
          notesLower.includes(term) ||
          tagsLower.some((tag) => tag.includes(term))
      );

      if (!matchesAllTerms) {
        return false;
      }
    }

    return true;
  });
}

/**
 * 登録済みアイテム全体からタグを集計し、出現回数降順（同数なら辞書順）で返す純粋関数
 */
export function extractTagCounts(items: readonly StockItem[]): TagCount[] {
  const counts = new Map<string, number>();

  for (const item of items) {
    // 同一アイテム内の重複タグは1回としてカウント
    const uniqueTags = new Set(item.tags);
    for (const tag of uniqueTags) {
      const trimmed = tag.trim();
      if (!trimmed) continue;
      counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      return a.tag.localeCompare(b.tag, "ja");
    });
}
