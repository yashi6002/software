"use client";

import React, { useState } from "react";
import {
  Palette,
  Plus,
  SlidersHorizontal,
  FolderOpen,
  Sparkles,
  Layers,
} from "lucide-react";
import { ColorFormat, StockItem, StockItemType } from "@/types/psd";
import { StockItemCard } from "@/components/StockItemCard";
import { StockItemFormModal } from "@/components/StockItemFormModal";
import { AnalysisModal } from "@/components/AnalysisModal";
import { FileDropzone } from "@/components/FileDropzone";
import { parsePsdFile } from "@/lib/psdReader";
import { rgbToHsv } from "@/lib/colorExtractor";

// 初回体験用のダミーキャンバス生成ヘルパー
function createMockCanvas(color1: string, color2: string, text: string): HTMLCanvasElement {
  if (typeof document === "undefined") {
    // SSR環境ガード
    return {} as HTMLCanvasElement;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 400;
  canvas.height = 300;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 400, 300);
    grad.addColorStop(0, color1);
    grad.addColorStop(1, color2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 400, 300);

    // 文字
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.font = "bold 20px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text, 200, 150);
  }
  return canvas;
}

export default function HomePage() {
  const [items, setItems] = useState<StockItem[]>(() => {
    // クライアント初回レンダリング時のサンプル初期データ
    if (typeof window === "undefined") return [];

    const canvas1 = createMockCanvas("#FF7E5F", "#FEB47B", "Sunset Reference");
    const canvas2 = createMockCanvas("#6A11CB", "#2575FC", "Cyberpunk Artwork");

    const sample1: StockItem = {
      id: "sample_ref_1",
      type: "reference",
      title: "夕焼けグラデーション配色資料",
      referenceUrl: "https://example.com/sunset-palette",
      notes: "夕景の光と影。影色は青紫色にシフトさせ、ハイライトは暖色系で抜く。",
      tags: ["背景", "夕景", "グラデーション", "暖色"],
      createdAt: Date.now() - 3600000,
      thumbnailUrl: canvas1.toDataURL ? canvas1.toDataURL("image/jpeg") : "",
      width: 400,
      height: 300,
      imageCanvas: canvas1,
      colors: [
        {
          hex: "#FF7E5F",
          rgb: { r: 255, g: 126, b: 95 },
          hsv: rgbToHsv(255, 126, 95),
          percentage: 42.5,
          pixelCount: 51000,
        },
        {
          hex: "#FEB47B",
          rgb: { r: 254, g: 180, b: 123 },
          hsv: rgbToHsv(254, 180, 123),
          percentage: 38.2,
          pixelCount: 45840,
        },
        {
          hex: "#D9534F",
          rgb: { r: 217, g: 83, b: 79 },
          hsv: rgbToHsv(217, 83, 79),
          percentage: 19.3,
          pixelCount: 23160,
        },
      ],
    };

    const sample2: StockItem = {
      id: "sample_art_2",
      type: "artwork",
      title: "サイバーパンク風キャラクター立ち絵",
      notes: "ネオン光の照り返し。乗算レイヤーで肌に青紫の環境光を入れ、覆い焼き(発光)でシアンのエッジライト。",
      tags: ["自作PSD", "キャラクター", "ネオン", "乗算", "発光"],
      createdAt: Date.now() - 7200000,
      thumbnailUrl: canvas2.toDataURL ? canvas2.toDataURL("image/jpeg") : "",
      width: 400,
      height: 300,
      imageCanvas: canvas2,
      colors: [
        {
          hex: "#2575FC",
          rgb: { r: 37, g: 117, b: 252 },
          hsv: rgbToHsv(37, 117, 252),
          percentage: 48.0,
          pixelCount: 57600,
        },
        {
          hex: "#6A11CB",
          rgb: { r: 106, g: 17, b: 203 },
          hsv: rgbToHsv(106, 17, 203),
          percentage: 35.1,
          pixelCount: 42120,
        },
        {
          hex: "#00F2FE",
          rgb: { r: 0, g: 242, b: 254 },
          hsv: rgbToHsv(0, 242, 254),
          percentage: 16.9,
          pixelCount: 20280,
        },
      ],
    };

    return [sample1, sample2];
  });

  const [activeTab, setActiveTab] = useState<"all" | StockItemType>("all");
  const [colorFormat, setColorFormat] = useState<ColorFormat>("hex");
  const [selectedItem, setSelectedItem] = useState<StockItem | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isQuickPsdLoading, setIsQuickPsdLoading] = useState(false);

  // ドロップ領域から直接PSDを解析して追加するハンドラー
  const handleQuickPsdDrop = async (file: File) => {
    setIsQuickPsdLoading(true);
    try {
      const psdResult = await parsePsdFile(file);
      let thumbUrl = "";
      if (psdResult.compositeCanvas) {
        thumbUrl = psdResult.compositeCanvas.toDataURL("image/jpeg", 0.85);
      }

      const allColors = psdResult.layers.flatMap((l) => l.colors);
      const uniqueColors = allColors.slice(0, 5);

      const newItem: StockItem = {
        id: `stock_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        type: "artwork",
        title: file.name.replace(/\.[^/.]+$/, ""),
        notes: "ドラッグ＆ドロップにより直接読み込まれたPSDレシピデータです。",
        tags: ["PSD", "レイヤー解析"],
        createdAt: Date.now(),
        thumbnailUrl: thumbUrl,
        width: psdResult.width,
        height: psdResult.height,
        colors: uniqueColors,
        psdData: psdResult,
      };

      setItems((prev) => [newItem, ...prev]);
      setSelectedItem(newItem); // 解析後そのまま詳細モーダルを開く
    } catch (err) {
      console.error("クイックPSD解析エラー:", err);
      alert(err instanceof Error ? err.message : "PSDの解析に失敗しました。");
    } finally {
      setIsQuickPsdLoading(false);
    }
  };

  const handleAddItem = (newItem: StockItem) => {
    setItems((prev) => [newItem, ...prev]);
  };

  const filteredItems = items.filter((item) => {
    if (activeTab === "all") return true;
    return item.type === activeTab;
  });

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      {/* ヘッダー */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 rounded-full text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
            <Palette className="w-3.5 h-3.5" />
            <span>PSD Color Recipe & Stock Manager</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
            資料＆自作PSD 配色レシピ統合管理
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
            CLIP STUDIO PAINTのPSDや参考画像をブラウザ上で即座に解析し、レイヤー構成・合成モード・主要カラー（HEX/HSV/RGB）をストック＆分析。
          </p>
        </div>

        <div className="flex items-center gap-3">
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

      {/* クイックPSD読み込みドロップ領域 */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 font-semibold text-zinc-800 dark:text-zinc-200">
            <Sparkles className="w-4 h-4 text-indigo-500" />
            <span>クイックPSD解析（ドロップで即座にストックへ追加 ＆ 詳細表示）</span>
          </div>
          <span className="text-zinc-400">サーバー送信なし・メモリ上解析</span>
        </div>
        <FileDropzone onFileLoaded={handleQuickPsdDrop} isLoading={isQuickPsdLoading} />
      </section>

      {/* ツールバー: タブ切り替え & カラー表記トグル */}
      <section className="flex flex-wrap items-center justify-between gap-4 pt-2">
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
            すべて ({items.length})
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
            参考資料 ({items.filter((i) => i.type === "reference").length})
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
            自作イラスト ({items.filter((i) => i.type === "artwork").length})
          </button>
        </div>

        {/* 表記フォーマット切替（HEX / HSV / RGB） */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-zinc-400 font-medium">カラー表記:</span>
          <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg border border-zinc-200 dark:border-zinc-700">
            {(["hex", "hsv", "rgb"] as ColorFormat[]).map((fmt) => (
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

      {/* カード一覧グリッド */}
      <section className="space-y-4">
        {filteredItems.length === 0 ? (
          <div className="p-12 text-center bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl space-y-3">
            <FolderOpen className="w-10 h-10 text-zinc-300 dark:text-zinc-600 mx-auto" />
            <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              登録されたアイテムがありません
            </p>
            <p className="text-xs text-zinc-400">
              「新規アイテム登録」または上部のドロップ領域からPSDや画像を読み込んでください。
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
              />
            ))}
          </div>
        )}
      </section>

      {/* 新規アイテム登録モーダル */}
      <StockItemFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onAddItem={handleAddItem}
      />

      {/* 詳細解析モーダル */}
      {selectedItem && (
        <AnalysisModal
          item={selectedItem}
          isOpen={Boolean(selectedItem)}
          onClose={() => setSelectedItem(null)}
          colorFormat={colorFormat}
          onChangeColorFormat={setColorFormat}
        />
      )}

      {/* フッター */}
      <footer className="pt-12 border-t border-zinc-200 dark:border-zinc-800 text-center text-xs text-zinc-400 space-y-1">
        <p>PSD Layer Color Extractor & Recipe Stock ・ Client-side Memory Processing</p>
      </footer>
    </main>
  );
}
