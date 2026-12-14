import {
  ArtworkItem,
  ReferenceItem,
  StockItem,
  StockItemType,
} from "@/types/psd";
import { StockItemUpdatePayload } from "@/types/database";
import { parseTagsInput } from "./canvasFilterUtils";

export interface EditStockItemFormValues {
  readonly type: StockItemType;
  readonly title: string;
  readonly referenceUrl: string;
  readonly notes: string;
  readonly tagsInput: string;
}

export type UpdateValidationResult =
  | { readonly ok: true; readonly payload: StockItemUpdatePayload }
  | { readonly ok: false; readonly errors: readonly string[] };

/**
 * 参照URLが http:// または https:// 形式の有効なURLかを判定する純粋関数
 */
function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * 編集フォームの入力値を検証し、`stock_items` テーブル更新用の厳密なペイロードを生成する純粋関数
 */
export function validateAndBuildUpdatePayload(
  input: EditStockItemFormValues
): UpdateValidationResult {
  const errors: string[] = [];

  const trimmedTitle = input.title.trim();
  if (trimmedTitle.length === 0) {
    errors.push("タイトルを入力してください。");
  }

  const trimmedUrl = input.referenceUrl.trim();
  let normalizedUrl: string | null = null;
  if (trimmedUrl.length > 0) {
    if (!isValidHttpUrl(trimmedUrl)) {
      errors.push(
        "参照URLは http:// または https:// から始まる有効なURLを入力してください。"
      );
    } else {
      normalizedUrl = trimmedUrl;
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const normalizedTags = parseTagsInput(input.tagsInput);

  return {
    ok: true,
    payload: {
      type: input.type,
      title: trimmedTitle,
      reference_url: normalizedUrl,
      memo: input.notes.trim(),
      tags: normalizedTags,
    },
  };
}

/**
 * 更新後のメタデータを元の StockItem へ安全に反映する純粋関数。
 * メモリ上の imageCanvas / psdData / thumbnailUrl / colors 等を保持したまま
 * 判別可能なユニオン型（ReferenceItem | ArtworkItem）として再構築する。
 */
export function applyUpdatedMetadataToItem(
  original: StockItem,
  updated: StockItemUpdatePayload
): StockItem {
  const common = {
    id: original.id,
    title: updated.title,
    referenceUrl: updated.reference_url ?? undefined,
    notes: updated.memo,
    tags: [...updated.tags],
    createdAt: original.createdAt,
    thumbnailUrl: original.thumbnailUrl,
    thumbnailPath: original.thumbnailPath,
    width: original.width,
    height: original.height,
    colors: original.colors,
    isSample: original.isSample,
  };

  if (updated.type === "reference") {
    const refItem: ReferenceItem = {
      ...common,
      type: "reference",
      sourceKind: original.sourceKind,
      imageCanvas: original.imageCanvas,
      psdData: original.psdData,
    };
    return refItem;
  }

  const artItem: ArtworkItem = {
    ...common,
    type: "artwork",
    sourceKind: original.sourceKind,
    psdData: original.psdData,
    imageCanvas: original.imageCanvas,
  };
  return artItem;
}

/**
 * アイテム一覧配列内の該当ID要素だけを差し替えた新配列を返すイミュータブルな純粋関数
 */
export function replaceStockItemInList(
  items: readonly StockItem[],
  updated: StockItem
): StockItem[] {
  return items.map((item) => (item.id === updated.id ? updated : item));
}

/**
 * タグ配列を編集フォーム用のカンマ区切り文字列へ整形する純粋関数
 */
export function formatTagsForInput(tags: readonly string[]): string {
  return tags.join(", ");
}
