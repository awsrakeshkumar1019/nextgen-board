import rough from "roughjs";
import getStroke from "perfect-freehand";
import type {
  Arrowhead,
  BoardElement,
  BoundingBox,
  GridStyle,
  LaserPoint,
  Point,
  ThemeMode,
  Viewport,
} from "@/types/board";
import {
  getArrowPoints,
  getCurvedControlPoint,
  getElbowPoints,
  getElementBox,
  getResolvedFontFamily,
  isLightColor,
  isTranslucentColor,
  resolveAdaptiveColor,
  rotatePoint,
} from "@/lib/geometry";
import { getBoardIcon, iconToSvgDataUrl } from "@/lib/icons";
import { getCodeTokenColor, tokenizeCode } from "@/lib/codeHighlight";

const imageCache = new Map<string, HTMLImageElement>();
const fillPatternCache = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasPattern>>();

function getFillPaint(
  ctx: CanvasRenderingContext2D,
  color: string,
  fillStyle: string | undefined
): string | CanvasPattern {
  if (fillStyle !== "hachure" && fillStyle !== "cross-hatch") return color;

  let contextCache = fillPatternCache.get(ctx);
  if (!contextCache) {
    contextCache = new Map();
    fillPatternCache.set(ctx, contextCache);
  }

  const cacheKey = `${fillStyle}:${color}`;
  const cached = contextCache.get(cacheKey);
  if (cached) return cached;

  const tileSize = 16;
  const tile = document.createElement("canvas");
  tile.width = tileSize;
  tile.height = tileSize;
  const tileCtx = tile.getContext("2d");
  if (!tileCtx) throw new Error("Could not create a canvas context for the fill pattern.");

  tileCtx.strokeStyle = color;
  tileCtx.lineWidth = 1;
  tileCtx.beginPath();
  for (let offset = 0; offset <= tileSize * 2; offset += 8) {
    const startX = Math.max(0, offset - tileSize);
    const startY = Math.min(offset, tileSize);
    const endX = Math.min(offset, tileSize);
    const endY = Math.max(0, offset - tileSize);
    tileCtx.moveTo(startX, startY);
    tileCtx.lineTo(endX, endY);
  }

  if (fillStyle === "cross-hatch") {
    for (let offset = -tileSize; offset <= tileSize; offset += 8) {
      const startX = Math.max(0, -offset);
      const startY = startX + offset;
      const endX = Math.min(tileSize, tileSize - offset);
      const endY = endX + offset;
      tileCtx.moveTo(startX, startY);
      tileCtx.lineTo(endX, endY);
    }
  }
  tileCtx.stroke();

  const pattern = ctx.createPattern(tile, "repeat");
  if (!pattern) throw new Error("Could not create the fill pattern.");
  contextCache.set(cacheKey, pattern);
  return pattern;
}

export function getCachedImage(src: string, onLoad?: () => void): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  const cached = imageCache.get(src);
  if (cached) {
    return cached.complete && cached.naturalWidth > 0 ? cached : null;
  }
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    onLoad?.();
  };
  img.src = src;
  imageCache.set(src, img);
  return null;
}

function getSvgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) return "";
  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ["M", ...stroke[0], "Q"] as (string | number)[]
  );
  d.push("Z");
  return d.join(" ");
}

function getDashArray(style: string, width: number): number[] {
  if (style === "dashed") return [Math.max(8, width * 3.5), Math.max(6, width * 2.5)];
  if (style === "dotted") return [Math.max(2, width), Math.max(5, width * 2.2)];
  return [];
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split("\n");
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para) {
      lines.push("");
      continue;
    }
    const words = para.split(" ");
    let current = "";
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawPolygonPoints(type: string, x: number, y: number, w: number, h: number): [number, number][] {
  const cx = x + w / 2;
  const cy = y + h / 2;
  switch (type) {
    case "diamond":
      return [
        [cx, y],
        [x + w, cy],
        [cx, y + h],
        [x, cy],
      ];
    case "triangle":
      return [
        [cx, y],
        [x + w, y + h],
        [x, y + h],
      ];
    case "parallelogram": {
      const skew = Math.min(w * 0.22, 34);
      return [
        [x + skew, y],
        [x + w, y],
        [x + w - skew, y + h],
        [x, y + h],
      ];
    }
    case "hexagon": {
      const inset = Math.min(w * 0.24, 38);
      return [
        [x + inset, y],
        [x + w - inset, y],
        [x + w, cy],
        [x + w - inset, y + h],
        [x + inset, y + h],
        [x, cy],
      ];
    }
    case "star": {
      const pts: [number, number][] = [];
      const outerRx = w / 2;
      const outerRy = h / 2;
      const innerRx = outerRx * 0.44;
      const innerRy = outerRy * 0.44;
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI / 5) * i - Math.PI / 2;
        const rx = i % 2 === 0 ? outerRx : innerRx;
        const ry = i % 2 === 0 ? outerRy : innerRy;
        pts.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry]);
      }
      return pts;
    }
    default:
      return [];
  }
}

function traceRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rad);
}

function roundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const radius = Math.min(r, w / 2, h / 2);
  return [
    `M ${x + radius} ${y}`,
    `L ${x + w - radius} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + radius}`,
    `L ${x + w} ${y + h - radius}`,
    `Q ${x + w} ${y + h} ${x + w - radius} ${y + h}`,
    `L ${x + radius} ${y + h}`,
    `Q ${x} ${y + h} ${x} ${y + h - radius}`,
    `L ${x} ${y + radius}`,
    `Q ${x} ${y} ${x + radius} ${y}`,
    "Z",
  ].join(" ");
}

export function getChecklistItemIndexAtPoint(el: BoardElement, point: Point): number | null {
  if (el.type !== "checklist" || !el.text) return null;

  const box = getElementBox(el);
  const localPoint = el.rotation
    ? rotatePoint(point.x, point.y, box.cx, box.cy, -el.rotation)
    : point;
  const items = el.text.split("\n");
  const rowHeight = Math.max(1, (box.height - 52) / items.length);
  const rowIndex = Math.floor((localPoint.y - (box.minY + 42)) / rowHeight);
  const checkboxLeft = box.minX + 16;
  const checkboxSize = Math.min(16, rowHeight * 0.6);

  if (
    rowIndex < 0 ||
    rowIndex >= items.length ||
    localPoint.x < checkboxLeft - 5 ||
    localPoint.x > checkboxLeft + checkboxSize + 7
  ) {
    return null;
  }
  return rowIndex;
}

function drawComponentCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke: string,
) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  traceRoundedRect(ctx, x, y, w, h, 12);
  if (fill !== "transparent") ctx.fill();
  ctx.stroke();
}

function drawComponentHeading(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, label: string, ink: string) {
  ctx.fillStyle = ink;
  ctx.font = "700 11px JetBrains Mono, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + 16, y + 21);
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 36);
  ctx.lineTo(x + w - 12, y + 36);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1;
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * 0.24;
  ctx.stroke();
  ctx.globalAlpha = alpha;
}

