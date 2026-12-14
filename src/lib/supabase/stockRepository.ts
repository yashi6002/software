import {
  ArtworkItem,
  ExtractedColor,
  PsdAnalysisResult,
  ReferenceItem,
  StockItem,
  StockItemType,
} from "@/types/psd";
import {
  PsdLayerInsertPayload,
  PsdLayerRow,
  StockItemUpdatePayload,
} from "@/types/database";
import {
  buildStockItemInsertPayload,
  extractStoragePathFromUrl,
  flattenLayersForDb,
  mapRowToStockItem,
} from "@/lib/stockMapper";
import { applyUpdatedMetadataToItem } from "@/lib/stockEditor";
import { getSupabaseClient } from "./client";

export const THUMBNAILS_BUCKET = "thumbnails";

export interface CreateStockItemParams {
  readonly type: StockItemType;
  readonly sourceKind: "image" | "psd";
  readonly title: string;
  readonly referenceUrl?: string;
  readonly notes: string;
  readonly tags: readonly string[];
  readonly width: number;
  readonly height: number;
  readonly colors: readonly ExtractedColor[];
  readonly thumbnailUrl: string;
  readonly psdData?: PsdAnalysisResult;
  readonly imageCanvas?: HTMLCanvasElement;
}

/**
 * Canvas または DataURL からアップロード用の PNG Blob を生成する
 */
async function createThumbnailBlob(
  canvas?: HTMLCanvasElement,
  fallbackDataUrl?: string
): Promise<Blob | null> {
  if (canvas && canvas.width > 0 && canvas.height > 0 && typeof document !== "undefined") {
    const maxDim = 800;
    let targetCanvas = canvas;

    if (canvas.width > maxDim || canvas.height > maxDim) {
      const scale = Math.min(maxDim / canvas.width, maxDim / canvas.height);
      const resized = document.createElement("canvas");
      resized.width = Math.max(1, Math.round(canvas.width * scale));
      resized.height = Math.max(1, Math.round(canvas.height * scale));
      const ctx = resized.getContext("2d");
      if (ctx) {
        ctx.drawImage(canvas, 0, 0, resized.width, resized.height);
        targetCanvas = resized;
      }
    }

    const blob = await new Promise<Blob | null>((resolve) => {
      targetCanvas.toBlob((result) => resolve(result), "image/png");
    });
    if (blob) {
      return blob;
    }
  }

  if (fallbackDataUrl && fallbackDataUrl.startsWith("data:")) {
    const response = await fetch(fallbackDataUrl);
    return await response.blob();
  }

  return null;
}

/**
 * サムネイル Blob を Supabase Storage の `thumbnails` バケットへアップロードする
 */
async function uploadThumbnailToStorage(
  blob: Blob
): Promise<{ publicUrl: string; storagePath: string }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Supabase が設定されていません。");
  }

  const extension = blob.type === "image/jpeg" ? "jpg" : "png";
  const uniqueId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const storagePath = `items/${uniqueId}.${extension}`;

  const { error: uploadError } = await client.storage
    .from(THUMBNAILS_BUCKET)
    .upload(storagePath, blob, {
      contentType: blob.type || "image/png",
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`サムネイル画像のアップロードに失敗しました: ${uploadError.message}`);
  }

  const { data: publicUrlData } = client.storage
    .from(THUMBNAILS_BUCKET)
    .getPublicUrl(storagePath);

  return {
    publicUrl: publicUrlData.publicUrl,
    storagePath,
  };
}

/**
 * Supabase から登録済みアイテム一覧（紐づく PSD レイヤーレシピ含む）を取得する
 */
export async function fetchStockItems(): Promise<StockItem[]> {
  const client = getSupabaseClient();
  if (!client) {
    return [];
  }

  const { data: itemRows, error: itemsError } = await client
    .from("stock_items")
    .select("*")
    .order("created_at", { ascending: false });

  if (itemsError) {
    throw new Error(`データの取得に失敗しました: ${itemsError.message}`);
  }

  if (!itemRows || itemRows.length === 0) {
    return [];
  }

  const itemIds = itemRows.map((row) => row.id);
  const { data: layerRows, error: layersError } = await client
    .from("psd_layers")
    .select("*")
    .in("stock_item_id", itemIds)
    .order("layer_order", { ascending: true });

  if (layersError) {
    throw new Error(`レイヤーレシピの取得に失敗しました: ${layersError.message}`);
  }

  const layersByItemId = new Map<string, PsdLayerRow[]>();
  for (const layerRow of layerRows ?? []) {
    const existing = layersByItemId.get(layerRow.stock_item_id);
    if (existing) {
      existing.push(layerRow);
    } else {
      layersByItemId.set(layerRow.stock_item_id, [layerRow]);
    }
  }

  return itemRows.map((row) =>
    mapRowToStockItem(row, layersByItemId.get(row.id) ?? [])
  );
}

/**
 * 新規アイテムを Supabase Storage（サムネイル）および PostgreSQL（stock_items / psd_layers）へ保存する
 */
