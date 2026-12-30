import type { BoardElement, GridStyle, ThemeMode } from "@/types/board";
import {
  getArrowPoints,
  getCurvedControlPoint,
  getElbowPoints,
  getElementBox,
  getSelectionBox,
  resolveAdaptiveColor,
} from "@/lib/geometry";
import { drawElement, drawGrid } from "@/lib/renderer";
import { getBoardIcon, iconToSvgDataUrl } from "@/lib/icons";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getExportBounds(elements: BoardElement[], padding = 48) {
  const box = getSelectionBox(elements);
  if (!box) return { minX: 0, minY: 0, width: 800, height: 600 };
  return {
    minX: box.minX - padding,
    minY: box.minY - padding,
    width: Math.max(200, box.width + padding * 2),
    height: Math.max(200, box.height + padding * 2),
  };
}

export async function exportToPng(
  elements: BoardElement[],
  theme: ThemeMode,
  options?: {
    withBackground?: boolean;
    gridStyle?: GridStyle;
    scale?: number;
    padding?: number;
  }
): Promise<Blob | null> {
  if (elements.length === 0) return null;
  const scale = options?.scale ?? 2;
  const withBg = options?.withBackground ?? true;
  const bounds = getExportBounds(elements, options?.padding ?? 48);

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bounds.width * scale);
  canvas.height = Math.round(bounds.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.scale(scale, scale);

  if (withBg) {
    ctx.fillStyle = theme === "dark" ? "#0a090f" : "#f4f1e8";
    ctx.fillRect(0, 0, bounds.width, bounds.height);
    if (options?.gridStyle && options.gridStyle !== "none") {
      drawGrid(ctx, bounds.width, bounds.height, { x: -bounds.minX, y: -bounds.minY, zoom: 1 }, options.gridStyle, theme);
    }
  }

  // Ensure images/icons are preloaded before rendering PNG
  const urls: string[] = [];
  for (const el of elements) {
    if (el.type === "image" && el.src) urls.push(el.src);
    if (el.type === "icon") {
      const icon = getBoardIcon(el.iconName);
      if (icon) urls.push(iconToSvgDataUrl(icon, el.iconColor || icon.color));
    }
  }
  await Promise.all(
    urls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = url;
        })
    )
  );

  ctx.save();
  ctx.translate(-bounds.minX, -bounds.minY);
  for (const el of elements) {
    drawElement(ctx, el, theme);
  }
  ctx.restore();

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
}

