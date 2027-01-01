export type ToolType =
  | "select"
  | "hand"
  | "rectangle"
  | "rounded-rect"
  | "diamond"
  | "ellipse"
  | "triangle"
  | "parallelogram"
  | "hexagon"
  | "star"
  | "cylinder"
  | "cloud"
  | "callout"
  | "frame"
  | "code"
  | "sticky"
  | "checklist"
  | "timeline"
  | "arrow"
  | "line"
  | "freedraw"
  | "highlighter"
  | "text"
  | "eraser"
  | "laser";

export type ShapeElementType =
  | "rectangle"
  | "rounded-rect"
  | "diamond"
  | "ellipse"
  | "triangle"
  | "parallelogram"
  | "hexagon"
  | "star"
  | "cylinder"
  | "cloud"
  | "callout"
  | "frame"
  | "code"
  | "sticky"
  | "checklist"
  | "timeline";

export type ElementType =
  | ShapeElementType
  | "arrow"
  | "line"
  | "freedraw"
  | "highlighter"
  | "text"
  | "image"
  | "icon";

export type StrokeStyle = "solid" | "dashed" | "dotted";
export type FillStyle = "solid" | "hachure" | "cross-hatch" | "none";
export type FontFamily = "sans" | "mono" | "hand";
export type FontWeight = "normal" | "semibold" | "bold";
export type TextAlign = "left" | "center" | "right";
export type Arrowhead = "none" | "arrow" | "triangle" | "dot" | "bar" | "diamond";
export type ArrowRoute = "straight" | "curved" | "elbow";
export type GridStyle = "dots" | "grid" | "lines" | "nested" | "none";
export type ThemeMode = "dark" | "light";

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export interface Binding {
  elementId: string;
  anchor: "top" | "right" | "bottom" | "left" | "center";
}

export interface BoardElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  strokeColor: string;
  backgroundColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  roughness: number; // 0 = clean vector, 1 = subtle sketch, 2 = hand-drawn
  opacity: number; // 0 - 100
  borderRadius: number;
  roundedCorners?: boolean;
  seed: number;
  locked?: boolean;
  groupId?: string | null;

  // Text / labels (supported on text, shapes, stickies, arrows, frames, icons)
  text?: string;
  fontSize?: number;
  fontFamily?: FontFamily;
  fontWeight?: FontWeight;
  fontStyle?: "normal" | "italic";
  textAlign?: TextAlign;
  textColor?: string;

  // Freehand / highlighter / line / arrow
  points?: Point[];
  startArrowhead?: Arrowhead;
  endArrowhead?: Arrowhead;
  arrowRoute?: ArrowRoute;
  startBinding?: Binding | null;
  endBinding?: Binding | null;

  // Image / SVG
  src?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  mimeType?: string;

  // Built-in vector icon
  iconName?: string;
  iconCategory?: string;
  iconColor?: string;

  // Code snippet card
  codeTitle?: string;
  codeLanguage?: string;

  // Interactive checklist
  checklistChecked?: boolean[];
  componentTitle?: string;
}

export interface BoardBookmark {
  id: string;
  title: string;
  content: string;
  kind: "text" | "url" | "markdown";
  color: string;
  createdAt: number;
}

export const CODE_LANGUAGE_OPTIONS = [
  "TypeScript",
  "JavaScript",
  "Python",
  "C",
  "C++",
  "Java",
  "C#",
  "Go",
  "Rust",
  "SQL",
  "Bash",
  "JSON",
  "YAML",
  "Plain text",
] as const;

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface ToolStyle {
  strokeColor: string;
  backgroundColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  roughness: number;
  opacity: number;
  borderRadius: number;
  roundedCorners: boolean;
  fontSize: number;
  fontFamily: FontFamily;
  fontWeight: FontWeight;
  textAlign: TextAlign;
  startArrowhead: Arrowhead;
  endArrowhead: Arrowhead;
  arrowRoute: ArrowRoute;
}

export interface BoardDocument {
  id: string;
  name: string;
  elements: BoardElement[];
  markdown: string;
  bookmarks?: BoardBookmark[];
  viewport: Viewport;
  gridStyle: GridStyle;
  snapToGrid: boolean;
  updatedAt: number;
}

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export interface LaserPoint {
  x: number;
  y: number;
  time: number;
}

export const SHAPE_TOOLS: ToolType[] = [
  "rectangle",
  "rounded-rect",
  "diamond",
  "ellipse",
  "triangle",
  "parallelogram",
  "hexagon",
  "star",
  "cylinder",
  "cloud",
  "callout",
  "frame",
  "code",
  "sticky",
  "checklist",
  "timeline",
];

export const STROKE_PALETTE = [
  "#e4e8f7", // crisp chalk (adapts in light mode)
  "#18181b", // obsidian
  "#7c3aed", // electric violet
  "#38bdf8", // cyan sky
  "#10b981", // emerald
  "#f59e0b", // amber
  "#ef4444", // coral red
  "#ec4899", // neon pink
  "#6366f1", // indigo
  "#94a3b8", // slate
];

export const FILL_PALETTE = [
  "transparent",
  "#141625",
  "#ede9fe",
  "#e0f2fe",
  "#d1fae5",
  "#fef3c7",
  "#fee2e2",
  "#fce7f3",
  "#312e81",
  "#0c4a6e",
  "#064e3b",
  "#78350f",
  "#7f1d1d",
];

export const STICKY_COLORS = [
  "#fef08a", // yellow
  "#bbf7d0", // mint
  "#bfdbfe", // sky
  "#fbcfe8", // rose
  "#ddd6fe", // lavender
  "#fed7aa", // peach
];

export const HIGHLIGHTER_COLORS = [
  "#facc15", // yellow
  "#4ade80", // green
  "#38bdf8", // blue
  "#f472b6", // pink
  "#fb923c", // orange
  "#a78bfa", // violet
];
