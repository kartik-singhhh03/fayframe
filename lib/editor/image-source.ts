/**
 * Reliable image sources for preview + export.
 *
 * Android Chrome often fails `new Image()` + blob:/data: reloads even when an
 * <img> still paints from a cached decode. Keep Blobs in a registry and prefer
 * createImageBitmap / fresh object URLs for canvas export.
 */

export type LoadedDrawable = {
  source: CanvasImageSource;
  width: number;
  height: number;
  /** Release ImageBitmap / temporary object URLs after draw. */
  close: () => void;
};

const blobRegistry = new Map<string, Blob>();

export function registerObjectUrl(url: string, blob: Blob) {
  if (url.startsWith("blob:")) {
    blobRegistry.set(url, blob);
  }
}

export function unregisterObjectUrl(url: string | null | undefined) {
  if (url && url.startsWith("blob:")) {
    blobRegistry.delete(url);
  }
}

export function getRegisteredBlob(url: string | null | undefined): Blob | null {
  if (!url) return null;
  return blobRegistry.get(url) ?? null;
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
      throw new Error("empty");
    }
    if (src.startsWith("blob:")) {
      registerObjectUrl(src, blob);
    }
    return blob;
  } catch {
    throw new Error(
      src.startsWith("blob:")
        ? "The project photo is no longer available in memory. Re-upload the photo and try again."
        : "Could not read the project image. Re-upload the photo and try again."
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
    const fail = () =>
      reject(
        new Error(
          "Could not decode the project image. Try a smaller JPG/PNG or re-upload."
        )
      );
    img.onerror = fail;
    img.onload = () => {
      const finish = () => {
        if (!(img.naturalWidth || img.width)) {
          reject(new Error("Image decoded with zero size."));
          return;
        }
        resolve(img);
      };
      if (typeof img.decode === "function") {
        img.decode().then(finish).catch(finish);
      } else {
        finish();
      }
    };
    img.src = src;
  });
}

async function drawableFromBlob(blob: Blob): Promise<LoadedDrawable> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blob);
      if (!bitmap.width || !bitmap.height) {
        bitmap.close();
        throw new Error("zero size bitmap");
      }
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
    } catch {
      /* fall through to HTMLImageElement */
    }
  }

  const tempUrl = URL.createObjectURL(blob);
  try {
    const img = await loadHtmlImage(tempUrl);
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      close: () => {
        try {
          URL.revokeObjectURL(tempUrl);
        } catch {
          /* ignore */
        }
      },
    };
  } catch (err) {
    try {
      URL.revokeObjectURL(tempUrl);
    } catch {
      /* ignore */
    }
    throw err;
  }
}

/**
 * Load a canvas-drawable image from a blob URL, data URL, same-origin path,
 * remote URL, Blob, or File.
 */
export async function loadDrawable(
  src: string | Blob | File | null | undefined
): Promise<LoadedDrawable> {
  if (src == null || src === "") {
    throw new Error("Missing image source for export.");
  }

  if (typeof src !== "string") {
    return drawableFromBlob(src);
  }

  if (src.startsWith("blob:") || src.startsWith("data:")) {
    const blob = await blobFromSrc(src);
    return drawableFromBlob(blob);
  }

  const isRelative = src.startsWith("/");
  const img = await loadHtmlImage(src, { crossOrigin: !isRelative });
  return {
    source: img,
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    close: () => undefined,
  };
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
    return blobFromSrc(url);
  }
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return res.blob();
  } catch {
    return null;
  }
}
