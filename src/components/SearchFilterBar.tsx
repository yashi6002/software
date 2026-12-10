"use client";

import React from "react";
import { Search, Tag, X } from "lucide-react";
import { TagCount } from "@/lib/stockFilter";

interface SearchFilterBarProps {
  keyword: string;
  onKeywordChange: (value: string) => void;
  availableTags: readonly TagCount[];
  selectedTags: readonly string[];
  onToggleTag: (tag: string) => void;
  onClearFilters: () => void;
  totalCount: number;
  filteredCount: number;
}

export const SearchFilterBar: React.FC<SearchFilterBarProps> = ({
  keyword,
  onKeywordChange,
  availableTags,
  selectedTags,
  onToggleTag,
  onClearFilters,
  totalCount,
  filteredCount,
}) => {
  const hasActiveFilter = keyword.trim().length > 0 || selectedTags.length > 0;

  return (
    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-xs space-y-3">
      {/* 検索入力欄 & 件数 */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => onKeywordChange(e.target.value)}
            placeholder="タイトル・メモ・タグでキーワード検索（スペース区切りでAND検索）"
            aria-label="タイトル・メモ・タグでキーワード検索"
            className="w-full pl-9 pr-9 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/70 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-zinc-800 transition-colors"
          />
          {keyword.length > 0 && (
            <button
              type="button"
              onClick={() => onKeywordChange("")}
              aria-label="検索キーワードをクリア"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 text-xs shrink-0">
          <span className="text-zinc-500 font-mono">
            表示中: <strong className="text-zinc-900 dark:text-zinc-100">{filteredCount}</strong> / {totalCount} 件
          </span>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
            >
              <X className="w-3 h-3" />
              <span>条件クリア</span>
            </button>
          )}
        </div>
      </div>

      {/* 登録済みタグチップ一覧 */}
      {availableTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-100 dark:border-zinc-800">
          <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400 mr-1">
            <Tag className="w-3 h-3" />
            <span>タグ絞込:</span>
          </span>
          {availableTags.map(({ tag, count }) => {
            const isSelected = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onToggleTag(tag)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all ${
                  isSelected
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                    : "bg-zinc-50 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:border-indigo-400 dark:hover:border-indigo-500"
                }`}
              >
                <span>#{tag}</span>
                <span
                  className={`text-[10px] font-mono ${
                    isSelected ? "text-indigo-200" : "text-zinc-400"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
