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

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(displayText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error("クリップボードへのコピーに失敗しました:", err);
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    if (onSelect) {
      onSelect(color);
    } else {
      handleCopy(e);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      title={`クリックで選択/ハイライト (コピーボタンで ${displayText} をコピー)`}
      className={`group relative inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs cursor-pointer select-none transition-all ${
        isSelected
          ? "bg-indigo-50 dark:bg-indigo-950/60 border-2 border-indigo-600 dark:border-indigo-400 shadow-md scale-105"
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
        {displayText}
      </span>

      {/* 出現率 */}
      {showPercentage && (
        <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono">
          {color.percentage}%
        </span>
      )}

      {/* コピーボタン */}
      <button
        type="button"
        onClick={handleCopy}
        title="クリップボードにコピー"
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
