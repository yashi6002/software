"use client";

import React, { useRef, useState } from "react";
import {
  X,
  UploadCloud,
  Loader2,
  FileText,
  AlertCircle,
  Tag,
  Link as LinkIcon,
} from "lucide-react";
import { StockItem, StockItemType } from "@/types/psd";
import { parsePsdFile } from "@/lib/psdReader";
import { parseImageFile } from "@/lib/imageReader";
import { ColorBadge } from "./ColorBadge";

interface StockItemFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddItem: (item: StockItem) => void;
}

export const StockItemFormModal: React.FC<StockItemFormModalProps> = ({
  isOpen,
  onClose,
  onAddItem,
}) => {
  const [type, setType] = useState<StockItemType>("reference");
  const [title, setTitle] = useState("");
  const [referenceUrl, setReferenceUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [tagsInput, setTagsInput] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [analyzedData, setAnalyzedData] = useState<Partial<StockItem> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    setError(null);

    try {
      const fileNameLower = file.name.toLowerCase();
      if (!title) {
        setTitle(file.name.replace(/\.[^/.]+$/, ""));
      }

      if (fileNameLower.endsWith(".psd")) {
        const psdResult = await parsePsdFile(file);

        // PSD全体の合成キャンバスからサムネイルURL生成
        let thumbUrl = "";
        if (psdResult.compositeCanvas) {
          thumbUrl = psdResult.compositeCanvas.toDataURL("image/jpeg", 0.85);
        }

        // PSD全体の主要色（各レイヤーの上位色を統合するか、合成から取得）
        const allColors = psdResult.layers.flatMap((l) => l.colors);
        const uniqueColors = allColors.slice(0, 5);

        setAnalyzedData({
          width: psdResult.width,
          height: psdResult.height,
          thumbnailUrl: thumbUrl,
          colors: uniqueColors,
          psdData: psdResult,
        });
      } else if (
        fileNameLower.endsWith(".png") ||
        fileNameLower.endsWith(".jpg") ||
        fileNameLower.endsWith(".jpeg") ||
        fileNameLower.endsWith(".webp")
      ) {
        const imgResult = await parseImageFile(file);
        setAnalyzedData({
          width: imgResult.width,
          height: imgResult.height,
          thumbnailUrl: imgResult.thumbnailUrl,
          colors: imgResult.colors,
          imageCanvas: imgResult.canvas,
        });
      } else {
        throw new Error(".psd、.png、.jpg、.webp のいずれかのファイルを選択してください。");
      }
    } catch (err) {
      console.error("解析エラー:", err);
      setError(err instanceof Error ? err.message : "ファイルの解析に失敗しました。");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("タイトルを入力してください。");
      return;
    }
    if (!analyzedData || !analyzedData.thumbnailUrl) {
      setError("ファイルをアップロードして解析を完了させてください。");
      return;
    }

    const tags = tagsInput
      .split(/[,、\s]+/)
      .map((t) => t.trim().replace(/^#/, ""))
      .filter((t) => t.length > 0);

    const newItem: StockItem = {
      id: `stock_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      type,
      title: title.trim(),
      referenceUrl: referenceUrl.trim() || undefined,
      notes: notes.trim(),
      tags,
      createdAt: Date.now(),
      thumbnailUrl: analyzedData.thumbnailUrl,
      width: analyzedData.width || 0,
      height: analyzedData.height || 0,
      colors: analyzedData.colors || [],
      psdData: analyzedData.psdData,
      imageCanvas: analyzedData.imageCanvas,
    };

    onAddItem(newItem);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden max-h-[92vh] flex flex-col">
        {/* ヘッダー */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
            新規アイテム登録（参考資料 / 自作PSD）
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* フォーム */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {/* 種別ラジオ */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              種別
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label
                className={`flex items-center justify-center gap-2 p-3 rounded-xl border cursor-pointer text-xs font-medium transition-all ${
                  type === "reference"
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-500 shadow-xs"
                    : "border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50"
                }`}
              >
                <input
                  type="radio"
                  name="type"
                  value="reference"
                  checked={type === "reference"}
                  onChange={() => setType("reference")}
                  className="hidden"
                />
                <span>参考資料 (Reference)</span>
              </label>

              <label
                className={`flex items-center justify-center gap-2 p-3 rounded-xl border cursor-pointer text-xs font-medium transition-all ${
                  type === "artwork"
                    ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-500 shadow-xs"
                    : "border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50"
                }`}
              >
                <input
                  type="radio"
                  name="type"
                  value="artwork"
                  checked={type === "artwork"}
                  onChange={() => setType("artwork")}
                  className="hidden"
                />
                <span>自作イラスト (Artwork)</span>
              </label>
            </div>
          </div>

          {/* ファイルアップロード領域 */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              ファイル（.psd または .png / .jpg）
            </label>
            <div
              onClick={() => !isLoading && fileInputRef.current?.click()}
              className="border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 dark:hover:border-indigo-400 rounded-xl p-4 text-center cursor-pointer bg-zinc-50 dark:bg-zinc-800/40 transition-colors"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".psd,.png,.jpg,.jpeg,.webp"
                onChange={handleFileChange}
                className="hidden"
              />

              {isLoading ? (
                <div className="flex flex-col items-center gap-2 py-3">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                  <span className="text-xs text-zinc-500">
                    ブラウザ上でファイルを解析・色抽出中...
                  </span>
                </div>
              ) : analyzedData ? (
                <div className="flex items-center gap-3 text-left">
                  {analyzedData.thumbnailUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={analyzedData.thumbnailUrl}
                      alt="Preview"
                      className="w-16 h-16 object-contain rounded border border-zinc-200 dark:border-zinc-700 bg-checkerboard"
                    />
                  )}
                  <div className="space-y-1 text-xs">
                    <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                      解析完了: {analyzedData.width} × {analyzedData.height} px
                    </p>
                    <div className="flex items-center gap-1 flex-wrap">
                      {analyzedData.colors?.map((c) => (
                        <ColorBadge key={c.hex} color={c} showPercentage={false} />
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5 py-3">
                  <UploadCloud className="w-6 h-6 text-zinc-400" />
                  <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    クリックしてファイルを選択
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    CLIP STUDIO PAINTの .psd や 参考画像の .png / .jpg に対応
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* タイトル */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              タイトル <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="例: アニメ風夕焼けの配色レシピ"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* 参考URL */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
              <LinkIcon className="w-3 h-3 text-zinc-400" />
              <span>参照元URL（任意）</span>
            </label>
            <input
              type="url"
              placeholder="https://..."
              value={referenceUrl}
              onChange={(e) => setReferenceUrl(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* タグ */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
              <Tag className="w-3 h-3 text-zinc-400" />
              <span>タグ（カンマ区切り）</span>
            </label>
            <input
              type="text"
              placeholder="肌塗り, 夕暮れ, アニメ塗り, 影色"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* メモ */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              メモ・配色ポイント
            </label>
            <textarea
              rows={2}
              placeholder="例: 肌の1影は紫寄りの乗算、ハイライトはスクリーンで彩度低め..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* ボタン */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={isLoading || !analyzedData}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-xs"
            >
              登録する
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
