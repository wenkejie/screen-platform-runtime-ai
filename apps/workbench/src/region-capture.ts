import type { ScreenConfig, WidgetInstanceConfig } from "@screen-platform/protocol";

export interface CanvasRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface DomRectLike {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface WidgetHit {
  readonly id: string;
  readonly type: string;
  readonly name: string;
  readonly layout: WidgetInstanceConfig["layout"];
  readonly overlapRatio: number;
  readonly overlapArea: number;
}

export interface RegionCaptureResult {
  readonly canvasRect: CanvasRect;
  readonly imageDataUrl: string;
  readonly hits: readonly WidgetHit[];
  readonly primaryWidgetId: string | null;
  readonly note: string;
}

export interface CanvasPlacement {
  readonly x: number;
  readonly y: number;
  readonly scaleX: number;
  readonly scaleY: number;
}

/** Map a stage-local drag rect into ScreenConfig canvas coordinates. */
export function stageRectToCanvasRect(
  stageRect: CanvasRect,
  placement: CanvasPlacement,
  viewport: { readonly width: number; readonly height: number }
): CanvasRect {
  const x = (stageRect.x - placement.x) / placement.scaleX;
  const y = (stageRect.y - placement.y) / placement.scaleY;
  const width = stageRect.width / placement.scaleX;
  const height = stageRect.height / placement.scaleY;
  return clampCanvasRect(
    {
      x: Math.round(x),
      y: Math.round(y),
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height))
    },
    viewport.width,
    viewport.height
  );
}

export function resolveCanvasPlacement(
  viewport: { readonly width: number; readonly height: number; readonly scaleMode: string },
  stageWidth: number,
  stageHeight: number
): CanvasPlacement {
  if (stageWidth <= 0 || stageHeight <= 0 || viewport.scaleMode === "none") {
    return { x: 0, y: 0, scaleX: 1, scaleY: 1 };
  }

  const scaleX = stageWidth / viewport.width;
  const scaleY = stageHeight / viewport.height;
  if (viewport.scaleMode === "stretch") {
    return { x: 0, y: 0, scaleX, scaleY };
  }

  const scale = viewport.scaleMode === "fill" ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
  return {
    x: (stageWidth - viewport.width * scale) / 2,
    y: (stageHeight - viewport.height * scale) / 2,
    scaleX: scale,
    scaleY: scale
  };
}

export function hitTestWidgets(
  widgets: readonly WidgetInstanceConfig[],
  rect: CanvasRect
): readonly WidgetHit[] {
  const hits: WidgetHit[] = [];
  const rectArea = Math.max(1, rect.width * rect.height);

  for (const widget of widgets) {
    const overlap = intersectionArea(rect, widget.layout);
    if (overlap <= 0) {
      continue;
    }
    const widgetArea = Math.max(1, widget.layout.width * widget.layout.height);
    hits.push({
      id: widget.id,
      type: widget.type,
      name: widget.name?.trim() || widget.id,
      layout: widget.layout,
      overlapArea: overlap,
      overlapRatio: Math.min(1, overlap / Math.min(rectArea, widgetArea))
    });
  }

  return hits.sort((left, right) => {
    if (right.overlapArea !== left.overlapArea) {
      return right.overlapArea - left.overlapArea;
    }
    return right.layout.zIndex - left.layout.zIndex;
  });
}

export function buildRegionInstructionContext(result: RegionCaptureResult): string {
  const hitLines = result.hits.slice(0, 8).map((hit, index) => {
    const ratio = Math.round(hit.overlapRatio * 100);
    return `${String(index + 1)}. ${hit.id} (${hit.type} / ${hit.name}) 覆盖约 ${String(ratio)}% layout={x:${String(hit.layout.x)},y:${String(hit.layout.y)},w:${String(hit.layout.width)},h:${String(hit.layout.height)}}`;
  });

  return [
    "[框选问题区域]",
    `canvas 坐标：x=${String(result.canvasRect.x)}, y=${String(result.canvasRect.y)}, w=${String(result.canvasRect.width)}, h=${String(result.canvasRect.height)}`,
    result.primaryWidgetId === null
      ? "未命中明确模块，请根据截图与坐标判断目标。"
      : `主命中模块：${result.primaryWidgetId}`,
    hitLines.length > 0 ? `重叠模块：\n${hitLines.join("\n")}` : "重叠模块：无",
    "请优先修改主命中模块；若指令指向其他重叠模块，再切换目标。"
  ].join("\n");
}

