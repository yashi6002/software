import { readPsd, Layer, Psd } from "ag-psd";
import {
  ColorExtractionOptions,
  ExtractedColor,
  ParsedLayer,
  PsdAnalysisResult,
} from "@/types/psd";
import { extractDominantColors } from "./colorExtractor";

/**
 * 合成モードの英語名を日本語表記へ変換するマップ
 */
const BLEND_MODE_LABELS: Readonly<Record<string, string>> = {
  normal: "通常",
  multiply: "乗算",
  screen: "スクリーン",
  overlay: "オーバーレイ",
  darken: "比較(暗)",
  lighten: "比較(明)",
  "color dodge": "覆い焼き(カラー)",
  "linear dodge": "覆い焼き(発光)",
  "color burn": "焼き込み(カラー)",
  "linear burn": "焼き込み(リニア)",
  "hard light": "ハードライト",
  "soft light": "ソフトライト",
  "vivid light": "ビビッドライト",
  "linear light": "リニアライト",
  "pin light": "ピンライト",
  "hard mix": "ハードミックス",
  difference: "差の絶対値",
  exclusion: "除外",
  subtract: "減算",
  divide: "除算",
  hue: "色相",
  saturation: "彩度",
  color: "カラー",
  luminosity: "輝度",
  "pass through": "通過",
};

/**
 * PSD合成モード名を日本語ラベルに変換する純粋関数
 */
export function getBlendModeLabel(mode?: string): string {
  if (!mode) return "通常";
  return BLEND_MODE_LABELS[mode.toLowerCase()] ?? mode;
}

/**
 * 階層レイヤー配列から描画可能な全レイヤーの代表色を収集する純粋関数（フォールバック用）
 */
export function collectFallbackColorsFromLayers(
  layers: readonly ParsedLayer[],
  maxColors: number = 5
): ExtractedColor[] {
  const colorMap = new Map<string, ExtractedColor>();

  const traverse = (nodes: readonly ParsedLayer[]) => {
    for (const node of nodes) {
      if (!node.visible) continue;
      for (const color of node.colors) {
        const existing = colorMap.get(color.hex);
        if (!existing || color.pixelCount > existing.pixelCount) {
          colorMap.set(color.hex, color);
        }
      }
      if (node.children && node.children.length > 0) {
        traverse(node.children);
      }
    }
  };

  traverse(layers);

  return Array.from(colorMap.values())
    .sort((a, b) => b.pixelCount - a.pixelCount)
    .slice(0, maxColors);
}

/**
 * PSDに合成画像が含まれない場合、可視レイヤーを下から上へ合成描画してフォールバックCanvasを生成する
 */
