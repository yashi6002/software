"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Database,
  FolderOpen,
  Loader2,
  Palette,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  ArtworkItem,
  COLOR_FORMATS,
  ColorFormat,
  ParsedLayer,
  ReferenceItem,
  StockFilterTab,
  StockItem,
} from "@/types/psd";
import { StockItemCard } from "@/components/StockItemCard";
import { StockItemFormModal } from "@/components/StockItemFormModal";
import { AnalysisModal } from "@/components/AnalysisModal";
import { FileDropzone } from "@/components/FileDropzone";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { getBlendModeLabel, parsePsdFile } from "@/lib/psdReader";
import { extractDominantColors } from "@/lib/colorExtractor";
import { StockItemUpdatePayload } from "@/types/database";
import { extractTagCounts, filterStockItems } from "@/lib/stockFilter";
import {
  applyUpdatedMetadataToItem,
  replaceStockItemInList,
} from "@/lib/stockEditor";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import {
  CreateStockItemParams,
  createStockItem,
  deleteStockItem,
  fetchStockItems,
  updateStockItem,
} from "@/lib/supabase/stockRepository";

/**
 * 指定された描画関数でオフスクリーンキャンバスを生成するヘルパー
 */
function createDrawingCanvas(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): HTMLCanvasElement | null {
  if (typeof document === "undefined") {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }
  draw(ctx);
  return canvas;
}

/**
 * 初回体験用のサンプルアイテム（DBが空または未接続時のみ表示）を生成する
 */