/**
 * Capture a crop of the ScreenView logical canvas by compositing nested chart canvases
 * and drawing labeled panels for non-canvas widgets (no third-party dependency).
 */
export interface CaptureScreenInput {
  readonly viewport: ScreenConfig["viewport"];
  readonly widgets: readonly WidgetInstanceConfig[];
  readonly backgroundColor?: string;
  readonly backgroundImage?: string;
  readonly accentColor?: string;
}

export async function captureScreenCanvasRegion(
  canvasElement: HTMLElement,
  canvasRect: CanvasRect,
  input: CaptureScreenInput
): Promise<string> {
  const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(canvasRect.width * pixelRatio));
  out.height = Math.max(1, Math.round(canvasRect.height * pixelRatio));
  const context = out.getContext("2d");
  if (context === null) {
    throw new Error("无法创建截图画布");
  }

  context.scale(pixelRatio, pixelRatio);
  const background = input.viewport.background;
  const bgColor = background?.color ?? input.backgroundColor ?? "#07111f";
  context.fillStyle = bgColor;
  context.fillRect(0, 0, canvasRect.width, canvasRect.height);

  const bgImage = background?.image ?? input.backgroundImage;
  if (typeof bgImage === "string" && bgImage.trim() !== "") {
    try {
      const image = await loadImage(resolveAssetUrl(bgImage));
      context.drawImage(
        image,
        -canvasRect.x,
        -canvasRect.y,
        input.viewport.width,
        input.viewport.height
      );
    } catch {
      // keep solid background
    }
  }

  const widgetNodes = [...canvasElement.querySelectorAll<HTMLElement>(".widget")];
  const sortedWidgets = [...input.widgets].sort((a, b) => a.layout.zIndex - b.layout.zIndex);
  const accent = input.accentColor ?? "#38bdf8";

  for (const widget of sortedWidgets) {
    if (intersectionArea(canvasRect, widget.layout) <= 0) {
      continue;
    }
    const node = widgetNodes.find((item) => matchesWidgetNode(item, widget));
    const dx = widget.layout.x - canvasRect.x;
    const dy = widget.layout.y - canvasRect.y;
    const drawn = node !== undefined
      ? await drawWidgetCanvases(context, node, dx, dy)
      : false;

    if (!drawn) {
      drawWidgetPlaceholder(context, widget, dx, dy, accent);
    }
  }

  // Selection outline on crop
  context.strokeStyle = "rgba(56, 189, 248, 0.9)";
  context.lineWidth = 2;
  context.strokeRect(1, 1, canvasRect.width - 2, canvasRect.height - 2);

  return out.toDataURL("image/png");
}

export async function captureHtmlFrameRegion(
  iframe: HTMLIFrameElement,
  clientRect: DomRectLike
): Promise<string> {
  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (doc === null || win === null) {
    throw new Error("无法读取 HTML 预览文档（跨域或未加载）。");
  }

  const root = doc.documentElement;
  const body = doc.body;
  if (body === null) {
    throw new Error("HTML 预览尚无 body。");
  }

  const pixelRatio = Math.min(2, win.devicePixelRatio || 1);
  const fullWidth = Math.max(root.scrollWidth, body.scrollWidth, root.clientWidth);
  const fullHeight = Math.max(root.scrollHeight, body.scrollHeight, root.clientHeight);
  const canvas = document.createElement("canvas");
  const cropX = Math.max(0, Math.round(clientRect.left + win.scrollX));
  const cropY = Math.max(0, Math.round(clientRect.top + win.scrollY));
  const cropW = Math.max(1, Math.round(clientRect.width));
  const cropH = Math.max(1, Math.round(clientRect.height));
  canvas.width = Math.round(cropW * pixelRatio);
  canvas.height = Math.round(cropH * pixelRatio);
  const context = canvas.getContext("2d");
  if (context === null) {
    throw new Error("无法创建截图画布");
  }
  context.scale(pixelRatio, pixelRatio);
  context.fillStyle = "#07111f";
  context.fillRect(0, 0, cropW, cropH);

  const chartCanvases = [...doc.querySelectorAll("canvas")];
  for (const source of chartCanvases) {
    const box = source.getBoundingClientRect();
    const sx = box.left + win.scrollX;
    const sy = box.top + win.scrollY;
    if (sx + box.width < cropX || sy + box.height < cropY || sx > cropX + cropW || sy > cropY + cropH) {
      continue;
    }
    try {
      context.drawImage(source, sx - cropX, sy - cropY, box.width, box.height);
    } catch {
      // tainted canvas
    }
  }

  // Soft label for region size when few canvases
  if (chartCanvases.length === 0) {
    context.fillStyle = "rgba(15, 23, 42, 0.85)";
    context.fillRect(0, 0, cropW, cropH);
    context.fillStyle = "#e2e8f0";
    context.font = "14px sans-serif";
    context.fillText(`HTML 框选 ${String(cropW)}×${String(cropH)} @${String(cropX)},${String(cropY)}`, 12, 28);
    context.fillStyle = "#94a3b8";
    context.font = "12px sans-serif";
    context.fillText(`文档 ${String(fullWidth)}×${String(fullHeight)}（图表 canvas 将优先合成）`, 12, 50);
  }

  context.strokeStyle = "rgba(56, 189, 248, 0.9)";
  context.lineWidth = 2;
  context.strokeRect(1, 1, cropW - 2, cropH - 2);
  return canvas.toDataURL("image/png");
}

