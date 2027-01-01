import type { BoardElement, Binding, BoundingBox, Point, ThemeMode, Viewport } from "@/types/board";

export const GRID_SIZE = 24;

export function screenToWorld(sx: number, sy: number, vp: Viewport): Point {
  return {
    x: (sx - vp.x) / vp.zoom,
    y: (sy - vp.y) / vp.zoom,
  };
}

export function worldToScreen(wx: number, wy: number, vp: Viewport): Point {
  return {
    x: wx * vp.zoom + vp.x,
    y: wy * vp.zoom + vp.y,
  };
}

export function snapValue(val: number, enabled: boolean, grid = GRID_SIZE): number {
  if (!enabled) return val;
  return Math.round(val / grid) * grid;
}

export function rotatePoint(px: number, py: number, cx: number, cy: number, angle: number): Point {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = px - cx;
  const dy = py - cy;
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  };
}

export function getElementBox(el: BoardElement): BoundingBox {
  if (
    (el.type === "freedraw" || el.type === "highlighter" || el.type === "line" || el.type === "arrow") &&
    el.points &&
    el.points.length > 0
  ) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of el.points) {
      const px = el.x + p.x;
      const py = el.y + p.y;
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
    const pad = el.type === "highlighter" ? (el.strokeWidth || 16) / 2 : 4;
    minX -= pad;
    minY -= pad;
    maxX += pad;
    maxY += pad;
    return {
      minX,
      minY,
      maxX,
      maxY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
    };
  }

  const x1 = Math.min(el.x, el.x + el.width);
  const y1 = Math.min(el.y, el.y + el.height);
  const x2 = Math.max(el.x, el.x + el.width);
  const y2 = Math.max(el.y, el.y + el.height);
  return {
    minX: x1,
    minY: y1,
    maxX: x2,
    maxY: y2,
    width: Math.max(1, x2 - x1),
    height: Math.max(1, y2 - y1),
    cx: (x1 + x2) / 2,
    cy: (y1 + y2) / 2,
  };
}

