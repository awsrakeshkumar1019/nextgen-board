import { nanoid } from "nanoid";
import type { BoardElement } from "@/types/board";

/**
 * Simple Eraser-inspired Diagram-as-Code parser.
 * Accepts lines like:
 *   Client -> Gateway: HTTPS
 *   Gateway -> Auth Service
 *   API -> (Database)
 *   API -> {Decision}
 */
export function parseDiagramSnippet(snippet: string, originX = 120, originY = 140): BoardElement[] {
  const edges: { from: string; to: string; label?: string }[] = [];
  const nodeOrder: string[] = [];
  const nodeSet = new Set<string>();

  const register = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return "";
    if (!nodeSet.has(clean)) {
      nodeSet.add(clean);
      nodeOrder.push(clean);
    }
    return clean;
  };

  for (const rawLine of snippet.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) continue;
    const match = line.match(/^(.+?)\s*->\s*(.+?)(?:\s*:\s*(.+))?$/);
    if (match) {
      const from = register(match[1]);
      const to = register(match[2]);
      if (from && to) edges.push({ from, to, label: match[3]?.trim() });
    }
  }

  if (nodeOrder.length === 0) return [];

  const colors = ["#38bdf8", "#a855f7", "#10b981", "#f59e0b", "#ec4899", "#818cf8"];
  const nodeIds = new Map<string, string>();
  const elements: BoardElement[] = [];

  const cols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(nodeOrder.length + 1))));
  const gapX = 240;
  const gapY = 145;

  nodeOrder.forEach((rawLabel, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const id = nanoid(8);
    nodeIds.set(rawLabel, id);

    let type: BoardElement["type"] = "rounded-rect";
    let label = rawLabel;
    if (rawLabel.startsWith("(") && rawLabel.endsWith(")")) {
      type = "cylinder";
      label = rawLabel.slice(1, -1).trim();
    } else if (rawLabel.startsWith("{") && rawLabel.endsWith("}")) {
      type = "diamond";
      label = rawLabel.slice(1, -1).trim();
    } else if (rawLabel.startsWith("[") && rawLabel.endsWith("]")) {
      type = "rectangle";
      label = rawLabel.slice(1, -1).trim();
    }

    const color = colors[i % colors.length];
    elements.push({
      id,
      type,
      x: originX + col * gapX,
      y: originY + row * gapY,
      width: type === "diamond" ? 170 : 165,
      height: type === "diamond" ? 96 : type === "cylinder" ? 84 : 74,
      rotation: 0,
      strokeColor: color,
      backgroundColor: `${color}22`,
      fillStyle: "solid",
      strokeWidth: 2,
      strokeStyle: "solid",
      roughness: 0,
      opacity: 100,
      borderRadius: 12,
      seed: i * 31 + 7,
      text: label,
      fontFamily: "sans",
      fontSize: 13,
      fontWeight: "semibold",
      textAlign: "center",
    });
  });

  edges.forEach((edge, i) => {
    const fromEl = elements.find((e) => e.id === nodeIds.get(edge.from));
    const toEl = elements.find((e) => e.id === nodeIds.get(edge.to));
    if (!fromEl || !toEl) return;

    const fromIdx = nodeOrder.indexOf(edge.from);
    const toIdx = nodeOrder.indexOf(edge.to);
    const fromCol = fromIdx % cols;
    const fromRow = Math.floor(fromIdx / cols);
    const toCol = toIdx % cols;
    const toRow = Math.floor(toIdx / cols);

    const sameRowAdjacent = fromRow === toRow && Math.abs(toCol - fromCol) === 1;
    let startAnchor: "right" | "bottom" | "left" | "top" = "right";
    let endAnchor: "right" | "bottom" | "left" | "top" = "left";
    let route: "straight" | "curved" | "elbow" = "straight";

    if (fromRow < toRow) {
      startAnchor = "bottom";
      endAnchor = "top";
      route = "elbow";
    } else if (fromRow > toRow) {
      startAnchor = "top";
      endAnchor = "bottom";
      route = "elbow";
    } else if (toCol < fromCol) {
      startAnchor = "left";
      endAnchor = "right";
      route = "curved";
    } else if (!sameRowAdjacent) {
      startAnchor = "bottom";
      endAnchor = "bottom";
      route = "curved";
    }

    const ptOf = (el: BoardElement, anchor: "right" | "bottom" | "left" | "top") => {
      if (anchor === "right") return { x: el.x + el.width, y: el.y + el.height / 2 };
      if (anchor === "left") return { x: el.x, y: el.y + el.height / 2 };
      if (anchor === "bottom") return { x: el.x + el.width / 2, y: el.y + el.height };
      return { x: el.x + el.width / 2, y: el.y };
    };

    const sPt = ptOf(fromEl, startAnchor);
    const ePt = ptOf(toEl, endAnchor);

    elements.push({
      id: nanoid(8),
      type: "arrow",
      x: sPt.x,
      y: sPt.y,
      width: ePt.x - sPt.x,
      height: ePt.y - sPt.y,
      rotation: 0,
      points: [{ x: 0, y: 0 }, { x: ePt.x - sPt.x, y: ePt.y - sPt.y }],
      strokeColor: fromEl.strokeColor,
      backgroundColor: "transparent",
      fillStyle: "none",
      strokeWidth: 2,
      strokeStyle: "solid",
      roughness: 0,
      opacity: 100,
      borderRadius: 0,
      seed: i * 19 + 3,
      endArrowhead: "arrow",
      arrowRoute: route,
      text: edge.label,
      fontFamily: "mono",
      fontSize: 11,
      startBinding: { elementId: fromEl.id, anchor: startAnchor },
      endBinding: { elementId: toEl.id, anchor: endAnchor },
    });
  });

  return elements;
}
