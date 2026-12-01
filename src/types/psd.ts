export interface RGBColor {
  r: number;
  g: number;
  b: number;
}

export interface HSVColor {
  h: number; // 0 - 360 (度)
  s: number; // 0 - 100 (%)
  v: number; // 0 - 100 (%)
}

export type ColorFormat = "hex" | "hsv" | "rgb";

export interface ExtractedColor {
  hex: string;
  rgb: RGBColor;
  hsv: HSVColor;
  percentage: number;
  pixelCount: number;
}

export interface ColorExtractionOptions {
  maxColors?: number;
  alphaThreshold?: number;
  colorDistanceThreshold?: number;
}

export interface ParsedLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  blendMode: string;
  blendModeLabel: string;
  isFolder: boolean;
  isEmpty: boolean;
  width?: number;
  height?: number;
  left?: number;
  top?: number;
  colors: ExtractedColor[];
  totalOpaquePixels: number;
  canvas?: HTMLCanvasElement;
  children?: ParsedLayer[];
}

export interface PsdAnalysisResult {
  fileName: string;
  fileSize: number;
  width: number;
  height: number;
  layers: ParsedLayer[];
  compositeCanvas?: HTMLCanvasElement;
}

export type StockItemType = "reference" | "artwork";

export interface StockItem {
  id: string;
  type: StockItemType;
  title: string;
  referenceUrl?: string;
  notes: string;
  tags: string[];
  createdAt: number;
  thumbnailUrl: string;
  width: number;
  height: number;
  colors: ExtractedColor[];
  psdData?: PsdAnalysisResult;
  imageCanvas?: HTMLCanvasElement;
}