function buildInitialSampleItems(): StockItem[] {
  const width = 400;
  const height = 300;

  const refCanvas = createDrawingCanvas(width, height, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#FF7E5F");
    grad.addColorStop(0.6, "#FEB47B");
    grad.addColorStop(1, "#5B4B8A");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#FFF5E4";
    ctx.beginPath();
    ctx.arc(300, 90, 42, 0, Math.PI * 2);
    ctx.fill();
  });

  if (!refCanvas) {
    return [];
  }

  const refCtx = refCanvas.getContext("2d");
  const refColors = refCtx
    ? extractDominantColors(refCtx.getImageData(0, 0, width, height).data, {
        maxColors: 5,
        alphaThreshold: 64,
      })
    : [];

  const sampleReference: ReferenceItem = {
    id: "sample_ref_1",
    type: "reference",
    sourceKind: "image",
    title: "夕焼けグラデーション配色資料",
    referenceUrl: "https://example.com/sunset-palette",
    notes: "夕景の光と影。影側は紫寄りにシフトさせ、光源周りは暖色系で明るく抜く。",
    tags: ["背景", "夕景", "グラデーション", "暖色"],
    createdAt: Date.now() - 3600000,
    thumbnailUrl: refCanvas.toDataURL("image/png"),
    width,
    height,
    imageCanvas: refCanvas,
    colors: refColors,
    isSample: true,
  };

  const baseLayerCanvas = createDrawingCanvas(width, height, (ctx) => {
    ctx.fillStyle = "#FAD6BE";
    ctx.beginPath();
    ctx.arc(200, 160, 88, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#3B429F";
    ctx.beginPath();
    ctx.arc(200, 120, 95, Math.PI, Math.PI * 2);
    ctx.fill();
  });

  const shadowLayerCanvas = createDrawingCanvas(width, height, (ctx) => {
    ctx.fillStyle = "#8C5E8A";
    ctx.beginPath();
    ctx.arc(225, 175, 72, 0.2, Math.PI * 1.15);
    ctx.fill();
  });

  const highlightLayerCanvas = createDrawingCanvas(width, height, (ctx) => {
    ctx.fillStyle = "#7DF9FF";
    ctx.beginPath();
    ctx.ellipse(165, 92, 44, 14, -0.3, 0, Math.PI * 2);
    ctx.fill();
  });

  const lineartLayerCanvas = createDrawingCanvas(width, height, (ctx) => {
    ctx.strokeStyle = "#2A1F2D";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(200, 160, 88, 0, Math.PI * 2);
    ctx.stroke();
  });

  const compositeCanvas = createDrawingCanvas(width, height, (ctx) => {
    if (baseLayerCanvas) ctx.drawImage(baseLayerCanvas, 0, 0);
    if (shadowLayerCanvas) {
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.globalCompositeOperation = "multiply";
      ctx.drawImage(shadowLayerCanvas, 0, 0);
      ctx.restore();
    }
    if (highlightLayerCanvas) {
      ctx.save();
      ctx.globalAlpha = 0.8;
      ctx.globalCompositeOperation = "screen";
      ctx.drawImage(highlightLayerCanvas, 0, 0);
      ctx.restore();
    }
    if (lineartLayerCanvas) ctx.drawImage(lineartLayerCanvas, 0, 0);
  });

  const buildSampleLayer = (
    id: string,
    name: string,
    blendMode: string,
    opacity: number,
    canvas: HTMLCanvasElement | null
  ): ParsedLayer => {
    const ctx = canvas?.getContext("2d");
    const colors =
      canvas && ctx
        ? extractDominantColors(ctx.getImageData(0, 0, canvas.width, canvas.height).data, {
            maxColors: 4,
            alphaThreshold: 64,
          })
        : [];
    const totalOpaquePixels = colors.reduce((acc, c) => acc + c.pixelCount, 0);

    return {
      id,
      name,
      visible: true,
      opacity,
      blendMode,
      blendModeLabel: getBlendModeLabel(blendMode),
      isFolder: false,
      isEmpty: totalOpaquePixels === 0,
      width,
      height,
      left: 0,
      top: 0,
      colors,
      totalOpaquePixels,
      canvas: canvas ?? undefined,
    };
  };

  const sampleLayers: ParsedLayer[] = [
    buildSampleLayer("sample_lineart", "線画", "normal", 1, lineartLayerCanvas),
    buildSampleLayer("sample_highlight", "髪ハイライト", "screen", 0.8, highlightLayerCanvas),
    buildSampleLayer("sample_shadow", "影塗り（環境光）", "multiply", 0.65, shadowLayerCanvas),
    buildSampleLayer("sample_base", "肌・髪ベース塗り", "normal", 1, baseLayerCanvas),
  ];

  const compCtx = compositeCanvas?.getContext("2d");
  const artworkColors =
    compositeCanvas && compCtx
      ? extractDominantColors(compCtx.getImageData(0, 0, width, height).data, {
          maxColors: 5,
          alphaThreshold: 64,
        })
      : [];

  const sampleArtwork: ArtworkItem = {
    id: "sample_art_2",
    type: "artwork",
    sourceKind: "psd",
    title: "キャラ塗りレシピ（サンプルPSD）",
    notes:
      "影レイヤーに乗算65%の紫系環境光を置き、ハイライトはスクリーン80%のシアンでコントラストを強調。",
    tags: ["自作PSD", "キャラクター", "乗算", "スクリーン"],
    createdAt: Date.now() - 7200000,
    thumbnailUrl: compositeCanvas ? compositeCanvas.toDataURL("image/png") : "",
    width,
    height,
    colors: artworkColors,
    isSample: true,
    psdData: {
      fileName: "sample-character-recipe.psd",
      fileSize: 128000,
      width,
      height,
      layers: sampleLayers,
      compositeCanvas: compositeCanvas ?? undefined,
      dominantColors: artworkColors,
    },
  };

  return [sampleArtwork, sampleReference];
}

/**
 * Supabase 未設定（ローカルモード）時のアイテム生成ヘルパー
 */