export async function createStockItem(
  params: CreateStockItemParams
): Promise<StockItem> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      "Supabase 環境変数が設定されていないため保存できません（.env.local を確認してください）。"
    );
  }

  // 1. サムネイル画像を Storage へアップロード（生の .psd ファイルはアップロードしない）
  const sourceCanvas = params.psdData?.compositeCanvas ?? params.imageCanvas;
  const thumbnailBlob = await createThumbnailBlob(sourceCanvas, params.thumbnailUrl);

  let uploadedUrl = params.thumbnailUrl;
  let uploadedPath: string | null = null;

  if (thumbnailBlob) {
    const uploaded = await uploadThumbnailToStorage(thumbnailBlob);
    uploadedUrl = uploaded.publicUrl;
    uploadedPath = uploaded.storagePath;
  }

  // 2. stock_items テーブルへ登録
  const insertPayload = buildStockItemInsertPayload({
    type: params.type,
    sourceKind: params.sourceKind,
    title: params.title,
    referenceUrl: params.referenceUrl,
    notes: params.notes,
    tags: params.tags,
    thumbnailUrl: uploadedUrl,
    thumbnailPath: uploadedPath,
    width: params.width,
    height: params.height,
    colors: params.colors,
  });

  const { data: insertedRow, error: insertError } = await client
    .from("stock_items")
    .insert(insertPayload)
    .select("*")
    .single();

  if (insertError || !insertedRow) {
    // 失敗時はアップロード済みサムネイルを削除してロールバック
    if (uploadedPath) {
      await client.storage.from(THUMBNAILS_BUCKET).remove([uploadedPath]);
    }
    throw new Error(
      `アイテムの保存に失敗しました: ${insertError?.message ?? "不明なエラー"}`
    );
  }

  // 3. PSD レイヤーレシピがある場合は psd_layers テーブルへ一括登録
  let insertedLayers: PsdLayerRow[] = [];
  if (params.psdData && params.psdData.layers.length > 0) {
    const flattened = flattenLayersForDb(params.psdData.layers);
    if (flattened.length > 0) {
      const layerPayloads: PsdLayerInsertPayload[] = flattened.map((layer) => ({
        ...layer,
        stock_item_id: insertedRow.id,
      }));

      const { data: layerData, error: layerError } = await client
        .from("psd_layers")
        .insert(layerPayloads)
        .select("*");

      if (layerError) {
        // 整合性維持のため親レコードとサムネイルをロールバック
        await client.from("stock_items").delete().eq("id", insertedRow.id);
        if (uploadedPath) {
          await client.storage.from(THUMBNAILS_BUCKET).remove([uploadedPath]);
        }
        throw new Error(`レイヤーレシピの保存に失敗しました: ${layerError.message}`);
      }
      insertedLayers = layerData ?? [];
    }
  }

  // 4. DB保存結果とメモリ上のCanvas参照を統合した StockItem を返却
  const mapped = mapRowToStockItem(insertedRow, insertedLayers);
  if (mapped.type === "reference") {
    const mergedRef: ReferenceItem = {
      ...mapped,
      imageCanvas: params.imageCanvas,
      psdData: params.psdData ?? mapped.psdData,
    };
    return mergedRef;
  }

  const mergedArt: ArtworkItem = {
    ...mapped,
    imageCanvas: params.imageCanvas,
    psdData: params.psdData ?? mapped.psdData,
  };
  return mergedArt;
}

/**
 * 登録済みアイテムのメタデータ（type / title / reference_url / memo / tags）を
 * Supabase PostgreSQL 上で更新し、最新状態の StockItem を返却する
 */
export async function updateStockItem(
  originalItem: StockItem,
  payload: StockItemUpdatePayload
): Promise<StockItem> {
  if (originalItem.isSample) {
    throw new Error("サンプルアイテムは更新できません。");
  }

  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Supabase が設定されていないため更新できません。");
  }

  const { data: updatedRow, error: updateError } = await client
    .from("stock_items")
    .update(payload)
    .eq("id", originalItem.id)
    .select("*")
    .single();

  if (updateError || !updatedRow) {
    throw new Error(
      `アイテムの更新に失敗しました: ${updateError?.message ?? "不明なエラー"}`
    );
  }

  return applyUpdatedMetadataToItem(originalItem, {
    type: updatedRow.type,
    title: updatedRow.title,
    reference_url: updatedRow.reference_url,
    memo: updatedRow.memo,
    tags: updatedRow.tags,
  });
}

/**
 * 登録済みアイテムを Supabase Storage（サムネイル）および DB（stock_items + CASCADE psd_layers）から削除する
 */
export async function deleteStockItem(item: StockItem): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Supabase が設定されていないため削除できません。");
  }

  // 1. Storage 上のサムネイル削除（パスが特定できる場合）
  const storagePath =
    item.thumbnailPath ??
    extractStoragePathFromUrl(item.thumbnailUrl, THUMBNAILS_BUCKET);

  if (storagePath) {
    const { error: storageError } = await client.storage
      .from(THUMBNAILS_BUCKET)
      .remove([storagePath]);
    if (storageError) {
      throw new Error(
        `サムネイル画像の削除に失敗しました: ${storageError.message}`
      );
    }
  }

  // 2. DB レコード削除（psd_layers は ON DELETE CASCADE により自動削除）
  const { error: deleteError } = await client
    .from("stock_items")
    .delete()
    .eq("id", item.id);

  if (deleteError) {
    throw new Error(`アイテムの削除に失敗しました: ${deleteError.message}`);
  }
}
