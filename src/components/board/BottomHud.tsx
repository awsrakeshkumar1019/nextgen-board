"use client";

import { useEffect, useRef } from "react";
import { Grid3X3, HelpCircle, Magnet, Map as MapIcon, Maximize, Minus, Plus } from "lucide-react";
import { useBoardStore } from "@/store/useBoardStore";
import { getElementBox, getSelectionBox } from "@/lib/geometry";
import type { GridStyle } from "@/types/board";

const GRID_CYCLE: GridStyle[] = ["dots", "grid", "lines", "nested", "none"];

export function BottomHud() {
  const boards = useBoardStore((s) => s.boards);
  const activeBoardId = useBoardStore((s) => s.activeBoardId);
  const setViewport = useBoardStore((s) => s.setViewport);
  const setGridStyle = useBoardStore((s) => s.setGridStyle);
  const toggleSnapToGrid = useBoardStore((s) => s.toggleSnapToGrid);
  const showMinimap = useBoardStore((s) => s.showMinimap);
  const setShowMinimap = useBoardStore((s) => s.setShowMinimap);
  const showDocPanel = useBoardStore((s) => s.showDocPanel);
  const showIconDrawer = useBoardStore((s) => s.showIconDrawer);
  const setShowShortcutsModal = useBoardStore((s) => s.setShowShortcutsModal);
  const theme = useBoardStore((s) => s.theme);
  const zenMode = useBoardStore((s) => s.zenMode);
  const rightDrawerOpen = showDocPanel || showIconDrawer;

  const miniRef = useRef<HTMLCanvasElement | null>(null);
  const board = boards.find((b) => b.id === activeBoardId) || boards[0];
  const { viewport, elements, gridStyle, snapToGrid } = board;

  // Render live mini-map
  useEffect(() => {
    if (!showMinimap || zenMode) return;
    const canvas = miniRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = 160;
    const h = 96;
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = theme === "dark" ? "#050505" : "#ebe6d8";
    ctx.fillRect(0, 0, w, h);

    const box = getSelectionBox(elements);
    if (!box) return;
    const pad = 120;
    const worldW = Math.max(800, box.width + pad * 2);
    const worldH = Math.max(500, box.height + pad * 2);
    const scale = Math.min((w - 16) / worldW, (h - 16) / worldH);
    const ox = (w - worldW * scale) / 2 - (box.minX - pad) * scale;
    const oy = (h - worldH * scale) / 2 - (box.minY - pad) * scale;

    for (const el of elements) {
      const eb = getElementBox(el);
      ctx.fillStyle = el.type === "frame" ? "rgba(99,102,241,0.22)" : el.strokeColor || "#7c3aed";
      ctx.globalAlpha = el.type === "frame" ? 0.5 : 0.78;
      ctx.fillRect(
        ox + eb.minX * scale,
        oy + eb.minY * scale,
        Math.max(2, eb.width * scale),
        Math.max(2, eb.height * scale)
      );
    }
    ctx.globalAlpha = 1;

    // Current viewport rectangle
    if (typeof window !== "undefined") {
      const vx = -viewport.x / viewport.zoom;
      const vy = -viewport.y / viewport.zoom;
      const vw = window.innerWidth / viewport.zoom;
      const vh = window.innerHeight / viewport.zoom;
      ctx.strokeStyle = theme === "dark" ? "#26f4d0" : "#ff4d1a";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ox + vx * scale, oy + vy * scale, vw * scale, vh * scale);
    }
  }, [elements, viewport, theme, showMinimap, zenMode]);

  if (zenMode) return null;

  const fitToScreen = () => {
    if (typeof window === "undefined") return;
    const stage = document.querySelector<HTMLElement>("[data-board-canvas-stage]")?.getBoundingClientRect();
    const stageWidth = stage?.width ?? window.innerWidth;
    const stageHeight = stage?.height ?? window.innerHeight;
    const centerX = stageWidth / 2;
    const centerY = stageHeight / 2;
    const box = getSelectionBox(elements);
    if (!box) {
      setViewport({ x: centerX, y: centerY, zoom: 1 });
      return;
    }
    const padding = Math.min(64, Math.max(24, Math.min(stageWidth, stageHeight) * 0.06));
    const zoom = Math.max(
      0.15,
      Math.min(1.6, (stageWidth - padding * 2) / box.width, (stageHeight - padding * 2) / box.height)
    );
    setViewport({
      zoom,
      x: centerX - box.cx * zoom,
      y: centerY - box.cy * zoom,
    });
  };

  const zoomAtCanvasCenter = (nextZoom: (currentZoom: number) => number) => {
    if (typeof window === "undefined") return;
    const stage = document.querySelector<HTMLElement>("[data-board-canvas-stage]")?.getBoundingClientRect();
    const centerX = (stage?.width ?? window.innerWidth) / 2;
    const centerY = (stage?.height ?? window.innerHeight) / 2;
    setViewport((prev) => {
      const zoom = Math.max(0.15, Math.min(5, nextZoom(prev.zoom)));
      const worldX = (centerX - prev.x) / prev.zoom;
      const worldY = (centerY - prev.y) / prev.zoom;
      return {
        x: centerX - worldX * zoom,
        y: centerY - worldY * zoom,
        zoom,
      };
    });
  };

  const nextGrid = () => {
    const idx = GRID_CYCLE.indexOf(gridStyle);
    setGridStyle(GRID_CYCLE[(idx + 1) % GRID_CYCLE.length]);
  };

  return (
    <>
      {/* Bottom Left: Zoom & Grid Controls */}
      <div className="fixed left-3 bottom-3 z-30 flex items-center gap-1.5 font-mono text-[11px]">
        <div className="flex items-center border border-[var(--edge)] bg-[var(--hud-bg)] backdrop-blur-md shadow-[var(--panel-shadow)]">
          <button
            onClick={() => zoomAtCanvasCenter((zoom) => zoom / 1.15)}
            title="Zoom Out (-)"
            className="w-8 h-8 flex items-center justify-center hover:bg-[var(--soft)] cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => zoomAtCanvasCenter(() => 1)}
            title="Reset Zoom to 100%"
            className="px-2 h-8 min-w-[50px] text-center border-x border-[var(--line)] hover:bg-[var(--soft)] cursor-pointer font-semibold"
          >
            {Math.round(viewport.zoom * 100)}%
          </button>
          <button
            onClick={() => zoomAtCanvasCenter((zoom) => zoom * 1.15)}
            title="Zoom In (+)"
            className="w-8 h-8 flex items-center justify-center hover:bg-[var(--soft)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          onClick={fitToScreen}
          title="Fit content to screen"
          className="h-8 w-8 border border-[var(--edge)] bg-[var(--hud-bg)] backdrop-blur-md flex items-center justify-center hover:border-[var(--ink)] cursor-pointer"
        >
          <Maximize className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={nextGrid}
          title={`Grid style: ${gridStyle === "nested" ? "Grid in Grid" : gridStyle} (click to cycle)`}
          className="h-8 px-2 border border-[var(--edge)] bg-[var(--hud-bg)] backdrop-blur-md hidden sm:flex items-center gap-1 hover:border-[var(--ink)] cursor-pointer capitalize"
        >
          <Grid3X3 className="w-3.5 h-3.5" />
          <span className="text-[10px]">{gridStyle === "nested" ? "grid in grid" : gridStyle}</span>
        </button>

        <button
          onClick={toggleSnapToGrid}
          title="Toggle Snap to Grid"
          className={`h-8 w-8 border backdrop-blur-md hidden sm:flex items-center justify-center cursor-pointer transition-colors ${
            snapToGrid
              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
              : "border-[var(--edge)] bg-[var(--hud-bg)] hover:border-[var(--ink)]"
          }`}
        >
          <Magnet className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Bottom Right: Mini-map + Element count + Shortcuts (hidden when a right drawer is open) */}
      {!rightDrawerOpen && (
        <div className="fixed right-3 bottom-3 z-30 flex flex-col items-end gap-1.5 font-mono text-[11px]">
          {showMinimap && (
            <div className="hidden sm:block border border-[var(--edge)] bg-[var(--hud-bg)] overflow-hidden shadow-[var(--panel-shadow)]">
              <canvas ref={miniRef} className="block w-[160px] h-[96px]" />
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <span className="hidden sm:inline-flex items-center h-8 px-2.5 border border-[var(--edge)] bg-[var(--hud-bg)] text-[10px] text-[var(--muted)]">
              {elements.length} {elements.length === 1 ? "object" : "objects"}
            </span>
            <button
              onClick={() => setShowMinimap(!showMinimap)}
              title="Toggle Mini-map"
              className={`hidden sm:flex h-8 w-8 border items-center justify-center cursor-pointer ${
                showMinimap
                  ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                  : "border-[var(--edge)] bg-[var(--hud-bg)]"
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setShowShortcutsModal(true)}
              title="Keyboard Shortcuts (?)"
              className="h-8 w-8 border border-[var(--edge)] bg-[var(--hud-bg)] backdrop-blur-md flex items-center justify-center hover:border-[var(--ink)] cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
