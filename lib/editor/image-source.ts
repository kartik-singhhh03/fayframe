/**
 * Reliable image sources for preview + export.
 *
 * Android Chrome often fails a *second* decode of the same large camera JPEG
 * (createImageBitmap / new Image) even while an <img> still paints. We therefore:
 * 1. Keep Blobs in a registry.
 * 2. Cache successfully decoded HTMLImageElements from the live preview.
 * 3. Prefer those decoded elements for export drawImage().
 */

export type LoadedDrawable = {
  source: CanvasImageSource;
  width: number;
  height: number;
  /** Release ImageBitmap / temporary object URLs after draw. Never revokes preview URLs. */
  close: () => void;
};

export type ExportDiag = {
  phase: string;
  srcKind?: string;
  mime?: string;
  blobBytes?: number;
  width?: number;
  height?: number;
  registryHit?: boolean;
  decodedHit?: boolean;
  bitmapOk?: boolean;
  errorName?: string;
  errorMessage?: string;
};

const blobRegistry = new Map<string, Blob>();
/** Live preview <img> elements that already decoded successfully for a URL. */
const decodedElements = new Map<string, HTMLImageElement>();

function diagEnabled() {
  try {
    return (
      process.env.NODE_ENV !== "production" ||
      (typeof window !== "undefined" &&
        window.localStorage?.getItem("ff_export_debug") === "1")
    );
  } catch {
    return false;
  }
}

export function logExportDiag(entry: ExportDiag) {
  if (!diagEnabled()) return;
  // Metadata only — never log bytes/pixels/PII.
  console.info("[fayframe export]", entry);
}

export function registerObjectUrl(url: string, blob: Blob) {
  if (url.startsWith("blob:")) {
    blobRegistry.set(url, blob);
  }
}

export function unregisterObjectUrl(url: string | null | undefined) {
  if (url && url.startsWith("blob:")) {
    blobRegistry.delete(url);
    decodedElements.delete(url);
  }
}

export function getRegisteredBlob(url: string | null | undefined): Blob | null {
  if (!url) return null;
  return blobRegistry.get(url) ?? null;
}

/**
 * Called by preview <img onLoad>. Export reuses this element so Android does
 * not have to decode the same photo again.
 */
/**
 * Intrinsic bitmap size only — never CSS layout width/height (those track the
 * preview box ~360–640px on mobile and caused 640×640 “giant text” exports).
 */
function intrinsicSize(
  img: HTMLImageElement
): { width: number; height: number } | null {
  const width = img.naturalWidth;
  const height = img.naturalHeight;
  if (!(width > 0 && height > 0)) return null;
  return { width, height };
}

export function registerDecodedImage(url: string, img: HTMLImageElement) {
  if (!url || !img) return;
  const size = intrinsicSize(img);
  if (!size) return;
  decodedElements.set(url, img);
  logExportDiag({
    phase: "register-decoded",
    srcKind: url.slice(0, 12),
    width: size.width,
    height: size.height,
    decodedHit: true,
  });
}

export function unregisterDecodedImage(url: string | null | undefined) {
  if (url) decodedElements.delete(url);
}

export function getDecodedImage(
  url: string | null | undefined
): HTMLImageElement | null {
  if (!url) return null;
  const img = decodedElements.get(url);
  if (!img) return null;
  if (!img.complete || !intrinsicSize(img)) {
    decodedElements.delete(url);
    return null;
  }
  return img;
}

export function createManagedObjectUrl(blob: Blob): string {
  const url = URL.createObjectURL(blob);
  registerObjectUrl(url, blob);
  return url;
}

export function revokeManagedObjectUrl(url: string | null | undefined) {
  if (!url || !url.startsWith("blob:")) return;
  unregisterObjectUrl(url);
  try {
    URL.revokeObjectURL(url);
  } catch {
    /* ignore */
  }
}

function srcKind(src: string | Blob | File): string {
  if (typeof src !== "string") {
    return src instanceof File ? `File(${src.type || "unknown"})` : `Blob(${src.type || "unknown"})`;
  }
  if (src.startsWith("blob:")) return "blob-url";
  if (src.startsWith("data:")) return "data-url";
  if (src.startsWith("/")) return "relative";
  return "remote";
}

async function blobFromSrc(src: string): Promise<Blob> {
  const registered = blobRegistry.get(src);
  if (registered && registered.size > 0) return registered;

  try {
    const res = await fetch(src);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const blob = await res.blob();
    if (!blob || blob.size < 1) {
      throw new Error("empty blob");
    }
    if (src.startsWith("blob:")) {
      registerObjectUrl(src, blob);
    }
    return blob;
  } catch (err) {
    const cause = err instanceof Error ? err.message : String(err);
    logExportDiag({
      phase: "blob-from-src-failed",
      srcKind: srcKind(src),
      errorMessage: cause,
    });
    throw new Error(
      src.startsWith("blob:")
        ? `The project photo is no longer available in memory (${cause}).`
        : `Could not read the project image (${cause}).`
    );
  }
}

function loadHtmlImage(
  src: string,
  opts?: { crossOrigin?: boolean }
): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    if (opts?.crossOrigin) {
      img.crossOrigin = "anonymous";
    }
    img.onerror = () => {
      reject(new Error(`HTMLImageElement.onerror for ${srcKind(src)}`));
    };
    img.onload = () => {
      const finish = () => {
        if (!intrinsicSize(img)) {
          reject(new Error("Image decoded with zero naturalWidth/naturalHeight."));
          return;
        }
        resolve(img);
      };
      // decode() can reject on Android even when onload fired with valid pixels —
      // treat decode failure as soft and still use the element if dimensions exist.
      if (typeof img.decode === "function") {
        img
          .decode()
          .then(finish)
          .catch(() => finish());
      } else {
        finish();
      }
    };
    img.src = src;
  });
}

