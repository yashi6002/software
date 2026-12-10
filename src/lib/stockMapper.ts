import {
  ArtworkItem,
  ExtractedColor,
  HSVColor,
  ParsedLayer,
  PsdAnalysisResult,
  RGBColor,
  ReferenceItem,
  StockItem,
} from "@/types/psd";
import {
  FlattenedLayerPayload,
  PsdLayerRow,
  StockItemInsertPayload,
  StockItemRow,
} from "@/types/database";
import { rgbToHex, rgbToHsv } from "./colorExtractor";
import { getBlendModeLabel } from "./psdReader";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseRgbColor(raw: unknown): RGBColor | null {
  if (!isRecord(raw)) return null;
  if (!isFiniteNumber(raw.r) || !isFiniteNumber(raw.g) || !isFiniteNumber(raw.b)) {
    return null;
  }
  return {
    r: Math.max(0, Math.min(255, Math.round(raw.r))),
    g: Math.max(0, Math.min(255, Math.round(raw.g))),
    b: Math.max(0, Math.min(255, Math.round(raw.b))),
  };
}

function parseHsvColor(raw: unknown, fallbackRgb: RGBColor): HSVColor {
  if (
    isRecord(raw) &&
    isFiniteNumber(raw.h) &&
    isFiniteNumber(raw.s) &&
    isFiniteNumber(raw.v)
  ) {
    return {
      h: Math.max(0, Math.min(360, Math.round(raw.h))),
      s: Math.max(0, Math.min(100, Math.round(raw.s))),
      v: Math.max(0, Math.min(100, Math.round(raw.v))),
    };
  }
  return rgbToHsv(fallbackRgb.r, fallbackRgb.g, fallbackRgb.b);
}

/**
 * JSONB カラム（unknown）から安全に ExtractedColor[] を検証・復元する純粋関数
 */
export function parseExtractedColors(raw: unknown): ExtractedColor[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const colors: ExtractedColor[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const rgb = parseRgbColor(entry.rgb);
    if (!rgb) continue;

    const hex =
      typeof entry.hex === "string" && /^#[0-9A-Fa-f]{6}$/.test(entry.hex)
        ? entry.hex.toUpperCase()
        : rgbToHex(rgb.r, rgb.g, rgb.b);
    const hsv = parseHsvColor(entry.hsv, rgb);
    const percentage = isFiniteNumber(entry.percentage) ? entry.percentage : 0;
    const pixelCount = isFiniteNumber(entry.pixelCount)
      ? Math.max(0, Math.round(entry.pixelCount))
      : 0;

    colors.push({
      hex,
      rgb,
      hsv,
      percentage,
      pixelCount,
    });
  }

  return colors;
}

/**
 * `psd_layers` テーブルのレコード配列を `layer_order` 昇順の ParsedLayer[] へ変換する純粋関数
 */
export function mapLayerRowsToParsedLayers(
  layerRows: readonly PsdLayerRow[]
): ParsedLayer[] {
  const sorted = [...layerRows].sort((a, b) => a.layer_order - b.layer_order);

  return sorted.map((row) => {
    const colors = parseExtractedColors(row.dominant_colors);
    const totalOpaquePixels = colors.reduce((acc, c) => acc + c.pixelCount, 0);
    const opacityNum = Number(row.opacity);
    const safeOpacity = Number.isFinite(opacityNum)
      ? Math.max(0, Math.min(1, opacityNum))
      : 1;

    return {
      id: row.id,
      name: row.layer_name,
      visible: row.visible,
      opacity: safeOpacity,
      blendMode: row.blend_mode,
      blendModeLabel: getBlendModeLabel(row.blend_mode),
      isFolder: false,
      isEmpty: row.is_empty,
      width: 0,
      height: 0,
      left: 0,
      top: 0,
      colors,
      totalOpaquePixels,
    };
  });
}

/**
 * `stock_items` レコードと紐づく `psd_layers` レコードから
 * フロントエンドの判別可能なユニオン型 `StockItem` へ変換する純粋関数
 */
