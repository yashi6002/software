"use client";

import React, { useEffect, useRef } from "react";
import { RGBColor } from "@/types/psd";
import {
  applyColorHighlightToPixels,
  applyGrayscaleToPixels,
} from "@/lib/canvasFilterUtils";

interface CheckerboardCanvasProps {
  sourceCanvas?: HTMLCanvasElement | null;
  canvasWidth?: number;
  canvasHeight?: number;
  offsetX?: number;
  offsetY?: number;
  isGrayscale?: boolean;
  highlightColor?: RGBColor | null;
  tolerance?: number;
  className?: string;
}

export const CheckerboardCanvas: React.FC<CheckerboardCanvasProps> = ({
  sourceCanvas,
  canvasWidth,
  canvasHeight,
  offsetX = 0,
  offsetY = 0,
  isGrayscale = false,
  highlightColor = null,
  tolerance = 35,
  className = "",
}) => {
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const displayCanvas = displayCanvasRef.current;
    if (!displayCanvas) return;

    const ctx = displayCanvas.getContext("2d");
    if (!ctx) return;

    if (!sourceCanvas || sourceCanvas.width === 0 || sourceCanvas.height === 0) {
      displayCanvas.width = 300;
      displayCanvas.height = 200;
      ctx.clearRect(0, 0, 300, 200);
      return;
    }

    // 全体基準サイズが指定されている場合はその寸法で描画（ソロ表示時の位置ズレ防止）
    const targetWidth =
      canvasWidth && canvasWidth > 0 ? canvasWidth : sourceCanvas.width;
    const targetHeight =
      canvasHeight && canvasHeight > 0 ? canvasHeight : sourceCanvas.height;

    displayCanvas.width = targetWidth;
    displayCanvas.height = targetHeight;

    ctx.clearRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(sourceCanvas, offsetX, offsetY);

    // フィルタが不要な場合は描画結果そのまま
    if (!highlightColor && !isGrayscale) {
      return;
    }

    const imgData = ctx.getImageData(0, 0, targetWidth, targetHeight);
    let outputData: Uint8ClampedArray = imgData.data;

    // 1. 選択カラーのピクセルハイライト処理（選択色以外を半透明モノクロへ）
    if (highlightColor) {
      outputData = applyColorHighlightToPixels(outputData, highlightColor, tolerance);
    }

    // 2. グレースケール（明度確認）処理
    if (isGrayscale) {
      outputData = applyGrayscaleToPixels(outputData);
    }

    const processedImgData = ctx.createImageData(targetWidth, targetHeight);
    processedImgData.data.set(outputData);
    ctx.putImageData(processedImgData, 0, 0);
  }, [
    sourceCanvas,
    canvasWidth,
    canvasHeight,
    offsetX,
    offsetY,
    isGrayscale,
    highlightColor,
    tolerance,
  ]);

  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-checkerboard border border-zinc-200 dark:border-zinc-800 flex items-center justify-center p-2 ${className}`}
    >
      <canvas
        ref={displayCanvasRef}
        className="max-w-full max-h-[60vh] object-contain rounded shadow-sm"
      />
    </div>
  );
};
