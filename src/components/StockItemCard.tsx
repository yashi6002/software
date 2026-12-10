"use client";

import React from "react";
import { ExternalLink, Loader2, Tag, Trash2 } from "lucide-react";
import { ColorFormat, StockItem } from "@/types/psd";
import { ColorBadge } from "./ColorBadge";

interface StockItemCardProps {
  item: StockItem;
  colorFormat: ColorFormat;
  onOpenDetail: (item: StockItem) => void;
  onDelete?: (item: StockItem) => void;
  isDeleting?: boolean;
}

export const StockItemCard: React.FC<StockItemCardProps> = ({
  item,
  colorFormat,
  onOpenDetail,
  onDelete,
  isDeleting = false,
}) => {
  const isReference = item.type === "reference";

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpenDetail(item)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpenDetail(item);
        }
      }}
      className={`group relative flex flex-col bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-xs hover:shadow-lg hover:border-indigo-400 dark:hover:border-indigo-500 transition-all cursor-pointer text-left ${
        isDeleting ? "opacity-50 pointer-events-none" : ""
      }`}
    >
      {/* サムネイル領域（市松模様背景） */}
      <div className="relative w-full h-48 bg-checkerboard border-b border-zinc-200 dark:border-zinc-800 overflow-hidden flex items-center justify-center p-2">
        {item.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.thumbnailUrl}
            alt={item.title}
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <span className="text-xs text-zinc-400">画像なし</span>
        )}

        {/* 左上: 種別バッジ & サンプルバッジ */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border shadow-xs ${
              isReference
                ? "bg-emerald-500 text-white border-emerald-600"
                : "bg-indigo-600 text-white border-indigo-700"
            }`}
          >
            {isReference ? "参考資料" : "自作イラスト"}
          </span>
          {item.isSample && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/90 text-white border border-amber-600 shadow-xs">
              サンプル
            </span>
          )}
        </div>

        {/* 右上: PSDバッジ & 削除ボタン */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          {item.psdData && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-zinc-900/80 text-white backdrop-blur-xs shadow-xs">
              PSD レシピ
            </span>
          )}
          {onDelete && !item.isSample && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(item);
              }}
              disabled={isDeleting}
              title="このアイテムを削除"
              aria-label={`${item.title} を削除`}
              className="p-1.5 rounded-lg bg-white/90 dark:bg-zinc-900/90 text-zinc-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 border border-zinc-200 dark:border-zinc-700 shadow-xs transition-colors"
            >
              {isDeleting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-500" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* カードボディ */}
      <div className="flex flex-col flex-1 p-4 space-y-3">
        {/* タイトル & リンク */}
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors line-clamp-1">
            {item.title}
          </h3>
          {item.referenceUrl && (
            <a
              href={item.referenceUrl}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 p-0.5 transition-colors shrink-0"
              title="参照元URLを開く"
              aria-label="参照元URLを開く"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* 抽出カラーチップ一覧（クリックでHEXコピー＆フィードバック） */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {item.colors.slice(0, 4).map((color) => (
            <ColorBadge
              key={`${item.id}_${color.hex}_${color.percentage}`}
              color={color}
              format={colorFormat}
              showPercentage={false}
            />
          ))}
          {item.colors.length > 4 && (
            <span className="text-[10px] text-zinc-400 font-mono">
              +{item.colors.length - 4}
            </span>
          )}
        </div>

        {/* メモ */}
        {item.notes && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
            {item.notes}
          </p>
        )}

        {/* タグ一覧 */}
        {item.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 pt-1 mt-auto">
            <Tag className="w-3 h-3 text-zinc-400 shrink-0" />
            {item.tags.map((tag) => (
              <span
                key={tag}
                className="px-1.5 py-0.5 rounded text-[10px] bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