export function mapRowToStockItem(
  row: StockItemRow,
  layerRows: readonly PsdLayerRow[] = []
): StockItem {
  const dominantColors = parseExtractedColors(row.dominant_colors);
  const parsedTime = Date.parse(row.created_at);
  const createdAt = Number.isFinite(parsedTime) ? parsedTime : Date.now();
  const parsedLayers = mapLayerRowsToParsedLayers(layerRows);

  const psdData: PsdAnalysisResult | undefined =
    row.source_kind === "psd" || parsedLayers.length > 0
      ? {
          fileName: `${row.title}.psd`,
          fileSize: 0,
          width: row.width,
          height: row.height,
          layers: parsedLayers,
          dominantColors,
        }
      : undefined;

  const base = {
    id: row.id,
    title: row.title,
    referenceUrl: row.reference_url ?? undefined,
    notes: row.memo,
    tags: [...row.tags],
    createdAt,
    thumbnailUrl: row.thumbnail_url,
    thumbnailPath: row.thumbnail_path ?? undefined,
    width: row.width,
    height: row.height,
    colors: dominantColors,
    isSample: false,
  };

  if (row.type === "reference") {
    const refItem: ReferenceItem = {
      ...base,
      type: "reference",
      sourceKind: row.source_kind,
      psdData,
    };
    return refItem;
  }

  const artItem: ArtworkItem = {
    ...base,
    type: "artwork",
    sourceKind: row.source_kind,
    psdData,
  };
  return artItem;
}

/**
 * 階層構造を持つ PSD レイヤー配列をDB保存用にフラット化し、`layer_order` 連番を付与する純粋関数
 */
export function flattenLayersForDb(
  layers: readonly ParsedLayer[]
): FlattenedLayerPayload[] {
  const result: FlattenedLayerPayload[] = [];

  const visit = (nodes: readonly ParsedLayer[], folderPath: readonly string[]) => {
    for (const node of nodes) {
      if (node.isFolder) {
        const nextPath = [...folderPath, node.name];
        if (node.children && node.children.length > 0) {
          visit(node.children, nextPath);
        }
        continue;
      }

      const displayName =
        folderPath.length > 0
          ? `${folderPath.join(" / ")} / ${node.name}`
          : node.name;

      result.push({
        layer_name: displayName,
        blend_mode: node.blendMode,
        opacity: Math.round(Math.max(0, Math.min(1, node.opacity)) * 1000) / 1000,
        visible: node.visible,
        is_empty: node.isEmpty,
        dominant_colors: node.colors.map((c) => ({
          hex: c.hex,
          rgb: c.rgb,
          hsv: c.hsv,
          percentage: c.percentage,
          pixelCount: c.pixelCount,
        })),
        layer_order: result.length,
      });
    }
  };

  visit(layers, []);
  return result;
}

/**
 * フロントエンドの登録データから `stock_items` テーブルの INSERT ペイロードを生成する純粋関数
 */
export function buildStockItemInsertPayload(params: {
  type: StockItem["type"];
  sourceKind: "image" | "psd";
  title: string;
  referenceUrl?: string;
  notes: string;
  tags: readonly string[];
  thumbnailUrl: string;
  thumbnailPath: string | null;
  width: number;
  height: number;
  colors: readonly ExtractedColor[];
}): StockItemInsertPayload {
  return {
    type: params.type,
    source_kind: params.sourceKind,
    title: params.title.trim(),
    reference_url: params.referenceUrl?.trim() ? params.referenceUrl.trim() : null,
    memo: params.notes.trim(),
    tags: [...params.tags],
    thumbnail_url: params.thumbnailUrl,
    thumbnail_path: params.thumbnailPath,
    width: Math.max(0, Math.round(params.width)),
    height: Math.max(0, Math.round(params.height)),
    dominant_colors: params.colors.map((c) => ({
      hex: c.hex,
      rgb: c.rgb,
      hsv: c.hsv,
      percentage: c.percentage,
      pixelCount: c.pixelCount,
    })),
  };
}

/**
 * Supabase Storage の公開URLから指定バケット内のオブジェクトパスを抽出する純粋関数
 * 例: https://xxx.supabase.co/storage/v1/object/public/thumbnails/abc.png -> "abc.png"
 */
export function extractStoragePathFromUrl(
  publicUrl: string,
  bucketName: string = "thumbnails"
): string | null {
  if (!publicUrl) return null;
  const marker = `/storage/v1/object/public/${bucketName}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;

  const rawPath = publicUrl.slice(idx + marker.length).split("?")[0];
  if (!rawPath) return null;

  try {
    return decodeURIComponent(rawPath);
  } catch {
    return rawPath;
  }
}