export function exportToSvgString(
  elements: BoardElement[],
  theme: ThemeMode,
  withBackground = true
): string {
  const bounds = getExportBounds(elements, 48);
  const bgColor = theme === "dark" ? "#0a090f" : "#f4f1e8";
  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}" width="${bounds.width}" height="${bounds.height}">`
  );
  if (withBackground) {
    parts.push(`<rect x="${bounds.minX}" y="${bounds.minY}" width="${bounds.width}" height="${bounds.height}" fill="${bgColor}"/>`);
  }

  for (const el of elements) {
    const box = getElementBox(el);
    const stroke = resolveAdaptiveColor(el.strokeColor, theme, "stroke");
    const fill = resolveAdaptiveColor(el.backgroundColor, theme, "fill");
    const opacity = Math.max(0.05, Math.min(1, (el.opacity ?? 100) / 100));
    const dashAttr =
      el.strokeStyle === "dashed"
        ? ` stroke-dasharray="10 7"`
        : el.strokeStyle === "dotted"
          ? ` stroke-dasharray="2 6"`
          : "";
    const transform = el.rotation
      ? ` transform="rotate(${(el.rotation * 180) / Math.PI} ${box.cx} ${box.cy})"`
      : "";

    parts.push(`<g opacity="${opacity}"${transform}>`);

    if (el.type === "rectangle" || el.type === "rounded-rect" || el.type === "sticky" || el.type === "frame") {
      const rx = el.type === "rounded-rect" ? el.borderRadius || 12 : el.type === "sticky" ? 8 : el.type === "frame" ? 14 : 0;
      const f = el.type === "sticky" && fill === "transparent" ? "#fef08a" : fill === "transparent" ? "none" : fill;
      parts.push(`<rect x="${box.minX}" y="${box.minY}" width="${box.width}" height="${box.height}" rx="${rx}" fill="${f}" stroke="${stroke}" stroke-width="${el.strokeWidth}"${el.type === "frame" ? ` stroke-dasharray="6 5"` : dashAttr}/>`);
    } else if (el.type === "ellipse") {
      parts.push(`<ellipse cx="${box.cx}" cy="${box.cy}" rx="${box.width / 2}" ry="${box.height / 2}" fill="${fill === "transparent" ? "none" : fill}" stroke="${stroke}" stroke-width="${el.strokeWidth}"${dashAttr}/>`);
    } else if (el.type === "diamond") {
      parts.push(`<polygon points="${box.cx},${box.minY} ${box.maxX},${box.cy} ${box.cx},${box.maxY} ${box.minX},${box.cy}" fill="${fill === "transparent" ? "none" : fill}" stroke="${stroke}" stroke-width="${el.strokeWidth}"${dashAttr}/>`);
    } else if (el.type === "triangle") {
      parts.push(`<polygon points="${box.cx},${box.minY} ${box.maxX},${box.maxY} ${box.minX},${box.maxY}" fill="${fill === "transparent" ? "none" : fill}" stroke="${stroke}" stroke-width="${el.strokeWidth}"${dashAttr}/>`);
    } else if (el.type === "cylinder") {
      const ry = Math.min(18, box.height * 0.16);
      const f = fill === "transparent" ? "none" : fill;
      parts.push(`<path d="M ${box.minX} ${box.minY + ry} L ${box.minX} ${box.maxY - ry} A ${box.width / 2} ${ry} 0 0 0 ${box.maxX} ${box.maxY - ry} L ${box.maxX} ${box.minY + ry} Z" fill="${f}" stroke="${stroke}" stroke-width="${el.strokeWidth}"${dashAttr}/>`);
      parts.push(`<ellipse cx="${box.cx}" cy="${box.minY + ry}" rx="${box.width / 2}" ry="${ry}" fill="${f}" stroke="${stroke}" stroke-width="${el.strokeWidth}"${dashAttr}/>`);
    } else if (el.type === "arrow" || el.type === "line") {
      const { start, end, mid } = getArrowPoints(el);
      let d = `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
      let angFrom = start;
      if (el.type === "arrow" && el.arrowRoute === "elbow") {
        const pts = getElbowPoints(start, end);
        d = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
        angFrom = pts[pts.length - 2];
      } else if (el.type === "arrow" && el.arrowRoute === "curved") {
        const bendDown = el.startBinding?.anchor === "bottom" && el.endBinding?.anchor === "bottom";
        const cp = getCurvedControlPoint(start, end, bendDown);
        d = `M ${start.x} ${start.y} Q ${cp.x} ${cp.y} ${end.x} ${end.y}`;
        angFrom = cp;
      }
      parts.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${el.strokeWidth}" stroke-linecap="round"${dashAttr}/>`);
      if (el.type === "arrow" && el.endArrowhead !== "none") {
        const ang = Math.atan2(end.y - angFrom.y, end.x - angFrom.x);
        const s = Math.max(10, el.strokeWidth * 4);
        const x1 = end.x - s * Math.cos(ang - 0.45);
        const y1 = end.y - s * Math.sin(ang - 0.45);
        const x2 = end.x - s * Math.cos(ang + 0.45);
        const y2 = end.y - s * Math.sin(ang + 0.45);
        parts.push(`<path d="M ${x1} ${y1} L ${end.x} ${end.y} L ${x2} ${y2}" fill="none" stroke="${stroke}" stroke-width="${el.strokeWidth}" stroke-linecap="round"/>`);
      }
      if (el.text) {
        parts.push(`<text x="${mid.x}" y="${mid.y - 6}" text-anchor="middle" fill="${stroke}" font-family="JetBrains Mono, monospace" font-size="${el.fontSize || 12}">${escapeXml(el.text)}</text>`);
      }
    } else if ((el.type === "freedraw" || el.type === "highlighter") && el.points && el.points.length > 0) {
      const d = el.points.map((p, i) => `${i === 0 ? "M" : "L"} ${el.x + p.x} ${el.y + p.y}`).join(" ");
      parts.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${el.strokeWidth || 3}" stroke-linecap="round" stroke-linejoin="round"${el.type === "highlighter" ? ` opacity="0.4"` : ""}/>`);
    } else if (el.type === "image" && el.src) {
      parts.push(`<image href="${escapeXml(el.src)}" x="${box.minX}" y="${box.minY}" width="${box.width}" height="${box.height}" preserveAspectRatio="xMidYMid slice"/>`);
    } else if (el.type === "icon") {
      const icon = getBoardIcon(el.iconName);
      if (icon) {
        const dataUrl = iconToSvgDataUrl(icon, el.iconColor || icon.color);
        const size = Math.min(box.width, box.height - (el.text ? 22 : 0));
        parts.push(`<image href="${escapeXml(dataUrl)}" x="${box.cx - size / 2}" y="${box.minY}" width="${size}" height="${size}"/>`);
      }
    } else if (el.type === "text" && el.text) {
      const lines = el.text.split("\n");
      const fs = el.fontSize || 20;
      const tColor = resolveAdaptiveColor(el.textColor || stroke, theme, "text");
      const fam = el.fontFamily === "mono" ? "JetBrains Mono, monospace" : el.fontFamily === "hand" ? "Caveat, cursive" : "Space Grotesk, sans-serif";
      lines.forEach((line, i) => {
        parts.push(`<text x="${box.minX}" y="${box.minY + fs + i * fs * 1.32}" fill="${tColor}" font-family="${fam}" font-size="${fs}">${escapeXml(line)}</text>`);
      });
    }

    if (el.text && el.type !== "text" && el.type !== "arrow" && el.type !== "line") {
      const lines = el.text.split("\n");
      const fs = el.fontSize || 14;
      const tColor = el.type === "sticky" ? "#18181b" : resolveAdaptiveColor(el.textColor || (theme === "dark" ? "#f1f5f9" : "#0f172a"), theme, "text");
      const fam = el.fontFamily === "mono" ? "JetBrains Mono, monospace" : el.fontFamily === "hand" ? "Caveat, cursive" : "Space Grotesk, sans-serif";
      const baseY = el.type === "frame" ? box.minY - 8 : el.type === "icon" ? box.maxY - 6 : box.cy;
      lines.forEach((line, i) => {
        const ly = baseY + (i - (lines.length - 1) / 2) * (fs * 1.25);
        parts.push(`<text x="${el.type === "frame" ? box.minX + 16 : box.cx}" y="${ly}" text-anchor="${el.type === "frame" ? "start" : "middle"}" dominant-baseline="middle" fill="${tColor}" font-family="${fam}" font-size="${fs}">${escapeXml(line)}</text>`);
      });
    }

    parts.push(`</g>`);
  }

  parts.push(`</svg>`);
  return parts.join("\n");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(content: string, filename: string, mime = "text/plain") {
  downloadBlob(new Blob([content], { type: mime }), filename);
}
