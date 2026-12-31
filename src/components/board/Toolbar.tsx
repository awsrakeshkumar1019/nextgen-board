"use client";

import { useState } from "react";
import {
  ArrowRight,
  Circle,
  Code2,
  Cloud,
  Database,
  Diamond,
  Eraser,
  Frame,
  Hand,
  Hexagon,
  Highlighter,
  ImagePlus,
  MessageSquare,
  Minus,
  MousePointer2,
  PenTool,
  Shapes,
  Square,
  Star,
  StickyNote,
  Triangle,
  Type,
  Wand2,
  Sparkles,
  RectangleHorizontal,
} from "lucide-react";
import type { ToolType } from "@/types/board";
import { useBoardStore } from "@/store/useBoardStore";

const EXTRA_SHAPES: { tool: ToolType; label: string; key?: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { tool: "rectangle", label: "Rectangle", key: "R", icon: Square },
  { tool: "rounded-rect", label: "Rounded Box", icon: RectangleHorizontal },
  { tool: "diamond", label: "Diamond", key: "D", icon: Diamond },
  { tool: "ellipse", label: "Ellipse", key: "O", icon: Circle },
  { tool: "triangle", label: "Triangle", icon: Triangle },
  { tool: "hexagon", label: "Hexagon", icon: Hexagon },
  { tool: "star", label: "Star", icon: Star },
  { tool: "cylinder", label: "Database", icon: Database },
  { tool: "cloud", label: "Cloud", icon: Cloud },
  { tool: "callout", label: "Callout", icon: MessageSquare },
  { tool: "frame", label: "Frame", key: "F", icon: Frame },
];

export function Toolbar({ onUploadImage }: { onUploadImage: () => void }) {
  const activeTool = useBoardStore((s) => s.activeTool);
  const setActiveTool = useBoardStore((s) => s.setActiveTool);
  const showIconDrawer = useBoardStore((s) => s.showIconDrawer);
  const setShowIconDrawer = useBoardStore((s) => s.setShowIconDrawer);
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);

  const isShapeActive = EXTRA_SHAPES.some((s) => s.tool === activeTool);

  const primaryTools: { tool: ToolType; label: string; shortcut?: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { tool: "select", label: "Select", shortcut: "V", icon: MousePointer2 },
    { tool: "hand", label: "Pan Hand", shortcut: "H", icon: Hand },
    { tool: "rectangle", label: "Rectangle", shortcut: "R", icon: Square },
    { tool: "diamond", label: "Diamond", shortcut: "D", icon: Diamond },
    { tool: "ellipse", label: "Ellipse", shortcut: "O", icon: Circle },
    { tool: "sticky", label: "Sticky Note", shortcut: "S", icon: StickyNote },
    { tool: "code", label: "Code Snippet", shortcut: "C", icon: Code2 },
    { tool: "arrow", label: "Arrow", shortcut: "A", icon: ArrowRight },
    { tool: "line", label: "Line", shortcut: "L", icon: Minus },
    { tool: "freedraw", label: "Pen", shortcut: "P", icon: PenTool },
    { tool: "highlighter", label: "Highlighter", shortcut: "M", icon: Highlighter },
    { tool: "text", label: "Text", shortcut: "T", icon: Type },
    { tool: "eraser", label: "Eraser", shortcut: "E", icon: Eraser },
    { tool: "laser", label: "Laser Pointer", shortcut: "K", icon: Wand2 },
  ];

  return (
    <div className="fixed left-1/2 -translate-x-1/2 top-[64px] z-30 flex items-center gap-0.5 p-1 border border-[var(--edge)] bg-[var(--hud-bg)] backdrop-blur-md shadow-[var(--panel-shadow)] max-w-[calc(100vw-16px)] overflow-x-auto no-scrollbar">
      {primaryTools.map((item) => {
        const Icon = item.icon;
        const active = activeTool === item.tool;
        return (
          <button
            key={item.tool}
            type="button"
            onClick={() => {
              setActiveTool(item.tool);
              setShapeMenuOpen(false);
            }}
            title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
            aria-label={item.label}
            className={`relative w-9 h-9 shrink-0 flex items-center justify-center transition-colors cursor-pointer ${
              active
                ? "bg-[var(--ink)] text-[var(--bg)]"
                : "text-[var(--ink-prose)] hover:bg-[var(--soft)] hover:text-[var(--ink)]"
            }`}
          >
            <Icon className="w-[17px] h-[17px]" />
            {item.shortcut && (
              <span className="absolute bottom-0.5 right-0.5 font-mono text-[8px] opacity-55 leading-none">
                {item.shortcut}
              </span>
            )}
          </button>
        );
      })}

      <div className="w-px h-6 bg-[var(--line)] mx-1 shrink-0" />

      {/* More shapes flyout trigger */}
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={() => setShapeMenuOpen((v) => !v)}
          title="More Shapes (Database, Cloud, Frame, Star…)"
          className={`w-9 h-9 flex items-center justify-center transition-colors cursor-pointer ${
            shapeMenuOpen || (isShapeActive && !["rectangle", "diamond", "ellipse"].includes(activeTool))
              ? "bg-[var(--accent)] text-white"
              : "text-[var(--ink-prose)] hover:bg-[var(--soft)]"
          }`}
        >
          <Shapes className="w-[17px] h-[17px]" />
        </button>

        {shapeMenuOpen && (
          <div className="absolute top-[44px] left-1/2 -translate-x-1/2 w-[264px] p-2 border border-[var(--edge)] bg-[var(--surface-elevated)] shadow-xl z-50">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted)] px-1 pb-1.5">
              All Shapes
            </p>
            <div className="grid grid-cols-3 gap-1">
              {EXTRA_SHAPES.map((s) => {
                const SIcon = s.icon;
                const active = activeTool === s.tool;
                return (
                  <button
                    key={s.tool}
                    onClick={() => {
                      setActiveTool(s.tool);
                      setShapeMenuOpen(false);
                    }}
                    className={`flex flex-col items-center gap-1 py-2 px-1 border text-[10px] font-mono cursor-pointer transition-colors ${
                      active
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                        : "border-transparent hover:border-[var(--line)] hover:bg-[var(--soft)]"
                    }`}
                  >
                    <SIcon className="w-4 h-4" />
                    <span className="truncate w-full text-center">{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Upload Image / SVG */}
      <button
        type="button"
        onClick={onUploadImage}
        title="Insert Image or SVG"
        className="w-9 h-9 shrink-0 flex items-center justify-center text-[var(--ink-prose)] hover:bg-[var(--soft)] hover:text-[var(--ink)] cursor-pointer transition-colors"
      >
        <ImagePlus className="w-[17px] h-[17px]" />
      </button>

      {/* Built-in Icon Library */}
      <button
        type="button"
        onClick={() => setShowIconDrawer(!showIconDrawer)}
        title="Architecture & Tech Icon Library"
        className={`w-9 h-9 shrink-0 flex items-center justify-center transition-colors cursor-pointer ${
          showIconDrawer
            ? "bg-[var(--accent)] text-white"
            : "text-[var(--ink-prose)] hover:bg-[var(--soft)] hover:text-[var(--ink)]"
        }`}
      >
        <Sparkles className="w-[17px] h-[17px]" />
      </button>
    </div>
  );
}
