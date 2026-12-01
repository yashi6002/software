import { readPsd, Layer, Psd } from "ag-psd";
import { ColorExtractionOptions, ParsedLayer, PsdAnalysisResult } from "@/types/psd";
import { extractDominantColors } from "./colorExtractor";

/**
 * 合成モードの英語名を日本語表記へ変換するマップ
 */
const BLEND_MODE_LABELS: Record<string, string> = {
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
};

export function getBlendModeLabel(mode?: string): string {
  if (!mode) return "通常";
  return BLEND_MODE_LABELS[mode.toLowerCase()] || mode;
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
  const rawBlendMode = layer.blendMode || "normal";
  const blendModeLabel = getBlendModeLabel(rawBlendMode);

  let width = 0;
  let height = 0;
  if (typeof layer.right === "number" && typeof layer.left === "number") {
    width = Math.max(0, layer.right - layer.left);
  }
  if (typeof layer.bottom === "number" && typeof layer.top === "number") {
    height = Math.max(0, layer.bottom - layer.top);
  }

  // 子レイヤー（グループ/フォルダ構造）の再帰処理
  let children: ParsedLayer[] | undefined = undefined;
  if (layer.children && layer.children.length > 0) {
    children = layer.children.map((child, childIdx) =>
      processLayer(child, childIdx, layerId, options)
    );
  }

  // キャンバスピクセルデータの抽出
  let colors: ParsedLayer["colors"] = [];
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
    left: layer.left,
    top: layer.top,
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

  // skipCompositeImageData: false にして全体合成画像も生成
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

  return {
    fileName: file.name,
    fileSize: file.size,
    width: psd.width,
    height: psd.height,
    layers: parsedLayers,
    compositeCanvas: psd.canvas,
  };
}
