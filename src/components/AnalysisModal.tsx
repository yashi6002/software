"use client";

import React, { useState } from "react";
import {
  X,
  Eye,
  Sliders,
  Sparkles,
  ExternalLink,
  Tag,
  Radio,
  Contrast,
  Check,
  Copy,
} from "lucide-react";
import { ColorFormat, ExtractedColor, ParsedLayer, StockItem } from "@/types/psd";
import { CheckerboardCanvas } from "./CheckerboardCanvas";
import { LayerTree } from "./LayerTree";
import { formatHsv } from "@/lib/colorExtractor";

interface AnalysisModalProps {
  item: StockItem;
  isOpen: boolean;
  onClose: () => void;
  colorFormat: ColorFormat;
  onChangeColorFormat: (format: ColorFormat) => void;
}

export const AnalysisModal: React.FC<AnalysisModalProps> = ({
  item,
  isOpen,
  onClose,
  colorFormat,
  onChangeColorFormat,
}) => {
  const [isGrayscale, setIsGrayscale] = useState(false);
  const [soloLayer, setSoloLayer] = useState<ParsedLayer | null>(null);
  const [highlightColor, setHighlightColor] = useState<ExtractedColor | null>(null);
  const [tolerance, setTolerance] = useState<number>(35);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen) return null;

  // メインキャンバスに描画するソースキャンバスの決定
  const currentCanvas = soloLayer?.canvas
    ? soloLayer.canvas
    : item.psdData?.compositeCanvas || item.imageCanvas;

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch (err) {
      console.error("コピー失敗:", err);
    }
  };

  const handleSelectColor = (color: ExtractedColor) => {
    // 同じ色をもう一度クリックした場合はトグル解除
    if (highlightColor?.hex === color.hex) {
      setHighlightColor(null);
    } else {
      setHighlightColor(color);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-6xl max-h-[92vh] flex flex-col bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        {/* モーダルヘッダー */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0 bg-zinc-50/50 dark:bg-zinc-900/50">
          <div className="flex items-center gap-3">
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                item.type === "reference"
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                  : "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800"
              }`}
            >
              {item.type === "reference" ? "参考資料" : "自作イラスト"}
            </span>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100 truncate max-w-md">
              {item.title}
            </h2>
            {item.referenceUrl && (
              <a
                href={item.referenceUrl}
                target="_blank"
                rel="noreferrer"
                className="text-zinc-400 hover:text-indigo-600 transition-colors p-1"
                title="参照元URLを開く"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>

          <div className="flex items-center gap-3">
            {/* 表記形式切替トグル */}
            <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs">
              {(["hex", "hsv", "rgb"] as ColorFormat[]).map((fmt) => (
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

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* コントロールバー */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-2.5 bg-zinc-100/70 dark:bg-zinc-800/40 border-b border-zinc-200 dark:border-zinc-800 text-xs">
          <div className="flex items-center gap-2">
            {/* グレースケール（明度確認）トグル */}
            <button
              type="button"
              onClick={() => setIsGrayscale(!isGrayscale)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition-all ${
                isGrayscale
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 border-zinc-900 dark:border-white shadow-xs"
                  : "bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:border-zinc-400"
              }`}
            >
              <Contrast className="w-3.5 h-3.5" />
              <span>{isGrayscale ? "グレースケール中 (明度確認)" : "明度確認 (グレースケール)"}</span>
            </button>

            {/* ソロ表示解除ボタン */}
            {soloLayer && (
              <button
                type="button"
                onClick={() => setSoloLayer(null)}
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
              <span>色差許容値 (ΔE):</span>
              <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">{tolerance}</span>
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
          {/* 左側: キャンバスプレビュー ＆ 選択色詳細カード */}
          <div className="lg:col-span-7 flex flex-col space-y-4">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>
                {soloLayer
                  ? `レイヤー「${soloLayer.name}」をソロプレビュー中`
                  : "全体プレビュー（市松模様背景）"}
              </span>
              <span>
                {item.width} × {item.height} px
              </span>
            </div>

            {/* メインキャンバス（透過・グレースケール・色ハイライト反映） */}
            <CheckerboardCanvas
              sourceCanvas={currentCanvas}
              isGrayscale={isGrayscale}
              highlightColor={highlightColor ? highlightColor.rgb : null}
              tolerance={tolerance}
              className="min-h-[340px]"
            />

            {/* 選択色詳細カード（色をクリックした際に大きく表示） */}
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
                    className="text-xs text-zinc-400 hover:text-zinc-600"
                  >
                    解除
                  </button>
                </div>

                {/* HEX / HSV / RGB 各種コードのワンクリックコピー一覧 */}
                <div className="grid grid-cols-3 gap-2">
                  {/* HEX */}
                  <div
                    onClick={() => handleCopyText(highlightColor.hex, "hex")}
                    className="flex items-center justify-between p-2 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 cursor-pointer hover:border-indigo-400 transition-colors"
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
                  </div>

                  {/* HSV */}
                  <div
                    onClick={() => handleCopyText(formatHsv(highlightColor.hsv), "hsv")}
                    className="flex items-center justify-between p-2 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 cursor-pointer hover:border-indigo-400 transition-colors"
                  >
                    <div>
                      <span className="text-[10px] text-zinc-400 block font-mono">HSV (色相・彩度・明度)</span>
                      <span className="text-xs font-mono font-medium text-zinc-800 dark:text-zinc-200">
                        {formatHsv(highlightColor.hsv)}
                      </span>
                    </div>
                    {copiedKey === "hsv" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-zinc-400" />
                    )}
                  </div>

                  {/* RGB */}
                  <div
                    onClick={() =>
                      handleCopyText(
                        `${highlightColor.rgb.r}, ${highlightColor.rgb.g}, ${highlightColor.rgb.b}`,
                        "rgb"
                      )
                    }
                    className="flex items-center justify-between p-2 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 cursor-pointer hover:border-indigo-400 transition-colors"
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
                  </div>
                </div>
              </div>
            ) : (
              /* 全体代表カラーのパレット一覧 */
              <div className="p-3 bg-zinc-50 dark:bg-zinc-800/40 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2">
                <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                  全体代表カラーパレット（クリックで該当ピクセルをハイライト）:
                </span>
                <div className="flex flex-wrap gap-2">
                  {item.colors.map((color) => (
                    <button
                      key={color.hex + color.percentage}
                      type="button"
                      onClick={() => handleSelectColor(color)}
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

            {/* メモ・タグ表示 */}
            <div className="space-y-2 text-xs">
              {item.notes && (
                <p className="text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900/60 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800">
                  {item.notes}
                </p>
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
          </div>

          {/* 右側: PSDレイヤー構造 ＆ レシピ一覧 */}
          <div className="lg:col-span-5 space-y-4">
            {item.psdData ? (
              <LayerTree
                layers={item.psdData.layers}
                colorFormat={colorFormat}
                selectedLayerId={soloLayer?.id || null}
                onSelectLayer={(l) => {
                  setSoloLayer(soloLayer?.id === l.id ? null : l);
                }}
                selectedColor={highlightColor}
                onSelectColor={handleSelectColor}
              />
            ) : (
              <div className="p-6 bg-zinc-50 dark:bg-zinc-900/40 rounded-xl border border-zinc-200 dark:border-zinc-800 text-center space-y-2 text-xs text-zinc-500">
                <p className="font-medium text-zinc-700 dark:text-zinc-300">
                  単一画像（参考資料）データ
                </p>
                <p>
                  PSDファイルではないため、レイヤー分解データはありません。左側の全体プレビューおよび代表色パレットで明度・HSV等の分析を行えます。
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