export function getSelectionBox(elements: BoardElement[]): BoundingBox | null {
  if (elements.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    const b = getElementBox(el);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

export interface AlignmentSnap {
  dx: number;
  dy: number;
  x: number | null;
  y: number | null;
}

export function findAlignmentSnap(
  box: BoundingBox,
  elements: BoardElement[],
  excludeIds: Set<string>,
  tolerance: number
): AlignmentSnap {
  let dx = 0;
  let dy = 0;
  let guideX: number | null = null;
  let guideY: number | null = null;
  let closestX = tolerance;
  let closestY = tolerance;
  const movingX = [box.minX, box.cx, box.maxX];
  const movingY = [box.minY, box.cy, box.maxY];

  for (const element of elements) {
    if (excludeIds.has(element.id)) continue;
    const target = getElementBox(element);
    const targetX = [target.minX, target.cx, target.maxX];
    const targetY = [target.minY, target.cy, target.maxY];

    for (const moving of movingX) {
      for (const targetValue of targetX) {
        const offset = targetValue - moving;
        if (Math.abs(offset) < closestX) {
          closestX = Math.abs(offset);
          dx = offset;
          guideX = targetValue;
        }
      }
    }

    for (const moving of movingY) {
      for (const targetValue of targetY) {
        const offset = targetValue - moving;
        if (Math.abs(offset) < closestY) {
          closestY = Math.abs(offset);
          dy = offset;
          guideY = targetValue;
        }
      }
    }
  }

  if (guideX !== null && guideY !== null) {
    if (closestX <= closestY) {
      dy = 0;
      guideY = null;
    } else {
      dx = 0;
      guideX = null;
    }
  }

  return { dx, dy, x: guideX, y: guideY };
}

export function isBindableShape(el: BoardElement): boolean {
  return (
    el.type !== "freedraw" &&
    el.type !== "highlighter" &&
    el.type !== "line" &&
    el.type !== "arrow" &&
    el.type !== "frame"
  );
}

export function getAnchorPoint(el: BoardElement, anchor: Binding["anchor"]): Point {
  const box = getElementBox(el);
  let p: Point;
  switch (anchor) {
    case "top":
      p = { x: box.cx, y: box.minY };
      break;
    case "right":
      p = { x: box.maxX, y: box.cy };
      break;
    case "bottom":
      p = { x: box.cx, y: box.maxY };
      break;
    case "left":
      p = { x: box.minX, y: box.cy };
      break;
    default:
      p = { x: box.cx, y: box.cy };
  }
  if (el.rotation) {
    return rotatePoint(p.x, p.y, box.cx, box.cy, el.rotation);
  }
  return p;
}

export function findClosestAnchor(
  pt: Point,
  elements: BoardElement[],
  excludeIds: Set<string>,
  threshold = 22
): { binding: Binding; point: Point } | null {
  let bestDist = threshold;
  let best: { binding: Binding; point: Point } | null = null;
  const anchors: Binding["anchor"][] = ["top", "right", "bottom", "left"];

  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (excludeIds.has(el.id) || !isBindableShape(el)) continue;
    const box = getElementBox(el);
    if (
      pt.x < box.minX - threshold ||
      pt.x > box.maxX + threshold ||
      pt.y < box.minY - threshold ||
      pt.y > box.maxY + threshold
    ) {
      continue;
    }
    for (const anchor of anchors) {
      const ap = getAnchorPoint(el, anchor);
      const d = Math.hypot(pt.x - ap.x, pt.y - ap.y);
      if (d < bestDist) {
        bestDist = d;
        best = { binding: { elementId: el.id, anchor }, point: ap };
      }
    }
  }
  return best;
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function getArrowPoints(el: BoardElement): { start: Point; end: Point; mid: Point } {
  const pts = el.points && el.points.length >= 2 ? el.points : [{ x: 0, y: 0 }, { x: el.width, y: el.height }];
  const start = { x: el.x + pts[0].x, y: el.y + pts[0].y };
  const end = { x: el.x + pts[pts.length - 1].x, y: el.y + pts[pts.length - 1].y };
  const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  return { start, end, mid };
}

export function getCurvedControlPoint(start: Point, end: Point, bendDown = false): Point {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const mx = (start.x + end.x) / 2;
  const my = (start.y + end.y) / 2;
  const dist = Math.hypot(dx, dy);
  const offset = Math.min(110, Math.max(48, dist * 0.24));
  if (Math.abs(dx) >= Math.abs(dy)) {
    return { x: mx, y: bendDown ? my + offset : my - offset };
  }
  return { x: mx + offset, y: my };
}

export function getElbowPoints(start: Point, end: Point): Point[] {
  const dx = Math.abs(end.x - start.x);
  const dy = Math.abs(end.y - start.y);
  if (dx >= dy) {
    const midX = (start.x + end.x) / 2;
    return [start, { x: midX, y: start.y }, { x: midX, y: end.y }, end];
  }
  const midY = (start.y + end.y) / 2;
  return [start, { x: start.x, y: midY }, { x: end.x, y: midY }, end];
}

export function hitTestElement(el: BoardElement, pt: Point, tolerance = 8): boolean {
  const box = getElementBox(el);
  const localPt = el.rotation ? rotatePoint(pt.x, pt.y, box.cx, box.cy, -el.rotation) : pt;

  if (el.type === "freedraw" || el.type === "highlighter") {
    const pts = el.points;
    if (!pts || pts.length === 0) return false;
    const hitTol = Math.max(tolerance, (el.strokeWidth || 4) * 0.8 + 4);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = { x: el.x + pts[i].x, y: el.y + pts[i].y };
      const b = { x: el.x + pts[i + 1].x, y: el.y + pts[i + 1].y };
      if (distanceToSegment(localPt, a, b) <= hitTol) return true;
    }
    if (pts.length === 1) {
      return Math.hypot(localPt.x - (el.x + pts[0].x), localPt.y - (el.y + pts[0].y)) <= hitTol;
    }
    return false;
  }

  if (el.type === "line" || el.type === "arrow") {
    const { start, end, mid } = getArrowPoints(el);
    const hitTol = Math.max(tolerance, (el.strokeWidth || 2) + 8);
    if (el.type === "arrow" && el.arrowRoute === "elbow") {
      const elbow = getElbowPoints(start, end);
      for (let i = 0; i < elbow.length - 1; i++) {
        if (distanceToSegment(localPt, elbow[i], elbow[i + 1]) <= hitTol) return true;
      }
      return false;
    }
    if (el.type === "arrow" && el.arrowRoute === "curved") {
      const bendDown = el.startBinding?.anchor === "bottom" && el.endBinding?.anchor === "bottom";
      const cp = getCurvedControlPoint(start, end, bendDown);
      const samples = 16;
      let prev = start;
      for (let i = 1; i <= samples; i++) {
        const t = i / samples;
        const curr = {
          x: (1 - t) * (1 - t) * start.x + 2 * (1 - t) * t * cp.x + t * t * end.x,
          y: (1 - t) * (1 - t) * start.y + 2 * (1 - t) * t * cp.y + t * t * end.y,
        };
        if (distanceToSegment(localPt, prev, curr) <= hitTol) return true;
        prev = curr;
      }
      return false;
    }
    if (el.text && Math.hypot(localPt.x - mid.x, localPt.y - mid.y) <= 28) return true;
    return distanceToSegment(localPt, start, end) <= hitTol;
  }

  if (el.type === "frame") {
    // Allow clicking frame title bar or border edge easily (not blocking children inside!)
    const inOuter =
      localPt.x >= box.minX - 6 &&
      localPt.x <= box.maxX + 6 &&
      localPt.y >= box.minY - 30 &&
      localPt.y <= box.maxY + 6;
    if (!inOuter) return false;
    if (localPt.y <= box.minY + 8) return true; // title bar
    const nearEdge =
      Math.abs(localPt.x - box.minX) <= 10 ||
      Math.abs(localPt.x - box.maxX) <= 10 ||
      Math.abs(localPt.y - box.maxY) <= 10;
    return nearEdge;
  }

  if (el.type === "ellipse") {
    const rx = box.width / 2 + tolerance;
    const ry = box.height / 2 + tolerance;
    const dx = (localPt.x - box.cx) / rx;
    const dy = (localPt.y - box.cy) / ry;
    return dx * dx + dy * dy <= 1;
  }

  if (el.type === "diamond") {
    const rx = box.width / 2 + tolerance;
    const ry = box.height / 2 + tolerance;
    return Math.abs(localPt.x - box.cx) / rx + Math.abs(localPt.y - box.cy) / ry <= 1;
  }

  return (
    localPt.x >= box.minX - tolerance &&
    localPt.x <= box.maxX + tolerance &&
    localPt.y >= box.minY - tolerance &&
    localPt.y <= box.maxY + tolerance
  );
}

export function boxesIntersect(a: BoundingBox, b: BoundingBox): boolean {
  return !(a.maxX < b.minX || a.minX > b.maxX || a.maxY < b.minY || a.minY > b.maxY);
}

export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "rotate" | "start" | "end";

export function hitTestHandle(
  el: BoardElement | null,
  selectionBox: BoundingBox | null,
  pt: Point,
  zoom: number
): ResizeHandle | null {
  const r = 10 / zoom;

  if (el && (el.type === "arrow" || el.type === "line")) {
    const { start, end } = getArrowPoints(el);
    if (Math.hypot(pt.x - start.x, pt.y - start.y) <= r * 1.4) return "start";
    if (Math.hypot(pt.x - end.x, pt.y - end.y) <= r * 1.4) return "end";
    return null;
  }

  if (!selectionBox) return null;
  const pad = 6 / zoom;
  const minX = selectionBox.minX - pad;
  const minY = selectionBox.minY - pad;
  const maxX = selectionBox.maxX + pad;
  const maxY = selectionBox.maxY + pad;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  const angle = el?.rotation || 0;
  const testPt = angle ? rotatePoint(pt.x, pt.y, selectionBox.cx, selectionBox.cy, -angle) : pt;

  // Rotation handle above top center
  const rotY = minY - 26 / zoom;
  if (Math.hypot(testPt.x - cx, testPt.y - rotY) <= r * 1.3) return "rotate";

  const handles: [ResizeHandle, number, number][] = [
    ["nw", minX, minY],
    ["n", cx, minY],
    ["ne", maxX, minY],
    ["e", maxX, cy],
    ["se", maxX, maxY],
    ["s", cx, maxY],
    ["sw", minX, maxY],
    ["w", minX, cy],
  ];

  for (const [h, hx, hy] of handles) {
    if (Math.hypot(testPt.x - hx, testPt.y - hy) <= r * 1.2) return h;
  }
  return null;
}

export function resolveAdaptiveColor(color: string, theme: ThemeMode, kind: "stroke" | "fill" | "text"): string {
  if (!color || color === "transparent") return color;
  const lower = color.toLowerCase();
  if (theme === "light") {
    if (lower === "#e4e8f7" || lower === "#f1f5f9" || lower === "#ffffff" || lower === "#ededed") {
      if (kind === "stroke" || kind === "text") return "#0f172a";
    }
    if (lower === "#141625" && kind === "fill") return "#f1f5f9";
  } else {
    if ((lower === "#18181b" || lower === "#0f172a" || lower === "#000000") && (kind === "stroke" || kind === "text")) {
      return "#eef2ff";
    }
    if (lower === "#f1f5f9" && kind === "fill") return "#141625";
  }
  return color;
}

export function isLightColor(hex: string): boolean {
  if (!hex || hex === "transparent") return false;
  if (hex.startsWith("rgba")) {
    const m = hex.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return false;
    const alpha = m[4] !== undefined ? parseFloat(m[4]) : 1;
    if (alpha < 0.45) return false; // translucent — caller should fall back to theme ink
    return (Number(m[1]) * 299 + Number(m[2]) * 587 + Number(m[3]) * 114) / 1000 > 165;
  }
  const clean = hex.replace("#", "");
  if (clean.length === 8) {
    const alpha = parseInt(clean.slice(6, 8), 16) / 255;
    if (alpha < 0.45) return false; // translucent 8-digit hex
  }
  if (clean.length !== 6 && clean.length !== 8) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 165;
}

export function isTranslucentColor(color: string): boolean {
  if (!color || color === "transparent") return true;
  if (color.startsWith("rgba")) {
    const m = color.match(/,\s*([\d.]+)\)/);
    return m ? parseFloat(m[1]) < 0.45 : false;
  }
  const clean = color.replace("#", "");
  if (clean.length === 8) {
    return parseInt(clean.slice(6, 8), 16) / 255 < 0.45;
  }
  return false;
}

