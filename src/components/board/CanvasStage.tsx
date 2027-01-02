"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { nanoid } from "nanoid";
import type {
  BoardElement,
  BoundingBox,
  LaserPoint,
  Point,
  ToolType,
} from "@/types/board";
import { CODE_LANGUAGE_OPTIONS, HIGHLIGHTER_COLORS, SHAPE_TOOLS, STICKY_COLORS } from "@/types/board";
import { useBoardStore } from "@/store/useBoardStore";
import {
  boxesIntersect,
  findAlignmentSnap,
  findClosestAnchor,
  getArrowPoints,
  getElementBox,
  getSelectionBox,
  isBindableShape,
  hitTestElement,
  hitTestHandle,
  screenToWorld,
  snapValue,
  worldToScreen,
  type AlignmentSnap,
  type ResizeHandle,
} from "@/lib/geometry";
import {
  drawElement,
  drawGrid,
  drawLaserTrail,
  drawSelectionOverlay,
  getChecklistItemIndexAtPoint,
} from "@/lib/renderer";
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Copy,
  Group,
  Lock,
  Trash2,
  Type,
  Ungroup,
  Unlock,
} from "lucide-react";

type DragMode =
  | { kind: "none" }
  | { kind: "pan"; startScreen: Point; startVp: { x: number; y: number } }
  | {
      kind: "move";
      startWorld: Point;
      startBox: BoundingBox;
      ids: string[];
      moved: boolean;
      appliedDx: number;
      appliedDy: number;
      alignment: AlignmentSnap;
    }
  | {
      kind: "resize";
      handle: ResizeHandle;
      startWorld: Point;
      origBox: BoundingBox;
      origEl: BoardElement;
      origElements: BoardElement[];
    }
  | { kind: "create"; id: string; startWorld: Point; type: ToolType }
  | { kind: "freedraw"; id: string; origin: Point }
  | { kind: "marquee"; startWorld: Point; currentWorld: Point }
  | { kind: "erase" }
  | { kind: "laser" };

interface ContextMenuState {
  x: number;
  y: number;
  elementId: string | null;
}

function centerTextareaVertically(textarea: HTMLTextAreaElement) {
  const editorHeight = textarea.style.height;
  const boxHeight = textarea.clientHeight;
  textarea.style.paddingTop = "0px";
  textarea.style.height = "auto";
  const contentHeight = textarea.scrollHeight;
  textarea.style.height = editorHeight;
  textarea.style.paddingTop = `${Math.max(0, (boxHeight - contentHeight) / 2)}px`;
}

