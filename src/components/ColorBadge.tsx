"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { ColorFormat, ExtractedColor } from "@/types/psd";
import { formatHsv } from "@/lib/colorExtractor";

interface ColorBadgeProps {
  color: ExtractedColor;
  format?: ColorFormat;
  isSelected?: boolean;
  onSelect?: (color: ExtractedColor) => void;
  showPercentage?: boolean;
}

export const ColorBadge: React.FC<ColorBadgeProps> = ({
  color,
  format = "hex",
  isSelected = false,
  onSelect,
  showPercentage = true,
}) => {
  const [copied, setCopied] = useState(false);

  // 表示文字列の生成
  let displayText = color.hex;
  if (format === "hsv") {
    displayText = formatHsv(color.hsv);
  } else if (format === "rgb") {
    displayText = `${color.rgb.r}, ${color.rgb.g}, ${color.rgb.b}`;
  }

  // カード上などでフォーマットに関わらずHEXをコピーしたい場合は表示中の文字列をコピー
  const copyValue = format === "hex" ? color.hex : displayText;

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(copyValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error("クリップボードへのコピーに失敗しました:", err);
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onSelect) {
      onSelect(color);
    } else {
      void handleCopy(e);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      if (onSelect) {
        onSelect(color);
      } else {
        navigator.clipboard
          .writeText(copyValue)
          .then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          })
          .catch((err) => {
            console.error("クリップボードへのコピーに失敗しました:", err);
          });
      }
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      title={
        onSelect
          ? `クリックで該当ピクセルをハイライト（コピーボタンで ${copyValue} をコピー）`
          : `クリックで ${copyValue} をクリップボードにコピー`
      }
      className={`group relative inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs cursor-pointer select-none transition-all ${
        isSelected
          ? "bg-indigo-50 dark:bg-indigo-950/60 border-2 border-indigo-600 dark:border-indigo-400 shadow-md scale-105"
          : copied
          ? "bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500 text-emerald-700 dark:text-emerald-300 shadow-xs"
          : "bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 shadow-xs hover:border-indigo-400 hover:shadow"
      }`}
    >
      {/* カラーチップ */}
      <span
        className="w-3.5 h-3.5 rounded border border-black/20 shadow-inner shrink-0"
        style={{ backgroundColor: color.hex }}
      />

      {/* 色コード表記 */}
      <span className="font-mono text-[11px] font-medium text-zinc-800 dark:text-zinc-200">
        {copied ? "Copied!" : displayText}
      </span>

      {/* 出現率 */}
      {showPercentage && !copied && (
        <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono">
          {color.percentage}%
        </span>
      )}

      {/* コピーボタン */}
      <button
        type="button"
        onClick={handleCopy}
        title={`${copyValue} をコピー`}
        aria-label={`${copyValue} をコピー`}
        className="text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 p-0.5 rounded transition-colors"
      >
        {copied ? (
          <Check className="w-3 h-3 text-emerald-500 animate-in zoom-in" />
        ) : (
          <Copy className="w-3 h-3 opacity-60 group-hover:opacity-100" />
        )}
      </button>
    </div>
  );
};
