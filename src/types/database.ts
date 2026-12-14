import { StockItemType } from "./psd";

export type SourceKind = "image" | "psd";

/**
 * Supabase `stock_items` テーブルの1レコード型（スネークケース）
 * ※ `@supabase/postgrest-js` の GenericTable (`Record<string, unknown>`) 制約を満たすため type エイリアスで定義
 */
export type StockItemRow = {
  id: string;
  type: StockItemType;
  source_kind: SourceKind;
  title: string;
  reference_url: string | null;
  memo: string;
  tags: string[];
  thumbnail_url: string;
  thumbnail_path: string | null;
  width: number;
  height: number;
  dominant_colors: unknown;
  created_at: string;
};

/**
 * `stock_items` テーブルへの INSERT ペイロード型
 */
export type StockItemInsertPayload = {
  type: StockItemType;
  source_kind: SourceKind;
  title: string;
  reference_url: string | null;
  memo: string;
  tags: string[];
  thumbnail_url: string;
  thumbnail_path: string | null;
  width: number;
  height: number;
  dominant_colors: unknown;
};

/**
 * `stock_items` テーブルのメタデータ更新用ペイロード型
 */
export type StockItemUpdatePayload = {
  type: StockItemType;
  title: string;
  reference_url: string | null;
  memo: string;
  tags: string[];
};

/**
 * Supabase `psd_layers` テーブルの1レコード型（スネークケース）
 */
export type PsdLayerRow = {
  id: string;
  stock_item_id: string;
  layer_name: string;
  blend_mode: string;
  opacity: number;
  visible: boolean;
  is_empty: boolean;
  dominant_colors: unknown;
  layer_order: number;
};

/**
 * `psd_layers` テーブルへの INSERT ペイロード型
 */
export type PsdLayerInsertPayload = {
  stock_item_id: string;
  layer_name: string;
  blend_mode: string;
  opacity: number;
  visible: boolean;
  is_empty: boolean;
  dominant_colors: unknown;
  layer_order: number;
};

/**
 * `stock_item_id` 付与前のフラット化レイヤーペイロード型
 */
export type FlattenedLayerPayload = Omit<PsdLayerInsertPayload, "stock_item_id">;

/**
 * `@supabase/supabase-js` 用の厳密な Database スキーマ型定義
 */
export type SupabaseDatabase = {
  public: {
    Tables: {
      stock_items: {
        Row: StockItemRow;
        Insert: StockItemInsertPayload;
        Update: Partial<StockItemInsertPayload>;
        Relationships: [];
      };
      psd_layers: {
        Row: PsdLayerRow;
        Insert: PsdLayerInsertPayload;
        Update: Partial<PsdLayerInsertPayload>;
        Relationships: [
          {
            foreignKeyName: "psd_layers_stock_item_id_fkey";
            columns: ["stock_item_id"];
            isOneToOne: false;
            referencedRelation: "stock_items";
            referencedColumns: ["id"];
          }
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
