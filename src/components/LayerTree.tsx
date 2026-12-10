"use client";

import React, { useState } from "react";
import { Filter, Layers } from "lucide-react";
import { ColorFormat, ExtractedColor, ParsedLayer } from "@/types/psd";
import { LayerItem } from "./LayerItem";

interface LayerTreeProps {
  layers: readonly ParsedLayer[];
  colorFormat?: ColorFormat;
  selectedLayerId?: string | null;
  onSelectLayer?: (layer: ParsedLayer) => void;
  selectedColor?: ExtractedColor | null;
  onSelectLayerColor?: (layer: ParsedLayer, color: ExtractedColor) => void;
}

export const LayerTree: React.FC<LayerTreeProps> = ({
  layers,
  colorFormat = "hex",
  selectedLayerId = null,
  onSelectLayer,
  selectedColor = null,
  onSelectLayerColor,
}) => {
  const [hideHidden, setHideHidden] = useState(false);
  const [hideEmpty, setHideEmpty] = useState(false);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs p-4 space-y-4">
      {/* ツールバー */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-100 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            レイヤー構成＆塗りレシピ
          </h3>
          <span className="text-[11px] text-zinc-500 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded-full font-mono">
            {layers.length} ルートアイテム
          </span>
        </div>

        {/* フィルタコントロール */}
        <div className="flex items-center gap-4 text-xs">
          <label className="flex items-center gap-1.5 cursor-pointer text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white">
            <input
              type="checkbox"
              checked={hideHidden}
              onChange={(e) => setHideHidden(e.target.checked)}
              className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
            />
            <Filter className="w-3.5 h-3.5 text-zinc-400" />
            非表示を除外
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white">
            <input
              type="checkbox"
              checked={hideEmpty}
              onChange={(e) => setHideEmpty(e.target.checked)}
              className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
            />
            空レイヤーを除外
          </label>
        </div>
      </div>

      <p className="text-[11px] text-zinc-400">
        レイヤーをクリックするとソロ表示に切り替わります。カラーチップをクリックすると該当色のピクセルをハイライトします。
      </p>

      {/* レイヤーリスト本体 */}
      <div className="space-y-1 max-h-[500px] overflow-y-auto pr-1">
        {layers.length === 0 ? (
          <p className="text-sm text-zinc-500 py-6 text-center">
            レイヤーが見つかりませんでした。
          </p>
        ) : (
          layers.map((layer) => (
            <LayerItem
              key={layer.id}
              layer={layer}
              level={0}
              hideHidden={hideHidden}
              hideEmpty={hideEmpty}
              colorFormat={colorFormat}
              selectedLayerId={selectedLayerId}
              onSelectLayer={onSelectLayer}
              selectedColor={selectedColor}
              onSelectLayerColor={onSelectLayerColor}
            />
          ))
        )}
      </div>
    </div>
  );
};
