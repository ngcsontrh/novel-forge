import type { BookMetadata } from "~/types";
import { DEFAULT_EPUB_OPTIONS, type EpubOptions } from "~/epub/config";

export interface CoverAsset {
  data: ArrayBuffer;
  extension: string;
  type: string;
}

export interface CoverCompressionOptions {
  maxWidth: number;
  maxHeight?: number;
  quality: number;
}

export function fitCoverDimensions(
  width: number,
  height: number,
  maxWidth: number,
  maxHeight = Math.round(maxWidth * 1.6),
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export async function fetchCover(
  metadata: BookMetadata,
  options: Pick<
    EpubOptions,
    "includeCover" | "compressCover" | "coverMaxWidth" | "coverQuality"
  > = DEFAULT_EPUB_OPTIONS,
): Promise<CoverAsset | undefined> {
  if (!options.includeCover || !metadata.coverUrl) return undefined;
  try {
    const response = await fetch(metadata.coverUrl);
    if (!response.ok) return undefined;

    const rawType = response.headers.get("content-type") ?? "image/jpeg";
    if (!rawType.startsWith("image/")) return undefined;

    const type = rawType.split(";")[0].trim().toLowerCase();
    const rawData = await response.arrayBuffer();
    const original: CoverAsset = {
      data: rawData,
      type,
      extension: imageExtension(type),
    };

    if (!options.compressCover) return original;

    const compressed = await compressCoverAsset(original, {
      maxWidth: options.coverMaxWidth,
      quality: options.coverQuality,
    });
    return compressed ?? original;
  } catch {
    return undefined;
  }
}

export async function compressCoverAsset(
  asset: CoverAsset,
  options: CoverCompressionOptions,
): Promise<CoverAsset | undefined> {
  if (
    typeof document === "undefined" &&
    typeof OffscreenCanvas === "undefined"
  ) {
    return undefined;
  }

  try {
    const blob = new Blob([asset.data], { type: asset.type });
    const decoded = await decodeImage(blob);
    if (!decoded) return undefined;

    const { width, height } = fitCoverDimensions(
      decoded.width,
      decoded.height,
      options.maxWidth,
      options.maxHeight,
    );
    if (!width || !height) {
      decoded.dispose();
      return undefined;
    }

    const jpegBlob = await renderToJpeg(
      decoded.source,
      width,
      height,
      options.quality,
    );
    decoded.dispose();
    if (!jpegBlob) return undefined;

    const compressedData = await jpegBlob.arrayBuffer();
    const isEreaderSafeOriginal =
      asset.type === "image/jpeg" || asset.type === "image/jpg";
    if (
      isEreaderSafeOriginal &&
      compressedData.byteLength >= asset.data.byteLength
    ) {
      return asset;
    }

    return {
      data: compressedData,
      type: "image/jpeg",
      extension: "jpg",
    };
  } catch {
    return undefined;
  }
}

async function decodeImage(blob: Blob): Promise<
  | {
      source: CanvasImageSource;
      width: number;
      height: number;
      dispose: () => void;
    }
  | undefined
> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(blob);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      dispose: () => bitmap.close(),
    };
  }

  if (typeof Image === "undefined") return undefined;
  const objectUrl = URL.createObjectURL(blob);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Không giải mã được ảnh bìa."));
      element.src = objectUrl;
    });
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      dispose: () => URL.revokeObjectURL(objectUrl),
    };
  } catch {
    URL.revokeObjectURL(objectUrl);
    return undefined;
  }
}

async function renderToJpeg(
  source: CanvasImageSource,
  width: number,
  height: number,
  quality: number,
): Promise<Blob | undefined> {
  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    if (!context) return undefined;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(source, 0, 0, width, height);
    return canvas.convertToBlob({ type: "image/jpeg", quality });
  }

  if (typeof document === "undefined") return undefined;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(source, 0, 0, width, height);
  return new Promise<Blob | undefined>((resolve) => {
    canvas.toBlob((blob) => resolve(blob ?? undefined), "image/jpeg", quality);
  });
}

function imageExtension(contentType: string) {
  if (contentType.includes("png")) return "png";
  if (contentType.includes("webp")) return "webp";
  if (contentType.includes("gif")) return "gif";
  return "jpg";
}
