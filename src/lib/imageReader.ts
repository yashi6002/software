import { ExtractedColor } from "@/types/psd";
import { extractDominantColors } from "./colorExtractor";

export interface ImageAnalysisResult {
  fileName: string;
  fileSize: number;
  width: number;
  height: number;
  thumbnailUrl: string;
  colors: ExtractedColor[];
  canvas: HTMLCanvasElement;
}

/**
 * ブラウザ上でPNG/JPG等の画像ファイルを読み込み、サムネイルと主要カラーを抽出する
 */
export async function parseImageFile(file: File): Promise<ImageAnalysisResult> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          throw new Error("Canvas contextを取得できませんでした。");
        }

        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);

        // 主要カラー抽出
        const colors = extractDominantColors(imgData.data, {
          maxColors: 5,
          alphaThreshold: 32,
          colorDistanceThreshold: 25,
        });

        // サムネイル用 DataURL（サイズが大きい場合は縮小サムネイル）
        const maxThumbDim = 400;
        let thumbUrl = "";
        if (canvas.width > maxThumbDim || canvas.height > maxThumbDim) {
          const thumbCanvas = document.createElement("canvas");
          const scale = Math.min(maxThumbDim / canvas.width, maxThumbDim / canvas.height);
          thumbCanvas.width = Math.round(canvas.width * scale);
          thumbCanvas.height = Math.round(canvas.height * scale);
          const thumbCtx = thumbCanvas.getContext("2d");
          if (thumbCtx) {
            thumbCtx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
            thumbUrl = thumbCanvas.toDataURL("image/jpeg", 0.85);
          } else {
            thumbUrl = canvas.toDataURL("image/jpeg", 0.85);
          }
        } else {
          thumbUrl = canvas.toDataURL("image/jpeg", 0.85);
        }

        URL.revokeObjectURL(objectUrl);

        resolve({
          fileName: file.name,
          fileSize: file.size,
          width: canvas.width,
          height: canvas.height,
          thumbnailUrl: thumbUrl,
          colors,
          canvas,
        });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("画像の読み込みに失敗しました。"));
    };

    img.src = objectUrl;
  });
}
