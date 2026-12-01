"use client";

import React, { useEffect, useRef } from "react";
import { RGBColor } from "@/types/psd";
import {
  applyColorHighlightToPixels,
  applyGrayscaleToPixels,
} from "@/lib/canvasFilterUtils";

interface CheckerboardCanvasProps {
  sourceCanvas?: HTMLCanvasElement | null;
  isGrayscale?: boolean;
  highlightColor?: RGBColor | null;
  tolerance?: number;
  className?: string;
}

export const CheckerboardCanvas: React.FC<CheckerboardCanvasProps> = ({
  sourceCanvas,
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

    displayCanvas.width = sourceCanvas.width;
    displayCanvas.height = sourceCanvas.height;

    // ソースキャンバスからピクセルデータを取得
    const srcCtx = sourceCanvas.getContext("2d");
    if (!srcCtx) {
      ctx.drawImage(sourceCanvas, 0, 0);
      return;
    }

    const imgData = srcCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    let outputData: Uint8ClampedArray = imgData.data;

    // 1. カラーハイライト処理（指定色以外を半透明モノクロ化）
    if (highlightColor) {
      outputData = applyColorHighlightToPixels(outputData, highlightColor, tolerance);
    }

    // 2. グレースケール（明度確認）処理
    if (isGrayscale) {
      outputData = applyGrayscaleToPixels(outputData);
    }

    const processedImgData = ctx.createImageData(
      sourceCanvas.width,
      sourceCanvas.height
    );
    processedImgData.data.set(outputData);
    ctx.putImageData(processedImgData, 0, 0);
  }, [sourceCanvas, isGrayscale, highlightColor, tolerance]);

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