export function getFontCss(family?: string, size = 16, weight = "normal", style = "normal"): string {
  const w = weight === "bold" ? "700" : weight === "semibold" ? "600" : "400";
  const st = style === "italic" ? "italic" : "normal";
  let fam = "var(--font-sans), 'Space Grotesk', Inter, system-ui, sans-serif";
  if (family === "mono") fam = "var(--font-mono), 'JetBrains Mono', ui-monospace, monospace";
  if (family === "hand") fam = "var(--font-hand), 'Caveat', 'Comic Sans MS', cursive";
  return `${st} ${w} ${size}px ${fam}`;
}

export function getResolvedFontFamily(family?: string): string {
  if (typeof window === "undefined") {
    if (family === "mono") return "monospace";
    if (family === "hand") return "cursive";
    return "sans-serif";
  }
  const styles = getComputedStyle(document.documentElement);
  if (family === "mono") {
    return `${styles.getPropertyValue("--font-mono").trim() || "'JetBrains Mono'"}, ui-monospace, monospace`;
  }
  if (family === "hand") {
    return `${styles.getPropertyValue("--font-hand").trim() || "'Caveat'"}, 'Segoe Print', cursive`;
  }
  return `${styles.getPropertyValue("--font-sans").trim() || "'Space Grotesk'"}, Inter, system-ui, sans-serif`;
}
