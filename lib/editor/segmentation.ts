/**
 * Shared on-device subject segmentation via @imgly/background-removal.
 * Used by Text Behind Image and the standalone Remove Background tool.
 * Do not introduce alternate paid APIs here.
 */

export type SegmentationProgress = {
  key: string;
  current: number;
  total: number;
};

export type SegmentSubjectOptions = {
  /** Object URL, data URL, Blob, or File */
  source: string | Blob | File;
  onProgress?: (progress: SegmentationProgress) => void;
  signal?: AbortSignal;
};

let removeBackgroundFn:
  | ((
      image: ImageData | ArrayBuffer | Uint8Array | Blob | URL | string,
      config?: Record<string, unknown>
    ) => Promise<Blob>)
  | null = null;

async function getRemoveBackground() {
  if (removeBackgroundFn) return removeBackgroundFn;
  const mod = await import("@imgly/background-removal");
  removeBackgroundFn = mod.removeBackground;
  return removeBackgroundFn;
}

/**
 * Lazily loads the IMG.LY model once, then reuses the module cache.
 */
export async function segmentSubject(
  options: SegmentSubjectOptions
): Promise<Blob> {
  if (options.signal?.aborted) {
    throw new DOMException("Segmentation cancelled", "AbortError");
  }

  const removeBackground = await getRemoveBackground();

  const config: Record<string, unknown> = {
    progress: (key: string, current: number, total: number) => {
      options.onProgress?.({ key, current, total });
    },
  };

  const run = removeBackground(options.source as never, config);

  if (!options.signal) {
    return run;
  }

  return new Promise<Blob>((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException("Segmentation cancelled", "AbortError"));
    };
    options.signal!.addEventListener("abort", onAbort, { once: true });
    run
      .then((blob) => {
        options.signal!.removeEventListener("abort", onAbort);
        if (options.signal!.aborted) {
          reject(new DOMException("Segmentation cancelled", "AbortError"));
          return;
        }
        resolve(blob);
      })
      .catch((err) => {
        options.signal!.removeEventListener("abort", onAbort);
        reject(err);
      });
  });
}

export function revokeObjectUrl(url: string | null | undefined) {
  if (url && url.startsWith("blob:")) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      /* ignore */
    }
  }
}

export const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export function validateImageFile(file: File): string | null {
  const typeOk =
    ACCEPTED_IMAGE_TYPES.includes(file.type as (typeof ACCEPTED_IMAGE_TYPES)[number]) ||
    /\.(jpe?g|png|webp)$/i.test(file.name);
  if (!typeOk) return "Upload a JPG, PNG, or WEBP image.";
  if (file.size > MAX_UPLOAD_BYTES) {
    return "Image must be 25 MB or smaller.";
  }
  if (file.size < 32) return "File appears corrupt or empty.";
  return null;
}
