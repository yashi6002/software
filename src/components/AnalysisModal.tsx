"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Sliders,
  Sparkles,
  ExternalLink,
  Tag,
  Radio,
  Contrast,
  Check,
  Copy,
  Trash2,
  Loader2,
  Info,
  Pencil,
  Save,
  AlertCircle,
  Link as LinkIcon,
} from "lucide-react";
import {
  COLOR_FORMATS,
  ColorFormat,
  ExtractedColor,
  ParsedLayer,
  StockItem,
  StockItemType,
} from "@/types/psd";
import { StockItemUpdatePayload } from "@/types/database";
import { CheckerboardCanvas } from "./CheckerboardCanvas";
import { LayerTree } from "./LayerTree";
import { formatHsv } from "@/lib/colorExtractor";
import { parseTagsInput } from "@/lib/canvasFilterUtils";
import {
  formatTagsForInput,
  validateAndBuildUpdatePayload,
} from "@/lib/stockEditor";

interface AnalysisModalProps {
  item: StockItem;
  isOpen: boolean;
  onClose: () => void;
  colorFormat: ColorFormat;
  onChangeColorFormat: (format: ColorFormat) => void;
  onUpdate?: (item: StockItem, payload: StockItemUpdatePayload) => Promise<StockItem>;
  onDelete?: (item: StockItem) => void;
  isDeleting?: boolean;
}