function buildFallbackCompositeCanvas(
  width: number,
  height: number,
  layers: readonly ParsedLayer[]
): HTMLCanvasElement | undefined {
  if (typeof document === "undefined" || width <= 0 || height <= 0) {
    return undefined;
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;

  const drawBottomUp = (nodes: readonly ParsedLayer[]) => {
    // 表示順（上から下）の配列を逆順に描画する
    for (let i = nodes.length - 1; i >= 0; i--) {
      const node = nodes[i];
      if (!node.visible) continue;
      if (node.children && node.children.length > 0) {
        drawBottomUp(node.children);
      }
      if (node.canvas && node.canvas.width > 0 && node.canvas.height > 0) {
        ctx.save();
        ctx.globalAlpha = node.opacity;
        ctx.drawImage(node.canvas, node.left, node.top);
        ctx.restore();
      }
    }
  };

  drawBottomUp(layers);
  return canvas;
}

/**
 * ag-psdのレイヤーオブジェクトからピクセルデータを抽出し、ParsedLayerへ変換する
 */
function processLayer(
  layer: Layer,
  index: number,
  parentId: string,
  options?: ColorExtractionOptions
): ParsedLayer {
  const layerId = `${parentId}_layer_${index}_${layer.name ?? "unnamed"}`;
  const isFolder = Boolean(layer.children && layer.children.length > 0);
  const visible = !layer.hidden;
  const opacity = typeof layer.opacity === "number" ? layer.opacity : 1;
  const rawBlendMode = layer.blendMode ?? "normal";
  const blendModeLabel = getBlendModeLabel(rawBlendMode);
  const left = typeof layer.left === "number" ? layer.left : 0;
  const top = typeof layer.top === "number" ? layer.top : 0;

  let width = 0;
  let height = 0;
  if (typeof layer.right === "number" && typeof layer.left === "number") {
    width = Math.max(0, layer.right - layer.left);
  } else if (layer.canvas) {
    width = layer.canvas.width;
  }
  if (typeof layer.bottom === "number" && typeof layer.top === "number") {
    height = Math.max(0, layer.bottom - layer.top);
  } else if (layer.canvas) {
    height = layer.canvas.height;
  }

  // 子レイヤー（グループ/フォルダ構造）の再帰処理（表示順: 上から下）
  let children: ParsedLayer[] | undefined = undefined;
  if (layer.children && layer.children.length > 0) {
    const reversedSubLayers = [...layer.children].reverse();
    children = reversedSubLayers.map((child, childIdx) =>
      processLayer(child, childIdx, layerId, options)
    );
  }

  // キャンバスピクセルデータの抽出
  let colors: ExtractedColor[] = [];
  let totalOpaquePixels = 0;
  let isEmpty = true;
  let layerCanvas: HTMLCanvasElement | undefined = undefined;

  if (layer.canvas) {
    layerCanvas = layer.canvas;
    const ctx = layer.canvas.getContext("2d");
    if (ctx && layer.canvas.width > 0 && layer.canvas.height > 0) {
      const imgData = ctx.getImageData(0, 0, layer.canvas.width, layer.canvas.height);
      colors = extractDominantColors(imgData.data, options);
      const alphaThreshold = options?.alphaThreshold ?? 128;
      for (let i = 3; i < imgData.data.length; i += 4) {
        if (imgData.data[i] >= alphaThreshold) {
          totalOpaquePixels++;
        }
      }
      isEmpty = totalOpaquePixels === 0;
    }
  } else if (!isFolder) {
    isEmpty = true;
  } else {
    isEmpty = !children || children.every((c) => c.isEmpty);
  }

  return {
    id: layerId,
    name: layer.name ?? "(名称未設定)",
    visible,
    opacity,
    blendMode: rawBlendMode,
    blendModeLabel,
    isFolder,
    isEmpty,
    width,
    height,
    left,
    top,
    colors,
    totalOpaquePixels,
    canvas: layerCanvas,
    children,
  };
}

/**
 * クライアントサイド（ブラウザ）上でPSD ArrayBufferを解析する
 */
export async function parsePsdFile(
  file: File,
  options?: ColorExtractionOptions
): Promise<PsdAnalysisResult> {
  const buffer = await file.arrayBuffer();

  const psd: Psd = readPsd(buffer, {
    skipThumbnail: true,
  });

  const parsedLayers: ParsedLayer[] = [];

  if (psd.children && psd.children.length > 0) {
    // 表示順（上から下）にリバース
    const reversedChildren = [...psd.children].reverse();
    reversedChildren.forEach((layer, idx) => {
      parsedLayers.push(processLayer(layer, idx, "root", options));
    });
  }

  const compositeCanvas =
    psd.canvas ?? buildFallbackCompositeCanvas(psd.width, psd.height, parsedLayers);

  // 合成キャンバスから作品全体の代表カラーを正確に抽出
  let dominantColors: ExtractedColor[] = [];
  if (compositeCanvas && compositeCanvas.width > 0 && compositeCanvas.height > 0) {
    const compositeCtx = compositeCanvas.getContext("2d");
    if (compositeCtx) {
      const compositeImgData = compositeCtx.getImageData(
        0,
        0,
        compositeCanvas.width,
        compositeCanvas.height
      );
      dominantColors = extractDominantColors(compositeImgData.data, {
        maxColors: options?.maxColors ?? 5,
        alphaThreshold: options?.alphaThreshold ?? 64,
        colorDistanceThreshold: options?.colorDistanceThreshold ?? 25,
      });
    }
  }

  if (dominantColors.length === 0) {
    dominantColors = collectFallbackColorsFromLayers(
      parsedLayers,
      options?.maxColors ?? 5
    );
  }

  return {
    fileName: file.name,
    fileSize: file.size,
    width: psd.width,
    height: psd.height,
    layers: parsedLayers,
    compositeCanvas,
    dominantColors,
  };
}