function drawChecklist(
  ctx: CanvasRenderingContext2D,
  el: BoardElement,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke: string,
  theme: ThemeMode,
  isEditing: boolean,
) {
  drawComponentCard(ctx, x, y, w, h, fill, stroke);
  if (isEditing) return;

  const ink = theme === "dark" ? "#fff" : "#000";
  drawComponentHeading(ctx, x, y, w, el.componentTitle || "Checklist", ink);
  const items = (el.text || "").split("\n");
  if (items.length === 0 || !items[0]) return;

  const rowHeight = Math.max(1, (h - 52) / items.length);
  const boxSize = Math.min(16, rowHeight * 0.6);
  const fontSize = Math.min(el.fontSize || 14, Math.max(10, rowHeight * 0.62));
  ctx.font = `${fontSize}px ${getResolvedFontFamily(el.fontFamily || "sans")}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  items.forEach((item, index) => {
    const centerY = y + 42 + rowHeight * (index + 0.5);
    const checkX = x + 16;
    const checked = el.checklistChecked?.[index] ?? false;
    ctx.beginPath();
    ctx.roundRect(checkX, centerY - boxSize / 2, boxSize, boxSize, 3);
    ctx.fillStyle = checked ? ink : fill;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    if (checked || fill !== "transparent") ctx.fill();
    ctx.stroke();

    if (checked) {
      ctx.beginPath();
      ctx.moveTo(checkX + boxSize * 0.22, centerY);
      ctx.lineTo(checkX + boxSize * 0.43, centerY + boxSize * 0.2);
      ctx.lineTo(checkX + boxSize * 0.8, centerY - boxSize * 0.22);
      ctx.strokeStyle = theme === "dark" ? "#000" : "#fff";
      ctx.lineWidth = 1.7;
      ctx.stroke();
    }

    ctx.fillStyle = ink;
    ctx.fillText(item, checkX + boxSize + 10, centerY, Math.max(12, w - boxSize - 48));
    if (checked) {
      const textWidth = Math.min(ctx.measureText(item).width, Math.max(12, w - boxSize - 48));
      ctx.beginPath();
      ctx.moveTo(checkX + boxSize + 10, centerY);
      ctx.lineTo(checkX + boxSize + 10 + textWidth, centerY);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1;
      const alpha = ctx.globalAlpha;
      ctx.globalAlpha = alpha * 0.48;
      ctx.stroke();
      ctx.globalAlpha = alpha;
    }
  });
}

function drawTimeline(
  ctx: CanvasRenderingContext2D,
  el: BoardElement,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke: string,
  theme: ThemeMode,
  isEditing: boolean,
) {
  drawComponentCard(ctx, x, y, w, h, fill, stroke);
  if (isEditing) return;

  const ink = theme === "dark" ? "#fff" : "#000";
  drawComponentHeading(ctx, x, y, w, el.componentTitle || "Timeline", ink);
  const events = (el.text || "").split("\n").filter(Boolean);
  if (events.length === 0) return;

  const left = x + 26;
  const right = x + w - 26;
  const lineY = y + h * 0.55;
  ctx.beginPath();
  ctx.moveTo(left, lineY);
  ctx.lineTo(right, lineY);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const slotWidth = (right - left) / Math.max(1, events.length - 1);
  const fontSize = Math.min(el.fontSize || 13, Math.max(9, slotWidth * 0.19));
  ctx.font = `${fontSize}px ${getResolvedFontFamily(el.fontFamily || "mono")}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  events.forEach((event, index) => {
    const [date, ...titleParts] = event.split("|");
    const title = titleParts.join("|").trim() || date.trim();
    const dateLabel = titleParts.length ? date.trim() : `Step ${index + 1}`;
    const dotX = events.length === 1 ? (left + right) / 2 : left + slotWidth * index;
    const radius = Math.max(4, Math.min(7, h * 0.035));

    ctx.beginPath();
    ctx.arc(dotX, lineY, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    if (fill !== "transparent") ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.fillText(dateLabel, dotX, lineY - 25, Math.max(24, slotWidth - 8));
    ctx.fillStyle = ink;
    ctx.fillText(title, dotX, lineY + 26, Math.max(24, slotWidth - 8));
  });
}

function traceCloud(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.beginPath();
  ctx.moveTo(x + w * 0.24, y + h * 0.82);
  ctx.bezierCurveTo(x - w * 0.02, y + h * 0.82, x - w * 0.02, y + h * 0.44, x + w * 0.18, y + h * 0.42);
  ctx.bezierCurveTo(x + w * 0.16, y + h * 0.12, x + w * 0.48, y + h * 0.06, x + w * 0.56, y + h * 0.26);
  ctx.bezierCurveTo(x + w * 0.72, y + h * 0.08, x + w * 0.96, y + h * 0.26, x + w * 0.86, y + h * 0.48);
  ctx.bezierCurveTo(x + w * 1.04, y + h * 0.56, x + w * 0.98, y + h * 0.82, x + w * 0.78, y + h * 0.82);
  ctx.closePath();
}

function traceCallout(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const tailH = Math.min(18, h * 0.22);
  const bodyH = h - tailH;
  const r = Math.min(12, w * 0.15, bodyH * 0.25);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + bodyH - r);
  ctx.quadraticCurveTo(x + w, y + bodyH, x + w - r, y + bodyH);
  ctx.lineTo(x + w * 0.34, y + bodyH);
  ctx.lineTo(x + w * 0.18, y + h);
  ctx.lineTo(x + w * 0.22, y + bodyH);
  ctx.lineTo(x + r, y + bodyH);
  ctx.quadraticCurveTo(x, y + bodyH, x, y + bodyH - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  type: Arrowhead,
  strokeColor: string,
  strokeWidth: number
) {
  if (type === "none") return;
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const size = Math.max(10, strokeWidth * 4.2);

  ctx.save();
  ctx.translate(to.x, to.y);
  ctx.rotate(angle);
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = strokeWidth;
  ctx.setLineDash([]);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (type === "arrow") {
    ctx.beginPath();
    ctx.moveTo(-size, -size * 0.48);
    ctx.lineTo(0, 0);
    ctx.lineTo(-size, size * 0.48);
    ctx.stroke();
  } else if (type === "triangle") {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-size * 1.1, -size * 0.5);
    ctx.lineTo(-size * 1.1, size * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (type === "dot") {
    ctx.beginPath();
    ctx.arc(-size * 0.25, 0, size * 0.34, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === "bar") {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.55);
    ctx.lineTo(0, size * 0.55);
    ctx.stroke();
  } else if (type === "diamond") {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-size * 0.6, -size * 0.38);
    ctx.lineTo(-size * 1.2, 0);
    ctx.lineTo(-size * 0.6, size * 0.38);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export function drawElement(
  ctx: CanvasRenderingContext2D,
  el: BoardElement,
  theme: ThemeMode,
  options?: {
    erasing?: boolean;
    editingId?: string | null;
    onImageLoad?: () => void;
  }
) {
  const isEditing = options?.editingId === el.id;
  const stroke = resolveAdaptiveColor(el.strokeColor, theme, "stroke");
  const fill = resolveAdaptiveColor(el.backgroundColor, theme, "fill");
  const hasPatternFill = el.fillStyle === "hachure" || el.fillStyle === "cross-hatch";
  const shapeFill = fill === "transparent" && hasPatternFill ? stroke : fill;
  const box = getElementBox(el);
  const { minX: x, minY: y, width: w, height: h, cx, cy } = box;

  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(1, (el.opacity ?? 100) / 100)) * (options?.erasing ? 0.25 : 1);

  if (el.rotation) {
    ctx.translate(cx, cy);
    ctx.rotate(el.rotation);
    ctx.translate(-cx, -cy);
  }

  const dash = getDashArray(el.strokeStyle, el.strokeWidth);
  const useRough = el.roughness > 0 && el.type !== "freedraw" && el.type !== "highlighter" && el.type !== "image" && el.type !== "icon";

  // Frame
  if (el.type === "frame") {
    ctx.save();
    ctx.fillStyle = hasPatternFill
      ? getFillPaint(ctx, shapeFill, el.fillStyle)
      : fill === "transparent"
        ? theme === "dark" ? "rgba(255,255,255,0.02)" : "rgba(15,23,42,0.025)"
        : fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = el.strokeWidth;
    ctx.setLineDash(dash.length ? dash : [6, 5]);
    traceRoundedRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();

    // Label pill above top-left
    ctx.setLineDash([]);
    const label = el.text || "Frame";
    const fam = getResolvedFontFamily(el.fontFamily || "mono");
    ctx.font = `600 ${el.fontSize || 12}px ${fam}`;
    const textW = ctx.measureText(label).width;
    ctx.fillStyle = theme === "dark" ? "#0a0a0a" : "#f8fafc";
    traceRoundedRect(ctx, x + 8, y - 24, textW + 18, 22, 6);
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.65;
    ctx.stroke();
    ctx.globalAlpha = Math.max(0.05, (el.opacity ?? 100) / 100);
    ctx.fillStyle = stroke;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    if (!isEditing) {
      ctx.fillText(label, x + 17, y - 13);
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  if (el.type === "checklist") {
    drawChecklist(ctx, el, x, y, w, h, fill, stroke, theme, isEditing);
    ctx.restore();
    return;
  }

  if (el.type === "timeline") {
    drawTimeline(ctx, el, x, y, w, h, fill, stroke, theme, isEditing);
    ctx.restore();
    return;
  }

  // Freedraw & Highlighter
  if (el.type === "freedraw" || el.type === "highlighter") {
    const pts = el.points || [];
    if (pts.length > 0) {
      const absPts = pts.map((p) => [el.x + p.x, el.y + p.y, p.pressure ?? 0.5]);
      const isHL = el.type === "highlighter";
      const outline = getStroke(absPts, {
        size: el.strokeWidth || (isHL ? 20 : 3),
        thinning: isHL ? 0 : 0.45,
        smoothing: 0.55,
        streamline: 0.55,
        simulatePressure: true,
      });
      const pathStr = getSvgPathFromStroke(outline);
      if (pathStr) {
        const path = new Path2D(pathStr);
        ctx.save();
        if (isHL) {
          ctx.globalAlpha *= theme === "dark" ? 0.36 : 0.42;
          if (theme === "light") ctx.globalCompositeOperation = "multiply";
        }
        ctx.fillStyle = stroke;
        ctx.fill(path);
        ctx.restore();
      }
    }
    ctx.restore();
    return;
  }

  // Line / Arrow
  if (el.type === "line" || el.type === "arrow") {
    const { start, end, mid } = getArrowPoints(el);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = el.strokeWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash(dash);

    let endFrom = start;
    let startFrom = end;

    if (el.type === "arrow" && el.arrowRoute === "elbow") {
      const pts = getElbowPoints(start, end);
      if (useRough) {
        const rc = rough.canvas(ctx.canvas);
        rc.linearPath(pts.map((p) => [p.x, p.y]), {
          stroke,
          strokeWidth: el.strokeWidth,
          roughness: el.roughness * 0.8,
          seed: el.seed,
          strokeLineDash: dash,
        });
      } else {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
      startFrom = pts[1];
      endFrom = pts[pts.length - 2];
    } else if (el.type === "arrow" && el.arrowRoute === "curved") {
      const bendDown = el.startBinding?.anchor === "bottom" && el.endBinding?.anchor === "bottom";
      const cp = getCurvedControlPoint(start, end, bendDown);
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.quadraticCurveTo(cp.x, cp.y, end.x, end.y);
      ctx.stroke();
      startFrom = cp;
      endFrom = cp;
    } else if (useRough) {
      const rc = rough.canvas(ctx.canvas);
      rc.line(start.x, start.y, end.x, end.y, {
        stroke,
        strokeWidth: el.strokeWidth,
        roughness: el.roughness,
        seed: el.seed,
        strokeLineDash: dash,
      });
    } else {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    }

    ctx.setLineDash([]);
    if (el.type === "arrow") {
      if (el.startArrowhead && el.startArrowhead !== "none") {
        drawArrowhead(ctx, startFrom, start, el.startArrowhead, stroke, el.strokeWidth);
      }
      drawArrowhead(ctx, endFrom, end, el.endArrowhead || "arrow", stroke, el.strokeWidth);
    }

    // Mid label on arrow/line
    if (el.text && !isEditing) {
      let labelPos = mid;
      if (el.type === "arrow" && el.arrowRoute === "curved") {
        const bendDown = el.startBinding?.anchor === "bottom" && el.endBinding?.anchor === "bottom";
        const cp = getCurvedControlPoint(start, end, bendDown);
        labelPos = {
          x: 0.25 * start.x + 0.5 * cp.x + 0.25 * end.x,
          y: 0.25 * start.y + 0.5 * cp.y + 0.25 * end.y,
        };
      }
      const fam = getResolvedFontFamily(el.fontFamily || "mono");
      const fs = el.fontSize || 12;
      ctx.font = `600 ${fs}px ${fam}`;
      const lines = el.text.split("\n");
      const tw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 14;
      const th = lines.length * (fs * 1.3) + 8;
      ctx.fillStyle = theme === "dark" ? "#0a0a0a" : "#ffffff";
      traceRoundedRect(ctx, labelPos.x - tw / 2, labelPos.y - th / 2, tw, th, 6);
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.globalAlpha *= 0.45;
      ctx.stroke();
      ctx.globalAlpha = Math.max(0.05, (el.opacity ?? 100) / 100) * (options?.erasing ? 0.25 : 1);
      ctx.fillStyle = resolveAdaptiveColor(el.textColor || stroke, theme, "text");
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      lines.forEach((line, i) => {
        ctx.fillText(line, labelPos.x, labelPos.y + (i - (lines.length - 1) / 2) * (fs * 1.3));
      });
    }
    ctx.restore();
    return;
  }

  // Image / SVG
  if (el.type === "image" && el.src) {
    const img = getCachedImage(el.src, options?.onImageLoad);
    if (img) {
      if (el.borderRadius > 0) {
        traceRoundedRect(ctx, x, y, w, h, el.borderRadius);
        ctx.clip();
      }
      ctx.drawImage(img, x, y, w, h);
    } else {
      ctx.fillStyle = theme === "dark" ? "#171717" : "#e2e8f0";
      traceRoundedRect(ctx, x, y, w, h, 8);
      ctx.fill();
      ctx.fillStyle = theme === "dark" ? "#94a3b8" : "#475569";
      ctx.font = "500 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Loading image…", cx, cy);
    }
    ctx.restore();
    return;
  }

  // Built-in Vector Icon
  if (el.type === "icon") {
    const icon = getBoardIcon(el.iconName);
    const tint = el.iconColor || icon?.color || stroke;
    const iconBoxSize = Math.min(w, h - (el.text ? 22 : 0));
    const ix = cx - iconBoxSize / 2;
    const iy = y;

    // Subtle tile container
    ctx.fillStyle =
      el.backgroundColor !== "transparent"
        ? fill
        : theme === "dark"
          ? "rgba(15, 23, 42, 0.72)"
          : "rgba(255, 255, 255, 0.92)";
    ctx.strokeStyle = el.backgroundColor !== "transparent" ? stroke : tint;
    ctx.lineWidth = 1.4;
    traceRoundedRect(ctx, ix, iy, iconBoxSize, iconBoxSize, 16);
    ctx.fill();
    ctx.globalAlpha *= 0.45;
    ctx.stroke();
    ctx.globalAlpha = Math.max(0.05, (el.opacity ?? 100) / 100) * (options?.erasing ? 0.25 : 1);

    if (icon) {
      const dataUrl = iconToSvgDataUrl(icon, tint);
      const img = getCachedImage(dataUrl, options?.onImageLoad);
      if (img) {
        const pad = iconBoxSize * 0.2;
        ctx.drawImage(img, ix + pad, iy + pad, iconBoxSize - pad * 2, iconBoxSize - pad * 2);
      }
    }

    if (el.text && !isEditing) {
      const fam = getResolvedFontFamily(el.fontFamily || "sans");
      ctx.font = `600 ${el.fontSize || 12}px ${fam}`;
      ctx.fillStyle = resolveAdaptiveColor(el.textColor || (theme === "dark" ? "#e2e8f0" : "#0f172a"), theme, "text");
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(el.text, cx, iy + iconBoxSize + 6);
    }
    ctx.restore();
    return;
  }

  // Standalone Text
  if (el.type === "text") {
    if (!isEditing && el.text) {
      const fam = getResolvedFontFamily(el.fontFamily || "sans");
      const fs = el.fontSize || 20;
      const fw = el.fontWeight === "bold" ? "700" : el.fontWeight === "semibold" ? "600" : "400";
      const fst = el.fontStyle === "italic" ? "italic" : "normal";
      ctx.font = `${fst} ${fw} ${fs}px ${fam}`;
      if (fill !== "transparent") {
        ctx.fillStyle = fill;
        traceRoundedRect(ctx, x - 6, y - 4, w + 12, h + 8, 6);
        ctx.fill();
      }
      ctx.fillStyle = resolveAdaptiveColor(el.textColor || el.strokeColor, theme, "text");
      if (el.fontWeight === "bold") {
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = Math.max(0.6, fs * 0.025);
        ctx.lineJoin = "round";
      }
      ctx.textBaseline = "top";
      ctx.textAlign = el.textAlign || "left";
      const lineH = fs * 1.32;
      const lines = el.text.split("\n");
      const tx = el.textAlign === "center" ? cx : el.textAlign === "right" ? x + w : x;
      lines.forEach((line, i) => {
        const lineY = y + i * lineH;
        if (el.fontWeight === "bold") ctx.strokeText(line, tx, lineY);
        ctx.fillText(line, tx, lineY);
      });
    }
    ctx.restore();
    return;
  }

  if (el.type === "code") {
    const headerFill = theme === "dark" ? "#111111" : "#f0ede4";
    const headerText = theme === "dark" ? "#e5e7eb" : "#292722";
    const mutedText = theme === "dark" ? "#9295a5" : "#777267";
    const headerH = Math.min(44, Math.max(34, h * 0.18));
    const fontSize = el.fontSize || 13;

    ctx.save();
    traceRoundedRect(ctx, x, y, w, h, 12);
    if (fill !== "transparent") {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1, el.strokeWidth);
    ctx.stroke();
    if (fill !== "transparent") {
      ctx.save();
      traceRoundedRect(ctx, x, y, w, h, 12);
      ctx.clip();
      ctx.fillStyle = headerFill;
      ctx.fillRect(x, y, w, headerH);
      ctx.restore();
    }

    for (const [i, color] of ["#fb7185", "#fbbf24", "#34d399"].entries()) {
      ctx.beginPath();
      ctx.fillStyle = color;
      ctx.arc(x + 15 + i * 12, y + headerH / 2, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const fam = getResolvedFontFamily("mono");
    ctx.font = `600 ${Math.max(10, fontSize * 0.82)}px ${fam}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = headerText;
    ctx.fillText(el.codeTitle || "Snippet", x + 54, y + headerH / 2, Math.max(24, w - 160));
    ctx.textAlign = "right";
    ctx.fillStyle = theme === "dark" ? "#a5b4fc" : "#5b50a1";
    ctx.fillText(el.codeLanguage || "text", x + w - 14, y + headerH / 2, Math.max(20, w * 0.28));

    if (!isEditing && el.text) {
      const lineHeight = fontSize * 1.55;
      const bodyY = y + headerH + 10;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 8, bodyY, Math.max(0, w - 16), Math.max(0, h - headerH - 18));
      ctx.clip();
      ctx.font = `${fontSize}px ${fam}`;
      ctx.textBaseline = "top";
      const lines = tokenizeCode(el.text, el.codeLanguage || "text");
      const maxLines = Math.max(0, Math.ceil((h - headerH - 18) / lineHeight));
      lines.slice(0, maxLines).forEach((line, i) => {
        const lineY = bodyY + i * lineHeight;
        ctx.textAlign = "right";
        ctx.fillStyle = mutedText;
        ctx.fillText(String(i + 1), x + 30, lineY);
        ctx.textAlign = "left";
        let tokenX = x + 40;
        for (const token of line) {
          ctx.fillStyle = getCodeTokenColor(token.kind, theme);
          ctx.fillText(token.text, tokenX, lineY);
          tokenX += ctx.measureText(token.text).width;
        }
      });
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
    return;
  }

  // Sticky Note
  if (el.type === "sticky") {
    ctx.save();
    ctx.shadowColor = theme === "dark" ? "rgba(0,0,0,0.45)" : "rgba(15,23,42,0.16)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = fill === "transparent" ? "#fef08a" : fill;
    traceRoundedRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.globalAlpha *= 0.25;
    traceRoundedRect(ctx, x, y, w, h, 8);
    ctx.stroke();
    ctx.globalAlpha = Math.max(0.05, (el.opacity ?? 100) / 100) * (options?.erasing ? 0.25 : 1);

    // Subtle fold corner
    ctx.fillStyle = "rgba(0,0,0,0.08)";
    ctx.beginPath();
    ctx.moveTo(x + w - 18, y + h);
    ctx.lineTo(x + w, y + h - 18);
    ctx.lineTo(x + w - 18, y + h - 18);
    ctx.closePath();
    ctx.fill();
  } else if (useRough) {
    // Hand-drawn Excalidraw style shapes via roughjs
    const rc = rough.canvas(ctx.canvas);
    const roughOpts = {
      stroke,
      strokeWidth: el.strokeWidth,
      roughness: el.roughness,
      seed: el.seed,
      fill: shapeFill === "transparent" || el.fillStyle === "none" ? undefined : shapeFill,
      fillStyle: el.fillStyle === "none" ? undefined : el.fillStyle,
      strokeLineDash: dash,
      hachureGap: 7,
    };

    if (el.type === "rectangle" || el.type === "rounded-rect") {
      const radius = el.type === "rounded-rect"
        ? el.borderRadius || 12
        : el.roundedCorners ? el.borderRadius : 0;
      if (radius > 0) rc.path(roundedRectPath(x, y, w, h, radius), roughOpts);
      else rc.rectangle(x, y, w, h, roughOpts);
    } else if (el.type === "ellipse") {
      rc.ellipse(cx, cy, w, h, roughOpts);
    } else if (el.type === "cylinder") {
      const capRy = Math.min(18, h * 0.16);
      rc.rectangle(x, y + capRy, w, h - capRy * 2, { ...roughOpts, stroke: "transparent" });
      rc.ellipse(cx, y + capRy, w, capRy * 2, roughOpts);
      rc.line(x, y + capRy, x, y + h - capRy, roughOpts);
      rc.line(x + w, y + capRy, x + w, y + h - capRy, roughOpts);
      rc.arc(cx, y + h - capRy, w, capRy * 2, 0, Math.PI, false, { ...roughOpts, fill: undefined });
    } else if (el.type === "cloud" || el.type === "callout") {
      ctx.fillStyle = getFillPaint(ctx, shapeFill, el.fillStyle);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = el.strokeWidth;
      ctx.setLineDash(dash);
      if (el.type === "cloud") traceCloud(ctx, x, y, w, h);
      else traceCallout(ctx, x, y, w, h);
      if (shapeFill !== "transparent" && el.fillStyle !== "none") ctx.fill();
      ctx.stroke();
    } else {
      const pts = drawPolygonPoints(el.type, x, y, w, h);
      if (pts.length > 0) rc.polygon(pts, roughOpts);
    }
  } else {
    // Crisp modern vector shapes (Eraser.io style)
    ctx.fillStyle = getFillPaint(ctx, shapeFill, el.fillStyle);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = el.strokeWidth;
    ctx.setLineDash(dash);
    ctx.lineJoin = "round";

    if (el.type === "rectangle") {
      if (el.roundedCorners && el.borderRadius > 0) {
        traceRoundedRect(ctx, x, y, w, h, el.borderRadius);
      } else {
        ctx.beginPath();
        ctx.rect(x, y, w, h);
      }
      if (shapeFill !== "transparent" && el.fillStyle !== "none") ctx.fill();
      ctx.stroke();
    } else if (el.type === "rounded-rect") {
      traceRoundedRect(ctx, x, y, w, h, el.borderRadius || 12);
      if (shapeFill !== "transparent" && el.fillStyle !== "none") ctx.fill();
      ctx.stroke();
    } else if (el.type === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
      if (shapeFill !== "transparent" && el.fillStyle !== "none") ctx.fill();
      ctx.stroke();
    } else if (el.type === "cylinder") {
      const capRy = Math.min(18, h * 0.16);
      // Body
      ctx.beginPath();
      ctx.moveTo(x, y + capRy);
      ctx.lineTo(x, y + h - capRy);
      ctx.ellipse(cx, y + h - capRy, w / 2, capRy, 0, Math.PI, 0, true);
      ctx.lineTo(x + w, y + capRy);
      ctx.closePath();
      if (shapeFill !== "transparent" && el.fillStyle !== "none") ctx.fill();
      ctx.stroke();
      // Top cap
      ctx.beginPath();
      ctx.ellipse(cx, y + capRy, w / 2, capRy, 0, 0, Math.PI * 2);
      if (shapeFill !== "transparent" && el.fillStyle !== "none") ctx.fill();
      ctx.stroke();
    } else if (el.type === "cloud") {
      traceCloud(ctx, x, y, w, h);
      if (shapeFill !== "transparent" && el.fillStyle !== "none") ctx.fill();
      ctx.stroke();
    } else if (el.type === "callout") {
      traceCallout(ctx, x, y, w, h);
      if (shapeFill !== "transparent" && el.fillStyle !== "none") ctx.fill();
      ctx.stroke();
    } else {
      const pts = drawPolygonPoints(el.type, x, y, w, h);
      if (pts.length > 0) {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
        if (shapeFill !== "transparent" && el.fillStyle !== "none") ctx.fill();
        ctx.stroke();
      }
    }
  }

  // Embedded centered/aligned text inside ANY shape or sticky note!
  if (el.text && !isEditing) {
    ctx.setLineDash([]);
    const fam = getResolvedFontFamily(el.fontFamily || "sans");
    const fs = el.fontSize || 14;
    const fw = el.fontWeight === "bold" ? "700" : el.fontWeight === "semibold" ? "600" : "400";
    ctx.font = `${fw} ${fs}px ${fam}`;

    let tColor = el.textColor;
    if (!tColor) {
      if (el.type === "sticky") tColor = "#18181b";
      else if (!isTranslucentColor(fill)) {
        tColor = isLightColor(fill) ? "#0f172a" : "#f8fafc";
      } else {
        tColor = theme === "dark" ? "#f1f5f9" : "#161512";
      }
    }
    // Preserve dark ink on light pastel sticky notes even in dark mode!
    ctx.fillStyle =
      el.type === "sticky"
        ? (isLightColor(fill === "transparent" ? "#fef08a" : fill) ? "#18181b" : "#f8fafc")
        : resolveAdaptiveColor(tColor, theme, "text");
    if (el.fontWeight === "bold") {
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = Math.max(0.6, fs * 0.025);
      ctx.lineJoin = "round";
    }

    const padX = el.type === "diamond" ? w * 0.22 : 12;
    const lines = wrapText(ctx, el.text, Math.max(24, w - padX * 2));
    const lineH = fs * 1.3;
    const align = el.textAlign || "center";
    ctx.textAlign = align;
    ctx.textBaseline = "middle";

    const baseY = el.type === "cylinder" ? cy + 8 : el.type === "callout" ? cy - 6 : cy;
    const tx = align === "left" ? x + padX : align === "right" ? x + w - padX : cx;
    lines.forEach((line, i) => {
      const lineY = baseY + (i - (lines.length - 1) / 2) * lineH;
      if (el.fontWeight === "bold") ctx.strokeText(line, tx, lineY);
      ctx.fillText(line, tx, lineY);
    });
  }

  ctx.restore();
}

export function drawGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: Viewport,
  gridStyle: GridStyle,
  theme: ThemeMode
) {
  if (gridStyle === "none") return;
  const baseStep = 24;
  let step = baseStep;
  while (step * viewport.zoom < 14) step *= 2;
  const scaled = step * viewport.zoom;
  const offsetX = ((viewport.x % scaled) + scaled) % scaled;
  const offsetY = ((viewport.y % scaled) + scaled) % scaled;

  ctx.save();
  if (gridStyle === "dots") {
    ctx.fillStyle = theme === "dark" ? "rgba(148, 163, 184, 0.22)" : "rgba(71, 85, 105, 0.24)";
    const r = Math.min(2, Math.max(0.85, viewport.zoom * 1.15));
    for (let x = offsetX; x < width; x += scaled) {
      for (let y = offsetY; y < height; y += scaled) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (gridStyle === "grid") {
    ctx.strokeStyle = theme === "dark" ? "rgba(148, 163, 184, 0.08)" : "rgba(15, 23, 42, 0.07)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = offsetX; x < width; x += scaled) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = offsetY; y < height; y += scaled) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  } else if (gridStyle === "lines") {
    ctx.strokeStyle = theme === "dark" ? "rgba(148, 163, 184, 0.1)" : "rgba(15, 23, 42, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = offsetY; y < height; y += scaled) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  } else if (gridStyle === "nested") {
    const majorStep = scaled * 4;
    const majorOffsetX = ((viewport.x % majorStep) + majorStep) % majorStep;
    const majorOffsetY = ((viewport.y % majorStep) + majorStep) % majorStep;
    ctx.strokeStyle = theme === "dark" ? "rgba(148, 163, 184, 0.07)" : "rgba(15, 23, 42, 0.07)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = offsetX; x < width; x += scaled) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = offsetY; y < height; y += scaled) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    ctx.strokeStyle = theme === "dark" ? "rgba(148, 163, 184, 0.18)" : "rgba(15, 23, 42, 0.15)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = majorOffsetX; x < width; x += majorStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = majorOffsetY; y < height; y += majorStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  selected: BoardElement[],
  selectionBox: BoundingBox | null,
  viewport: Viewport,
  theme: ThemeMode,
  marquee: BoundingBox | null,
  hoverAnchor: { point: Point } | null,
  hoverTargetId: string | null,
  allElements: BoardElement[]
) {
  const accent = theme === "dark" ? "#a3a3a3" : "#7c3aed";
  const accentAlt = theme === "dark" ? "#a3a3a3" : "#38bdf8";

  const hoverTarget = allElements.find((el) => el.id === hoverTargetId);
  if (hoverTarget) {
    const box = getElementBox(hoverTarget);
    const pad = 4 / viewport.zoom;
    ctx.save();
    ctx.strokeStyle = accentAlt;
    ctx.lineWidth = 2 / viewport.zoom;
    ctx.setLineDash([5 / viewport.zoom, 3 / viewport.zoom]);
    ctx.strokeRect(box.minX - pad, box.minY - pad, box.width + pad * 2, box.height + pad * 2);
    ctx.restore();
  }

  if (hoverAnchor) {
    ctx.save();
    ctx.fillStyle = accentAlt;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2 / viewport.zoom;
    ctx.beginPath();
    ctx.arc(hoverAnchor.point.x, hoverAnchor.point.y, 7 / viewport.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Single arrow/line endpoint handles
  if (selected.length === 1 && (selected[0].type === "arrow" || selected[0].type === "line")) {
    const { start, end } = getArrowPoints(selected[0]);
    for (const p of [start, end]) {
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2 / viewport.zoom;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6 / viewport.zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  // Selection box & resize/rotate handles
  if (selectionBox) {
    const pad = 6 / viewport.zoom;
    const minX = selectionBox.minX - pad;
    const minY = selectionBox.minY - pad;
    const w = selectionBox.width + pad * 2;
    const h = selectionBox.height + pad * 2;
    const cx = minX + w / 2;
    const single = selected.length === 1 ? selected[0] : null;
    const angle = single?.rotation || 0;

    ctx.save();
    if (angle) {
      ctx.translate(selectionBox.cx, selectionBox.cy);
      ctx.rotate(angle);
      ctx.translate(-selectionBox.cx, -selectionBox.cy);
    }

    ctx.strokeStyle = theme === "dark" ? accent : single?.locked ? "#f59e0b" : accent;
    ctx.lineWidth = 1.6 / viewport.zoom;
    ctx.setLineDash([5 / viewport.zoom, 4 / viewport.zoom]);
    ctx.strokeRect(minX, minY, w, h);
    ctx.setLineDash([]);

    if (!single?.locked) {
      // Rotation stalk + handle
      const rotY = minY - 26 / viewport.zoom;
      ctx.beginPath();
      ctx.moveTo(cx, minY);
      ctx.lineTo(cx, rotY);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, rotY, 5.5 / viewport.zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 8 resize handles
      const hs = 8 / viewport.zoom;
      const pts: [number, number][] = [
        [minX, minY],
        [cx, minY],
        [minX + w, minY],
        [minX + w, minY + h / 2],
        [minX + w, minY + h],
        [cx, minY + h],
        [minX, minY + h],
        [minX, minY + h / 2],
      ];
      for (const [hx, hy] of pts) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
        ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
      }
    }

    ctx.restore();
  }

  // Marquee drag selection box
  if (marquee) {
    ctx.save();
    ctx.fillStyle = theme === "dark" ? "rgba(163, 163, 163, 0.1)" : "rgba(124, 58, 237, 0.12)";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.2 / viewport.zoom;
    ctx.fillRect(marquee.minX, marquee.minY, marquee.width, marquee.height);
    ctx.strokeRect(marquee.minX, marquee.minY, marquee.width, marquee.height);
    ctx.restore();
  }
}

export function drawLaserTrail(ctx: CanvasRenderingContext2D, points: LaserPoint[], now: number, zoom: number) {
  const active = points.filter((p) => now - p.time < 900);
  if (active.length < 2) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 1; i < active.length; i++) {
    const p0 = active[i - 1];
    const p1 = active[i];
    const age = (now - p1.time) / 900;
    const alpha = Math.max(0, 1 - age);
    ctx.strokeStyle = `rgba(244, 63, 94, ${alpha})`;
    ctx.lineWidth = (1 - age) * 7 / zoom + 1.5 / zoom;
    ctx.shadowColor = "rgba(244, 63, 94, 0.9)";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  const head = active[active.length - 1];
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(head.x, head.y, 4 / zoom, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