export const AnalysisModal: React.FC<AnalysisModalProps> = ({
  item,
  isOpen,
  onClose,
  colorFormat,
  onChangeColorFormat,
  onUpdate,
  onDelete,
  isDeleting = false,
}) => {
  const [isGrayscale, setIsGrayscale] = useState(false);
  const [soloLayer, setSoloLayer] = useState<ParsedLayer | null>(null);
  const [highlightColor, setHighlightColor] = useState<ExtractedColor | null>(null);
  const [tolerance, setTolerance] = useState<number>(35);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [restoredCanvas, setRestoredCanvas] = useState<HTMLCanvasElement | null>(null);
  const [isRestoringImage, setIsRestoringImage] = useState(false);

  // インライン編集モード用State
  const [isEditing, setIsEditing] = useState(false);
  const [editType, setEditType] = useState<StockItemType>(item.type);
  const [editTitle, setEditTitle] = useState(item.title);
  const [editReferenceUrl, setEditReferenceUrl] = useState(item.referenceUrl ?? "");
  const [editNotes, setEditNotes] = useState(item.notes);
  const [editTagsInput, setEditTagsInput] = useState(formatTagsForInput(item.tags));
  const [isSaving, setIsSaving] = useState(false);
  const [editErrors, setEditErrors] = useState<string[]>([]);

  const memoryCanvas = item.psdData?.compositeCanvas ?? item.imageCanvas ?? null;

  // DBから復元したアイテムなど、メモリ上にCanvasを持たない場合は thumbnailUrl から復元する
  useEffect(() => {
    if (!isOpen || memoryCanvas || !item.thumbnailUrl) {
      setRestoredCanvas(null);
      setIsRestoringImage(false);
      return;
    }

    let cancelled = false;
    setIsRestoringImage(true);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || img.width || item.width || 400;
      canvas.height = img.naturalHeight || img.height || item.height || 300;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setRestoredCanvas(canvas);
      }
      setIsRestoringImage(false);
    };
    img.onerror = () => {
      if (cancelled) return;
      setRestoredCanvas(null);
      setIsRestoringImage(false);
    };
    img.src = item.thumbnailUrl;

    return () => {
      cancelled = true;
    };
  }, [isOpen, memoryCanvas, item.thumbnailUrl, item.width, item.height]);

  if (!isOpen) return null;

  const baseCanvas = memoryCanvas ?? restoredCanvas;
  const currentCanvas = soloLayer?.canvas ? soloLayer.canvas : baseCanvas;
  const hasAnyLayerCanvas = Boolean(
    item.psdData?.layers.some((layer) => {
      const check = (node: ParsedLayer): boolean =>
        Boolean(node.canvas) || Boolean(node.children?.some(check));
      return check(layer);
    })
  );

  const canEdit = Boolean(onUpdate && !item.isSample);
  const editPreviewTags = parseTagsInput(editTagsInput);

  const handleStartEditing = () => {
    if (!canEdit || isSaving) return;
    setEditType(item.type);
    setEditTitle(item.title);
    setEditReferenceUrl(item.referenceUrl ?? "");
    setEditNotes(item.notes);
    setEditTagsInput(formatTagsForInput(item.tags));
    setEditErrors([]);
    setIsEditing(true);
  };

  const handleCancelEditing = () => {
    if (isSaving) return;
    setEditErrors([]);
    setIsEditing(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdate || item.isSample || isSaving) return;

    const validation = validateAndBuildUpdatePayload({
      type: editType,
      title: editTitle,
      referenceUrl: editReferenceUrl,
      notes: editNotes,
      tagsInput: editTagsInput,
    });

    if (!validation.ok) {
      setEditErrors([...validation.errors]);
      return;
    }

    setIsSaving(true);
    setEditErrors([]);
    try {
      await onUpdate(item, validation.payload);
      setIsEditing(false);
    } catch (err) {
      console.error("アイテム更新エラー:", err);
      setEditErrors([
        err instanceof Error
          ? err.message
          : "アイテムの更新中に予期せぬエラーが発生しました。",
      ]);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch (err) {
      console.error("コピー失敗:", err);
    }
  };

  // レイヤー行クリック時のソロ表示切替
  const handleSelectLayer = (layer: ParsedLayer) => {
    if (!layer.canvas) return;
    if (soloLayer?.id === layer.id) {
      setSoloLayer(null);
      setHighlightColor(null);
    } else {
      setSoloLayer(layer);
      setHighlightColor(null);
    }
  };

  // レイヤー内カラーチップクリック時
  const handleSelectLayerColor = (layer: ParsedLayer, color: ExtractedColor) => {
    if (layer.canvas) {
      if (soloLayer?.id === layer.id && highlightColor?.hex === color.hex) {
        setHighlightColor(null);
      } else {
        setSoloLayer(layer);
        setHighlightColor(color);
      }
      return;
    }

    // DB復元済みレイヤー（単体Canvasなし）の場合は全体サムネイル上で選択色をハイライト
    if (highlightColor?.hex === color.hex) {
      setHighlightColor(null);
    } else {
      setHighlightColor(color);
    }
  };

  // 全体パレットのカラークリック時
  const handleSelectGlobalColor = (color: ExtractedColor) => {
    if (highlightColor?.hex === color.hex) {
      setHighlightColor(null);
    } else {
      setHighlightColor(color);
    }
  };

  const isReference = item.type === "reference";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-6xl max-h-[92vh] flex flex-col bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        {/* モーダルヘッダー */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0 bg-zinc-50/50 dark:bg-zinc-900/50">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-medium border shrink-0 ${
                isReference
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                  : "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800"
              }`}
            >
              {isReference ? "参考資料" : "自作イラスト"}
            </span>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100 truncate max-w-md">
              {item.title}
            </h2>
            {item.referenceUrl && (
              <a
                href={item.referenceUrl}
                target="_blank"
                rel="noreferrer"
                className="text-zinc-400 hover:text-indigo-600 transition-colors p-1 shrink-0"
                title="参照元URLを開く"
                aria-label="参照元URLを開く"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
            {item.isSample && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 shrink-0">
                サンプル（編集不可）
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* 表記形式切替トグル */}
            <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs">
              {COLOR_FORMATS.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onChangeColorFormat(fmt)}
                  className={`px-2.5 py-1 rounded-md font-mono font-medium uppercase transition-all ${
                    colorFormat === fmt
                      ? "bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs"
                      : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>

            {/* 編集ボタン（サンプルデータ時は非表示） */}
            {canEdit && !isEditing && (
              <button
                type="button"
                onClick={handleStartEditing}
                disabled={isDeleting || isSaving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 disabled:opacity-50 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>編集</span>
              </button>
            )}

            {/* 削除ボタン */}
            {onDelete && !item.isSample && (
              <button
                type="button"
                onClick={() => onDelete(item)}
                disabled={isDeleting || isSaving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 hover:bg-rose-100 dark:hover:bg-rose-950/70 disabled:opacity-50 transition-colors"
              >
                {isDeleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>削除</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              aria-label="詳細分析モーダルを閉じる"
              className="p-1.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg disabled:opacity-40 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* コントロールバー */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-2.5 bg-zinc-100/70 dark:bg-zinc-800/40 border-b border-zinc-200 dark:border-zinc-800 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            {/* グレースケール（明度確認）トグル */}
            <button
              type="button"
              onClick={() => setIsGrayscale((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition-all ${
                isGrayscale
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 border-zinc-900 dark:border-white shadow-xs"
                  : "bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:border-zinc-400"
              }`}
            >
              <Contrast className="w-3.5 h-3.5" />
              <span>
                {isGrayscale ? "グレースケール中 (明度確認)" : "明度確認 (グレースケール)"}
              </span>
            </button>

            {/* ソロ表示解除ボタン */}
            {soloLayer && (
              <button
                type="button"
                onClick={() => {
                  setSoloLayer(null);
                  setHighlightColor(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-lg hover:bg-indigo-100 transition-colors"
              >
                <Radio className="w-3 h-3 text-indigo-500" />
                <span>全レイヤー表示に戻す</span>
              </button>
            )}

            {/* ハイライト解除ボタン */}
            {highlightColor && (
              <button
                type="button"
                onClick={() => setHighlightColor(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-lg hover:bg-amber-100 transition-colors"
              >
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>色ハイライト解除</span>
              </button>
            )}
          </div>

          {/* ハイライト色差許容スライダー */}
          {highlightColor && (
            <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
              <Sliders className="w-3.5 h-3.5" />
              <span>色距離しきい値:</span>
              <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                {tolerance}
              </span>
              <input
                type="range"
                min="10"
                max="70"
                value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
                className="w-24 accent-indigo-600 cursor-pointer"
              />
            </div>
          )}
        </div>

        {/* メインコンテンツ（2カラム構成） */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 overflow-y-auto">
          {/* 左側: インライン編集フォーム（編集モード時） + キャンバスプレビュー + メタデータ */}
          <div className="lg:col-span-7 flex flex-col space-y-4">
            {/* インライン編集フォーム */}
            {isEditing && canEdit && (
              <form
                onSubmit={(e) => void handleSaveEdit(e)}
                noValidate
                className="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-800 dark:text-indigo-300">
                    <Pencil className="w-3.5 h-3.5" />
                    <span>メタデータを編集</span>
                  </span>
                  <span className="text-[11px] text-zinc-400">
                    画像・PSDレイヤー構成はそのまま維持されます
                  </span>
                </div>

                {/* 種別切替 */}
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 block">
                    種別
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <label
                      className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border cursor-pointer text-xs font-medium transition-all ${
                        editType === "reference"
                          ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-500 shadow-xs"
                          : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400"
                      }`}
                    >
                      <input
                        type="radio"
                        name="editType"
                        value="reference"
                        checked={editType === "reference"}
                        onChange={() => setEditType("reference")}
                        disabled={isSaving}
                        className="hidden"
                      />
                      <span>参考資料 (Reference)</span>
                    </label>
                    <label
                      className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border cursor-pointer text-xs font-medium transition-all ${
                        editType === "artwork"
                          ? "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-500 shadow-xs"
                          : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400"
                      }`}
                    >
                      <input
                        type="radio"
                        name="editType"
                        value="artwork"
                        checked={editType === "artwork"}
                        onChange={() => setEditType("artwork")}
                        disabled={isSaving}
                        className="hidden"
                      />
                      <span>自作イラスト (Artwork)</span>
                    </label>
                  </div>
                </div>

                {/* タイトル */}
                <div className="space-y-1">
                  <label
                    htmlFor="edit-item-title"
                    className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 block"
                  >
                    タイトル <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="edit-item-title"
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    disabled={isSaving}
                    placeholder="例: アニメ風夕焼けの配色レシピ"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                  />
                </div>

                {/* 参照URL */}
                <div className="space-y-1">
                  <label
                    htmlFor="edit-item-url"
                    className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1"
                  >
                    <LinkIcon className="w-3 h-3 text-zinc-400" />
                    <span>参照URL（任意）</span>
                  </label>
                  <input
                    id="edit-item-url"
                    type="url"
                    value={editReferenceUrl}
                    onChange={(e) => setEditReferenceUrl(e.target.value)}
                    disabled={isSaving}
                    placeholder="https://..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                  />
                </div>

                {/* タグ */}
                <div className="space-y-1">
                  <label
                    htmlFor="edit-item-tags"
                    className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1"
                  >
                    <Tag className="w-3 h-3 text-zinc-400" />
                    <span>タグ（カンマまたはスペース区切り）</span>
                  </label>
                  <input
                    id="edit-item-tags"
                    type="text"
                    value={editTagsInput}
                    onChange={(e) => setEditTagsInput(e.target.value)}
                    disabled={isSaving}
                    placeholder="肌塗り, 夕暮れ, 乗算"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                  />
                  {editPreviewTags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {editPreviewTags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 text-[10px]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* メモ */}
                <div className="space-y-1">
                  <label
                    htmlFor="edit-item-notes"
                    className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 block"
                  >
                    メモ・配色ポイント
                  </label>
                  <textarea
                    id="edit-item-notes"
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    disabled={isSaving}
                    placeholder="塗りのポイントや気づきを記入..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                  />
                </div>

                {/* バリデーション・通信エラー表示 */}
                {editErrors.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs space-y-1">
                    {editErrors.map((msg) => (
                      <div key={msg} className="flex items-start gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{msg}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* 保存・キャンセルボタン */}
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCancelEditing}
                    disabled={isSaving}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors"
                  >
                    キャンセル
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-xs"
                  >
                    {isSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span>{isSaving ? "保存中..." : "保存"}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>
                {soloLayer
                  ? `ソロ表示中: 「${soloLayer.name}」（${soloLayer.blendModeLabel} / 不透明度 ${Math.round(soloLayer.opacity * 100)}%）`
                  : "全体プレビュー（市松模様背景）"}
              </span>
              <span className="font-mono">
                {item.width} × {item.height} px
              </span>
            </div>

            {isRestoringImage ? (
              <div className="min-h-[340px] rounded-xl bg-checkerboard border border-zinc-200 dark:border-zinc-800 flex flex-col items-center justify-center gap-2 text-xs text-zinc-500">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                <span>サムネイル画像を読み込み中...</span>
              </div>
            ) : (
              <CheckerboardCanvas
                sourceCanvas={currentCanvas}
                canvasWidth={soloLayer ? item.width : currentCanvas?.width ?? item.width}
                canvasHeight={soloLayer ? item.height : currentCanvas?.height ?? item.height}
                offsetX={soloLayer ? soloLayer.left : 0}
                offsetY={soloLayer ? soloLayer.top : 0}
                isGrayscale={isGrayscale}
                highlightColor={highlightColor ? highlightColor.rgb : null}
                tolerance={tolerance}
                className="min-h-[340px]"
              />
            )}

            {/* 選択色詳細カード */}
            {highlightColor ? (
              <div className="p-4 bg-zinc-50 dark:bg-zinc-800/60 rounded-xl border border-zinc-200 dark:border-zinc-700/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-6 h-6 rounded-md border border-black/20 shadow-inner"
                      style={{ backgroundColor: highlightColor.hex }}
                    />
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      ハイライト中の選択カラー
                    </span>
                    <span className="text-xs text-zinc-400 font-mono">
                      (出現率: {highlightColor.percentage}%)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHighlightColor(null)}
                    className="text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                  >
                    解除
                  </button>
                </div>

                {/* HEX / HSV / RGB 各種コードのワンクリックコピー一覧 */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyText(highlightColor.hex, "hex")}
                    className="flex items-center justify-between p-2 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 cursor-pointer hover:border-indigo-400 transition-colors text-left"
                  >
                    <div>
                      <span className="text-[10px] text-zinc-400 block font-mono">HEX</span>
                      <span className="text-xs font-mono font-medium text-zinc-800 dark:text-zinc-200">
                        {highlightColor.hex}
                      </span>
                    </div>
                    {copiedKey === "hex" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-zinc-400" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(formatHsv(highlightColor.hsv), "hsv")
                    }
                    className="flex items-center justify-between p-2 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 cursor-pointer hover:border-indigo-400 transition-colors text-left"
                  >
                    <div>
                      <span className="text-[10px] text-zinc-400 block font-mono">
                        HSV (色相・彩度・明度)
                      </span>
                      <span className="text-xs font-mono font-medium text-zinc-800 dark:text-zinc-200">
                        {formatHsv(highlightColor.hsv)}
                      </span>
                    </div>
                    {copiedKey === "hsv" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-zinc-400" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(
                        `${highlightColor.rgb.r}, ${highlightColor.rgb.g}, ${highlightColor.rgb.b}`,
                        "rgb"
                      )
                    }
                    className="flex items-center justify-between p-2 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 cursor-pointer hover:border-indigo-400 transition-colors text-left"
                  >
                    <div>
                      <span className="text-[10px] text-zinc-400 block font-mono">RGB</span>
                      <span className="text-xs font-mono font-medium text-zinc-800 dark:text-zinc-200">
                        {highlightColor.rgb.r}, {highlightColor.rgb.g}, {highlightColor.rgb.b}
                      </span>
                    </div>
                    {copiedKey === "rgb" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-zinc-400" />
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-zinc-50 dark:bg-zinc-800/40 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2">
                <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                  全体代表カラーパレット（クリックで該当ピクセルをハイライト）:
                </span>
                <div className="flex flex-wrap gap-2">
                  {item.colors.map((color) => (
                    <button
                      key={`${color.hex}_${color.percentage}`}
                      type="button"
                      onClick={() => handleSelectGlobalColor(color)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs hover:border-indigo-500 transition-all shadow-xs"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded border border-black/20 shadow-inner"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="font-mono text-[11px] font-medium text-zinc-800 dark:text-zinc-200">
                        {colorFormat === "hsv"
                          ? formatHsv(color.hsv)
                          : colorFormat === "rgb"
                          ? `${color.rgb.r},${color.rgb.g},${color.rgb.b}`
                          : color.hex}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 閲覧モード時のメタデータ（メモ・URL・タグ）表示 */}
            {!isEditing && (
              <div className="space-y-2 text-xs">
                {item.referenceUrl && (
                  <div className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                    <LinkIcon className="w-3.5 h-3.5 shrink-0" />
                    <a
                      href={item.referenceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-indigo-600 dark:text-indigo-400 hover:underline truncate"
                    >
                      {item.referenceUrl}
                    </a>
                  </div>
                )}
                {item.notes ? (
                  <p className="text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900/60 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 whitespace-pre-wrap">
                    {item.notes}
                  </p>
                ) : (
                  <p className="text-zinc-400 italic">メモはまだ登録されていません。</p>
                )}
                {item.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <Tag className="w-3.5 h-3.5 text-zinc-400" />
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 text-[11px]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 右側: PSDレイヤー構造 ＆ 塗りレシピ一覧 */}
          <div className="lg:col-span-5 space-y-3">
            {item.psdData ? (
              <>
                {!hasAnyLayerCanvas && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 text-[11px] text-sky-800 dark:text-sky-300">
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      データベースから復元した塗りレシピを表示中です。各レイヤーの色チップをクリックすると全体サムネイル上で該当色をハイライトできます（単体レイヤーのソロ表示はPSD読み込み直後のセッションで利用できます）。
                    </span>
                  </div>
                )}
                <LayerTree
                  layers={item.psdData.layers}
                  colorFormat={colorFormat}
                  selectedLayerId={soloLayer?.id ?? null}
                  onSelectLayer={handleSelectLayer}
                  selectedColor={highlightColor}
                  onSelectLayerColor={handleSelectLayerColor}
                />
              </>
            ) : (
              <div className="p-6 bg-zinc-50 dark:bg-zinc-900/40 rounded-xl border border-zinc-200 dark:border-zinc-800 text-center space-y-2 text-xs text-zinc-500">
                <p className="font-medium text-zinc-700 dark:text-zinc-300">
                  単一画像データ
                </p>
                <p>
                  PSDファイルではないため、レイヤー分解レシピはありません。左側の全体プレビューおよび代表色パレットで明度（グレースケール）確認やピクセルハイライトを行えます。
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
