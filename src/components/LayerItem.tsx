"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Folder,
  Image as ImageIcon,
  Radio,
} from "lucide-react";
import { ColorFormat, ExtractedColor, ParsedLayer } from "@/types/psd";
import { ColorBadge } from "./ColorBadge";

interface LayerItemProps {
  layer: ParsedLayer;
  level?: number;
  hideHidden?: boolean;
  hideEmpty?: boolean;
  colorFormat?: ColorFormat;
  selectedLayerId?: string | null;
  onSelectLayer?: (layer: ParsedLayer) => void;
  selectedColor?: ExtractedColor | null;
  onSelectColor?: (color: ExtractedColor) => void;
}

export const LayerItem: React.FC<LayerItemProps> = ({
  layer,
  level = 0,
  hideHidden = false,
  hideEmpty = false,
  colorFormat = "hex",
  selectedLayerId = null,
  onSelectLayer,
  selectedColor = null,
  onSelectColor,
}) => {
  const [isOpen, setIsOpen] = useState(true);

  if (hideHidden && !layer.visible) {
    return null;
  }
  if (hideEmpty && layer.isEmpty && !layer.isFolder) {
    return null;
  }

  const hasChildren = Boolean(layer.children && layer.children.length > 0);
  const opacityPercent = Math.round(layer.opacity * 100);
  const isSelected = selectedLayerId === layer.id;

  return (
    <div className="flex flex-col select-none">
      <div
        className={`flex flex-wrap items-center justify-between gap-2 py-2 px-3 rounded-lg border transition-all ${
          isSelected
            ? "bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-500/70 shadow-xs"
            : "border-transparent hover:bg-zinc-100/70 dark:hover:bg-zinc-800/60 hover:border-zinc-200 dark:hover:border-zinc-700/60"
        } ${!layer.visible ? "opacity-50" : ""}`}
        style={{ paddingLeft: `${Math.max(12, level * 20 + 12)}px` }}
      >
        {/* レイヤー基本情報 */}
        <div className="flex items-center gap-2 min-w-0">
          {layer.isFolder ? (
            <button
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              className="p-0.5 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded text-zinc-500"
            >
              {isOpen ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
          ) : (
            <span className="w-5 shrink-0" />
          )}

          {/* フォルダ or レイヤーアイコン */}
          {layer.isFolder ? (
            <Folder className="w-4 h-4 text-amber-500 shrink-0" />
          ) : (
            <ImageIcon className="w-4 h-4 text-blue-500 shrink-0" />
          )}

          {/* 表示/非表示状態 */}
          {layer.visible ? (
            <Eye className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          ) : (
            <EyeOff className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          )}

          {/* レイヤー名 */}
          <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200 truncate">
            {layer.name}
          </span>

          {/* 合成モードバッジ */}
          {!layer.isFolder && (
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-medium border ${
                layer.blendMode !== "normal"
                  ? "bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                  : "bg-zinc-100 dark:bg-zinc-800 text-zinc-500 border-zinc-200 dark:border-zinc-700"
              }`}
            >
              {layer.blendModeLabel}
            </span>
          )}

          {/* 不透明度バッジ */}
          {opacityPercent < 100 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300 font-mono">
              不透明度 {opacityPercent}%
            </span>
          )}

          {/* ソロ表示トグルボタン */}
          {!layer.isFolder && layer.canvas && (
            <button
              type="button"
              onClick={() => onSelectLayer?.(layer)}
              className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border transition-colors ${
                isSelected
                  ? "bg-indigo-600 text-white border-indigo-600 font-medium shadow-xs"
                  : "bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:border-indigo-400"
              }`}
            >
              <Radio className="w-3 h-3" />
              <span>{isSelected ? "ソロ表示中" : "ソロ表示"}</span>
            </button>
          )}

          {/* 空レイヤー警告 */}
          {layer.isEmpty && !layer.isFolder && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-400 border border-zinc-200 dark:border-zinc-700">
              描画ピクセルなし
            </span>
          )}
        </div>

        {/* 抽出カラー一覧 */}
        <div className="flex items-center gap-1.5 ml-auto flex-wrap">
          {layer.colors.length > 0
            ? layer.colors.map((color) => {
                const isColorSelected =
                  selectedColor?.hex === color.hex && isSelected;
                return (
                  <ColorBadge
                    key={color.hex + color.percentage}
                    color={color}
                    format={colorFormat}
                    isSelected={isColorSelected}
                    onSelect={(c) => {
                      if (!isSelected) {
                        onSelectLayer?.(layer);
                      }
                      onSelectColor?.(c);
                    }}
                  />
                );
              })
            : null}
        </div>
      </div>

      {/* フォルダ配下の子レイヤー */}
      {hasChildren && isOpen && (
        <div className="flex flex-col border-l border-zinc-200 dark:border-zinc-800 ml-4 pl-1">
          {layer.children!.map((child) => (
            <LayerItem
              key={child.id}
              layer={child}
              level={level + 1}
              hideHidden={hideHidden}
              hideEmpty={hideEmpty}
              colorFormat={colorFormat}
              selectedLayerId={selectedLayerId}
              onSelectLayer={onSelectLayer}
              selectedColor={selectedColor}
              onSelectColor={onSelectColor}
            />
          ))}
        </div>
      )}
    </div>
  );
};
