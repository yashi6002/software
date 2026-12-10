export interface RGBColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface HSVColor {
  readonly h: number; // 0 - 360 (度)
  readonly s: number; // 0 - 100 (%)
  readonly v: number; // 0 - 100 (%)
}

export type ColorFormat = "hex" | "hsv" | "rgb";

export const COLOR_FORMATS: readonly ColorFormat[] = ["hex", "hsv", "rgb"];

export interface ExtractedColor {
  readonly hex: string;
  readonly rgb: RGBColor;
  readonly hsv: HSVColor;
  readonly percentage: number;
  readonly pixelCount: number;
}

export interface ColorExtractionOptions {
  maxColors?: number;
  alphaThreshold?: number;
  colorDistanceThreshold?: number;
}

export interface ParsedLayer {
  readonly id: string;
  readonly name: string;
  readonly visible: boolean;
  readonly opacity: number; // 0.0 - 1.0
  readonly blendMode: string;
  readonly blendModeLabel: string;
  readonly isFolder: boolean;
  readonly isEmpty: boolean;
  readonly width: number;
  readonly height: number;
  readonly left: number;
  readonly top: number;
  readonly colors: readonly ExtractedColor[];
  readonly totalOpaquePixels: number;
  readonly canvas?: HTMLCanvasElement;
  readonly children?: readonly ParsedLayer[];
}

export interface PsdAnalysisResult {
  readonly fileName: string;
  readonly fileSize: number;
  readonly width: number;
  readonly height: number;
  readonly layers: readonly ParsedLayer[];
  readonly compositeCanvas?: HTMLCanvasElement;
  readonly dominantColors: readonly ExtractedColor[];
}

export type StockItemType = "reference" | "artwork";

export type StockFilterTab = "all" | StockItemType;

interface BaseStockItem {
  readonly id: string;
  readonly title: string;
  readonly referenceUrl?: string;
  readonly notes: string;
  readonly tags: readonly string[];
  readonly createdAt: number;
  readonly thumbnailUrl: string;
  readonly thumbnailPath?: string;
  readonly width: number;
  readonly height: number;
  readonly colors: readonly ExtractedColor[];
  readonly isSample?: boolean;
}

/** 参考資料アイテム */
export interface ReferenceItem extends BaseStockItem {
  readonly type: "reference";
  readonly sourceKind: "image" | "psd";
  readonly imageCanvas?: HTMLCanvasElement;
  readonly psdData?: PsdAnalysisResult;
}

/** 自作イラストアイテム */
export interface ArtworkItem extends BaseStockItem {
  readonly type: "artwork";
  readonly sourceKind: "psd" | "image";
  readonly psdData?: PsdAnalysisResult;
  readonly imageCanvas?: HTMLCanvasElement;
}

/** 判別可能なユニオン型 (Discriminated Union) */
export type StockItem = ReferenceItem | ArtworkItem;