export function normalizeDragRect(
  startX: number,
  startY: number,
  endX: number,
  endY: number
): CanvasRect {
  const x = Math.min(startX, endX);
  const y = Math.min(startY, endY);
  return {
    x,
    y,
    width: Math.max(1, Math.abs(endX - startX)),
    height: Math.max(1, Math.abs(endY - startY))
  };
}

function matchesWidgetNode(node: HTMLElement, widget: WidgetInstanceConfig): boolean {
  if (node.dataset.widgetId === widget.id) {
    return true;
  }
  const label = node.getAttribute("aria-label");
  if (label === widget.id || label === widget.name) {
    return true;
  }
  // fallback: compare absolute layout style
  const left = Number.parseFloat(node.style.left || "");
  const top = Number.parseFloat(node.style.top || "");
  return left === widget.layout.x && top === widget.layout.y;
}

async function drawWidgetCanvases(
  context: CanvasRenderingContext2D,
  node: HTMLElement,
  dx: number,
  dy: number
): Promise<boolean> {
  const canvases = [...node.querySelectorAll("canvas")];
  if (canvases.length === 0) {
    return false;
  }
  const hostBox = node.getBoundingClientRect();
  let drew = false;
  for (const source of canvases) {
    const box = source.getBoundingClientRect();
    const localX = dx + (box.left - hostBox.left);
    const localY = dy + (box.top - hostBox.top);
    try {
      context.drawImage(source, localX, localY, box.width, box.height);
      drew = true;
    } catch {
      // ignore
    }
  }
  return drew;
}

function drawWidgetPlaceholder(
  context: CanvasRenderingContext2D,
  widget: WidgetInstanceConfig,
  dx: number,
  dy: number,
  accent: string
): void {
  context.fillStyle = "rgba(15, 23, 42, 0.72)";
  context.fillRect(dx, dy, widget.layout.width, widget.layout.height);
  context.strokeStyle = accent;
  context.lineWidth = 1.5;
  context.strokeRect(dx + 0.5, dy + 0.5, widget.layout.width - 1, widget.layout.height - 1);
  context.fillStyle = "#e2e8f0";
  context.font = "13px sans-serif";
  const title = widget.name?.trim() || widget.id;
  context.fillText(title, dx + 10, dy + 22);
  context.fillStyle = "#94a3b8";
  context.font = "11px sans-serif";
  context.fillText(widget.type, dx + 10, dy + 40);
}

function clampCanvasRect(rect: CanvasRect, maxWidth: number, maxHeight: number): CanvasRect {
  const x = clamp(rect.x, 0, Math.max(0, maxWidth - 1));
  const y = clamp(rect.y, 0, Math.max(0, maxHeight - 1));
  const width = clamp(rect.width, 1, Math.max(1, maxWidth - x));
  const height = clamp(rect.height, 1, Math.max(1, maxHeight - y));
  return { x, y, width, height };
}

function intersectionArea(
  a: CanvasRect,
  b: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
): number {
  const left = Math.max(a.x, b.x);
  const top = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  const width = right - left;
  const height = bottom - top;
  return width > 0 && height > 0 ? width * height : 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function resolveAssetUrl(path: string): string {
  if (/^(https?:|data:|blob:)/i.test(path)) {
    return path;
  }
  if (path.startsWith("/")) {
    return `${window.location.origin}${path}`;
  }
  return path;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("背景图加载失败"));
    image.src = src;
  });
}