function buildLocalStockItem(params: CreateStockItemParams): StockItem {
  const base = {
    id: `local_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    title: params.title,
    referenceUrl: params.referenceUrl,
    notes: params.notes,
    tags: [...params.tags],
    createdAt: Date.now(),
    thumbnailUrl: params.thumbnailUrl,
    width: params.width,
    height: params.height,
    colors: params.colors,
    isSample: false,
  };

  if (params.type === "reference") {
    const refItem: ReferenceItem = {
      ...base,
      type: "reference",
      sourceKind: params.sourceKind,
      imageCanvas: params.imageCanvas,
      psdData: params.psdData,
    };
    return refItem;
  }

  const artItem: ArtworkItem = {
    ...base,
    type: "artwork",
    sourceKind: params.sourceKind,
    psdData: params.psdData,
    imageCanvas: params.imageCanvas,
  };
  return artItem;
}

export default function HomePage() {
  const supabaseReady = isSupabaseConfigured();

  const [dbItems, setDbItems] = useState<StockItem[]>([]);
  const [sampleItems, setSampleItems] = useState<StockItem[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState<boolean>(supabaseReady);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<StockFilterTab>("all");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [colorFormat, setColorFormat] = useState<ColorFormat>("hex");
  const [selectedItem, setSelectedItem] = useState<StockItem | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isQuickPsdLoading, setIsQuickPsdLoading] = useState(false);
  const [quickDropError, setQuickDropError] = useState<string | null>(null);

  const loadFromSupabase = useCallback(async () => {
    if (!supabaseReady) {
      setIsLoadingItems(false);
      return;
    }

    setIsLoadingItems(true);
    setLoadError(null);
    try {
      const fetched = await fetchStockItems();
      setDbItems(fetched);
    } catch (err) {
      console.error("Supabase一覧取得エラー:", err);
      setLoadError(
        err instanceof Error
          ? err.message
          : "データベースからの読み込みに失敗しました。"
      );
    } finally {
      setIsLoadingItems(false);
    }
  }, [supabaseReady]);

  useEffect(() => {
    setSampleItems(buildInitialSampleItems());
    void loadFromSupabase();
  }, [loadFromSupabase]);

  // DBに実データが1件以上ある場合は実データのみ表示、空の場合のみサンプルを併用表示
  const isShowingSamples = !isLoadingItems && dbItems.length === 0;
  const activeItems = useMemo(
    () => (isShowingSamples ? sampleItems : dbItems),
    [isShowingSamples, sampleItems, dbItems]
  );

  // 新規登録処理（Supabase永続化 または ローカルフォールバック）
  const handleCreateItem = async (params: CreateStockItemParams) => {
    setActionError(null);
    if (supabaseReady) {
      const created = await createStockItem(params);
      setDbItems((prev) => [created, ...prev]);
      return;
    }

    const localItem = buildLocalStockItem(params);
    setDbItems((prev) => [localItem, ...prev]);
  };

  // ドロップ領域から直接PSDを解析して永続化＆詳細表示するハンドラー
  const handleQuickPsdDrop = async (file: File) => {
    setIsQuickPsdLoading(true);
    setQuickDropError(null);
    setActionError(null);
    try {
      const psdResult = await parsePsdFile(file);
      const thumbUrl = psdResult.compositeCanvas
        ? psdResult.compositeCanvas.toDataURL("image/png")
        : "";

      const params: CreateStockItemParams = {
        type: "artwork",
        sourceKind: "psd",
        title: file.name.replace(/\.[^/.]+$/, ""),
        notes: "ドラッグ＆ドロップにより直接読み込まれたPSDレシピデータです。",
        tags: ["PSD", "レイヤー解析"],
        width: psdResult.width,
        height: psdResult.height,
        colors: psdResult.dominantColors,
        thumbnailUrl: thumbUrl,
        psdData: psdResult,
      };

      const savedItem = supabaseReady
        ? await createStockItem(params)
        : buildLocalStockItem(params);

      setDbItems((prev) => [savedItem, ...prev]);
      setSelectedItem(savedItem);
    } catch (err) {
      console.error("クイックPSD解析・保存エラー:", err);
      setQuickDropError(
        err instanceof Error ? err.message : "PSDの解析または保存に失敗しました。"
      );
    } finally {
      setIsQuickPsdLoading(false);
    }
  };

  // アイテム更新処理（Supabase更新 または ローカルフォールバック → 一覧＆詳細モーダル即時同期）
  const handleUpdateItem = async (
    targetItem: StockItem,
    payload: StockItemUpdatePayload
  ): Promise<StockItem> => {
    if (targetItem.isSample) {
      throw new Error("サンプルアイテムは編集できません。");
    }

    setActionError(null);
    const updated = supabaseReady
      ? await updateStockItem(targetItem, payload)
      : applyUpdatedMetadataToItem(targetItem, payload);

    setDbItems((prev) => replaceStockItemInList(prev, updated));
    setSelectedItem((prev) => (prev?.id === updated.id ? updated : prev));
    return updated;
  };

  // アイテム削除処理（確認ダイアログ → DB＆Storage削除 → 一覧更新）
  const handleDeleteItem = async (item: StockItem) => {
    if (item.isSample) return;

    const confirmed = window.confirm(
      `「${item.title}」を削除しますか？\n関連するレイヤーレシピおよびサムネイル画像も完全に削除されます。`
    );
    if (!confirmed) return;

    setDeletingItemId(item.id);
    setActionError(null);
    try {
      if (supabaseReady) {
        await deleteStockItem(item);
      }
      setDbItems((prev) => prev.filter((target) => target.id !== item.id));
      setSelectedItem((prev) => (prev?.id === item.id ? null : prev));
    } catch (err) {
      console.error("削除エラー:", err);
      setActionError(
        err instanceof Error ? err.message : "アイテムの削除に失敗しました。"
      );
    } finally {
      setDeletingItemId(null);
    }
  };

  const handleToggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleClearFilters = () => {
    setSearchKeyword("");
    setSelectedTags([]);
  };

  const availableTags = useMemo(() => extractTagCounts(activeItems), [activeItems]);

  const filteredItems = useMemo(
    () =>
      filterStockItems(activeItems, {
        tab: activeTab,
        keyword: searchKeyword,
        selectedTags,
      }),
    [activeItems, activeTab, searchKeyword, selectedTags]
  );

  const referenceCount = activeItems.filter((item) => item.type === "reference").length;
  const artworkCount = activeItems.filter((item) => item.type === "artwork").length;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      {/* ヘッダー */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 rounded-full text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
              <Palette className="w-3.5 h-3.5" />
              <span>PSD Color Recipe & Stock Manager</span>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                supabaseReady
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                  : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
              }`}
            >
              <Database className="w-3 h-3" />
              <span>{supabaseReady ? "Supabase 永続化有効" : "ローカルメモリモード（Supabase未設定）"}</span>
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
            資料＆自作PSD 配色レシピ統合管理
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
            CLIP STUDIO PAINTのPSDや参考画像をブラウザ上で解析し、サムネイル・レイヤー構成・主要カラー（HEX/HSV/RGB）を永続化＆検索・分析。
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {supabaseReady && (
            <button
              type="button"
              onClick={() => void loadFromSupabase()}
              disabled={isLoadingItems}
              title="データベースから最新一覧を再取得"
              className="inline-flex items-center gap-1.5 px-3 py-2.5 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-medium shadow-xs disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingItems ? "animate-spin" : ""}`} />
              <span>更新</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsFormOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>新規アイテム登録</span>
          </button>
        </div>
      </header>

      {/* 通信・操作エラーバナー */}
      {(loadError || actionError) && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError ?? actionError}</span>
          </div>
          {loadError && (
            <button
              type="button"
              onClick={() => void loadFromSupabase()}
              className="px-3 py-1 rounded-lg bg-rose-600 text-white hover:bg-rose-700 font-medium transition-colors"
            >
              再試行
            </button>
          )}
        </div>
      )}

      {/* クイックPSD読み込みドロップ領域 */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 font-semibold text-zinc-800 dark:text-zinc-200">
            <Sparkles className="w-4 h-4 text-indigo-500" />
            <span>
              クイックPSD解析（ドロップで解析・{supabaseReady ? "Supabase保存" : "ストック追加"} ＆ 詳細表示）
            </span>
          </div>
          <span className="text-zinc-400">生PSDはサーバー送信なし・レシピ＆サムネイルのみ保存</span>
        </div>
        <FileDropzone
          onFileLoaded={(file) => void handleQuickPsdDrop(file)}
          isLoading={isQuickPsdLoading}
        />
        {quickDropError && (
          <p className="text-xs text-rose-600 dark:text-rose-400">{quickDropError}</p>
        )}
      </section>

      {/* ツールバー: タブ切り替え & カラー表記トグル */}
      <section className="flex flex-wrap items-center justify-between gap-4 pt-1">
        {/* カテゴリタブ */}
        <div className="flex items-center bg-zinc-100 dark:bg-zinc-900 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`px-3.5 py-1.5 rounded-lg transition-all ${
              activeTab === "all"
                ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs font-semibold"
                : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            }`}
          >
            すべて ({activeItems.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("reference")}
            className={`px-3.5 py-1.5 rounded-lg transition-all ${
              activeTab === "reference"
                ? "bg-white dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400 shadow-xs font-semibold"
                : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            }`}
          >
            参考資料のみ ({referenceCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("artwork")}
            className={`px-3.5 py-1.5 rounded-lg transition-all ${
              activeTab === "artwork"
                ? "bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-xs font-semibold"
                : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            }`}
          >
            自作イラストのみ ({artworkCount})
          </button>
        </div>

        {/* 表記フォーマット切替（HEX / HSV / RGB） */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-zinc-400 font-medium">カラー表記:</span>
          <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg border border-zinc-200 dark:border-zinc-700">
            {COLOR_FORMATS.map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setColorFormat(fmt)}
                className={`px-2.5 py-1 rounded-md font-mono text-[11px] font-semibold uppercase transition-all ${
                  colorFormat === fmt
                    ? "bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* キーワード＆タグ絞り込み検索バー */}
      <SearchFilterBar
        keyword={searchKeyword}
        onKeywordChange={setSearchKeyword}
        availableTags={availableTags}
        selectedTags={selectedTags}
        onToggleTag={handleToggleTag}
        onClearFilters={handleClearFilters}
        totalCount={activeItems.length}
        filteredCount={filteredItems.length}
      />

      {/* サンプル表示中の案内 */}
      {isShowingSamples && (
        <div className="px-4 py-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/70 text-amber-800 dark:text-amber-300 text-xs">
          {supabaseReady
            ? "データベースに登録されたアイテムがまだないため、動作確認用のサンプルカードを表示しています。新規アイテムを登録すると自動的にあなたのデータ一覧へ切り替わります。"
            : "Supabase 環境変数が未設定のため、動作確認用のサンプルカードを表示しています。.env.local に NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY を設定すると永続化が有効になります。"}
        </div>
      )}

      {/* カード一覧グリッド / ローディング表示 */}
      <section className="space-y-4">
        {isLoadingItems ? (
          <div className="p-16 text-center bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mx-auto" />
            <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              データベースからストック一覧を読み込み中...
            </p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-12 text-center bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl space-y-3">
            <FolderOpen className="w-10 h-10 text-zinc-300 dark:text-zinc-600 mx-auto" />
            <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              条件に一致するアイテムが見つかりませんでした
            </p>
            <p className="text-xs text-zinc-400">
              検索キーワードやタグ条件を変更するか、「新規アイテム登録」から追加してください。
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredItems.map((item) => (
              <StockItemCard
                key={item.id}
                item={item}
                colorFormat={colorFormat}
                onOpenDetail={(target) => setSelectedItem(target)}
                onDelete={(target) => void handleDeleteItem(target)}
                isDeleting={deletingItemId === item.id}
              />
            ))}
          </div>
        )}
      </section>

      {/* 新規アイテム登録モーダル */}
      <StockItemFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSubmitItem={handleCreateItem}
      />

      {/* 詳細解析モーダル */}
      {selectedItem && (
        <AnalysisModal
          key={selectedItem.id}
          item={selectedItem}
          isOpen={Boolean(selectedItem)}
          onClose={() => setSelectedItem(null)}
          colorFormat={colorFormat}
          onChangeColorFormat={setColorFormat}
          onUpdate={handleUpdateItem}
          onDelete={(target) => void handleDeleteItem(target)}
          isDeleting={deletingItemId === selectedItem.id}
        />
      )}

      {/* フッター */}
      <footer className="pt-12 border-t border-zinc-200 dark:border-zinc-800 text-center text-xs text-zinc-400 space-y-1">
        <p>PSD Layer Color Extractor & Recipe Stock ・ Client-side PSD Analysis + Supabase Persistence</p>
      </footer>
    </main>
  );
}
