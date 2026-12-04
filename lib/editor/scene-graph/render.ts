import type {
  EllipseShadowLayer,
  FillLayer,
  FrameLayer,
  ImageAssetLayer,
  RenderOptions,
  SceneAssets,
  SceneGraph,
  SceneLayer,
  TextLayer,
} from "./types";
import {
  applyBreakoutClip,
  fillBorderFrame,
  fitImage,
  roundRectPath,
} from "./geometry";
import { createMulberry32 } from "./seeded-random";
import { buildCanvasFont } from "@/lib/editor/font-loader";

/** Cache deterministic grain tiles: key = `${seed}|${strength}|${tile}` */
const grainTileCache = new Map<string, HTMLCanvasElement>();

export function clearGrainCache() {
  grainTileCache.clear();
}

function getGrainTile(seed: number, strength: number, tile = 128): HTMLCanvasElement {
  const key = `${seed}|${strength.toFixed(4)}|${tile}`;
  const hit = grainTileCache.get(key);
  if (hit) return hit;

  const tmp = document.createElement("canvas");
  tmp.width = tile;
  tmp.height = tile;
  const tctx = tmp.getContext("2d");
  if (!tctx) return tmp;
  const img = tctx.createImageData(tile, tile);
  const rand = createMulberry32(seed >>> 0);
  const alpha = Math.max(0, Math.min(255, (strength * 40) | 0));
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() * 255) | 0;
    img.data[i] = n;
    img.data[i + 1] = n;
    img.data[i + 2] = n;
    img.data[i + 3] = alpha;
  }
  tctx.putImageData(img, 0, 0);
  grainTileCache.set(key, tmp);
  return tmp;
}

function applyFill(ctx: CanvasRenderingContext2D, layer: FillLayer) {
  const { fill } = layer;
  if (fill.type === "solid") {
    ctx.fillStyle = fill.color;
    return;
  }
  if (fill.type === "linear") {
    const g = ctx.createLinearGradient(fill.x0, fill.y0, fill.x1, fill.y1);
    for (const s of fill.stops) g.addColorStop(s.offset, s.color);
    ctx.fillStyle = g;
    return;
  }
  const g = ctx.createRadialGradient(
    fill.cx,
    fill.cy,
    0,
    fill.cx,
    fill.cy,
    fill.r
  );
  for (const s of fill.stops) g.addColorStop(s.offset, s.color);
  ctx.fillStyle = g;
}

function paintGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  strength: number,
  seed: number
) {
  if (strength <= 0) return;
  const tmp = getGrainTile(seed, strength, 128);
  const pattern = ctx.createPattern(tmp, "repeat");
  if (!pattern) return;
  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function resolveImage(
  layer: ImageAssetLayer,
  assets: SceneAssets
): HTMLImageElement | null {
  if (layer.asset === "original") return assets.original;
  if (layer.asset === "cutout") return assets.cutout;
  if (layer.customSrc && assets.custom?.[layer.customSrc]) {
    return assets.custom[layer.customSrc];
  }
  return null;
}

function drawFillLayer(
  ctx: CanvasRenderingContext2D,
  layer: FillLayer,
  width: number,
  height: number,
  sceneGrainSeed?: number
) {
  ctx.save();
  ctx.globalAlpha = layer.opacity;
  if (layer.blendMode) ctx.globalCompositeOperation = layer.blendMode;
  if (layer.clip) {
    ctx.beginPath();
    ctx.rect(layer.clip.x, layer.clip.y, layer.clip.w, layer.clip.h);
    ctx.clip();
  }
  applyFill(ctx, layer);
  if (layer.clip) {
    ctx.fillRect(layer.clip.x, layer.clip.y, layer.clip.w, layer.clip.h);
  } else {
    ctx.fillRect(0, 0, width, height);
  }
  if (layer.grain) {
    const seed = layer.grainSeed ?? sceneGrainSeed ?? 0x4f1a2b3c;
    paintGrain(ctx, width, height, layer.grain, seed);
  }
  ctx.restore();
}

function drawFrameLayer(ctx: CanvasRenderingContext2D, layer: FrameLayer) {
  ctx.save();
  ctx.globalAlpha = layer.opacity;
  if (layer.blendMode) ctx.globalCompositeOperation = layer.blendMode;

  const { rect, cornerRadius } = layer;
  if (layer.shadow) {
    ctx.shadowColor = layer.shadow.color;
    ctx.shadowBlur = layer.shadow.blur;
    ctx.shadowOffsetX = layer.shadow.offsetX;
    ctx.shadowOffsetY = layer.shadow.offsetY;
  }

  if (layer.borderOnly && layer.windowInset) {
    const window = {
      x: rect.x + layer.windowInset.left,
      y: rect.y + layer.windowInset.top,
      w: rect.w - layer.windowInset.left - layer.windowInset.right,
      h: rect.h - layer.windowInset.top - layer.windowInset.bottom,
    };
    // Even-odd ring: keeps pixels under the window (does not erase the photo).
    roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, cornerRadius, {
      begin: true,
      close: true,
    });
    ctx.rect(window.x, window.y, window.w, window.h);
    ctx.fillStyle = layer.fill;
    ctx.fill("evenodd");
    ctx.shadowColor = "transparent";
    if (layer.paperFinish) {
      roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, cornerRadius, {
        begin: true,
        close: true,
      });
      ctx.rect(window.x, window.y, window.w, window.h);
      const g = ctx.createLinearGradient(
        rect.x,
        rect.y,
        rect.x + rect.w,
        rect.y + rect.h
      );
      g.addColorStop(0, "rgba(255,255,255,0.28)");
      g.addColorStop(0.5, "rgba(255,255,255,0)");
      g.addColorStop(1, "rgba(0,0,0,0.05)");
      ctx.fillStyle = g;
      ctx.fill("evenodd");
    }
  } else {
    roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, cornerRadius);
    ctx.fillStyle = layer.fill;
    ctx.fill();
    ctx.shadowColor = "transparent";

    if (layer.paperFinish) {
      const g = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h);
      g.addColorStop(0, "rgba(255,255,255,0.35)");
      g.addColorStop(0.45, "rgba(255,255,255,0)");
      g.addColorStop(1, "rgba(0,0,0,0.06)");
      roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, cornerRadius);
      ctx.fillStyle = g;
      ctx.fill();
    }
  }

  if (layer.stroke) {
    roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, cornerRadius);
    ctx.strokeStyle = layer.stroke.color;
    ctx.lineWidth = layer.stroke.width;
    ctx.stroke();
  }
  ctx.restore();
}

function drawImageLayer(
  ctx: CanvasRenderingContext2D,
  layer: ImageAssetLayer,
  assets: SceneAssets,
  canvasW: number,
  canvasH: number
) {
  const img = resolveImage(layer, assets);
  if (!img) return;

  ctx.save();
  ctx.globalAlpha = layer.opacity;
  if (layer.blendMode) ctx.globalCompositeOperation = layer.blendMode;

  if (layer.breakout) {
    applyBreakoutClip(
      ctx,
      canvasW,
      canvasH,
      layer.breakout.card,
      layer.breakout.window,
      layer.breakout.edges
    );
  } else if (layer.clip) {
    ctx.beginPath();
    ctx.rect(layer.clip.x, layer.clip.y, layer.clip.w, layer.clip.h);
    ctx.clip();
  }

  const scale = layer.scale ?? 1;
  const ox = layer.offsetX ?? 0;
  const oy = layer.offsetY ?? 0;
  const dest = {
    x: layer.dest.x + ox,
    y: layer.dest.y + oy,
    w: layer.dest.w,
    h: layer.dest.h,
  };

  // Scale around dest center
  const cx = dest.x + dest.w / 2;
  const cy = dest.y + dest.h / 2;
  const scaled = {
    x: cx - (dest.w * scale) / 2,
    y: cy - (dest.h * scale) / 2,
    w: dest.w * scale,
    h: dest.h * scale,
  };

  const fitted = fitImage(
    layer.fit,
    img.naturalWidth || img.width,
    img.naturalHeight || img.height,
    scaled
  );

  if (layer.shadow) {
    ctx.shadowColor = layer.shadow.color;
    ctx.shadowBlur = layer.shadow.blur;
    ctx.shadowOffsetX = layer.shadow.offsetX;
    ctx.shadowOffsetY = layer.shadow.offsetY;
  }

  ctx.drawImage(img, fitted.x, fitted.y, fitted.w, fitted.h);
  ctx.restore();
}