export function insertImageFile(
  file: File,
  worldPos: Point,
  addElement: (el: BoardElement, select?: boolean) => void
) {
  const reader = new FileReader();
  reader.onload = () => {
    const src = typeof reader.result === "string" ? reader.result : "";
    if (!src) return;
    const img = new Image();
    img.onload = () => {
      const maxDim = 420;
      let w = img.naturalWidth || 240;
      let h = img.naturalHeight || 180;
      if (w > maxDim || h > maxDim) {
        const ratio = Math.min(maxDim / w, maxDim / h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }
      addElement(
        {
          id: nanoid(8),
          type: "image",
          x: worldPos.x - w / 2,
          y: worldPos.y - h / 2,
          width: w,
          height: h,
          rotation: 0,
          strokeColor: "#6366f1",
          backgroundColor: "transparent",
          fillStyle: "none",
          strokeWidth: 0,
          strokeStyle: "solid",
          roughness: 0,
          opacity: 100,
          borderRadius: 8,
          seed: Math.floor(Math.random() * 10000),
          src,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
          mimeType: file.type,
        },
        true
      );
    };
    img.onerror = () => {
      // Fallback for SVG with missing intrinsic dimensions
      addElement(
        {
          id: nanoid(8),
          type: "image",
          x: worldPos.x - 120,
          y: worldPos.y - 120,
          width: 240,
          height: 240,
          rotation: 0,
          strokeColor: "#6366f1",
          backgroundColor: "transparent",
          fillStyle: "none",
          strokeWidth: 0,
          strokeStyle: "solid",
          roughness: 0,
          opacity: 100,
          borderRadius: 8,
          seed: Math.floor(Math.random() * 10000),
          src,
          mimeType: file.type,
        },
        true
      );
    };
    img.src = src;
  };
  reader.readAsDataURL(file);
}

export function CanvasStage({ spacePressed }: { spacePressed: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const codeTitleInputRef = useRef<HTMLInputElement | null>(null);
  const componentTitleInputRef = useRef<HTMLInputElement | null>(null);

  const dragRef = useRef<DragMode>({ kind: "none" });
  const erasingSetRef = useRef<Set<string>>(new Set());
  const laserPointsRef = useRef<LaserPoint[]>([]);
  const hoverTargetIdRef = useRef<string | null>(null);
  const hoverAnchorRef = useRef<{ point: Point; binding: { elementId: string; anchor: "top" | "right" | "bottom" | "left" | "center" } } | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingEmptyTextIdRef = useRef<string | null>(null);
  const preserveEmptyTextOnBlurRef = useRef<string | null>(null);

  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [cursorStyle, setCursorStyle] = useState<string>("default");
  const [editingCodeTitleId, setEditingCodeTitleId] = useState<string | null>(null);
  const [editingComponentTitleId, setEditingComponentTitleId] = useState<string | null>(null);
  const [renderTick, setRenderTick] = useState(0);
  const [marquee, setMarquee] = useState<BoundingBox | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [alignmentGuides, setAlignmentGuides] = useState<AlignmentSnap | null>(null);

  const theme = useBoardStore((s) => s.theme);
  const activeTool = useBoardStore((s) => s.activeTool);
  const setActiveTool = useBoardStore((s) => s.setActiveTool);
  const selectedIds = useBoardStore((s) => s.selectedIds);
  const setSelectedIds = useBoardStore((s) => s.setSelectedIds);
  const editingId = useBoardStore((s) => s.editingId);
  const setEditingId = useBoardStore((s) => s.setEditingId);
  const toolStyle = useBoardStore((s) => s.toolStyle);
  const boards = useBoardStore((s) => s.boards);
  const activeBoardId = useBoardStore((s) => s.activeBoardId);
  const setViewport = useBoardStore((s) => s.setViewport);
  const setElements = useBoardStore((s) => s.setElements);
  const addElement = useBoardStore((s) => s.addElement);
  const updateElement = useBoardStore((s) => s.updateElement);
  const moveElementsBy = useBoardStore((s) => s.moveElementsBy);
  const commitHistory = useBoardStore((s) => s.commitHistory);
  const deleteElements = useBoardStore((s) => s.deleteElements);
  const deleteSelected = useBoardStore((s) => s.deleteSelected);
  const duplicateSelected = useBoardStore((s) => s.duplicateSelected);
  const bringToFront = useBoardStore((s) => s.bringToFront);
  const sendToBack = useBoardStore((s) => s.sendToBack);
  const toggleLockSelected = useBoardStore((s) => s.toggleLockSelected);
  const groupSelected = useBoardStore((s) => s.groupSelected);
  const ungroupSelected = useBoardStore((s) => s.ungroupSelected);

  const board = boards.find((b) => b.id === activeBoardId) || boards[0];
  const { elements, viewport, gridStyle, snapToGrid } = board;

  const scheduleRedraw = useCallback(() => {
    setRenderTick((t) => (t + 1) % 1000000);
  }, []);

  // Main render function
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();
    const cw = Math.max(1, Math.floor(rect.width));
    const ch = Math.max(1, Math.floor(rect.height));
    if (canvas.width !== Math.floor(cw * dpr) || canvas.height !== Math.floor(ch * dpr)) {
      canvas.width = Math.floor(cw * dpr);
      canvas.height = Math.floor(ch * dpr);
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background fill
    ctx.fillStyle = theme === "dark" ? "#000000" : "#f4f1e8";
    ctx.fillRect(0, 0, cw, ch);

    // Grid
    drawGrid(ctx, cw, ch, viewport, gridStyle, theme);

    // World transform
    ctx.save();
    ctx.translate(viewport.x, viewport.y);
    ctx.scale(viewport.zoom, viewport.zoom);

    const erasing = erasingSetRef.current;
    for (const el of elements) {
      drawElement(ctx, el, theme, {
        erasing: erasing.has(el.id),
        editingId,
        onImageLoad: scheduleRedraw,
      });
    }

    // Selection overlay
    const selected = elements.filter((el) => selectedIds.includes(el.id));
    const selBox = getSelectionBox(selected);
    drawSelectionOverlay(
      ctx,
      selected,
      selBox,
      viewport,
      theme,
      marquee,
      hoverAnchorRef.current,
      hoverTargetIdRef.current,
      elements
    );

    if (alignmentGuides && (alignmentGuides.x !== null || alignmentGuides.y !== null)) {
      ctx.save();
      ctx.strokeStyle = theme === "dark" ? "rgba(161, 167, 176, 0.58)" : "rgba(102, 106, 114, 0.52)";
      ctx.lineWidth = 1 / viewport.zoom;
      ctx.setLineDash([6 / viewport.zoom, 4 / viewport.zoom]);
      if (alignmentGuides.x !== null) {
        ctx.beginPath();
        ctx.moveTo(alignmentGuides.x, -viewport.y / viewport.zoom);
        ctx.lineTo(alignmentGuides.x, (ch - viewport.y) / viewport.zoom);
        ctx.stroke();
      }
      if (alignmentGuides.y !== null) {
        ctx.beginPath();
        ctx.moveTo(-viewport.x / viewport.zoom, alignmentGuides.y);
        ctx.lineTo((cw - viewport.x) / viewport.zoom, alignmentGuides.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Laser trail
    if (laserPointsRef.current.length > 0) {
      drawLaserTrail(ctx, laserPointsRef.current, Date.now(), viewport.zoom);
    }

    ctx.restore();
    ctx.restore();
  }, [elements, viewport, gridStyle, theme, selectedIds, editingId, marquee, alignmentGuides, scheduleRedraw]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas, renderTick]);

  useEffect(() => {
    const resizingArrowEndpoint =
      dragRef.current.kind === "resize" &&
      (dragRef.current.handle === "start" || dragRef.current.handle === "end");
    if (activeTool !== "arrow" && activeTool !== "line" && !resizingArrowEndpoint) {
      if (hoverAnchorRef.current || hoverTargetIdRef.current) {
        hoverAnchorRef.current = null;
        hoverTargetIdRef.current = null;
        scheduleRedraw();
      }
    }
  }, [activeTool, scheduleRedraw]);

  // Resize observer
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => renderCanvas());
    ro.observe(container);
    return () => ro.disconnect();
  }, [renderCanvas]);

  // Animate laser pointer fadeout
  useEffect(() => {
    const loop = () => {
      const now = Date.now();
      if (laserPointsRef.current.length > 0) {
        laserPointsRef.current = laserPointsRef.current.filter((p) => now - p.time < 900);
        renderCanvas();
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [renderCanvas]);

  // Focus textarea whenever editingId activates
  useEffect(() => {
    if (editingId) {
      requestAnimationFrame(() => {
        textareaRef.current?.focus();
        textareaRef.current?.select();
      });
    }
  }, [editingId]);

  useEffect(() => {
    if (editingCodeTitleId) {
      requestAnimationFrame(() => {
        codeTitleInputRef.current?.focus();
        codeTitleInputRef.current?.select();
      });
    }
  }, [editingCodeTitleId]);

  useEffect(() => {
    if (editingComponentTitleId) {
      requestAnimationFrame(() => {
        componentTitleInputRef.current?.focus();
        componentTitleInputRef.current?.select();
      });
    }
  }, [editingComponentTitleId]);

  // Paste image / SVG from clipboard
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (editingId) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            const rect = containerRef.current?.getBoundingClientRect();
            const center = rect
              ? screenToWorld(rect.width / 2, rect.height / 2, viewport)
              : { x: 400, y: 300 };
            insertImageFile(file, center, addElement);
            return;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [editingId, viewport, addElement]);

  const finishTextEditing = useCallback(() => {
    if (!editingId) return;
    const el = elements.find((e) => e.id === editingId);
    const val = textareaRef.current?.value ?? "";
    if (el) {
      const trimmed = val.trimEnd();
      if (el.type === "text" && !trimmed) {
        if (el.text) {
          deleteElements([el.id]);
        } else {
          pendingEmptyTextIdRef.current = el.id;
        }
      } else {
        if (pendingEmptyTextIdRef.current === el.id) {
          pendingEmptyTextIdRef.current = null;
          preserveEmptyTextOnBlurRef.current = null;
        }
        // Auto-expand standalone text box height/width
        if (el.type === "text") {
          const lines = (trimmed || " ").split("\n");
          const fs = el.fontSize || 20;
          const maxLen = Math.max(...lines.map((l) => l.length));
          updateElement(el.id, {
            text: trimmed,
            width: Math.max(80, maxLen * fs * 0.62 + 16),
            height: Math.max(fs * 1.5, lines.length * fs * 1.32 + 8),
          });
        } else {
          updateElement(el.id, { text: trimmed });
        }
      }
    }
    setEditingId(null);
  }, [editingId, elements, deleteElements, updateElement, setEditingId]);

  const discardPendingEmptyText = useCallback((id: string) => {
    if (pendingEmptyTextIdRef.current !== id) return;
    pendingEmptyTextIdRef.current = null;
    if (preserveEmptyTextOnBlurRef.current === id) preserveEmptyTextOnBlurRef.current = null;
    deleteElements([id]);
    setSelectedIds(useBoardStore.getState().selectedIds.filter((selectedId) => selectedId !== id));
  }, [deleteElements, setSelectedIds]);

  const handleTextEditorBlur = useCallback(() => {
    const id = editingId;
    const isEmptyText = elements.some((el) => el.id === id && el.type === "text") &&
      !(textareaRef.current?.value.trim());
    finishTextEditing();
    if (!id || !isEmptyText) return;

    requestAnimationFrame(() => {
      if (preserveEmptyTextOnBlurRef.current === id) {
        preserveEmptyTextOnBlurRef.current = null;
        return;
      }
      discardPendingEmptyText(id);
    });
  }, [editingId, elements, finishTextEditing, discardPendingEmptyText]);

  const getLocalScreen = (e: React.PointerEvent | React.WheelEvent | React.DragEvent): Point => {
    const rect = containerRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const expandGroupIds = (initialIds: string[]): string[] => {
    const groups = new Set<string>();
    for (const id of initialIds) {
      const el = elements.find((e) => e.id === id);
      if (el?.groupId) groups.add(el.groupId);
    }
    if (groups.size === 0) return initialIds;
    const set = new Set(initialIds);
    for (const el of elements) {
      if (el.groupId && groups.has(el.groupId)) set.add(el.id);
    }
    return Array.from(set);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setContextMenu(null);
    if (e.button === 2) return; // right click handled separately
    if (editingId) finishTextEditing();

    e.currentTarget.setPointerCapture(e.pointerId);
    const sp = getLocalScreen(e);
    const wp = screenToWorld(sp.x, sp.y, viewport);
    const tool = spacePressed || e.button === 1 ? "hand" : activeTool;

    const pendingEmptyTextId = pendingEmptyTextIdRef.current;
    if (pendingEmptyTextId) {
      const pendingText = elements.find((el) => el.id === pendingEmptyTextId);
      if (pendingText) {
        const handle = hitTestHandle(pendingText, getSelectionBox([pendingText]), wp, viewport.zoom);
        if (handle) {
          preserveEmptyTextOnBlurRef.current = pendingEmptyTextId;
        } else {
          const box = getElementBox(pendingText);
          const inside =
            wp.x >= box.minX &&
            wp.x <= box.maxX &&
            wp.y >= box.minY &&
            wp.y <= box.maxY;
          if (inside) {
            preserveEmptyTextOnBlurRef.current = null;
            setSelectedIds([pendingEmptyTextId]);
            setEditingId(pendingEmptyTextId);
            return;
          }
        }
        if (!handle && editingId === pendingEmptyTextId) {
          requestAnimationFrame(() => {
            if (preserveEmptyTextOnBlurRef.current !== pendingEmptyTextId) {
              discardPendingEmptyText(pendingEmptyTextId);
            }
          });
          return;
        }
        if (!handle) {
          discardPendingEmptyText(pendingEmptyTextId);
          return;
        }
      } else {
        pendingEmptyTextIdRef.current = null;
      }
    }

    if (tool === "hand") {
      dragRef.current = { kind: "pan", startScreen: sp, startVp: { x: viewport.x, y: viewport.y } };
      setCursorStyle("grabbing");
      return;
    }

    if (tool === "laser") {
      dragRef.current = { kind: "laser" };
      laserPointsRef.current.push({ x: wp.x, y: wp.y, time: Date.now() });
      return;
    }

    if (tool === "eraser") {
      dragRef.current = { kind: "erase" };
      erasingSetRef.current.clear();
      const hit = [...elements].reverse().find((el) => !el.locked && hitTestElement(el, wp, 10 / viewport.zoom));
      if (hit) erasingSetRef.current.add(hit.id);
      scheduleRedraw();
      return;
    }

    if (tool === "text") {
      const id = nanoid(8);
      const sx = snapValue(wp.x, snapToGrid);
      const sy = snapValue(wp.y, snapToGrid);
      addElement(
        {
          id,
          type: "text",
          x: sx,
          y: sy,
          width: 220,
          height: Math.max(36, toolStyle.fontSize * 1.5),
          rotation: 0,
          strokeColor: toolStyle.strokeColor,
          backgroundColor: "transparent",
          fillStyle: "none",
          strokeWidth: 0,
          strokeStyle: "solid",
          roughness: 0,
          opacity: toolStyle.opacity,
          borderRadius: 0,
          seed: Math.floor(Math.random() * 10000),
          text: "",
          fontSize: toolStyle.fontSize,
          fontFamily: toolStyle.fontFamily,
          fontWeight: toolStyle.fontWeight,
          textAlign: "left",
        },
        true
      );
      setEditingId(id);
      setActiveTool("select");
      return;
    }

    if (tool === "freedraw" || tool === "highlighter") {
      const id = nanoid(8);
      const isHL = tool === "highlighter";
      const hlColor = HIGHLIGHTER_COLORS.includes(toolStyle.strokeColor)
        ? toolStyle.strokeColor
        : "#facc15";
      addElement(
        {
          id,
          type: isHL ? "highlighter" : "freedraw",
          x: wp.x,
          y: wp.y,
          width: 1,
          height: 1,
          rotation: 0,
          strokeColor: isHL ? hlColor : toolStyle.strokeColor,
          backgroundColor: "transparent",
          fillStyle: "none",
          strokeWidth: isHL ? Math.max(18, toolStyle.strokeWidth * 5) : Math.max(2, toolStyle.strokeWidth),
          strokeStyle: "solid",
          roughness: 0,
          opacity: toolStyle.opacity,
          borderRadius: 0,
          seed: Math.floor(Math.random() * 10000),
          points: [{ x: 0, y: 0, pressure: e.pressure || 0.5 }],
        },
        false
      );
      dragRef.current = { kind: "freedraw", id, origin: wp };
      return;
    }

    if (tool === "arrow" || tool === "line") {
      const id = nanoid(8);
      const snappedAnchor = findClosestAnchor(wp, elements, new Set(), 26 / viewport.zoom);
      const baseStart = {
        x: snapValue(wp.x, snapToGrid),
        y: snapValue(wp.y, snapToGrid),
      };
      const startAlignment = snappedAnchor
        ? null
        : findAlignmentSnap(
            { minX: baseStart.x, minY: baseStart.y, maxX: baseStart.x, maxY: baseStart.y, width: 0, height: 0, cx: baseStart.x, cy: baseStart.y },
            elements,
            new Set(),
            4 / viewport.zoom
          );
      const startPt = snappedAnchor
        ? snappedAnchor.point
        : {
            x: baseStart.x + (startAlignment?.dx ?? 0),
            y: baseStart.y + (startAlignment?.dy ?? 0),
          };
      setAlignmentGuides(startAlignment);
      addElement(
        {
          id,
          type: tool,
          x: startPt.x,
          y: startPt.y,
          width: 0,
          height: 0,
          rotation: 0,
          strokeColor: toolStyle.strokeColor,
          backgroundColor: "transparent",
          fillStyle: "none",
          strokeWidth: toolStyle.strokeWidth,
          strokeStyle: toolStyle.strokeStyle,
          roughness: toolStyle.roughness,
          opacity: toolStyle.opacity,
          borderRadius: 0,
          seed: Math.floor(Math.random() * 10000),
          points: [{ x: 0, y: 0 }, { x: 0, y: 0 }],
          startArrowhead: tool === "arrow" ? toolStyle.startArrowhead : "none",
          endArrowhead: tool === "arrow" ? toolStyle.endArrowhead : "none",
          arrowRoute: toolStyle.arrowRoute,
          startBinding: snappedAnchor?.binding || null,
          endBinding: null,
        },
        false
      );
      dragRef.current = { kind: "create", id, startWorld: startPt, type: tool };
      return;
    }

    if (SHAPE_TOOLS.includes(tool)) {
      const id = nanoid(8);
      const baseX = snapValue(wp.x, snapToGrid);
      const baseY = snapValue(wp.y, snapToGrid);
      const startAlignment = findAlignmentSnap(
        { minX: baseX, minY: baseY, maxX: baseX, maxY: baseY, width: 0, height: 0, cx: baseX, cy: baseY },
        elements,
        new Set(),
        4 / viewport.zoom
      );
      const sx = baseX + startAlignment.dx;
      const sy = baseY + startAlignment.dy;
      setAlignmentGuides(startAlignment);
      const isSticky = tool === "sticky";
      const isFrame = tool === "frame";
      const isCode = tool === "code";
      const isChecklist = tool === "checklist";
      const isTimeline = tool === "timeline";
      const bg = isSticky
        ? STICKY_COLORS.includes(toolStyle.backgroundColor)
          ? toolStyle.backgroundColor
          : "#fef08a"
        : isFrame
          ? "rgba(99, 102, 241, 0.04)"
          : isChecklist || isTimeline
            ? "transparent"
            : toolStyle.backgroundColor;
      addElement(
        {
          id,
          type: tool as BoardElement["type"],
          x: sx,
          y: sy,
          width: isSticky ? 180 : 1,
          height: isSticky ? 130 : 1,
          rotation: 0,
          strokeColor: isSticky
            ? "#ca8a04"
            : isFrame
              ? "#6366f1"
              : isChecklist
                ? "#d97706"
                : isTimeline
                  ? "#2563eb"
                  : toolStyle.strokeColor,
          backgroundColor: bg,
          fillStyle: isChecklist || isTimeline ? "solid" : toolStyle.fillStyle,
          strokeWidth: isFrame || isChecklist || isTimeline ? 1.5 : toolStyle.strokeWidth,
          strokeStyle: isFrame ? "dashed" : isChecklist || isTimeline ? "solid" : toolStyle.strokeStyle,
          roughness: isSticky || isFrame || isChecklist || isTimeline ? 0 : toolStyle.roughness,
          opacity: toolStyle.opacity,
          borderRadius: toolStyle.borderRadius,
          roundedCorners: tool === "rectangle" ? toolStyle.roundedCorners : undefined,
          seed: Math.floor(Math.random() * 10000),
          text: isFrame
            ? "Section Frame"
            : isChecklist
              ? "Define goals\nPrepare examples\nReview takeaways"
              : isTimeline
                ? "Q1 | Plan\nQ2 | Build\nQ3 | Test\nQ4 | Launch"
                : "",
          componentTitle: isChecklist
            ? "Checklist"
            : isTimeline
              ? "Timeline"
              : undefined,
          checklistChecked: isChecklist ? [false, false, false] : undefined,
          codeTitle: isCode ? "New snippet" : undefined,
          codeLanguage: isCode ? "TypeScript" : undefined,
          textColor: isSticky ? "#18181b" : undefined,
          fontSize: isSticky ? 18 : isFrame ? 12 : isCode ? 13 : isChecklist || isTimeline ? 13 : toolStyle.fontSize,
          fontFamily: isSticky ? "hand" : isFrame || isCode || isChecklist || isTimeline ? "mono" : toolStyle.fontFamily,
          fontWeight: toolStyle.fontWeight,
          textAlign: isCode ? "left" : toolStyle.textAlign,
        },
        false
      );
      dragRef.current = { kind: "create", id, startWorld: { x: sx, y: sy }, type: tool };
      return;
    }

    if (tool === "select") {
      const topHit = [...elements].reverse().find((el) => hitTestElement(el, wp, 8 / viewport.zoom));
      if (topHit?.type === "checklist" && !topHit.locked) {
        const checklist = topHit;
        const itemIndex = getChecklistItemIndexAtPoint(checklist, wp);
        if (itemIndex !== null) {
          const itemCount = (checklist.text || "").split("\n").length;
          const checked = Array.from({ length: itemCount }, (_, index) => checklist.checklistChecked?.[index] ?? false);
          checked[itemIndex] = !checked[itemIndex];
          commitHistory();
          updateElement(checklist.id, { checklistChecked: checked });
          setSelectedIds([checklist.id]);
          return;
        }
      }
    }

    // SELECT TOOL
    const selected = elements.filter((el) => selectedIds.includes(el.id));
    const singleSelected = selected.length === 1 ? selected[0] : null;
    const selBox = getSelectionBox(selected);

    // Check resize/rotate/endpoint handle first
    if (singleSelected && !singleSelected.locked) {
      const h = hitTestHandle(singleSelected, selBox, wp, viewport.zoom);
      if (h && selBox) {
        commitHistory();
        dragRef.current = {
          kind: "resize",
          handle: h,
          startWorld: wp,
          origBox: selBox,
          origEl: structuredClone(singleSelected),
          origElements: selected.map((el) => structuredClone(el)),
        };
        return;
      }
    }

    // Hit test elements top-to-bottom
    const hit = [...elements].reverse().find((el) => hitTestElement(el, wp, 8 / viewport.zoom));
    if (hit) {
      let nextSelected = selectedIds;
      if (e.shiftKey) {
        if (selectedIds.includes(hit.id)) {
          nextSelected = selectedIds.filter((id) => id !== hit.id);
        } else {
          nextSelected = expandGroupIds([...selectedIds, hit.id]);
        }
      } else if (!selectedIds.includes(hit.id)) {
        nextSelected = expandGroupIds([hit.id]);
      }
      setSelectedIds(nextSelected);
      if (!hit.locked) {
        commitHistory();
        const movableIds = nextSelected.filter((id) => !elements.find((el) => el.id === id)?.locked);
        const startBox = getSelectionBox(elements.filter((el) => movableIds.includes(el.id)));
        if (startBox) {
          dragRef.current = {
            kind: "move",
            startWorld: wp,
            startBox,
            ids: movableIds,
            moved: false,
            appliedDx: 0,
            appliedDy: 0,
            alignment: { dx: 0, dy: 0, x: null, y: null },
          };
        }
      }
      return;
    }

    // Empty canvas click → start marquee
    if (!e.shiftKey) setSelectedIds([]);
    dragRef.current = { kind: "marquee", startWorld: wp, currentWorld: wp };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sp = getLocalScreen(e);
    const wp = screenToWorld(sp.x, sp.y, viewport);
    const drag = dragRef.current;

    const connecting =
      activeTool === "arrow" ||
      activeTool === "line" ||
      (drag.kind === "resize" && (drag.handle === "start" || drag.handle === "end"));
    if (connecting) {
      const exclude =
        drag.kind === "create"
          ? new Set([drag.id])
          : drag.kind === "resize"
            ? new Set([drag.origEl.id])
            : new Set<string>();
      const found = findClosestAnchor(wp, elements, exclude, 26 / viewport.zoom);
      hoverAnchorRef.current = found;
      const target = [...elements]
        .reverse()
        .find(
          (el) =>
            !exclude.has(el.id) &&
            isBindableShape(el) &&
            hitTestElement(el, wp, 10 / viewport.zoom)
        );
      hoverTargetIdRef.current = found?.binding.elementId ?? target?.id ?? null;
    } else {
      hoverAnchorRef.current = null;
      hoverTargetIdRef.current = null;
    }

    if (drag.kind === "pan") {
      setViewport({
        x: drag.startVp.x + (sp.x - drag.startScreen.x),
        y: drag.startVp.y + (sp.y - drag.startScreen.y),
      });
      return;
    }

    if (drag.kind === "laser") {
      laserPointsRef.current.push({ x: wp.x, y: wp.y, time: Date.now() });
      return;
    }

    if (drag.kind === "erase") {
      const hit = [...elements].reverse().find((el) => !el.locked && hitTestElement(el, wp, 12 / viewport.zoom));
      if (hit) {
        erasingSetRef.current.add(hit.id);
        scheduleRedraw();
      }
      return;
    }

    if (drag.kind === "freedraw") {
      const dx = wp.x - drag.origin.x;
      const dy = wp.y - drag.origin.y;
      setElements((all) =>
        all.map((el) =>
          el.id === drag.id
            ? { ...el, points: [...(el.points || []), { x: dx, y: dy, pressure: e.pressure || 0.5 }] }
            : el
        )
      );
      return;
    }

    if (drag.kind === "create") {
      if (drag.type === "arrow" || drag.type === "line") {
        const found = findClosestAnchor(wp, elements, new Set([drag.id]), 26 / viewport.zoom);
        hoverAnchorRef.current = found;
        const baseEnd = { x: snapValue(wp.x, snapToGrid), y: snapValue(wp.y, snapToGrid) };
        const endAlignment = found
          ? null
          : findAlignmentSnap(
              { minX: baseEnd.x, minY: baseEnd.y, maxX: baseEnd.x, maxY: baseEnd.y, width: 0, height: 0, cx: baseEnd.x, cy: baseEnd.y },
              elements,
              new Set([drag.id]),
              4 / viewport.zoom
            );
        const endPt = found
          ? found.point
          : {
              x: baseEnd.x + (endAlignment?.dx ?? 0),
              y: baseEnd.y + (endAlignment?.dy ?? 0),
            };
        setAlignmentGuides(endAlignment);
        updateElement(drag.id, {
          width: endPt.x - drag.startWorld.x,
          height: endPt.y - drag.startWorld.y,
          points: [
            { x: 0, y: 0 },
            { x: endPt.x - drag.startWorld.x, y: endPt.y - drag.startWorld.y },
          ],
          endBinding: found?.binding || null,
        });
      } else {
        const ex = snapValue(wp.x, snapToGrid);
        const ey = snapValue(wp.y, snapToGrid);
        let w = ex - drag.startWorld.x;
        let h = ey - drag.startWorld.y;
        if (e.shiftKey) {
          const s = Math.max(Math.abs(w), Math.abs(h));
          w = w < 0 ? -s : s;
          h = h < 0 ? -s : s;
        }
        const left = Math.min(drag.startWorld.x, drag.startWorld.x + w);
        const top = Math.min(drag.startWorld.y, drag.startWorld.y + h);
        const right = Math.max(drag.startWorld.x, drag.startWorld.x + w);
        const bottom = Math.max(drag.startWorld.y, drag.startWorld.y + h);
        const movingBox: BoundingBox = {
          minX: left,
          minY: top,
          maxX: right,
          maxY: bottom,
          width: right - left,
          height: bottom - top,
          cx: (left + right) / 2,
          cy: (top + bottom) / 2,
        };
        const alignment = findAlignmentSnap(movingBox, elements, new Set([drag.id]), 4 / viewport.zoom);
        setAlignmentGuides(alignment);
        updateElement(drag.id, {
          x: left + alignment.dx,
          y: top + alignment.dy,
          width: Math.abs(w),
          height: Math.abs(h),
        });
      }
      return;
    }

    if (drag.kind === "move") {
      const rawDx = wp.x - drag.startWorld.x;
      const rawDy = wp.y - drag.startWorld.y;
      if (rawDx !== 0 || rawDy !== 0 || drag.appliedDx !== 0 || drag.appliedDy !== 0) {
        drag.moved ||= rawDx !== 0 || rawDy !== 0;
        const proposedBox: BoundingBox = {
          ...drag.startBox,
          minX: drag.startBox.minX + rawDx,
          maxX: drag.startBox.maxX + rawDx,
          cx: drag.startBox.cx + rawDx,
          minY: drag.startBox.minY + rawDy,
          maxY: drag.startBox.maxY + rawDy,
          cy: drag.startBox.cy + rawDy,
        };
        const alignment = findAlignmentSnap(proposedBox, elements, new Set(drag.ids), 4 / viewport.zoom);
        const nextDx = rawDx + alignment.dx;
        const nextDy = rawDy + alignment.dy;
        setAlignmentGuides(alignment);
        moveElementsBy(drag.ids, nextDx - drag.appliedDx, nextDy - drag.appliedDy);
        drag.appliedDx = nextDx;
        drag.appliedDy = nextDy;
        drag.alignment = alignment;
      }
      return;
    }

    if (drag.kind === "resize") {
      const { handle, origEl, origBox } = drag;
      if (handle === "start" || handle === "end") {
        const found = findClosestAnchor(wp, elements, new Set([origEl.id]), 26 / viewport.zoom);
        hoverAnchorRef.current = found;
        const targetPt = found
          ? found.point
          : { x: snapValue(wp.x, snapToGrid), y: snapValue(wp.y, snapToGrid) };
        const { start, end } = getArrowPoints(origEl);
        const newStart = handle === "start" ? targetPt : start;
        const newEnd = handle === "end" ? targetPt : end;
        updateElement(origEl.id, {
          x: newStart.x,
          y: newStart.y,
          width: newEnd.x - newStart.x,
          height: newEnd.y - newStart.y,
          points: [
            { x: 0, y: 0 },
            { x: newEnd.x - newStart.x, y: newEnd.y - newStart.y },
          ],
          startBinding: handle === "start" ? found?.binding || null : origEl.startBinding,
          endBinding: handle === "end" ? found?.binding || null : origEl.endBinding,
        });
        return;
      }

      if (handle === "rotate") {
        const ang = Math.atan2(wp.y - origBox.cy, wp.x - origBox.cx) + Math.PI / 2;
        const snapped = e.shiftKey ? Math.round(ang / (Math.PI / 12)) * (Math.PI / 12) : ang;
        updateElement(origEl.id, { rotation: snapped });
        return;
      }

      // 8-way box resize
      let minX = origBox.minX;
      let minY = origBox.minY;
      let maxX = origBox.maxX;
      let maxY = origBox.maxY;
      const sx = snapValue(wp.x, snapToGrid);
      const sy = snapValue(wp.y, snapToGrid);
      if (handle.includes("w")) minX = Math.min(maxX - 18, sx);
      if (handle.includes("e")) maxX = Math.max(minX + 18, sx);
      if (handle.includes("n")) minY = Math.min(maxY - 18, sy);
      if (handle.includes("s")) maxY = Math.max(minY + 18, sy);

      const newW = Math.max(18, maxX - minX);
      const newH = Math.max(18, maxY - minY);
      if (origEl.type === "freedraw" || origEl.type === "highlighter") {
        const scaleX = newW / Math.max(1, origBox.width);
        const scaleY = newH / Math.max(1, origBox.height);
        const newPts = (origEl.points || []).map((p) => ({
          ...p,
          x: (origEl.x + p.x - origBox.minX) * scaleX,
          y: (origEl.y + p.y - origBox.minY) * scaleY,
        }));
        updateElement(origEl.id, { x: minX, y: minY, width: newW, height: newH, points: newPts });
      } else {
        updateElement(origEl.id, { x: minX, y: minY, width: newW, height: newH });
      }
      return;
    }

    if (drag.kind === "marquee") {
      drag.currentWorld = wp;
      setMarquee({
        minX: Math.min(drag.startWorld.x, wp.x),
        minY: Math.min(drag.startWorld.y, wp.y),
        maxX: Math.max(drag.startWorld.x, wp.x),
        maxY: Math.max(drag.startWorld.y, wp.y),
        width: Math.abs(wp.x - drag.startWorld.x),
        height: Math.abs(wp.y - drag.startWorld.y),
        cx: (drag.startWorld.x + wp.x) / 2,
        cy: (drag.startWorld.y + wp.y) / 2,
      });
      return;
    }

    // Update hover cursor when idle
    if (spacePressed || activeTool === "hand") {
      setCursorStyle("grab");
    } else if (activeTool === "eraser") {
      setCursorStyle("cell");
    } else if (activeTool === "text") {
      setCursorStyle("text");
    } else if (activeTool === "select") {
      const selected = elements.filter((el) => selectedIds.includes(el.id));
      const single = selected.length === 1 ? selected[0] : null;
      const h = single ? hitTestHandle(single, getSelectionBox(selected), wp, viewport.zoom) : null;
      if (h === "rotate") setCursorStyle("grab");
      else if (h === "nw" || h === "se") setCursorStyle("nwse-resize");
      else if (h === "ne" || h === "sw") setCursorStyle("nesw-resize");
      else if (h === "n" || h === "s") setCursorStyle("ns-resize");
      else if (h === "e" || h === "w") setCursorStyle("ew-resize");
      else if (h === "start" || h === "end") setCursorStyle("crosshair");
      else {
        const hit = [...elements].reverse().find((el) => hitTestElement(el, wp, 8 / viewport.zoom));
        setCursorStyle(hit ? "move" : "default");
      }
    } else {
      setCursorStyle("crosshair");
    }
    if (activeTool === "arrow" || activeTool === "line") scheduleRedraw();
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = { kind: "none" };
    setAlignmentGuides(null);
    hoverAnchorRef.current = null;
    hoverTargetIdRef.current = null;
    scheduleRedraw();

    if (drag.kind === "erase") {
      const toDelete = Array.from(erasingSetRef.current);
      erasingSetRef.current.clear();
      if (toDelete.length > 0) deleteElements(toDelete);
      scheduleRedraw();
      return;
    }

    if (drag.kind === "marquee" && marquee) {
      const hits = elements
        .filter((el) => el.type !== "frame" && boxesIntersect(marquee, getElementBox(el)))
        .map((el) => el.id);
      setSelectedIds(expandGroupIds(hits));
      setMarquee(null);
      return;
    }

    if (drag.kind === "create") {
      const created = elements.find((e) => e.id === drag.id);
      if (created) {
        if (SHAPE_TOOLS.includes(drag.type) && created.width < 12 && created.height < 12) {
          // Click-to-place sensible default size!
          const defW =
            drag.type === "code" ? 500 : drag.type === "sticky" ? 180 : drag.type === "frame" ? 420 : drag.type === "checklist" ? 280 : drag.type === "timeline" ? 460 : drag.type === "diamond" ? 150 : 160;
          const defH =
            drag.type === "code" ? 280 : drag.type === "sticky" ? 130 : drag.type === "frame" ? 280 : drag.type === "checklist" ? 190 : drag.type === "timeline" ? 200 : drag.type === "diamond" ? 110 : 88;
          updateElement(created.id, {
            x: created.x - defW / 2,
            y: created.y - defH / 2,
            width: defW,
            height: defH,
          });
        }
        if ((drag.type === "arrow" || drag.type === "line") && Math.hypot(created.width, created.height) < 8) {
          deleteElements([created.id]);
          return;
        }
        setSelectedIds([created.id]);
        if (drag.type !== "freedraw" && drag.type !== "highlighter") {
          setActiveTool("select");
        }
        // Auto-open inline text editor for sticky notes!
        if (drag.type === "sticky") {
          setEditingId(created.id);
        }
      }
      return;
    }

    if (drag.kind === "move" && drag.moved && snapToGrid) {
      setElements((all) =>
        all.map((el) =>
          drag.ids.includes(el.id) && !el.locked
            ? {
                ...el,
                x: drag.alignment.x === null ? snapValue(el.x, true) : el.x,
                y: drag.alignment.y === null ? snapValue(el.y, true) : el.y,
              }
            : el
        )
      );
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = containerRef.current!.getBoundingClientRect();
    const wp = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, viewport);
    const hit = [...elements].reverse().find((el) => hitTestElement(el, wp, 10 / viewport.zoom));
    if (hit) {
      if (hit.type === "freedraw" || hit.type === "highlighter" || hit.type === "image") return;
      setSelectedIds([hit.id]);
      if (hit.type === "code") {
        const headerHeight = Math.min(44, Math.max(34, hit.height * 0.18));
        if (wp.y <= hit.y + headerHeight) {
          setEditingId(null);
          setEditingComponentTitleId(null);
          setEditingCodeTitleId(hit.id);
          return;
        }
      }
      if (hit.type === "checklist" || hit.type === "timeline") {
        const box = getElementBox(hit);
        if (wp.y <= box.minY + 36) {
          setEditingId(null);
          setEditingCodeTitleId(null);
          setEditingComponentTitleId(hit.id);
          return;
        }
      }
      setEditingCodeTitleId(null);
      setEditingComponentTitleId(null);
      setEditingId(hit.id);
      return;
    }
    // Double click empty canvas creates a quick text block!
    const id = nanoid(8);
    addElement(
      {
        id,
        type: "text",
        x: wp.x,
        y: wp.y - 12,
        width: 220,
        height: Math.max(36, toolStyle.fontSize * 1.5),
        rotation: 0,
        strokeColor: toolStyle.strokeColor,
        backgroundColor: "transparent",
        fillStyle: "none",
        strokeWidth: 0,
        strokeStyle: "solid",
        roughness: 0,
        opacity: 100,
        borderRadius: 0,
        seed: Math.floor(Math.random() * 10000),
        text: "",
        fontSize: toolStyle.fontSize,
        fontFamily: toolStyle.fontFamily,
        fontWeight: toolStyle.fontWeight,
        textAlign: "left",
      },
      true
    );
    setEditingId(id);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const sp = getLocalScreen(e);
      const factor = e.deltaY > 0 ? 0.91 : 1.09;
      setViewport((prev) => {
        const nextZoom = Math.max(0.15, Math.min(5, prev.zoom * factor));
        const wx = (sp.x - prev.x) / prev.zoom;
        const wy = (sp.y - prev.y) / prev.zoom;
        return {
          zoom: nextZoom,
          x: sp.x - wx * nextZoom,
          y: sp.y - wy * nextZoom,
        };
      });
    } else {
      setViewport((prev) => ({
        ...prev,
        x: prev.x - e.deltaX,
        y: prev.y - e.deltaY,
      }));
    }
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = containerRef.current!.getBoundingClientRect();
    const wp = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, viewport);
    const hit = [...elements].reverse().find((el) => hitTestElement(el, wp, 8 / viewport.zoom));
    if (hit && !selectedIds.includes(hit.id)) {
      setSelectedIds(expandGroupIds([hit.id]));
    }
    setContextMenu({
      x: Math.min(e.clientX - rect.left + 8, rect.width - 195),
      y: Math.min(e.clientY - rect.top + 60, rect.height - 220),
      elementId: hit?.id || null,
    });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const sp = getLocalScreen(e);
    const wp = screenToWorld(sp.x, sp.y, viewport);
    const files = Array.from(e.dataTransfer.files);
    files.forEach((file, idx) => {
      if (file.type.startsWith("image/") || file.name.endsWith(".svg")) {
        insertImageFile(file, { x: wp.x + idx * 30, y: wp.y + idx * 30 }, addElement);
      }
    });
  };

  // Compute inline textarea position for editing element
  const editingEl = editingId ? elements.find((e) => e.id === editingId) : null;
  const editingCodeTitleEl = editingCodeTitleId
    ? elements.find((el) => el.id === editingCodeTitleId && el.type === "code")
    : null;
  const editingComponentTitleEl = editingComponentTitleId
    ? elements.find(
        (el) =>
          el.id === editingComponentTitleId &&
          (el.type === "checklist" || el.type === "timeline"),
      )
    : null;
  const selectedCodeEl = selectedIds.length === 1
    ? elements.find((el) => el.id === selectedIds[0] && el.type === "code")
    : null;
  let editorStyle: React.CSSProperties | null = null;
  let codeTitleEditorStyle: React.CSSProperties | null = null;
  let componentTitleEditorStyle: React.CSSProperties | null = null;
  let codeLanguageEditorStyle: React.CSSProperties | null = null;
  if (selectedCodeEl) {
    const headerHeight = Math.min(44, Math.max(34, selectedCodeEl.height * 0.18));
    const anchor = worldToScreen(
      selectedCodeEl.x + selectedCodeEl.width - 14,
      selectedCodeEl.y + headerHeight / 2,
      viewport
    );
    const editorHeight = Math.max(20, headerHeight * 0.72 * viewport.zoom);
    const editorWidth = Math.max(70, Math.min(128, selectedCodeEl.width * 0.28 * viewport.zoom));
    codeLanguageEditorStyle = {
      left: anchor.x - editorWidth,
      top: anchor.y - editorHeight / 2,
      width: editorWidth,
      height: editorHeight,
      fontSize: `${Math.max(9, (selectedCodeEl.fontSize || 13) * 0.82 * viewport.zoom)}px`,
    };
  }
  if (editingCodeTitleEl) {
    const headerHeight = Math.min(44, Math.max(34, editingCodeTitleEl.height * 0.18));
    const anchor = worldToScreen(editingCodeTitleEl.x + 54, editingCodeTitleEl.y + headerHeight / 2, viewport);
    const editorHeight = Math.max(20, headerHeight * viewport.zoom);
    codeTitleEditorStyle = {
      left: anchor.x,
      top: anchor.y - editorHeight / 2,
      width: Math.max(24, editingCodeTitleEl.width - 160) * viewport.zoom,
      height: editorHeight,
      fontSize: `${Math.max(10, (editingCodeTitleEl.fontSize || 13) * 0.82 * viewport.zoom)}px`,
      lineHeight: `${editorHeight}px`,
    };
  }
  if (editingComponentTitleEl) {
    const box = getElementBox(editingComponentTitleEl);
    const anchor = worldToScreen(box.minX + 12, box.minY + 21, viewport);
    const editorHeight = Math.max(18, 18 * viewport.zoom);
    componentTitleEditorStyle = {
      left: anchor.x,
      top: anchor.y - editorHeight / 2,
      width: Math.max(50, Math.min(box.width - 24, 240) * viewport.zoom),
      height: editorHeight,
      fontSize: `${Math.max(10, 11 * viewport.zoom)}px`,
      lineHeight: `${editorHeight}px`,
    };
  }
  if (editingEl) {
    const box = getElementBox(editingEl);
    const isArrow = editingEl.type === "arrow" || editingEl.type === "line";
    const isFrame = editingEl.type === "frame";
    const isCode = editingEl.type === "code";
    const isCenteredShape =
      !isFrame &&
      !isCode &&
      editingEl.type !== "arrow" &&
      editingEl.type !== "line" &&
      editingEl.type !== "text" &&
      editingEl.type !== "image" &&
      editingEl.type !== "icon" &&
      editingEl.type !== "freedraw" &&
      editingEl.type !== "highlighter";
    const codeHeaderHeight = Math.min(44, Math.max(34, box.height * 0.18));
    const anchorPos = isCode
      ? { x: box.minX + 42, y: box.minY + codeHeaderHeight + 10 }
      : isArrow
      ? getArrowPoints(editingEl).mid
      : isFrame
        ? { x: box.minX + 10, y: box.minY - 26 }
        : { x: box.minX, y: box.minY };
    const sp = worldToScreen(anchorPos.x, anchorPos.y, viewport);
    const fs = (editingEl.fontSize || 15) * viewport.zoom;
    const editorFontSize = Math.max(1, fs);
    const editorHeight = isCode
      ? Math.max(32, (box.height - codeHeaderHeight - 18) * viewport.zoom)
      : isArrow
        ? 36
        : isFrame
          ? 28
          : Math.max(40, box.height * viewport.zoom);
    const editorWidth = isCode
      ? Math.max(60, (box.width - 56) * viewport.zoom)
      : isArrow
        ? 180
        : isFrame
          ? 220
          : Math.max(120, box.width * viewport.zoom);
    const fam =
      editingEl.fontFamily === "mono"
        ? "var(--font-mono), monospace"
        : editingEl.fontFamily === "hand"
          ? "var(--font-hand), cursive"
          : "var(--font-sans), sans-serif";
    editorStyle = {
      left: isArrow ? sp.x - 90 : sp.x,
      top: isArrow ? sp.y - 18 : sp.y,
      width: editorWidth,
      height: editorHeight,
      fontSize: `${editorFontSize}px`,
      lineHeight: `${editorFontSize * 1.3}px`,
      fontWeight: editingEl.fontWeight === "bold" ? 700 : editingEl.fontWeight === "semibold" ? 600 : 400,
      WebkitTextStroke: editingEl.fontWeight === "bold"
        ? `${Math.max(0.6, editorFontSize * 0.025)}px currentColor`
        : undefined,
      paddingTop: isCenteredShape
        ? Math.max(0, (editorHeight - editorFontSize * 1.3 * (editingEl.text || "").split("\n").length) / 2)
        : 0,
      fontFamily: isCode ? "var(--font-mono), monospace" : fam,
      textAlign: isFrame || isCode ? "left" : isCenteredShape ? "center" : editingEl.textAlign || "center",
      color:
        editingEl.type === "sticky"
          ? "#18181b"
          : isCode
            ? theme === "dark"
              ? "#e5e7eb"
              : "#1f2937"
          : theme === "dark"
            ? "#f8fafc"
            : "#161512",
    };
  }

  return (
    <div
      ref={containerRef}
      data-board-canvas-stage
      className="relative flex-1 w-full h-full overflow-hidden select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block touch-none"
        style={{ cursor: cursorStyle }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          if (dragRef.current.kind === "none") {
            hoverAnchorRef.current = null;
            hoverTargetIdRef.current = null;
            scheduleRedraw();
          }
        }}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        onContextMenu={handleContextMenu}
      />

      {/* Drop overlay for images/SVG */}
      {dragOver && (
        <div className="pointer-events-none absolute inset-4 border-2 border-dashed border-[var(--accent-text)] bg-[var(--accent-soft)] flex items-center justify-center z-30">
          <div className="px-5 py-3 bg-[var(--surface)] border border-[var(--edge)] font-mono text-[13px] font-bold">
            Drop SVG / PNG / JPG image onto canvas
          </div>
        </div>
      )}

      {/* Empty canvas subtle hint */}
      {elements.length === 0 && !editingId && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <p className="font-mono text-[13px] font-semibold text-[var(--muted)] mb-1">
            {"//"} infinite canvas ready
          </p>
          <p className="font-sans text-[14px] text-[var(--muted)] opacity-80">
            Pick a shape, sketch with the pen, paste an image/SVG, or open a template.
          </p>
        </div>
      )}

      {/* Inline text editor */}
      {selectedCodeEl && codeLanguageEditorStyle && (
        <select
          aria-label="Code language"
          title="Choose code language"
          value={selectedCodeEl.codeLanguage || "TypeScript"}
          onFocus={commitHistory}
          onChange={(e) => updateElement(selectedCodeEl.id, { codeLanguage: e.target.value })}
          style={codeLanguageEditorStyle}
          className="absolute z-40 cursor-pointer border-b border-dotted border-[var(--accent-text)] bg-[var(--hud-bg)] px-1 text-right font-mono text-[var(--accent-text)] outline-none"
        >
          {!CODE_LANGUAGE_OPTIONS.some((language) => language === (selectedCodeEl.codeLanguage || "TypeScript")) && (
            <option value={selectedCodeEl.codeLanguage}>{selectedCodeEl.codeLanguage}</option>
          )}
          {CODE_LANGUAGE_OPTIONS.map((language) => (
            <option key={language} value={language}>{language}</option>
          ))}
        </select>
      )}
      {editingCodeTitleEl && codeTitleEditorStyle && (
        <input
          ref={codeTitleInputRef}
          value={editingCodeTitleEl.codeTitle ?? ""}
          placeholder="Snippet"
          onFocus={commitHistory}
          onChange={(e) => updateElement(editingCodeTitleEl.id, { codeTitle: e.target.value })}
          onBlur={() => setEditingCodeTitleId(null)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === "Escape") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          style={codeTitleEditorStyle}
          className="absolute z-40 border border-[var(--accent)] bg-[var(--surface)] px-1 font-mono font-semibold text-[var(--ink)] outline-none"
        />
      )}
      {editingComponentTitleEl && componentTitleEditorStyle && (
        <input
          ref={componentTitleInputRef}
          value={editingComponentTitleEl.componentTitle ?? (
            editingComponentTitleEl.type === "checklist"
              ? "Checklist"
              : "Timeline"
          )}
          placeholder={
            editingComponentTitleEl.type === "checklist"
              ? "Checklist"
              : "Timeline"
          }
          onFocus={commitHistory}
          onChange={(e) => updateElement(editingComponentTitleEl.id, { componentTitle: e.target.value })}
          onBlur={() => setEditingComponentTitleId(null)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === "Escape") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          style={componentTitleEditorStyle}
          className="absolute z-40 border border-[var(--accent)] bg-[var(--surface)] px-1 font-mono font-bold text-[var(--ink)] outline-none"
        />
      )}
      {editingEl && editorStyle && (
        <textarea
          key={editingEl.id}
          ref={textareaRef}
          rows={1}
          defaultValue={editingEl.text || ""}
          onBlur={handleTextEditorBlur}
          onKeyDown={(e) => {
            if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) {
              e.preventDefault();
              if (editingEl.type === "text" && !(textareaRef.current?.value.trim())) {
                pendingEmptyTextIdRef.current = editingEl.id;
                discardPendingEmptyText(editingEl.id);
                setEditingId(null);
              } else {
                finishTextEditing();
              }
            }
          }}
          onInput={(e) => {
            if (
              SHAPE_TOOLS.some((shapeTool) => shapeTool === editingEl.type) &&
              editingEl.type !== "frame" &&
              editingEl.type !== "code"
            ) {
              centerTextareaVertically(e.currentTarget);
            }
          }}
          style={editorStyle}
          className={`absolute z-40 resize-none border-0 bg-transparent p-0 outline-none shadow-none ${
            editingEl.type === "code" ? "font-mono font-normal" : "font-semibold"
          }`}
        />
      )}

      {/* Right-click context menu */}
      {contextMenu && (
        <div
          className="fixed z-50 min-w-[185px] border border-[var(--edge)] bg-[var(--surface-elevated)] shadow-xl py-1 font-mono text-[12px]"
          style={{
            left: Math.max(12, contextMenu.x),
            top: Math.max(60, contextMenu.y),
          }}
          onMouseLeave={() => setContextMenu(null)}
        >
          {contextMenu.elementId ? (
            <>
              <button
                onClick={() => {
                  setEditingId(contextMenu.elementId);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--soft)] cursor-pointer text-left"
              >
                <Type className="w-3.5 h-3.5" /> Edit text
              </button>
              <button
                onClick={() => {
                  duplicateSelected();
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--soft)] cursor-pointer text-left"
              >
                <Copy className="w-3.5 h-3.5" /> Duplicate
              </button>
              <button
                onClick={() => {
                  bringToFront();
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--soft)] cursor-pointer text-left"
              >
                <ArrowUpToLine className="w-3.5 h-3.5" /> Bring to front
              </button>
              <button
                onClick={() => {
                  sendToBack();
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--soft)] cursor-pointer text-left"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" /> Send to back
              </button>
              {selectedIds.length > 1 && (
                <button
                  onClick={() => {
                    groupSelected();
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--soft)] cursor-pointer text-left"
                >
                  <Group className="w-3.5 h-3.5" /> Group
                </button>
              )}
              <button
                onClick={() => {
                  ungroupSelected();
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--soft)] cursor-pointer text-left"
              >
                <Ungroup className="w-3.5 h-3.5" /> Ungroup
              </button>
              <button
                onClick={() => {
                  toggleLockSelected();
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--soft)] cursor-pointer text-left"
              >
                {elements.find((x) => x.id === contextMenu.elementId)?.locked ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" /> Unlock
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" /> Lock
                  </>
                )}
              </button>
              <div className="my-1 border-t border-[var(--line)]" />
              <button
                onClick={() => {
                  deleteSelected();
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-red-500/15 text-red-500 cursor-pointer text-left"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => {
                  setActiveTool("sticky");
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[var(--soft)] cursor-pointer"
              >
                Add Sticky Note
              </button>
              <button
                onClick={() => {
                  useBoardStore.getState().selectAll();
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[var(--soft)] cursor-pointer"
              >
                Select All
              </button>
              <button
                onClick={() => {
                  useBoardStore.getState().setViewport({ x: 80, y: 60, zoom: 1 });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[var(--soft)] cursor-pointer"
              >
                Reset View (100%)
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
