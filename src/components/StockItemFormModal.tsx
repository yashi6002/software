"use client";

import React, { useRef, useState } from "react";
import {
  X,
  UploadCloud,
  Loader2,
  AlertCircle,
  Tag,
  Link as LinkIcon,
} from "lucide-react";
import {
  ExtractedColor,
  PsdAnalysisResult,
  StockItemType,
} from "@/types/psd";
import { CreateStockItemParams } from "@/lib/supabase/stockRepository";
import { parsePsdFile } from "@/lib/psdReader";
import { parseImageFile } from "@/lib/imageReader";
import { parseTagsInput } from "@/lib/canvasFilterUtils";
import { ColorBadge } from "./ColorBadge";

interface StockItemFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitItem: (params: CreateStockItemParams) => Promise<void>;
}

type AnalyzedUpload =
  | {
      readonly sourceKind: "psd";
      readonly width: number;
      readonly height: number;
      readonly thumbnailUrl: string;
      readonly colors: readonly ExtractedColor[];
      readonly psdData: PsdAnalysisResult;
    }
  | {
      readonly sourceKind: "image";
      readonly width: number;
      readonly height: number;
      readonly thumbnailUrl: string;
      readonly colors: readonly ExtractedColor[];
      readonly imageCanvas: HTMLCanvasElement;
    };

export const StockItemFormModal: React.FC<StockItemFormModalProps> = ({
  isOpen,
  onClose,
  onSubmitItem,
}) => {
  const [type, setType] = useState<StockItemType>("reference");
  const [title, setTitle] = useState("");
  const [referenceUrl, setReferenceUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [tagsInput, setTagsInput] = useState("");

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [analyzedData, setAnalyzedData] = useState<AnalyzedUpload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const resetForm = () => {
    setType("reference");
    setTitle("");
    setReferenceUrl("");
    setNotes("");
    setTagsInput("");
    setAnalyzedData(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetForm();
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsAnalyzing(true);
    setError(null);

    try {
      const fileNameLower = file.name.toLowerCase();
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^/.]+$/, ""));
      }

      if (fileNameLower.endsWith(".psd")) {
        const psdResult = await parsePsdFile(file);
        const thumbUrl = psdResult.compositeCanvas
          ? psdResult.compositeCanvas.toDataURL("image/png")
          : "";

        setAnalyzedData({
          sourceKind: "psd",
          width: psdResult.width,
          height: psdResult.height,
          thumbnailUrl: thumbUrl,
          colors: psdResult.dominantColors,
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
          sourceKind: "image",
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
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("タイトルを入力してください。");
      return;
    }
    if (!analyzedData) {
      setError("ファイルをアップロードして解析を完了させてください。");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const tags = parseTagsInput(tagsInput);
      const params: CreateStockItemParams =
        analyzedData.sourceKind === "psd"
          ? {
              type,
              sourceKind: "psd",
              title: title.trim(),
              referenceUrl: referenceUrl.trim() || undefined,
              notes: notes.trim(),
              tags,
              width: analyzedData.width,
              height: analyzedData.height,
              colors: analyzedData.colors,
              thumbnailUrl: analyzedData.thumbnailUrl,
              psdData: analyzedData.psdData,
            }
          : {
              type,
              sourceKind: "image",
              title: title.trim(),
              referenceUrl: referenceUrl.trim() || undefined,
              notes: notes.trim(),
              tags,
              width: analyzedData.width,
              height: analyzedData.height,
              colors: analyzedData.colors,
              thumbnailUrl: analyzedData.thumbnailUrl,
              imageCanvas: analyzedData.imageCanvas,
            };

      await onSubmitItem(params);
      resetForm();
      onClose();
    } catch (err) {
      console.error("登録エラー:", err);
      setError(
        err instanceof Error ? err.message : "アイテムの保存中にエラーが発生しました。"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const previewTags = parseTagsInput(tagsInput);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden max-h-[92vh] flex flex-col">
        {/* ヘッダー */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
            新規アイテム登録（参考資料 / 自作イラスト）
          </h2>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="モーダルを閉じる"
            className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 rounded-lg disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* フォーム */}
        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4 overflow-y-auto">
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
                    : "border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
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
                    : "border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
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
              画像 / PSDファイル（.psd / .png / .jpg）
            </label>
            <div
              onClick={() => !isAnalyzing && !isSubmitting && fileInputRef.current?.click()}
              className="border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 dark:hover:border-indigo-400 rounded-xl p-4 text-center cursor-pointer bg-zinc-50 dark:bg-zinc-800/40 transition-colors"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".psd,.png,.jpg,.jpeg,.webp"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />

              {isAnalyzing ? (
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
                      className="w-16 h-16 object-contain rounded border border-zinc-200 dark:border-zinc-700 bg-checkerboard shrink-0"
                    />
                  )}
                  <div className="space-y-1 text-xs min-w-0">
                    <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                      解析完了: {analyzedData.width} × {analyzedData.height} px
                      {analyzedData.sourceKind === "psd" &&
                        `（ルートレイヤー: ${analyzedData.psdData.layers.length}件）`}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      ※生のPSDファイルは送信せず、サムネイルと配色レシピのみ保存します
                    </p>
                    <div
                      className="flex items-center gap-1 flex-wrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {analyzedData.colors.map((c) => (
                        <ColorBadge
                          key={`${c.hex}_${c.percentage}`}
                          color={c}
                          showPercentage={false}
                        />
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
            {previewTags.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {previewTags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 text-[10px]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* メモ */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              メモ・配色ポイント（任意）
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
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={isAnalyzing || isSubmitting || !analyzedData}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-xs"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSubmitting ? "保存中..." : "登録する"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