function drawEllipseShadow(
  ctx: CanvasRenderingContext2D,
  layer: EllipseShadowLayer
) {
  ctx.save();
  ctx.globalAlpha = layer.opacity;
  if (layer.blendMode) ctx.globalCompositeOperation = layer.blendMode;
  ctx.fillStyle = layer.color;
  ctx.beginPath();
  ctx.ellipse(
    layer.cx,
    layer.cy,
    layer.radiusX,
    layer.radiusY,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();
}

function drawTextLayer(ctx: CanvasRenderingContext2D, layer: TextLayer) {
  ctx.save();
  ctx.globalAlpha = layer.opacity;
  if (layer.blendMode) ctx.globalCompositeOperation = layer.blendMode;
  ctx.fillStyle = layer.color;
  ctx.font = buildCanvasFont(layer.fontWeight, layer.fontSize, layer.fontFamily);
  ctx.textAlign = layer.align;
  ctx.textBaseline = "middle";
  if (layer.letterSpacing) {
    // Basic letter-spacing approximation
    const chars = layer.text.split("");
    const total =
      chars.reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) +
      layer.letterSpacing * (chars.length - 1);
    let x =
      layer.align === "center"
        ? layer.x - total / 2
        : layer.align === "right"
          ? layer.x - total
          : layer.x;
    for (const ch of chars) {
      ctx.fillText(ch, x, layer.y);
      x += ctx.measureText(ch).width + layer.letterSpacing;
    }
  } else if (layer.maxWidth) {
    ctx.fillText(layer.text, layer.x, layer.y, layer.maxWidth);
  } else {
    ctx.fillText(layer.text, layer.x, layer.y);
  }
  ctx.restore();
}

function drawLayer(
  ctx: CanvasRenderingContext2D,
  layer: SceneLayer,
  assets: SceneAssets,
  graph: SceneGraph
) {
  if (!layer.visible || layer.opacity <= 0) return;

  switch (layer.kind) {
    case "canvasBackground":
    case "lighting":
    case "texture":
      drawFillLayer(ctx, layer, graph.width, graph.height, graph.grainSeed);
      break;
    case "frameBack":
    case "frameFront":
    case "photoWindow":
      drawFrameLayer(ctx, layer);
      break;
    case "sceneBackground":
    case "originalPhoto":
    case "foregroundSubject":
    case "overlays":
      drawImageLayer(ctx, layer, assets, graph.width, graph.height);
      break;
    case "subjectShadow":
      drawEllipseShadow(ctx, layer);
      break;
    case "typographyBehind":
    case "typographyFront":
      drawTextLayer(ctx, layer);
      break;
    case "decorativeGraphics":
    case "tornPaper":
      // Path layers reserved for Paper Break / Poster stages.
      break;
    default:
      break;
  }
}

/**
 * Single composition pipeline for live preview and all export formats.
 */
export function renderSceneGraph(
  canvas: HTMLCanvasElement,
  graph: SceneGraph,
  assets: SceneAssets,
  options: RenderOptions = {}
): string {
  canvas.width = graph.width;
  canvas.height = graph.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, graph.width, graph.height);

  const layers = [...graph.layers].sort((a, b) => a.zIndex - b.zIndex);
  const group = graph.frameGroup;

  for (const layer of layers) {
    const inGroup =
      group &&
      group.rotationDeg !== 0 &&
      (layer.kind === "frameBack" ||
        layer.kind === "frameFront" ||
        layer.kind === "photoWindow" ||
        layer.kind === "originalPhoto" ||
        layer.kind === "foregroundSubject" ||
        layer.id.startsWith("frame-") ||
        layer.id.startsWith("window-") ||
        layer.id.startsWith("polaroid-caption") ||
        layer.id.startsWith("foreground-") ||
        layer.id.startsWith("photo-in-"));

    if (inGroup && group) {
      ctx.save();
      ctx.translate(group.cx, group.cy);
      ctx.rotate((group.rotationDeg * Math.PI) / 180);
      ctx.translate(-group.cx, -group.cy);
      ctx.globalAlpha *= group.opacity;
      drawLayer(ctx, layer, assets, graph);
      ctx.restore();
    } else {
      drawLayer(ctx, layer, assets, graph);
    }
  }

  const mime = options.mimeType ?? "image/png";
  if (mime === "image/png") return canvas.toDataURL("image/png");
  return canvas.toDataURL(mime, options.quality ?? 0.92);
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Avoid unused import lint when border helper is used by scenes directly. */
export { fillBorderFrame };