async function tryCreateImageBitmap(blob: Blob): Promise<ImageBitmap | null> {
  if (typeof createImageBitmap !== "function") return null;

  const attempts: ImageBitmapOptions[] = [
    {},
    // Honour EXIF orientation from phone cameras when supported.
    { imageOrientation: "from-image" } as ImageBitmapOptions,
  ];

  for (const opts of attempts) {
    try {
      const bitmap =
        Object.keys(opts).length > 0
          ? await createImageBitmap(blob, opts)
          : await createImageBitmap(blob);
      if (!bitmap.width || !bitmap.height) {
        bitmap.close();
        continue;
      }
      return bitmap;
    } catch (err) {
      logExportDiag({
        phase: "createImageBitmap-failed",
        mime: blob.type || "unknown",
        blobBytes: blob.size,
        errorName: err instanceof Error ? err.name : "unknown",
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return null;
}

function drawableFromElement(img: HTMLImageElement): LoadedDrawable {
  const size = intrinsicSize(img);
  if (!size) {
    throw new Error(
      "Preview image is missing intrinsic dimensions (naturalWidth)."
    );
  }
  return {
    source: img,
    width: size.width,
    height: size.height,
    // Preview-owned element — never revoke its URL here.
    close: () => undefined,
  };
}

async function drawableFromBlob(
  blob: Blob,
  preferredUrl?: string
): Promise<LoadedDrawable> {
  logExportDiag({
    phase: "drawable-from-blob",
    mime: blob.type || "unknown",
    blobBytes: blob.size,
    registryHit: Boolean(preferredUrl && blobRegistry.has(preferredUrl)),
  });

  // 1) Prefer an already-decoded preview element for this URL (Android-critical).
  if (preferredUrl) {
    const existing = getDecodedImage(preferredUrl);
    if (existing) {
      logExportDiag({
        phase: "reuse-decoded-element",
        width: existing.naturalWidth,
        height: existing.naturalHeight,
        decodedHit: true,
      });
      return drawableFromElement(existing);
    }
  }

  // 2) createImageBitmap
  const bitmap = await tryCreateImageBitmap(blob);
  if (bitmap) {
    logExportDiag({
      phase: "bitmap-ok",
      width: bitmap.width,
      height: bitmap.height,
      bitmapOk: true,
    });
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      close: () => {
        try {
          bitmap.close();
        } catch {
          /* ignore */
        }
      },
    };
  }

  // 3) HTMLImageElement via the *same* managed URL the preview uses (if any),
  //    else a fresh object URL.
  const url = preferredUrl?.startsWith("blob:")
    ? preferredUrl
    : URL.createObjectURL(blob);
  const createdTemp = url !== preferredUrl;
  try {
    const img = await loadHtmlImage(url);
    if (preferredUrl) {
      registerDecodedImage(preferredUrl, img);
    }
    const size = intrinsicSize(img);
    if (!size) {
      throw new Error("Image decoded with zero naturalWidth/naturalHeight.");
    }
    return {
      source: img,
      width: size.width,
      height: size.height,
      close: () => {
        if (createdTemp) {
          try {
            URL.revokeObjectURL(url);
          } catch {
            /* ignore */
          }
        }
      },
    };
  } catch (err) {
    if (createdTemp) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* ignore */
      }
    }
    const cause = err instanceof Error ? err.message : String(err);
    logExportDiag({
      phase: "html-image-failed",
      mime: blob.type || "unknown",
      blobBytes: blob.size,
      errorMessage: cause,
    });
    throw new Error(
      `Could not prepare the project image for export (${cause}). If the preview looks fine, tap Download again. Otherwise try a smaller JPG.`
    );
  }
}

/**
 * Load a canvas-drawable image from a blob URL, data URL, same-origin path,
 * remote URL, Blob, or File. Prefers preview-decoded HTMLImageElements.
 */
export async function loadDrawable(
  src: string | Blob | File | null | undefined
): Promise<LoadedDrawable> {
  if (src == null || src === "") {
    throw new Error("Missing image source for export.");
  }

  logExportDiag({ phase: "loadDrawable", srcKind: srcKind(src) });

  if (typeof src === "string") {
    const decoded = getDecodedImage(src);
    if (decoded) {
      logExportDiag({
        phase: "loadDrawable-decoded-hit",
        srcKind: srcKind(src),
        width: decoded.naturalWidth,
        height: decoded.naturalHeight,
        decodedHit: true,
      });
      return drawableFromElement(decoded);
    }
  }

  if (typeof src !== "string") {
    return drawableFromBlob(src);
  }

  if (src.startsWith("blob:") || src.startsWith("data:")) {
    const blob = await blobFromSrc(src);
    return drawableFromBlob(blob, src.startsWith("blob:") ? src : undefined);
  }

  const isRelative = src.startsWith("/");
  const img = await loadHtmlImage(src, { crossOrigin: !isRelative });
  registerDecodedImage(src, img);
  return drawableFromElement(img); // intrinsic-only
}

/** Convert a data URL to a Blob (for IDB restore / registry). */
export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function ensureBlobFromUrl(
  url: string | null | undefined
): Promise<Blob | null> {
  if (!url) return null;
  if (url.startsWith("blob:") || url.startsWith("data:")) {
    try {
      return await blobFromSrc(url);
    } catch {
      return null;
    }
  }
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return res.blob();
  } catch {
    return null;
  }
}
